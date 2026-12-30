# Tips to give merchants

When a merchant's question or situation matches a row below, **answer the question first, then add a short tip** pointing to the official Evonet page. Tips are recommendations, not gates.

## Rules

- Give at most two tips per reply, only the ones that clearly match what the merchant asked or described.
- Write the tip in the merchant's language, in one or two sentences: why it matters to them, then the link.
- Do not repeat a tip already given in the same conversation.
- Never block, delay or reshape the answer because of a tip, and do not require the merchant to read anything.
- Use only the official pages listed here. Do not invent best practices, thresholds or fees. When a tip needs details, fetch the page (add `.md` to the URL) rather than quoting from memory. If a fetch fails, give the link and say you could not read it.
- The pages give general guidance, not legal advice, and do not replace card-scheme rules, applicable law or the merchant agreement.

## Link language: follow the merchant's language

Decide the language from the merchant's latest message (if it mixes languages, use the one the question is mainly written in). Use the same language for the tip text and for the link, and keep using it for the rest of the conversation unless the merchant switches.

| Merchant writes in | Link form | Index |
|---|---|---|
| English | `https://developer.evonetonline.com/docs/<slug>` | `https://developer.evonetonline.com/llms.txt` |
| Chinese | `https://developer.evonetonline.com/v2.0.2/docs/<slug>` | `https://developer.evonetonline.com/v2.0.2/llms.txt` |
| Any other language | Use the English form and say the official pages are in English and Chinese | |

The unversioned path is the English documentation set and `/v2.0.2/` is the Chinese set; the same `<slug>` works in both. Checked when this file was written: for the pages below, the English version is English (a few pages contain both languages) and the Chinese version is Chinese.

**Pages without an English version** are marked "zh only" in the table. For an English-speaking merchant, still give the Chinese link, say plainly that the official page is available only in Chinese, and offer to summarize it in English from the page text. Do not present the Chinese page as English, and do not claim an English version exists.

**Pages without a Chinese version** are marked "en only"; for a Chinese-speaking merchant give the English link and say so.

## Tip table

Links below are written as slugs; build the link with the rules above. Table descriptions come from the page titles and summaries in the official index.

| The merchant asks about, or is | Tip | Slug (language availability) |
|---|---|---|
| Ad-driven acquisition (Facebook, Google, TikTok), short-drama or other trial / membership / auto-renewal apps; chargebacks on subscriptions | Charge disclosure, consent records, renewal notices, retry limits and chargeback handling decide whether subscriptions get disputed. Details: `references/industries/ad-subscription.md` | `ad-subscription-chargeback-prevention-guide` (zh only; the page exists only under `/v2.0.2/`) |
| Subscriptions, recurring or saved-card charges | How card and wallet subscriptions work across Direct API, Drop-in and LinkPay; compliance for recurring payments | `subscription-integration-guide`, `manging-subscriptions-recurring-payments` (en and zh) |
| Customers not recognizing a charge on their statement | A recognizable billing descriptor reduces "unrecognized transaction" disputes | `dynamic-billing-descriptor` (en and zh) |
| Chargebacks, disputes, fraud rate, monitoring thresholds | How Evonet monitors chargeback and fraud ratios, and how to respond to a dispute | `evonet-merchant-chargeback-and-fraud-monitoring-guideline` (en and zh), `dispute-merchant-operating-instructions` (zh only) |
| Who pays for fraud, 3DS, "liability shift" | What liability shift covers for card payments including Apple Pay and Google Pay | `liability-shift` (en and zh) |
| Low approval rate, many declines, wants better conversion | Evonet's approval-rate guide covers digital wallets, AVS and richer 3DS data | `merchant-transaction-approval-rate-optimization-best-practices`, `avsaddress-verification-service` (en and zh) |
| Apple Pay or Google Pay | Both work through Drop-in and LinkPay only, not Direct API; setup steps are on the wallet pages | `apple-pay`, `google-pay` (en and zh) |
| Leaked or suspected-compromised key, account, website or server | Act immediately: contain the incident, rotate credentials, and follow Evonet's incident steps | `what-to-do-if-compromised` (en and zh) |
| Moving subscriptions or saved cards from another provider | Token migration from another PSP | `token-migration-from-other-psp` (en and zh) |
| Deciding between Drop-in, LinkPay and Direct API | Side-by-side comparison with a live demo | `compare` (en and zh) |
| Network Token, card credential updates, expired cards on subscriptions | How to obtain and use Network Tokens | `network-token` (en and zh) |
| Refund rules, partial refunds, time limits | Refund details per payment method | `refund-details` (en and zh) |
| Testing in the sandbox, non-card payments | Test cards and the Payment Simulation Tool | `test-card-number`, `payment-simulation-tool` (en and zh) |
| Duplicate requests, retries after timeouts | API idempotency | `api-idempotency` (en and zh) |
| Rule violations, fees for breaking the merchant agreement or Policies | The non-compliance fee schedule lists what Evonet may charge | `merchant-non-compliance-fee-schedule` (en and zh) |
| Needs the ARN for a transaction | ARN retrieval guide | `merchant-arn-retrieval-guide` (en and zh) |
| New to Evonet: onboarding, portal, user roles | Onboarding training, portal guide and role list | `new-merchant-onboarding-training`, `evonet-portal-user-guide`, `access-rights` (en and zh) |
| PCI-DSS questions | Background page on PCI-DSS | `/page/what-is-pci-dss` (the page text is English in both sets; use `/page/` instead of `/docs/`) |

## Adding a tip

Add a row only when there is an official Evonet page for it. Fetch the page in both sets (`/docs/<slug>.md` and `/v2.0.2/docs/<slug>.md`), confirm each returns 200 and which language it is in, and record the availability in the last column. State what the page covers using its own wording and keep the tip to one sentence. Industry pages that need more than one sentence go in `references/industries/` and are linked from the table.
