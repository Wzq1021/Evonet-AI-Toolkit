# Evonet AI Toolkit

**English** | [简体中文](./README.zh-CN.md)

Let your AI coding assistant build Evonet payment integrations: understand the requirements, choose an integration method, write a plan, generate the code, and verify it with real API calls in the sandbox.

**Website and install guide**: [English](https://wzq1021.github.io/Evonet-AI-Toolkit/en/) | [中文](https://wzq1021.github.io/Evonet-AI-Toolkit/)

## What's inside

| Directory | Description |
|---|---|
| [`skills/evonet-integration-assistant`](./skills/evonet-integration-assistant) | **Integration Skill**: a plan-first workflow (clarify requirements → plan document, wait for approval → implement → review / troubleshoot). Covers Drop-in, LinkPay and Direct API, plus subscriptions, Apple Pay / Google Pay, wallet subscriptions, 3DS, webhooks, capture / refund / cancel. Every branch has a "read the official docs before writing code" list |
| [`skills/evonet-docs`](./skills/evonet-docs) | **Docs Skill**: searches the official `llms.txt` index and reads page Markdown source; only accesses developer.evonetonline.com |
| [`skills/evonet-reconciliation`](./skills/evonet-reconciliation) | **Reconciliation Skill**: the three reconciliation file types, matching keys, handling extra and missing records, and calculating the amount credited. Includes a script that compares your records with the Settlement Detail file |
| [`mcp/evonet-developer-mcp-server`](./mcp/evonet-developer-mcp-server) | **Developer MCP**: 19 tools to create orders, query, capture, refund and cancel in the sandbox, plus transaction diagnosis, official docs lookup and the official result codes |

The Skill does the thinking; the MCP does the verifying. Each works on its own; they work best together.

> **Language:** the Skills and the MCP are written in English. The AI answers in the language you write to it (English or Chinese) and writes generated documents (plan, setup guide) in that language too.

## Quick start

### 1. Install the Skills

```bash
git clone https://github.com/Wzq1021/Evonet-AI-Toolkit.git evonet-ai
mkdir -p .kiro/skills        # for other tools, see skills/README.md
cp -r evonet-ai/skills/evonet-integration-assistant evonet-ai/skills/evonet-docs evonet-ai/skills/evonet-reconciliation .kiro/skills/
```

Copy each folder as a whole (including `references/`). See [skills/README.md](./skills/README.md).

### 2. Build and configure the MCP

```bash
cd evonet-ai/mcp/evonet-developer-mcp-server
npm ci && npm run build
```

Add this to your AI tool's MCP configuration (Kiro: `.kiro/settings/mcp.json`). **Pass credentials through environment variables only. Never paste them into the chat or commit them to a repository.**

```json
{
  "mcpServers": {
    "evonet-developer": {
      "command": "node",
      "args": ["/absolute/path/to/evonet-ai/mcp/evonet-developer-mcp-server/dist/index.js"],
      "env": {
        "EVONET_KEY_ID": "<your KeyID>",
        "EVONET_SIGN_KEY": "<your SignKey>",
        "EVONET_ENV": "UAT"
      }
    }
  }
}
```

For a sandbox account, contact your Evonet account manager (contact@evonetglobal.com).

### 3. Start using it

> I want to integrate Evonet payments for Hong Kong in HKD with cards, using Drop-in and a Node backend, and run a test payment in the sandbox.

The AI confirms the requirements and picks a method, writes `EVONET_INTEGRATION_PLAN.md` and waits for your approval, generates the code, and finally creates an order through the MCP and checks the result.

## Versions and updates

Current release: **v1.0.0** (see [CHANGELOG.md](./CHANGELOG.md); the latest version is always in [version.json](./version.json)).

- **Most tip content updates on its own.** The integration Skill reads its merchant-tips file from this repository at run time, so new tips and links reach merchants without reinstalling. The installed copy is used when the fetch fails.
- **The Skills tell you when to update.** Once per conversation they check `version.json` and mention a newer release with the update command.
- **Update to the latest:** `npx --yes skills update`, or `git pull` and copy the `skills/` folders again (a symlinked folder updates automatically). Rebuild and restart the MCP after updating it (`npm ci && npm run build`).
- **Install a fixed version:** `npx --yes skills add Wzq1021/Evonet-AI-Toolkit#v1.0.0 --project --skill "*" --agent <agent> --yes`, or `git clone --branch v1.0.0 https://github.com/Wzq1021/Evonet-AI-Toolkit.git evonet-ai`.

## Design principles

- **Facts come from the official docs**: endpoints, fields, statuses and result codes are taken from the [Evonet Developer Center](https://developer.evonetonline.com). Where the docs are silent (for example webhook signatures), the Skill says "not covered by the official docs" instead of guessing.
- **Secure MCP defaults**: write operations are refused in production (set `EVONET_ALLOW_PROD_WRITES=true` to allow them); `EVONET_READ_ONLY` hides write tools; `--tools=` enables tools by group; `get_config` masks KeyID and SignKey; credentials never pass through the chat, and the MCP itself does not write them to disk. Do not place literal keys in a committed project config.
- **The server decides success**: fulfil orders based on the webhook or a server-side query, not on a front-end callback.

## Verification status

| Item | How | Result |
|---|---|---|
| All MCP tools | `npm test`: a local Evonet mock plus the real MCP stdio protocol; asserts headers, request bodies, paths, diagnose, the docs domain allowlist, log masking, production protection, read-only mode and tool groups | Passed |
| Reconciliation script | Checked against the official public sample files | Passed (not real merchant data) |
| **Real Evonet sandbox testing** | Needs a test account from your account manager | **Not done** |
| **Installed and used end to end in a real AI tool** | n/a | **Not done** |

## Resources

- Developer Center: https://developer.evonetonline.com
- Merchant Portal: https://hub.evonetonline.com
- Production address, keys and activation: contact your Evonet account manager (contact@evonetglobal.com)

## Contributing

When the official docs and sandbox results disagree, go with the sandbox result and update `skills/…/references/`, stating the fact, the result and the official doc link in the commit message. Never commit real credentials.

## License

[MIT](./LICENSE)
