# Changelog

All notable changes to the Evonet AI Toolkit. The toolkit uses [Semantic Versioning](https://semver.org/): each release is tagged `v<version>` in this repository, and `version.json` always shows the latest release.

- Install a specific version: `npx --yes skills add Wzq1021/Evonet-AI-Toolkit#v1.0.0 --project --skill "*" --agent <agent> --yes`, or `git clone --branch v1.0.0 https://github.com/Wzq1021/Evonet-AI-Toolkit.git`.
- Update to the latest: `npx --yes skills update`, or `git pull` and copy the `skills/` folders again.

## [1.0.0] - 2026-12-31

First versioned release. It includes every change made before this date.

### Skills
- `evonet-integration-assistant`: plan-first integration for Drop-in, LinkPay, Direct API, wallets and subscriptions; works with the MCP for sandbox checks.
- Existing payment systems: Evonet is added as an adapter inside the merchant's current architecture, with ID and status mapping, exact money conversion and a no-automatic-failover rule for unresolved payments.
- Merchant tips: answers end with up to two short tips linking the official v2.1 documentation in the merchant's language (English `/docs/`, Chinese `/v2.1.2/docs/`).
- Ad-driven and subscription businesses (including short-drama apps): a tip pointing to the official chargeback-prevention guide.
- Fast-changing tip content is read from this repository at run time, so merchants get updates without reinstalling; the installed copy is the fallback.
- Version check: the Skills tell the user once per conversation when a newer release exists.
- `evonet-docs` and `evonet-reconciliation` Skills.

### MCP server 1.3.0
- `check_connection` returns a plain `connected` / `summary` result; expected "not found" probe codes (`C0005`, `B0024`) count as success.
- Credential-bearing requests go only to the official endpoints unless `EVONET_ALLOW_CUSTOM_BASE_URL=true`; redirects are refused.
- `get_config` masks KeyID as well as SignKey; the debug log masks PII and forces `0600` permissions.
