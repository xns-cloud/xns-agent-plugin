# Installing the XNS Relayer MCP server

These steps are for an AI agent, such as Cline, that installs the XNS Relayer MCP server for a
user. The server sets up and manages an XNS Relayer, the gateway of XNS Storage,
S3-compatible cloud storage for AI and agentic systems from xns.tech. It needs no API key and no
environment variables at install time.

## 1. Check Node.js 24 or newer

```bash
node --version
```

The output must be `v24` or higher. If it is lower, or `node` is missing, stop and ask the user
to install Node.js 24 or newer from https://nodejs.org/en/download (or with their version
manager, for example `nvm install 24`). The server stops at start on older Node.js.

## 2. Check Docker

```bash
docker --version
docker compose version
```

Both print a version when Docker is ready. Docker runs the Relayer itself, not the MCP server,
so the server installs without it; tell the user that setting up a Relayer needs Docker Desktop
(Windows, macOS) or Docker Engine with the compose plugin (Linux,
https://docs.docker.com/engine/install/).

## 3. Add the server

Add this entry to the MCP settings file (for Cline, `cline_mcp_settings.json`), keeping the
entries already there:

```json
{
  "mcpServers": {
    "xns-relayer": {
      "command": "npx",
      "args": ["-y", "@xns-cloud/relayer-mcp@0.17.0"],
      "disabled": false,
      "autoApprove": []
    }
  }
}
```

The version is pinned so the server does not change under the user. Leave `autoApprove` empty:
several tools start, restart or change things on the user's machine, and the user approves each
call.

## 4. Check it

Run the `check_prerequisites` tool. It reports on Docker, free ports, disk, memory and Node.js,
and names the fix for each failed check.

## 5. Hand over to the user

The user does four things in their own browser, and the agent never asks for or types them: create the
XNS account (https://xns.tech/signup), click the email verification link, confirm the claim of
their Relayer, and sign in to the Relayer dashboard. Passwords, card numbers and sign-in tokens
stay with the user.

Once the Relayer is claimed, the `setup_cli_credentials` tool makes an S3 key pair and writes it
to `~/.xns/credentials`, readable by the user only. The `xns` command line reads the keys from
there; the `use-xns-storage` skill in this repository shows how to hand the same keys to the AWS
CLI, rclone and boto3. The user never pastes a secret key into the chat.

## Plans

- XNS Flow: $12.00 per TB per month (1 TB = 1024 GB). Unlimited downloads. No request fees. 30-day minimum retention, no early-delete fee.
  Downloads are unlimited for ordinary use. If one account's traffic ever puts service to other customers at risk, we'll contact you and may limit it.
- XNS Hold: $6.00 per TB per month (1 TB = 1024 GB), with a 100 GB free tier for new accounts. Downloads are free up to the amount you store, each month. 30-day minimum retention, no early-delete fee.

The user chooses the plan on xns.tech. Current terms: https://xns.tech/pricing

## Help

- Server tools and fixes: https://github.com/xns-cloud/relayer-mcp
- Set-up guide: https://xns.tech/setup-guide
- Troubleshooting: https://xns.tech/troubleshooting
- Privacy: https://xns.tech/privacy-policy
