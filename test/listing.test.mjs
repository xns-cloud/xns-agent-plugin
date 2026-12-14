// Offline checks of the text this package publishes: price lines, barred wording, skill
// frontmatter and repository hygiene. Run: npm test
// Set EXTRA_FILES to a path list (separated by the platform path delimiter or newlines) to
// run the price and barred-word scans over more files.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// Line endings are normalized so a checkout with CRLF reads the same as one with LF.
const read = (p) => readFileSync(path.join(ROOT, p), 'utf8').replace(/\r\n/g, '\n');
const json = (p) => JSON.parse(read(p));
const git = (...args) => execFileSync('git', ['-C', ROOT, ...args], { encoding: 'utf8', maxBuffer: 1 << 28 });
const flat = (s) => s.replace(/\s+/g, ' ');

// The price lines, word for word. Every surface that names a price uses one of these.
export const PRICE = 'The $12 plan: $12.00 per TB per month (1 TB = 1024 GB). Unlimited downloads. No request fees. 30-day minimum retention, no early-delete fee.';
export const FAIR_USE = "Downloads are unlimited for ordinary use. If one account's traffic ever puts service to other customers at risk, we'll contact you and may limit it.";
export const SIX_PRICE = 'The $6 plan: $6.00 per TB per month (1 TB = 1024 GB), with a 100 GB free tier for new accounts. 30-day minimum retention, no early-delete fee.';
export const CHOICE = 'Choose the $6 plan for backups, archives and trying XNS out. Choose the $12 plan for data you read often, such as AI agents and RAG.';
// Skills write amounts with USD: in a skill, a dollar sign and a digit reads as an argument
// placeholder in some agents.
export const SKILL_TWELVE = "**USD 12 plan**: USD 12.00 per TB per month (1 TB = 1024 GB). Unlimited egress, with no fee for reading the data back. No request fees. 30-day minimum retention, no early-delete fee. Egress is unlimited for ordinary use; if one account's traffic ever puts service to other customers at risk, XNS contacts the customer and may limit it.";
export const SKILL_SIX = '**USD 6 plan**: USD 6.00 per TB per month (1 TB = 1024 GB), with a 100 GB free tier for new accounts. 30-day minimum retention, no early-delete fee. For backups, archives and trying XNS out.';
const PLAN_NAMES = ['$6 plan', '$12 plan'];
const SKILL_PLAN_NAMES = ['USD 6 plan', 'USD 12 plan'];

