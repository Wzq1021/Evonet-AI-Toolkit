# Evonet Skills

**English** | [简体中文](./README.zh-CN.md)

This directory holds three independent Skills. Copy the ones you need into your tool's skills folder:

| Skill | Purpose |
|---|---|
| `evonet-integration-assistant` | Integration: clarify requirements → plan → code → review / troubleshoot (described below) |
| `evonet-docs` | Look up the official docs: search `llms.txt`, read `.md` source (includes a zero-dependency script, `scripts/evonet-docs.js`) |
| `evonet-reconciliation` | Reconciliation: files, matching keys, extra and missing records, amount credited (includes `scripts/reconcile.js`) |

There is no onboarding (account opening) Skill: the public Evonet docs describe no account-opening API or flow. To open an account, contact your account manager (contact@evonetglobal.com).

> **Language:** the Skills are written in English. They reply in the language you use (English or Chinese), and generated plan documents and setup guides follow your language too.

---

# Evonet Integration Assistant (Skill)

Teaches an AI coding assistant to build Evonet payment integrations: clarify requirements → choose a method (Drop-in / LinkPay / Direct API) → plan document → integration code → sandbox verification. Follows the open [Agent Skills](https://agentskills.io/) standard.

## Coverage

| Topic | Content |
|---|---|
| Integration methods | Drop-in, LinkPay, Direct API |
| Business scenarios | One-time payment, saved card, subscription, on-demand charges, one-click payment, zero-amount authorization, 3DS |
| Payment methods | Cards (including Apple Pay / Google Pay), wallets, online banking, convenience stores, bank transfer, BNPL, carrier billing, points |
| Operations | Webhooks, idempotency, capture / refund / cancel, result codes, sandbox testing and acceptance |

## Installation (from the Git repository)

```bash
git clone https://github.com/Wzq1021/Evonet-AI-Toolkit.git evonet-ai
```

### Kiro

Copy the **whole** Skill folder into a project (that project only) or into your user directory (all projects):

```bash
# project level
mkdir -p <your project>/.kiro/skills && cp -r evonet-ai/skills/evonet-integration-assistant <your project>/.kiro/skills/
# user level
mkdir -p ~/.kiro/skills && cp -r evonet-ai/skills/evonet-integration-assistant ~/.kiro/skills/
```

> Copy `references/` and `shared-models/` together with `SKILL.md`. With only `SKILL.md` the Skill loses all of its official facts.

### Other assistants

| Assistant | Folder |
|---|---|
| Claude Code | `.claude/skills/evonet-integration-assistant` |
| Codex | `.codex/skills/evonet-integration-assistant` |
| Cursor | Use the skills / rules folder your Cursor version supports |
| WorkBuddy | `~/.workbuddy/skills/evonet-integration-assistant` |

### Optional: Agent Skills CLI

The repository layout (`skills/<name>/SKILL.md`) follows the [Agent Skills](https://agentskills.io/) convention, so `npx skills add <repo> --skill <name> -a <agent>` should normally work. **We have not run this command**; try it once before relying on it.

### Updating and versions

Each release is tagged `v<version>` (see the repository `CHANGELOG.md` and `version.json`). The Skills check `version.json` once per conversation and mention a newer release. Merchant tips are read from the repository at run time, so they stay current without updating.

To update: `npx --yes skills update`, or run `git pull` and copy the Skills again (or symlink the folder from the repository so updates apply automatically). To install a fixed version: add `#v<version>` to the repository in `npx skills add`, or `git clone --branch v<version>`.

```bash
ln -s "$(pwd)/evonet-ai/skills/evonet-integration-assistant" <your project>/.kiro/skills/evonet-integration-assistant
```

## Layout

```
evonet-integration-assistant/
├── SKILL.md                              # Main flow: Phase 1 clarify → Phase 2 plan document (hard gate) → Phase 3 implement → Phase 4 review
├── shared-models/
│   └── scenario-profile.yaml             # Normalized requirement structure
└── references/
    ├── router.md                         # Method comparison, recommendation logic, combination checks, routing
    ├── variants/                         # Per branch: docs to fetch + flow + fields + guardrails
    │   ├── drop-in.md
    │   ├── linkpay.md
    │   ├── direct-api.md
    │   ├── wallet-pay.md                 # Apple Pay / Google Pay
    │   ├── subscription-card.md          # Card / Apple Pay / Google Pay subscriptions, on-demand charges, one-click payment
    │   └── subscription-wallet.md        # Wallet subscriptions (POST /paymentMethod)
    ├── shared/
    │   ├── implementation-rules.md       # Required for Phase 3: pitfalls, statuses, minimal implementation, tests, MCP verification
    │   ├── authentication.md
    │   ├── webhooks.md
    │   ├── refund-capture-cancel.md      # Refund capability and time limits per payment method
    │   ├── drop-in-frontend.md
    │   ├── payment-methods.md            # Alias / currencies / limits / action flows (from the official docs)
    │   ├── result-codes.md               # 221 official result codes (from the official docs)
    │   ├── test-cards.md
    │   ├── dispute.md
    │   ├── troubleshooting.md
    │   └── code-templates.md
    └── output/
        ├── solution-template.md          # EVONET_INTEGRATION_PLAN.md
        ├── setup-guide-template.md       # SETUP_GUIDE.md
        └── terminal-summary-template.md
```

## Design notes

- **Plan first, not code first**: Phase 2 produces a plan document and stops at a hard gate; no code is written until you approve.
- **Pre-inference**: anything that can be inferred from the conversation is skipped; only real gaps are asked, all in one message.
- **Fetch the docs before coding**: each branch file has a "Fetch docs before writing code" list (append `.md` to any official page for its source). If a page cannot be fetched, the Skill does not guess.
- **Combination checks**: Apple Pay / Google Pay do not support Direct API; cards + Direct API trigger a PCI gate; wallet subscriptions use `POST /paymentMethod`.
- **Mandatory deliverables**: configuration, core code, client utilities, tests, run instructions and `SETUP_GUIDE.md`, with a self-check before handoff.
- **Honest reporting**: verified / not verified / to confirm are kept apart; things the docs do not cover (such as webhook signatures or a dispute API) are reported as "not covered".

The companion MCP is in `mcp/evonet-developer-mcp-server`.

## Using it with the MCP

The Skill understands requirements, chooses a method and produces the plan and code; the MCP makes real calls in the sandbox. Each works alone; together they work best.

## Maintenance

The source of facts for `references/` is https://developer.evonetonline.com (append `.md` to a page for its source; the index is at `/llms.txt`). `payment-methods.md` and `result-codes.md` are generated from the official pages and must be regenerated when the docs change.
