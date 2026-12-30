# Ad-acquired and subscription businesses (including short-drama apps)

Use this reference when the merchant sells through paid advertising (Facebook, Google, TikTok and similar) **and** offers a trial, a subscription, recurring charges or repeated top-ups. Short-drama / micro-drama apps usually fall here when they sell weekly or monthly memberships, auto-renewing coin packs, or discounted first periods.

> The industry itself is not a field in `scenario_profile`. Detect it from the user's description, give the tip below, and bring in the points that match what they asked. Do not assume a short-drama app is a subscription: a pure one-time episode or coin purchase does not need the renewal sections.

## Tip to give the merchant

Include this, translated into the user's language, whenever such a merchant asks an integration, subscription, retry, refund or chargeback question (see `shared/merchant-tips.md` for the rules that apply to every tip). It is a recommendation and never blocks the work:

> Because you acquire customers through ads and charge on a trial or subscription basis, we recommend reading Evonet's *Ad Acquisition and Subscription Chargeback Prevention Guide*: https://developer.evonetonline.com/v2.0.2/docs/ad-subscription-chargeback-prevention-guide . It covers clear charge disclosure, consent records, renewal notices, retry limits and handling chargebacks, which most often cause disputes for this kind of business.

Language: the guide is published **only in Chinese**. For a Chinese-speaking merchant, give the tip in Chinese with the link. For an English-speaking merchant, give the tip in English, say plainly that the official guide is available only in Chinese, and offer to summarize it in English from the page text. Do not claim an English version exists. For English-speaking merchants, point the related general pages to the English set (`/docs/...`) as described in `shared/merchant-tips.md`.

Then continue with the merchant's actual question. Mention a specific rule below only when it is relevant to what they asked.

## Official guide

- **Ad Acquisition and Subscription Chargeback Prevention Guide** (Chinese): `https://developer.evonetonline.com/v2.0.2/docs/ad-subscription-chargeback-prevention-guide.md`

Fetch it only when the merchant wants details or the plan needs a specific rule. The page is published under the `v2.0.2` path. The official index also lists it under the Chinese slug `/docs/广告获客与订阅业务拒付防控指南` (percent-encode it when fetching); the English-slug path `/docs/ad-subscription-chargeback-prevention-guide` returned 404 when this file was written. If the fetch fails, retry once; if it still fails, say so and do not reconstruct the guide from memory. Its own disclaimer applies: it gives general operating and risk advice, is not legal advice, and does not replace card-scheme rules, applicable law, the merchant agreement or Evonet's specific requirements.

Related official pages the guide points to (fetch when the plan touches them; use the English set `/docs/<slug>` for English-speaking merchants and `/v2.0.2/docs/<slug>` for Chinese-speaking ones; the dispute page is Chinese only):

| Topic | Slug |
|---|---|
| Recognizable billing descriptor | `dynamic-billing-descriptor` |
| Card and wallet subscription integration | `subscription-integration-guide` |
| Network Token status and updates | `network-token` |
| Monitoring thresholds and self-check | `evonet-merchant-chargeback-and-fraud-monitoring-guideline` |
| Handling a dispute | `dispute-merchant-operating-instructions` (zh only) |

## Points to raise when relevant (summarized from the official guide)

1. **Transparent charging.** Before payment, show the price, currency, billing period, trial or promotion length, the normal price after it, the next charge date, and how to cancel and get a refund. Advertising, landing page, checkout and the real service must agree. Keep dated snapshots of these pages.
2. **Explicit authorization.** The consumer actively confirms the terms. Store the terms version, confirmation time, IP address, device information and consumer identifier.
3. **Recognizable descriptor and contact.** Use a brand name consumers know, with a matching support domain or phone where allowed, and one consistent support, cancel and refund entry.
4. **Notifications.** Send a message on first success, before a trial or promotion converts, before regular renewals, when price or period changes, on a failed charge that will be retried, and when a cancellation or refund completes. Store content, send time, address and delivery result. The guide's timing figures are suggestions "adjusted to applicable requirements".
5. **Retry policy by failure class.** Decide by `payment.status`, `payment.failureCode` and `payment.failureReason`, never by `result.code` alone. The guide groups outcomes into: limited delayed retry, retry only after a condition changes, stop the current credential or authorization, and configuration/parameter problems. Stop automatic charging on cancellation, an unauthorized-charge complaint, a chargeback alert or a chargeback.
6. **Counting and limits.** Cap attempts per billing cycle and set a recovery deadline. Switching PSP, Gateway Token or Network Token must not reset the count. Do not change the amount, split a payment, or change `recurringProcessingModel` just to raise approval. Its example figures (about three attempts per cycle, a 7–14 day recovery window, one attempt per credential per 24 hours, 72 hours between soft-decline retries) are **not** an Evonet or card-scheme rule; confirm real values with Evonet.
7. **Authentication-required MIT.** When a merchant-initiated charge needs authentication (for example `B0019`), stop repeating it and send the consumer back to complete a new customer-initiated payment or 3DS.
8. **Credential state.** Before retrying, check Gateway Token and Network Token status. Do not use an `expired` or `disabled` Gateway Token, or a `suspended`/`disabled` Network Token. A refreshed card does not override a stop-payment or revoked-authorization result.
9. **Multiple subscriptions.** Limit parallel subscriptions of the same product, do not reactivate long-failed ones in bulk, and show existing subscriptions before adding a new one.
10. **Operations before scale.** Tell Evonet about campaigns, volume jumps, new markets, price or period changes and retry-logic changes beforehand. Track chargeback and fraud ratios and counts, retry recovery, first-renewal success and billing-cycle final collection rate, split by site, channel, market, card network, product and subscription batch.
11. **Chargebacks.** Name an owner and a deadline process, collect evidence in advance, and check whether a refund already happened before refunding a disputed transaction again.

## How this changes the implementation

- Persist the consent record, notification log and each charge attempt (amount, failure code, decision rule, result) so they can be used as evidence.
- Retry logic reads the failure class from configuration, enforces the per-cycle cap across credentials, and stops on cancellation or any dispute signal.
- Subscription cancellation deactivates the Token, stops later charges and sends a confirmation (see `variants/subscription-card.md`).
- Record every unsupported claim as an item to confirm with Evonet; do not present the guide's example numbers as requirements.

## Sources and limits

Only the official guide above is treated as authoritative here. General advice from other websites is not included because it has no Evonet or card-scheme basis. If the merchant supplies a verified external source, cite it separately and label it as third-party.
