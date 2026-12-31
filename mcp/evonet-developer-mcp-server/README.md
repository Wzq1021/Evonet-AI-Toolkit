# Evonet Developer MCP Server

**English** | [简体中文](./README.zh-CN.md)

An MCP server that connects your AI coding assistant to the Evonet sandbox payment API. From your IDE you can create Drop-in / LinkPay orders, make payments, query, capture, refund, cancel, request wallet-subscription tokens, and look up test cards, payment methods and result codes, with no hand-written curl.

> Tool descriptions and tool output are in English. Your AI assistant answers in your language.

## Status

Built on the **public Evonet REST API** (`KeyID` + `Key-based` authentication). All endpoints and fields come from the official docs at https://developer.evonetonline.com.

- ✅ Implemented: connection check, payment / query / capture / refund / cancel, `/interaction` (Drop-in / LinkPay), wallet subscriptions via `/paymentMethod`, test cards, payment methods (with action flows), 200+ official result codes, status and webhook guide.
- ⏳ Not included: OAuth login, automatic key generation and upload, automated acceptance testing (the official docs publish no such APIs), and dispute handling (the v2.1 docs list a Dispute API, but its contract was not readable when this MCP was built).
- Verification: `npm test` runs against a local Evonet mock through the real MCP stdio protocol and checks headers, request bodies, paths and responses for all tools. **It has not been tested against a real sandbox account** (that needs a test account from your Evonet account manager).

## Prerequisites

- Node.js 18+
- An MCP-capable AI coding assistant (Kiro, Cursor, Claude Code, VS Code Copilot, etc.)
- Evonet sandbox credentials: a `KeyID` and a `SignKey`. Ask your account manager: contact@evonetglobal.com

## Install and build

```bash
cd mcp/evonet-developer-mcp-server
npm install
npm run build
npm test        # optional: local mock smoke test
```

The output is `dist/index.js`.

## Configure your IDE

**Pass credentials through environment variables** so keys never appear in the chat:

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

| IDE | Configuration file |
|---|---|
| Kiro | `.kiro/settings/mcp.json` |
| Cursor | `.cursor/mcp.json` |
| Claude Code | `claude_desktop_config.json` / `.mcp.json` |
| VS Code Copilot | `.vscode/mcp.json` |

**Keys are read from environment variables only.** The MCP has no tool for setting keys in the chat and does not itself write them to disk. However, placing literal values in an IDE's `env` block does put them in that configuration file. Prefer user-level configuration or a launcher / secret manager that injects environment variables; never commit a project-level config containing KeyID or SignKey. Restart the MCP after changing `env`.

### Environment variables

| Variable | Description |
|---|---|
| `EVONET_KEY_ID` / `EVONET_SIGN_KEY` | Credentials |
| `EVONET_ENV` | `UAT` (default) or `PROD` |
| `EVONET_BASE_URL` | Optional API base URL. The two official defaults are used automatically. A different HTTPS address is rejected unless `EVONET_ALLOW_CUSTOM_BASE_URL=true`; set that flag only for an endpoint issued by Evonet. |
| `EVONET_ALLOW_CUSTOM_BASE_URL` | Set to `true` only when using an HTTPS endpoint issued by Evonet; prevents accidentally sending credentials to another host. |
| `EVONET_WEBHOOK_URL` / `EVONET_RETURN_URL` | Default webhook / return URLs |
| `EVONET_TOOLS` or `--tools=` | Enable only the listed tool groups, comma-separated: `config`, `payments`, `interactions`, `subscriptions`, `reference`, `docs`. All by default |
| `EVONET_READ_ONLY` | When `true`, hides every tool that creates or changes transactions |
| `EVONET_ALLOW_PROD_WRITES` | In production, write operations are **refused** by default; set `true` to allow them |
| `EVONET_DEBUG_LOG` | Set to a file path to append one masked log line per outbound call (see "Security"). Off by default |

Enable only the groups you need. For read-only testing, for example: `--tools=reference,interactions` plus `EVONET_READ_ONLY=true`.

## Quick start

1. After configuring the MCP, tell your agent: "Check the Evonet sandbox connection" (calls `check_connection`). The result is `connected: true` with a `SUCCESS` summary when the network and credentials work. A "not found" code such as `C0005` or `B0024` inside that result is expected (the probe asks for an order that does not exist) and is not an error.
2. "Make a 100 HKD sandbox payment with a test card, with 3DS."
3. "Create a 100 HKD Drop-in order and give me the sessionID."

## Tools (19)

### config

| Tool | Description |
|---|---|
| `get_config` | Show the current configuration (KeyID and SignKey masked) |
| `check_connection` | Read-only probe of connectivity and authentication (`GET /interaction/{id}`; creates no transaction) |

