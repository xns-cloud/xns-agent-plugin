# XNS Cloud Storage for AI agents

Cloud storage for AI and agentic systems from [xns.tech](https://xns.tech). It is S3-compatible,
and your AI coding agent sets it up and uses it. On XNS Flow, every read is free. Backups and
archives run on XNS too. This package gives Gemini CLI, Codex, GitHub Copilot, Kiro, Cursor,
Cline, Grok Build, Mistral Vibe, Claude Code and any agent that reads [Agent
Skills](https://agentskills.io) two things:

- **The XNS Relayer MCP server** ([`@xns-cloud/relayer-mcp@0.17.0`](https://github.com/xns-cloud/relayer-mcp)).
  It checks the machine, starts the XNS Relayer (the small gateway that serves S3 on your
  machine) in Docker, takes you through creating the account and claiming the Relayer in your
  own browser, checks that a bucket works, makes S3 keys for the `xns` command line, and manages
  the Relayer's settings, restarts and configuration backups.
- **Three skills**:
  - `set-up-xns-storage`: the plans, the set-up from an empty machine to a first bucket, and
    the same steps as plain commands when the MCP server is not loaded.
  - `use-xns-storage`: upload, download, list, sync and share with the `xns` command line, the
    AWS CLI, rclone, boto3 and restic, all reading the keys in `~/.xns/credentials`.
  - `manage-xns-relayer`: settings, restarts, backups, updates and logs.

Then ask your agent: "Set up XNS Storage on this machine."

## Requirements

- **Node.js 24 or newer** for the MCP server (`node --version`).
- **Docker** for the Relayer: Docker Desktop on Windows or macOS, Docker Engine with the compose
  plugin on Linux.
- A machine that stays up, with ports 8888, 9000 and 9443 free (others can be chosen), at least
  10 GB of free disk and 4 GB of RAM.

## Install

### Gemini CLI

```bash
gemini extensions install https://github.com/xns-cloud/xns-agent-plugin
```

The extension loads the MCP server, the three skills and `GEMINI.md`.

### Codex

```bash
codex plugin marketplace add xns-cloud/xns-agent-plugin
```

Then open `/plugins` in Codex and install **XNS Cloud Storage**.

### GitHub Copilot CLI

```bash
copilot plugin marketplace add xns-cloud/xns-agent-plugin
copilot plugin install xns-cloud-storage@xns-agent-plugin
```

### VS Code (Copilot agent mode)

Add the server to `.vscode/mcp.json` in your workspace, or to your user MCP configuration:

```json
{
  "servers": {
    "xns-relayer": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "@xns-cloud/relayer-mcp@0.17.0"]
    }
  }
}
```

Add the skills with `npx skills add xns-cloud/xns-agent-plugin -a github-copilot`.

### Cursor

Add the server to `~/.cursor/mcp.json` (all projects) or `.cursor/mcp.json` (one project):

```json
{
  "mcpServers": {
    "xns-relayer": {
      "command": "npx",
      "args": ["-y", "@xns-cloud/relayer-mcp@0.17.0"]
    }
  }
}
```

Add the skills with `npx skills add xns-cloud/xns-agent-plugin -a cursor`.

### Cline

Ask Cline: "Install the MCP server from https://github.com/xns-cloud/xns-agent-plugin". Cline
follows [`llms-install.md`](llms-install.md), which checks Node.js and Docker and adds the
server to `cline_mcp_settings.json`.

### Kiro

In Kiro, open the Powers panel, choose to add a power from GitHub, and give
`https://github.com/xns-cloud/xns-agent-plugin`. Kiro reads `plugin.json`, `mcp.json` and the
skills.

### Grok Build

```bash
grok plugin install xns-cloud/xns-agent-plugin --trust
```

### Mistral Vibe

```bash
git clone https://github.com/xns-cloud/xns-agent-plugin ~/.vibe/plugins/xns-cloud-storage
```

Then run `/reload-plugins` in Vibe.

### Claude Code

```text
/plugin marketplace add xns-cloud/xns-agent-plugin
/plugin install xns-cloud-storage@xns-agent-plugin
```

### Any agent that reads Agent Skills

```bash
npx skills add xns-cloud/xns-agent-plugin
```

This adds the skills only. Add the MCP server with the `npx -y @xns-cloud/relayer-mcp@0.17.0`
entry above in your agent's MCP settings, or use the plain commands the skills give.

## Plans

XNS Flow: $12.00 per TB per month (1 TB = 1024 GB). Unlimited downloads. No request fees. 30-day minimum retention, no early-delete fee.
Downloads are unlimited for ordinary use. If one account's traffic ever puts service to other customers at risk, we'll contact you and may limit it.

XNS Hold: $6.00 per TB per month (1 TB = 1024 GB), with a 100 GB free tier for new accounts. Downloads are free up to the amount you store, each month. 30-day minimum retention, no early-delete fee.

Choose XNS Flow for data you read often, such as AI agents and RAG. Choose XNS Hold for backups, archives and trying XNS out.

You choose the plan on xns.tech; the agent never chooses it for you. Current terms:
[xns.tech/pricing](https://xns.tech/pricing). More on storage for agents:
[xns.tech/ai-agent-storage](https://xns.tech/ai-agent-storage).

## What the MCP server runs, sends and fetches

- **Runs** with `npx -y @xns-cloud/relayer-mcp@0.17.0`, which downloads that exact version from
  the npm registry.
- **Starts Docker containers** on your machine when you ask your agent to install the Relayer.
  It writes `docker-compose.yml` and `.env` to the install directory and pulls the Relayer and
  its monitoring images from `releases.xns.tech`, plus `prom/node-exporter` from Docker Hub.
- **Contacts** `auth.xns.tech` for sign-in (in your browser, with PKCE), `console.xns.tech` to
  claim your Relayer, `releases.xns.tech` for the compose bundle and images, and Docker Hub.
  Reading or changing your Relayer's settings goes to the Relayer itself.
- **Sends your sign-in token only to your Relayer**, at `http://localhost:8888` by default.
- **Writes** `~/.xns/credentials` only when `setup_cli_credentials` runs: it creates an S3 key
  pair named `xns-cli` on your Relayer and adds it as a profile, never replacing a profile that
  already holds keys.
- **Does not** collect telemetry, analytics or crash reports. Sign-in tokens stay in memory and
  are discarded when the server exits. Your stored objects never pass through the server.

The skills never ask you for a password, a card number, a sign-in token or a secret key: you
create the account, verify the email, confirm the claim and sign in to the Relayer dashboard
in your own browser.

## Files

| File | Read by |
|---|---|
| `plugin.json`, `mcp.json` | Agent Plugins clients: Codex and ChatGPT, GitHub Copilot, Kiro, Mistral Vibe |
| `gemini-extension.json`, `GEMINI.md` | Gemini CLI |
| `.agents/plugins/marketplace.json` | Codex marketplace |
| `.claude-plugin/`, `.mcp.json` | Claude Code, Grok Build, Copilot CLI marketplace |
| `skills/*/SKILL.md` | every agent above, and `npx skills add` |
| `llms-install.md` | Cline |

`npm test` checks every manifest against its published schema, the skills against the Agent
Skills specification, and that every file pins the same server version.

## Privacy, security and support

- Privacy policy: https://xns.tech/privacy-policy
- Terms of service: https://xns.tech/tos
- Security reports: support@xns.tech
- Help: https://xns.tech/troubleshooting and https://xns.tech/setup-guide

## License

[Apache-2.0](LICENSE)
