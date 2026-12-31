# Tips to give merchants

> The always-current copy of this file is `https://raw.githubusercontent.com/Wzq1021/Evonet-AI-Toolkit/main/skills/evonet-integration-assistant/references/shared/merchant-tips.md`; the Skill reads it first and falls back to the installed copy. Edit this file in the repository to update every merchant at once.

When a merchant's question or situation matches a row below, **answer the question first, then add a short tip** pointing to the official Evonet page. Tips are recommendations, not gates.

## Rules

- Give at most two tips per reply, only the ones that clearly match what the merchant asked or described.
- Write the tip in the merchant's language, in one or two sentences: why it matters to them, then the link.
- Do not repeat a tip already given in the same conversation.
- Never block, delay or reshape the answer because of a tip, and do not require the merchant to read anything.
- Use only the official pages listed here. Do not invent best practices, thresholds or fees. When a tip needs details, fetch the page (add `.md` to the URL) rather than quoting from memory. If a fetch fails, give the link and say you could not read it.
- The pages give general guidance, not legal advice, and do not replace card-scheme rules, applicable law or the merchant agreement.

## Documentation versions and link language

The official site has four versions. **Use only v2.1**; it is the current documentation.

| Version | Path | Use |
|---|---|---|
| v2.1 English | `https://developer.evonetonline.com/docs/<slug>` (index `https://developer.evonetonline.com/llms.txt`) | Current. Links for merchants writing in English or any language other than Chinese |
| v2.1 中文 | `https://developer.evonetonline.com/v2.1.2/docs/<slug>` (index `https://developer.evonetonline.com/v2.1.2/llms.txt`) | Current. Links for merchants writing in Chinese |
| v2.0 | `/v2.0/docs/...` | Older version. Do not link or quote it |
| v1.0 | `/v1.0/docs/...` | Legacy (EVO Cloud). Do not link or quote it, unless the merchant says they are on that legacy integration; then point them to the official migration guides |

Decide the language from the merchant's latest message (if it mixes languages, use the one the question is mainly written in). Use the same language for the tip text and the link, and keep it for the rest of the conversation unless the merchant switches. For a language other than English or Chinese, give the English link and say the official documentation is in English and Chinese.

Both v2.1 sets use the same `<slug>`, and every page in the table below exists in both. Checked when this file was written: the English set is in English and the Chinese set is in Chinese, except `/page/what-is-pci-dss`, whose text is English in both. If a Chinese link returns 404, fall back to the English link and say so; do not link an older version instead.

## Tip table

Links below are written as slugs; build the v2.1 link in the merchant's language with the rules above. Table descriptions come from the page titles and summaries in the official index.

| The merchant asks about, or is | Tip | Slug (language availability) |
|---|---|---|
| Ad-driven acquisition (Facebook, Google, TikTok), short-drama or other trial / membership / auto-renewal apps; chargebacks on subscriptions | Charge disclosure, consent records, renewal notices, retry limits and chargeback handling decide whether subscriptions get disputed. Details: `references/industries/ad-subscription.md` | `ad-subscription-chargeback-prevention-guide` |
| Subscriptions, recurring or saved-card charges | How card and wallet subscriptions work across Direct API, Drop-in and LinkPay; compliance for recurring payments | `subscription-integration-guide`, `manging-subscriptions-recurring-payments` |
| Customers not recognizing a charge on their statement | A recognizable billing descriptor reduces "unrecognized transaction" disputes | `dynamic-billing-descriptor` |
| Chargebacks, disputes, fraud rate, monitoring thresholds | How Evonet monitors chargeback and fraud ratios, and how to respond to a dispute | `evonet-merchant-chargeback-and-fraud-monitoring-guideline`, `dispute-merchant-operating-instructions` |
| Who pays for fraud, 3DS, "liability shift" | What liability shift covers for card payments including Apple Pay and Google Pay | `liability-shift` |
| Low approval rate, many declines, wants better conversion | Evonet's approval-rate guide covers digital wallets, AVS and richer 3DS data | `merchant-transaction-approval-rate-optimization-best-practices`, `avsaddress-verification-service` |
| Apple Pay or Google Pay | Both work through Drop-in and LinkPay only, not Direct API; setup steps are on the wallet pages | `apple-pay`, `google-pay` |
| Leaked or suspected-compromised key, account, website or server | Act immediately: contain the incident, rotate credentials, and follow Evonet's incident steps | `what-to-do-if-compromised` |
| Moving subscriptions or saved cards from another provider | Token migration from another PSP | `token-migration-from-other-psp` |
| Deciding between Drop-in, LinkPay and Direct API | Side-by-side comparison with a live demo | `compare` |
| Network Token, card credential updates, expired cards on subscriptions | How to obtain and use Network Tokens | `network-token` |
| Refund rules, partial refunds, time limits | Refund details per payment method | `refund-details` |
| Testing in the sandbox, non-card payments | Test cards and the Payment Simulation Tool | `test-card-number`, `payment-simulation-tool` |
| Duplicate requests, retries after timeouts | API idempotency | `api-idempotency` |
| Rule violations, fees for breaking the merchant agreement or Policies | The non-compliance fee schedule lists what Evonet may charge | `merchant-non-compliance-fee-schedule` |
| Needs the ARN for a transaction | ARN retrieval guide | `merchant-arn-retrieval-guide` |
| New to Evonet: onboarding, portal, user roles | Onboarding training, portal guide and role list | `new-merchant-onboarding-training`, `evonet-portal-user-guide`, `access-rights` |
| Japan market, Japanese regulations, JCA 3DS mandate | Japan-specific regulatory requirements | `japan-regulations` |
| Shop on an e-commerce platform (e.g. Shoplazza) | A plugin may be faster than a custom integration | `ecomm-plugin`, `shoplazza-plugin` |
| Reconciliation, settlement files, matching transactions | How to download reconciliation files and reconcile transactions | `reconciliation-guide`, `transactions-reconciliations` |
| Missed or lost Webhook notifications | The API can resend an event notification or retrieve an event | `/reference/post_event-evoeventid`, `/reference/get_event-evoeventid` (use `/reference/` instead of `/docs/`) |
| PCI-DSS questions | Background page on PCI-DSS | `/page/what-is-pci-dss` (the page text is English in both sets; use `/page/` instead of `/docs/`) |

## Adding a tip

Add a row only when there is an official Evonet page for it. Fetch the page in both v2.1 sets (`/docs/<slug>.md` and `/v2.1.2/docs/<slug>.md`), confirm each returns 200 and is in the expected language, and note any exception in the last column. State what the page covers using its own wording and keep the tip to one sentence. Industry pages that need more than one sentence go in `references/industries/` and are linked from the table.