### payments (Direct API)

| Tool | Description |
|---|---|
| `create_payment` | `POST /payment`: card / e-wallet / token. Fails early if `allowAuthentication=true` has no `returnURL`; returns a `nextStep` hint |
| `get_payment` | `GET /payment/{merchantTransID}` |
| `capture_payment` | Capture an authorized transaction |
| `refund_payment` | Full or partial refund of a captured transaction |
| `cancel_payment` | Cancel an uncaptured transaction |
| `diagnose_payment` | Troubleshooting (read-only): `kind=payment` queries `GET /payment/{id}`, `kind=interaction` queries `GET /interaction/{id}`; returns a verdict, the evidence and the next step |

### interactions (Drop-in / LinkPay)

| Tool | Description |
|---|---|
| `create_interaction` | `POST /interaction`: returns both `sessionID` and `linkUrl`; subscriptions need `userInfo.reference` + `recurringProcessingModel` |
| `get_interaction` | Query an order; the `paid` field is true only when `S0000` + `Paid` + `captured` all hold |

### subscriptions

| Tool | Description |
|---|---|
| `create_payment_method` | Wallet subscription `POST /paymentMethod` (requests a token only; no charge) |
| `get_payment_method` | Query the token request result |

### reference (offline, no credentials needed)

| Tool | Description |
|---|---|
| `list_test_cards` | Sandbox test cards, 3DS OTP and special-amount triggers |
| `list_payment_methods` | Payment methods, Alias, currencies and limits; filter by market; optionally include action flows |
| `explain_result_code` | Meaning, category and handling advice for an official result code |
| `get_status_guide` | Status machine, success rules, webhook rules |
| `describe_api` | Quick reference: endpoints, headers, the three methods |

### docs (needs access to developer.evonetonline.com, no credentials)

| Tool | Description |
|---|---|
| `docs_search` | Find pages in the official `llms.txt` index by keyword (the index holds titles and summaries only) |
| `docs_read` | Read the Markdown source of one official doc page. Accepts only addresses under `https://developer.evonetonline.com`; other domains, `http` and URLs with credentials are rejected, redirects are not followed, and output over 60,000 characters is truncated |

All `create_*` tools accept an `extra` parameter for fields not listed separately, such as `transInitiator`, `tradeInfo`, `authentication` and `metadata` (it never overrides core fields).

## Known limitations

- The official OpenAPI marks `userInfo` as a required object for `POST /interaction`. If the sandbox reports missing fields (`V0001`), add `userInfo.reference` / `email`.
- The official OpenAPI marks `transInitiator.platform` and others as required for `POST /payment`, although the minimal official example omits them. On `V0001`, add them through `extra.transInitiator`.
- Success is decided by `result.code` (`S0000`), not the HTTP status; `fmtResponse` adds `resultCode` / `success` to every response.
- Non-card payments in the sandbox need the official Payment Simulation Tool.

## Security

- `get_config` masks both KeyID and SignKey.
- Credential-bearing requests use the official sandbox or production address by default. A non-default HTTPS address needs explicit `EVONET_ALLOW_CUSTOM_BASE_URL=true`; redirects are refused so credentials are not forwarded to another host.
- By default the MCP refuses to create or change transactions in production (`EVONET_ALLOW_PROD_WRITES`).
- Card numbers are sensitive data: use sandbox test cards only. Request bodies are not written to disk by default. With `EVONET_DEBUG_LOG=<file>` set, each outbound call is appended to that file (permissions `0600`); card numbers keep only the last four digits; CVV, KeyID, SignKey, authorization headers, Token values and common PII fields (email, phone, address, name and IP) are masked. The file is forced to permissions `0600`, including when it already exists. Turn the log off or delete the file when you finish troubleshooting.

## Versions

Follows Semver. Current version `1.3.0` (part of Evonet AI Toolkit 1.0.0; see the repository `CHANGELOG.md`). 1.2.0 → 1.3.0: `check_connection` returns `connected` / `summary`, official-endpoint guard for credential-bearing requests, redirects refused, KeyID and PII masking, debug-log permissions enforced. Earlier: Credentials are now read from environment variables only, and `configure_evonet` / `clear_config` were removed. 1.1.0 → 1.2.0: added `diagnose_payment`, `docs_search`, `docs_read`, `EVONET_DEBUG_LOG` and the `docs` group. 1.0.0 → 1.1.0: added the missing source files, fixed `create_interaction` to return both sessionID and linkUrl, added the wallet-subscription tools, the 200+ official result codes, tool groups, read-only mode and production protection.

## License

[MIT](../../LICENSE)
