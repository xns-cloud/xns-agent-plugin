// Every manifest against its published schema, and every name, version and pin in agreement.
// Offline by default; CHECK_SCHEMAS_ONLINE=1 also compares each saved schema with its source.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import Ajv07 from 'ajv';
import addFormats from 'ajv-formats';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCHEMAS = path.join(ROOT, 'test', 'schemas');
const read = (p) => readFileSync(path.join(ROOT, p), 'utf8');
const json = (p) => JSON.parse(read(p));
const schema = (f) => JSON.parse(readFileSync(path.join(SCHEMAS, f), 'utf8'));
const sources = JSON.parse(readFileSync(path.join(SCHEMAS, 'sources.json'), 'utf8'));

const ajv2020 = addFormats(new Ajv2020({ allErrors: true, strict: false }));
const ajv07 = addFormats(new Ajv07({ allErrors: true, strict: false }));
const validator = (file) => {
  const s = schema(file);
  return (s.$schema ?? '').includes('2020-12') ? ajv2020.compile(s) : ajv07.compile(s);
};
const assertValid = (file, schemaFile, data = json(file)) => {
  const validate = validator(schemaFile);
  const ok = validate(data);
  assert.ok(ok, `${file} fails ${schemaFile}: ${JSON.stringify(validate.errors, null, 1)}`);
};

const NAME = 'xns-cloud-storage';
const MCP_PACKAGE = '@xns-cloud/relayer-mcp';
const SERVER = 'xns-relayer';
const VERSION = json('package.json').version;

// Every manifest that carries this plugin's version.
const VERSIONED = ['plugin.json', 'gemini-extension.json', '.claude-plugin/plugin.json', '.codex-plugin/plugin.json'];

describe('schemas', () => {
  test('every saved schema has its source and matches its own $id', () => {
    const files = readdirSync(SCHEMAS).filter((f) => f.endsWith('.schema.json'));
    assert.deepEqual(files.sort(), Object.keys(sources.schemas).sort());
    for (const [file, url] of Object.entries(sources.schemas)) {
      assert.equal(schema(file).$id, url, `${file}: $id differs from its source`);
    }
  });

  // curl, not fetch: it moves on to a host's next address when the first does not answer.
  test('saved schemas equal the published ones', { skip: !process.env.CHECK_SCHEMAS_ONLINE }, () => {
    for (const [file, url] of Object.entries(sources.schemas)) {
      const body = execFileSync('curl', ['-fsSL', '--max-time', '90', url], { encoding: 'utf8', maxBuffer: 1 << 26 });
      assert.deepEqual(JSON.parse(body), schema(file), `${file} differs from ${url}; refresh it and re-run`);
    }
  });
});