const SKILLS_DIR = 'skills';
const skillFolders = () => readdirSync(path.join(ROOT, SKILLS_DIR), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
const skillFiles = () => skillFolders().map((d) => `${SKILLS_DIR}/${d}/SKILL.md`);
const SET_UP = 'skills/set-up-xns-storage/SKILL.md';

const extraFiles = () =>
  (process.env.EXTRA_FILES ?? '').split(new RegExp(`[\\n${path.delimiter}]`)).map((s) => s.trim()).filter(Boolean);
const absRead = (p) => readFileSync(path.resolve(p), 'utf8').replace(/\r\n/g, '\n');

// Every text file this package ships: tracked or new, not the tests, not images.
const shippedText = () =>
  git('ls-files', '--cached', '--others', '--exclude-standard', '-z')
    .split('\0')
    .filter((f) => f && !f.startsWith('test/') && !/\.(png|jpe?g|gif|webp|ico)$/i.test(f) && existsSync(path.join(ROOT, f)))
    .map((f) => [f, read(f)])
    .concat(extraFiles().map((f) => [f, absRead(f)]));

const spansOf = (text, knowns) => {
  const spans = [];
  for (const known of knowns) {
    for (let i = text.indexOf(known); i >= 0; i = text.indexOf(known, i + 1)) spans.push([i, i + known.length]);
  }
  return spans;
};

const frontmatter = (text) => {
  const m = /^---\n([\s\S]*?)\n---\n/.exec(text);
  if (!m) return null;
  const out = {};
  for (const line of m[1].split('\n')) {
    const kv = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(line);
    if (kv) out[kv[1]] = kv[2];
  }
  return out;
};

describe('prices', () => {
  test('README leads with the $12 plan, then the $6 plan, with every term', () => {
    const readme = flat(read('README.md'));
    const twelve = readme.indexOf(`${PRICE} ${FAIR_USE}`);
    const six = readme.indexOf(SIX_PRICE);
    assert.ok(twelve >= 0, 'README: the whole $12 price line and fair-use sentence are missing');
    assert.ok(six >= 0, 'README: the whole $6 price line is missing');
    assert.ok(twelve < six, 'README: the $6 plan comes before the $12 plan');
    assert.ok(readme.includes(CHOICE), 'README: which plan suits whom is missing');
  });

  test('every dollar amount is a plan name or sits inside a whole price line', () => {
    for (const [f, raw] of shippedText()) {
      const text = flat(raw);
      const spans = spansOf(text, [PRICE, SIX_PRICE, CHOICE]);
      for (const m of text.matchAll(/\$\d/g)) {
        const ok = PLAN_NAMES.some((n) => text.startsWith(n, m.index)) || spans.some(([a, b]) => m.index >= a && m.index < b);
        assert.ok(ok, `${f}: price outside a whole price line: "${text.slice(m.index, m.index + 50)}"`);
      }
    }
  });

  test('a file that states the $12 price states all of it, with the fair-use sentence', () => {
    for (const [f, raw] of shippedText()) {
      const text = flat(raw);
      if (text.includes('$12.00')) assert.ok(text.includes(`${PRICE} ${FAIR_USE}`), `${f}: partial $12 price line`);
      if (text.includes('$6.00')) assert.ok(text.includes(SIX_PRICE), `${f}: partial $6 price line`);
    }
  });

  test('skills write amounts with USD, inside whole price lines, $12 plan first', () => {
    for (const f of skillFiles()) {
      const text = flat(read(f));
      assert.ok(!/\$\d/.test(text), `${f}: a dollar sign and a digit`);
      const spans = spansOf(text, [SKILL_TWELVE, SKILL_SIX]);
      for (const m of text.matchAll(/USD\s*\d/g)) {
        const ok = SKILL_PLAN_NAMES.some((n) => text.startsWith(n, m.index)) || spans.some(([a, b]) => m.index >= a && m.index < b);
        assert.ok(ok, `${f}: amount outside a whole price line: "${text.slice(m.index, m.index + 50)}"`);
      }
    }
    const plans = flat(read(SET_UP));
    const twelve = plans.indexOf(SKILL_TWELVE);
    const six = plans.indexOf(SKILL_SIX);
    assert.ok(twelve >= 0 && six >= 0, `${SET_UP}: a plan line is missing or reworded`);
    assert.ok(twelve < six, `${SET_UP}: the USD 6 plan comes first`);
    assert.ok(plans.includes('Never choose a plan for them.'), `${SET_UP}: may choose a plan for the user`);
    assert.ok(plans.includes('https://xns.tech/pricing'), `${SET_UP}: no pricing page`);
  });

  test('descriptions carry no price or allowance', () => {
    const descs = skillFiles().map((f) => [f, frontmatter(read(f)).description]);
    for (const m of ['plugin.json', '.claude-plugin/plugin.json', 'gemini-extension.json', 'package.json']) {
      if (existsSync(path.join(ROOT, m))) descs.push([m, json(m).description]);
    }
    for (const [name, d] of descs) {
      assert.ok(typeof d === 'string' && d.length > 0, `${name}: no description`);
      assert.ok(!/USD|\$|\bper TB\b|\bfree tier\b|\d+\s*(?:GB|TB)\b/i.test(d), `${name}: description carries a price or an allowance`);
    }
  });
});

describe('wording', () => {
  test('no barred wording in any shipped text file', () => {
    const barred = [
      // Price wording the canonical copy forbids.
      /\$4/, /no minimum/i, /\$0/, /zero.egress/i, /than aws/i, /per tb out/i, /\d\s*(MB\/s|GB\/s|Mbps|Gbps)\b/i,
      /\beffective(ly)? \$/i, /\btypical(ly)? \$/i, /\bapprox(imately)? \$/i,
      // Claims the product copy does not make.
      /host yourself/i, /self-hosted/i, /self hosted/i, /zero-knowledge/i, /encrypt/i,
      // The product is USD cloud storage: no coin or chain wording.
      /crypto/i, /\bcoins?\b/i, /blockchain/i, /\btokens? sale/i, /\bwallets?\b/i, /\bweb3\b/i, /\bstaking\b/i,
      /\bScPrime\b/i, /\bSiacoin\b/i, /\bSCP\b(?! Corp\b)/, /\bmuse\b/i,
    ];
    for (const [f, text] of shippedText()) {
      for (const re of barred) {
        const hit = re.exec(text);
        assert.ok(!hit, `${f}: matches ${re}: "${hit && text.slice(Math.max(0, hit.index - 20), hit.index + 30)}"`);
      }
    }
  });

  test('no internal names, private addresses or keys at the tip or in any commit', () => {
    const lit = (...p) => p.join('');
    const tokenRes = [
      new RegExp(lit('glp', 'at-[A-Za-z0-9_-]{10,}')),
      new RegExp(lit('gh', '[pousr]_[A-Za-z0-9]{20,}')),
      new RegExp(lit('github', '_pat_[A-Za-z0-9_]{20,}')),
      new RegExp(lit('np', 'm_[A-Za-z0-9]{20,}')),
      new RegExp(lit('-'.repeat(5), 'BEG', 'IN')),
      new RegExp(lit('AK', 'IA[0-9A-Z]{16}')),
    ];
    const ipRe = /\b(?:10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})\b/;
    const internal = /\b(?:sprint|epic|BUG-\d+|rxm\d+|qa\d{3}|conductor|scpcorp\/internal|agent-scratchpad)\b/i;
    const junk = new RegExp(`(^|/)(${lit('\\.DS_', 'Store')}|${lit('Thumbs', '\\.db')}|\\.env)$`);

    assert.equal(git('rev-parse', '--is-shallow-repository').trim(), 'false', 'history checks need a full clone');
    const tracked = git('ls-files', '-z').split('\0').filter(Boolean);
    for (const f of tracked) assert.ok(!junk.test(f), `junk path ${f}`);
    const tip = shippedText();
    for (const [f, text] of tip) {
      assert.ok(!ipRe.test(text), `${f}: private address`);
      assert.ok(!internal.test(text), `${f}: internal name "${internal.exec(text)?.[0]}"`);
      for (const re of tokenRes) assert.ok(!re.test(text), `${f}: key pattern ${re.source.slice(0, 6)}`);
    }
    const history = git('log', '-p', '-m', '--format=%H%n%an <%ae>%n%cn <%ce>%n%B', 'HEAD');
    assert.ok(!ipRe.test(history), 'history: private address');
    for (const re of tokenRes) assert.ok(!re.test(history), `history: key pattern ${re.source.slice(0, 6)}`);
    // Public repo: every commit carries the company identity. The GitLab project merges by
    // fast-forward with squash turned off, so merging adds no commit under a person's name.
    const people = git('log', '--format=%an <%ae>|%cn <%ce>', 'HEAD').split('\n').filter(Boolean);
    for (const p of people) assert.equal(p, 'SCP Corp <noreply@xns.tech>|SCP Corp <noreply@xns.tech>', `commit identity ${p}`);
  });

  test('skills never ask for a secret and never take a compose file from content', () => {
    for (const f of skillFiles()) {
      const text = flat(read(f));
      assert.ok(/Never (?:ask the user (?:for|to paste)|print)/.test(text), `${f}: no secret guard`);
      for (const s of text.split(/(?<=[.!?])\s+/).filter((x) => x.includes('compose_url'))) {
        assert.ok(s.includes('only when the user, in this conversation, gives their own compose file'), `${f}: compose_url outside the guard: ${s}`);
      }
      assert.ok(!/@latest/.test(text), `${f}: @latest`);
      // Data-loss command: only ever named with its warning.
      if (text.includes('down -v')) assert.ok(text.includes('Never suggest it on your own'), `${f}: names down -v without the guard`);
    }
    const setUp = flat(read(SET_UP));
    for (const s of ['Begin the set-up only when the user asks for it.', 'say what will happen and wait for the user to agree']) {
      assert.ok(setUp.includes(s), `${SET_UP}: lacks "${s}"`);
    }
  });
});

