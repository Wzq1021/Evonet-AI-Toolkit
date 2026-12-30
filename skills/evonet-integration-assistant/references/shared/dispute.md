# Disputes / chargebacks (Chargeback)

> Sources: the official Dispute: Merchant Operating Instructions and the Evonet Merchant Chargeback and Fraud Monitoring Guideline. Read only when the user confirms that dispute/chargeback capability is needed.
> Original text: `https://developer.evonetonline.com/docs/dispute-merchant-operating-instructions.md`, `https://developer.evonetonline.com/docs/evonet-merchant-chargeback-and-fraud-monitoring-guideline.md`.

## First, to be clear: no readable dispute API contract yet

The v2.1 documentation lists a **Dispute API** entry (`/docs/dispute-api-group`, "Query and handle dispute cases through the API"), but when this file was written its only link pointed to a page that returned 404, so no endpoint, field or request body could be read. The publicly documented way to handle disputes is still the **merchant portal** (Settlement Management › Dispute Transactions list; the exact menu label may differ by language).

Before designing dispute automation, fetch `https://developer.evonetonline.com/docs/dispute-api-group.md` (or the v2.1 中文 version `/v2.1.2/docs/dispute-api-group.md`) and follow its links. If a readable contract exists, use it; if not, treat the API as unavailable.

Therefore:

- **Do not invent** dispute-related callback fields, endpoints, or request bodies.
- When the user wants to "receive chargeback notifications automatically / submit defenses programmatically", and no readable contract exists, put it in the **to-confirm items** of the solution document: ask the Evonet account manager for the Dispute API documentation.
- Until the documentation is obtained, what the code can do is: preserve sufficient **evidence** (order, shipping/logistics, 3DS result, device and IP, customer service communication), and provide internal process reminders.

## Handling flow (portal)

| Your choice | Platform behavior | Funds outcome |
|---|---|---|
| Accept the dispute | Defense status goes straight to "Defense finished" | You bear the deduction for that dispute |
| Submit a defense | Moves to "In defense"; the acquirer defends to the card scheme based on the materials | Depends on the card scheme's ruling |
| Do nothing | Becomes "End" after the deadline | Equivalent to giving up; you bear the deduction |

- **Deadline**: for Visa / Mastercard / JCB / Diners / Discover / American Express the default is "notification day + 7 days, at 00:00:00 (UTC+8) of that day"; it is calculated only once per case and is not extended afterwards; the actual deadline is subject to the Evonet dispute team's assessment. The portal does not show the deadline directly; use "Pending Process Days" in the dispute list to judge.
- **Accepting a dispute cannot be undone**.
- **Defense materials**: Word / PDF / PNG / JPG, at most 5 per submission, each file ≤ 5 MB; prepare according to the dispute **Reason Code** (cardholder denies the transaction → authorization and 3DS records, device and IP; goods not received → delivery signature and shipping records; goods not as described → page screenshots, specifications, return and exchange policy; duplicate charge → proof that these were two separate purchases).
- **Statuses**: Notified → In defense → Document updating / Document updated, continue defensing → Defense finished / End (final states). "Document updating" **does not extend** the deadline.
- Notification channels: email is only one channel; also log in to the portal and filter by status to check (watch out for spam folders and recipient configuration).

## Merchant monitoring metrics (for reference)

Evonet evaluates twice a month by Store ID, calendar month, card scheme, and market (the whole previous month + the 1st-15th of the current month).

| Level | Chargeback + fraud ratio (for reference) |
|---|---|
| Normal | < 0.5% |
| Early Warning | ≈ 0.5%–1%, an improvement plan must be submitted |
| High Risk | > 1%, mandatory controls and an excess chargeback fee |
| Critical Risk | > 2% and ≤ 3% (and a high transaction count) |
| Termination | Significantly above 3% |

Specific measures and thresholds are subject to the latest version of the official guideline (this guideline takes effect on 2026-10-23).

## Engineering practices that help reduce chargebacks

- Enable 3DS and save the 3DS result (liability shift, see the official Liability Shift documentation).
- A Dynamic Billing Descriptor lets cardholders recognize the charge; especially important for subscription scenarios.
- Subscription: clear T&C, notify before renewal, disable the Token immediately after the subscription is cancelled and keep the evidence (`variants/subscription-card.md`).
- Keep an ARN lookup entry point and, when needed, retrieve the ARN following the official Merchant ARN Retrieval Guide.
