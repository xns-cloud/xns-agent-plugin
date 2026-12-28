# XNS Cloud Storage

XNS Storage is cloud storage for AI and agentic systems from xns.tech, and it is S3-compatible. A
small gateway, the XNS Relayer, runs in Docker on the user's machine, serves S3 there, and stores
the data across the XNS network of independent storage hosts. Any S3 tool works with it. Backups and archives run on it too.

This extension adds the XNS Relayer MCP server (`xns-relayer`) and three skills:

- `set-up-xns-storage`: the plans, creating the account, starting and claiming a Relayer, a
  first bucket, and where the data lives.
- `use-xns-storage`: uploading, downloading, listing, syncing and sharing with the `xns`
  command line, the AWS CLI, rclone, boto3 and restic, using the keys in `~/.xns/credentials`.
- `manage-xns-relayer`: settings, restarts, configuration backups, updates and logs.

Load the matching skill before you act on an XNS request.

## Rules

- Answer what the user asked. Begin a set-up only when the user asks for it.
- The user creates the account, verifies the email, confirms the claim and signs in to the
  Relayer dashboard in their own browser. Never ask for or type a password, a card number, a
  sign-in token or a secret key.
- The plan is the user's choice, made on xns.tech. Before anything is started, stopped, replaced
  or deleted on the user's machine, say what will happen and wait for the user to agree.
- The MCP tools set up and manage the Relayer; they do not move files. Move data with the
  commands in `use-xns-storage`.

## Plans

- XNS Flow: $12.00 per TB per month (1 TB = 1024 GB). Unlimited downloads. No request fees. 30-day minimum retention, no early-delete fee.
  Downloads are unlimited for ordinary use. If one account's traffic ever puts service to other customers at risk, we'll contact you and may limit it.
- XNS Hold: $6.00 per TB per month (1 TB = 1024 GB), with a 100 GB free tier for new accounts. Downloads are free up to the amount you store, each month. 30-day minimum retention, no early-delete fee.

Choose XNS Flow for data you read often, such as AI agents and RAG. Choose XNS Hold for backups, archives and trying XNS out.

Current terms: https://xns.tech/pricing

## Requirements

The MCP server needs Node.js 24 or newer (`node --version`). The Relayer needs Docker. Help:
https://xns.tech/troubleshooting