describe('manifests', () => {
  test('plugin.json: Agent Plugins 1.0.0 plugin manifest', () => {
    assertValid('plugin.json', 'agent-plugins-1.0.0-plugin.schema.json');
    const p = json('plugin.json');
    // Kiro asks for these on top of the schema's two required fields.
    for (const k of ['version', 'description', 'author', 'keywords']) assert.ok(p[k], `plugin.json: no ${k}`);
    assert.ok(p.author.name);
  });

  test('mcp.json: Agent Plugins 1.0.0 MCP manifest', () => {
    assertValid('mcp.json', 'agent-plugins-1.0.0-mcp.schema.json');
  });

  test('.claude-plugin: plugin and marketplace manifests', () => {
    assertValid('.claude-plugin/plugin.json', 'claude-code-plugin-manifest.schema.json');
    assertValid('.claude-plugin/marketplace.json', 'claude-code-marketplace.schema.json');
    const m = json('.claude-plugin/marketplace.json');
    assert.equal(m.plugins.length, 1);
    assert.equal(m.plugins[0].source, './');
    assert.equal(m.plugins[0].name, NAME);
  });

  // OpenAI reads its settings from extensions.com.openai in plugin.json; with that present it
  // ignores .codex-plugin/plugin.json, so this package ships none.
  test('plugin.json extensions.com.openai: the Codex interface and OpenAI submission limits', () => {
    assert.ok(!existsSync(path.join(ROOT, '.codex-plugin')), '.codex-plugin would be ignored next to extensions.com.openai');
    const o = json('plugin.json').extensions['com.openai'];
    const s = schema('codex-plugin-manifest.schema.json');
    const validate = ajv07.compile({ definitions: s.definitions, $ref: '#/definitions/pluginInterface' });
    assert.ok(validate(o.interface), `interface: ${JSON.stringify(validate.errors)}`);
    const i = o.interface;
    assert.ok(i.displayName.length <= 30 && i.shortDescription.length <= 30, 'displayName or shortDescription over 30 characters');
    assert.ok(i.longDescription.length <= 4000);
    assert.ok(i.capabilities.length <= 20 && i.capabilities.every((c) => c.length <= 120));
    assert.ok(i.defaultPrompt.length <= 3 && i.defaultPrompt.every((p) => p.length <= 128 && !p.includes('@')));
    const categories = ['Productivity', 'Creativity', 'Developer Tools', 'Business & Operations', 'Data & Analytics', 'Communication',
      'Education & Research', 'Security', 'Finance', 'Healthcare', 'Travel', 'Entertainment', 'Other'];
    assert.ok(categories.includes(i.category), `category ${i.category}`);
    for (const k of ['logo', 'composerIcon']) {
      assert.match(i[k], /^\.\/.*\.png$/);
      assert.ok(existsSync(path.join(ROOT, i[k])), `interface.${k}: ${i[k]} is missing`);
    }
    assert.ok(existsSync(path.join(ROOT, o.onboardingSkill)), `onboardingSkill ${o.onboardingSkill} is missing`);
    const p = json('plugin.json');
    assert.ok(p.description.length <= 500, 'description over 500 characters (GitHub Copilot listing limit)');
    assert.ok(p.keywords.length <= 10 && p.keywords.every((k) => /^[a-z0-9-]{1,30}$/.test(k)), 'keywords: at most 10, lowercase-hyphen, 30 characters');
    for (const d of readdirSync(path.join(ROOT, 'skills'))) assert.ok(`${p.name}:${d}`.length <= 64, `${p.name}:${d} over 64 characters`);
  });

  test('gemini-extension.json: fields the Gemini CLI loader reads', () => {
    const g = json('gemini-extension.json');
    const allowed = new Set(['name', 'version', 'description', 'mcpServers', 'contextFileName', 'excludeTools', 'settings', 'themes', 'plan', 'migratedTo']);
    for (const k of Object.keys(g)) assert.ok(allowed.has(k), `gemini-extension.json: unknown key ${k}`);
    assert.match(g.name, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    assert.ok(existsSync(path.join(ROOT, g.contextFileName)), `contextFileName ${g.contextFileName} is missing`);
    // The server entries use the Gemini CLI MCP server shape from its settings schema;
    // extensions may not set trust.
    const s = schema('gemini-cli-settings.schema.json');
    const validate = ajv2020.compile({ $defs: s.$defs, $ref: '#/$defs/MCPServerConfig' });
    for (const [key, server] of Object.entries(g.mcpServers)) {
      assert.ok(validate(server), `gemini mcpServers.${key}: ${JSON.stringify(validate.errors)}`);
      assert.ok(!('trust' in server), `gemini mcpServers.${key}: trust is not allowed in an extension`);
    }
  });

  // OpenAI publishes no schema for this file; these are the fields its plugin guide requires.
  test('.agents/plugins/marketplace.json: Codex marketplace entry for this plugin', () => {
    const m = json('.agents/plugins/marketplace.json');
    assert.match(m.name, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    assert.equal(m.plugins.length, 1);
    const e = m.plugins[0];
    assert.equal(e.name, NAME);
    assert.deepEqual(e.source, { source: 'local', path: './' });
    assert.ok(['AVAILABLE', 'INSTALLED_BY_DEFAULT', 'NOT_AVAILABLE'].includes(e.policy.installation));
    assert.ok(['ON_INSTALL', 'ON_USE'].includes(e.policy.authentication));
    assert.equal(e.category, json('plugin.json').extensions['com.openai'].interface.category);
  });

  test('skills folder is where every manifest that names one says it is', () => {
    for (const f of ['.codex-plugin/plugin.json', '.claude-plugin/plugin.json']) {
      if (!existsSync(path.join(ROOT, f))) continue;
      const s = json(f).skills;
      if (s) assert.ok(existsSync(path.join(ROOT, s)), `${f}: skills path ${s} is missing`);
    }
    assert.ok(existsSync(path.join(ROOT, 'skills')));
  });
});

describe('agreement', () => {
  test('one name and one version everywhere', () => {
    for (const f of VERSIONED.filter((f) => existsSync(path.join(ROOT, f)))) {
      const m = json(f);
      assert.equal(m.name, NAME, `${f}: name`);
      assert.equal(m.version, VERSION, `${f}: version`);
    }
    const mk = json('.claude-plugin/marketplace.json');
    assert.equal(mk.plugins[0].version, VERSION);
    assert.equal(mk.metadata.version, VERSION);
    assert.match(read('CHANGELOG.md'), new RegExp(`^## ${VERSION.replaceAll('.', '\\.')}$`, 'm'));
    const first = /^## (\S+)$/m.exec(read('CHANGELOG.md'))[1];
    assert.equal(first, VERSION, 'CHANGELOG: the newest entry is not this version');
  });

  test('every MCP server entry is the same pinned package', () => {
    const entries = [
      ['mcp.json', json('mcp.json').mcpServers],
      ['.mcp.json', json('.mcp.json').mcpServers],
      ['gemini-extension.json', json('gemini-extension.json').mcpServers],
    ];
    const pins = new Set();
    for (const [f, servers] of entries) {
      assert.deepEqual(Object.keys(servers), [SERVER], `${f}: server keys`);
      const s = servers[SERVER];
      assert.equal(s.command, 'npx', f);
      assert.equal(s.args.length, 2, f);
      assert.equal(s.args[0], '-y', f);
      assert.match(s.args[1], new RegExp(`^${MCP_PACKAGE}@\\d+\\.\\d+\\.\\d+$`), `${f}: not an exact version`);
      pins.add(s.args[1]);
    }
    assert.equal(pins.size, 1, `different pins: ${[...pins]}`);
    const [pin] = pins;
    // Every text that names the package names this exact version.
    for (const f of ['README.md', 'llms-install.md', 'CHANGELOG.md', 'GEMINI.md', ...readdirSync(path.join(ROOT, 'skills')).map((d) => `skills/${d}/SKILL.md`)]) {
      for (const m of read(f).matchAll(new RegExp(`${MCP_PACKAGE.replace('/', '\\/')}(@[^\\s"'\`)\\]]*)?`, 'g'))) {
        if (m[0] === MCP_PACKAGE) continue; // named without a version, e.g. in prose
        assert.equal(m[0], pin, `${f}: names ${m[0]}, the manifests pin ${pin}`);
      }
    }
    assert.ok(read('llms-install.md').includes(pin), 'llms-install.md: no pinned package');
    assert.ok(read('README.md').includes(pin), 'README.md: no pinned package');
  });

  test('Node.js 24 is named as required wherever the server is installed', () => {
    for (const f of ['README.md', 'llms-install.md', 'GEMINI.md', 'skills/set-up-xns-storage/SKILL.md']) {
      assert.match(read(f), /Node\.js 24 or newer/, `${f}: no Node.js 24 requirement`);
    }
    assert.equal(json('package.json').engines.node, '>=24');
  });
});

describe('logo', () => {
  const pngSize = (p) => {
    const b = readFileSync(path.join(ROOT, p));
    assert.equal(b.subarray(1, 4).toString('latin1'), 'PNG', `${p}: not a PNG`);
    return [b.readUInt32BE(16), b.readUInt32BE(20)];
  };
  test('square logos at 512 and 400 pixels', () => {
    assert.deepEqual(pngSize('assets/logo-512.png'), [512, 512]);
    assert.deepEqual(pngSize('assets/logo-400.png'), [400, 400]);
  });
});