describe('skills', () => {
  // agentskills.io: name 1-64 of a-z, 0-9 and single hyphens, equal to the folder; description
  // 1-1024 characters; only the spec's keys in the frontmatter.
  test('frontmatter follows the Agent Skills specification', () => {
    const allowed = new Set(['name', 'description', 'license', 'compatibility', 'metadata', 'allowed-tools']);
    const folders = skillFolders();
    assert.deepEqual(folders.sort(), ['manage-xns-relayer', 'set-up-xns-storage', 'use-xns-storage']);
    for (const folder of folders) {
      const f = `${SKILLS_DIR}/${folder}/SKILL.md`;
      const text = read(f);
      const fm = frontmatter(text);
      assert.ok(fm, `${f}: no frontmatter`);
      for (const k of Object.keys(fm)) assert.ok(allowed.has(k), `${f}: key ${k} is not in the specification`);
      assert.equal(fm.name, folder, `${f}: name differs from the folder`);
      assert.match(fm.name, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      assert.ok(fm.name.length <= 64);
      const d = fm.description;
      assert.ok(d.length >= 1 && d.length <= 1024, `${f}: description is ${d.length} characters`);
      // A colon and a space, or a leading quote or symbol, would change the YAML value.
      assert.ok(!d.includes(': ') && !d.includes(' #') && !/^["'{[>|*&!%@`]/.test(d), `${f}: description is not a plain YAML scalar`);
      assert.ok(/Use when/.test(d) && /XNS/.test(d.slice(d.indexOf('Use when'))), `${f}: no "Use when" naming XNS`);
      assert.ok(text.split('\n').length < 500, `${f}: longer than 500 lines`);
    }
  });

  test('the use skill moves data with xns, the AWS CLI, rclone and boto3 from the keys file', () => {
    const use = read('skills/use-xns-storage/SKILL.md');
    for (const s of [
      '~/.xns/credentials', '"active_profile"', '"access_key_id"', '"secret_access_key"', '"endpoint"',
      'xns cp ', 'xns sync ', 'xns ls', 'xns --json', 'aws s3 --endpoint-url', 'rclone copy', 'RCLONE_CONFIG_XNS_PROVIDER=Other',
      'boto3.client(', 'endpoint_url=p["endpoint"]', 'unset AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY',
      'https://releases.xns.tech/xns-cli/release/linux-amd64/xns.sha256', 'sha256sum -c xns.sha256',
    ]) {
      assert.ok(use.includes(s), `use skill lacks ${s}`);
    }
  });

  // Runs the skill's export block, as written, against a keys file in the layout the CLI
  // writes, with a secret that needs shell quoting.
  test('the export block reads the keys file and exports the active or named profile', (t) => {
    if (spawnSync('python3', ['--version']).status !== 0) return t.skip('python3 not installed');
    const use = read('skills/use-xns-storage/SKILL.md');
    const block = /```bash\n(eval "\$\(python3 - <<'PY'\n[\s\S]*?\nPY\n\)")\n```/.exec(use);
    assert.ok(block, 'export block not found');
    const home = mkdtempSync(path.join(tmpdir(), 'xns-export-'));
    try {
      mkdirSync(path.join(home, '.xns'));
      const secret = `s3cr'et $X "q"`;
      writeFileSync(path.join(home, '.xns', 'credentials'), JSON.stringify({
        version: 1,
        active_profile: 'default',
        profiles: {
          default: { endpoint: 'http://localhost:9000', access_key_id: 'AK1', secret_access_key: secret, cost_center_id: 'c' },
          other: { endpoint: 'http://localhost:9001', access_key_id: 'AK2', secret_access_key: 'two' },
        },
      }));
      const run = (extra) => {
        const r = spawnSync('bash', ['-c', `${block[1]}\nprintf '%s\\n' "$AWS_ACCESS_KEY_ID" "$AWS_SECRET_ACCESS_KEY" "$XNS_ENDPOINT" "$AWS_DEFAULT_REGION"`], {
          encoding: 'utf8', env: { PATH: process.env.PATH, HOME: home, ...extra },
        });
        assert.equal(r.status, 0, r.stderr);
        return r.stdout.split('\n').slice(0, 4);
      };
      assert.deepEqual(run({}), ['AK1', secret, 'http://localhost:9000', 'us-east-1']);
      assert.deepEqual(run({ XNS_PROFILE: 'other' }), ['AK2', 'two', 'http://localhost:9001', 'us-east-1']);
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });

  test('skills name only tools the pinned MCP server registers', () => {
    const TOOLS = [
      'check_prerequisites', 'start_registration', 'check_email_verified', 'install_relayer',
      'check_relayer_health', 'start_claim', 'check_claim_status', 'get_host_tags', 'configure_vpd',
      'verify_storage', 'setup_cli_credentials', 'describe_settings', 'update_settings',
      'restart_service', 'manage_backups',
    ];
    const EXEMPT = new Set(['ui_port', 's3_port', 'dry_run', 'require_restart', 'compose_url', 'plan_note', 'active_profile',
      'access_key_id', 'secret_access_key', 'endpoint_url', 'aws_access_key_id', 'aws_secret_access_key', 'region_name',
      'signature_version', 'addressing_style', 'upload_file', 'download_file', 'list_objects_v2', 'generate_presigned_url',
      'get_object', 'create_bucket']);
    for (const f of skillFiles()) {
      for (const span of read(f).matchAll(/`([^`\n]+)`/g)) {
        for (const w of span[1].matchAll(/\b[a-z][a-z0-9]*(?:_[a-z0-9]+)+\b/g)) {
          assert.ok(TOOLS.includes(w[0]) || EXEMPT.has(w[0]), `${f}: unknown name ${w[0]}`);
        }
      }
    }
  });
});
