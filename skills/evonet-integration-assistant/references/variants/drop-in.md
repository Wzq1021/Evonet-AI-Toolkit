# Drop-in (embedded checkout component)

Sensitive data is handled inside Evonet's secure environment, which lowers the merchant's PCI burden; the appearance is customizable. Generate both the frontend and the backend.

## Choose this branch when

- `integration_mode: drop_in`
- The merchant wants to control the checkout page layout but does not want to receive raw card data
- Cards, Apple Pay, Google Pay or local wallets are needed, and one SDK should cover them all

## Fetch docs before writing code

Before generating code, you must first fetch the official source text (append `.md` to any page of the site to get Markdown). **If a fetch fails, retry once; if it still fails, tell the user and do not guess the API contract from memory.**

### Step 1: Integration docs

| Topic | URL |
|---|---|
| Drop-in integration steps | `https://developer.evonetonline.com/docs/drop-in-integration.md` |
| SDK parameter reference | `https://developer.evonetonline.com/docs/sdk.md` |
| SDK event reference | `https://developer.evonetonline.com/docs/sdk-event-reference.md` |
| Card BIN verification (when needed) | `https://developer.evonetonline.com/docs/card-bin-verification.md` |
| Idempotency | `https://developer.evonetonline.com/docs/api-idempotency.md` |
| Result codes | `https://developer.evonetonline.com/docs/result-code.md` |

### Step 2: API docs

1. `https://developer.evonetonline.com/reference/post_interaction.md`
2. `https://developer.evonetonline.com/reference/get_interaction-merchantorderid.md`
3. `https://developer.evonetonline.com/reference/post_interaction-webhook.md`
4. `https://developer.evonetonline.com/reference/post_payment-webhook-in-the-request-1.md`(transaction-level events: Capture/Refund/Cancel)
5. `https://developer.evonetonline.com/reference/post_payment-merchanttransid-refund.md`
6. `https://developer.evonetonline.com/reference/get_payment-merchanttransid.md`

Fetch these only when relevant: capture / cancel (see `shared/refund-capture-cancel.md`), and `post_payment.md` for subscriptions.

## Backend flow

1. `POST /interaction`; see the table below for the request body; take `sessionID` from the response (for the frontend).
2. Return `sessionID` to the frontend; **do not** pass SignKey, KeyID or the whole Evonet response through to the browser as is.
3. Receive the Webhook (`eventCode: "Drop-in"`) -> idempotency check -> verify via query -> update the order status -> return plain-text `SUCCESS`.
4. Use `GET /interaction/{merchantOrderID}` as a fallback; the success criteria are the three conditions (see below).
5. Refund: `POST /payment/{merchantTransID}/refund`, where `merchantTransID` is taken from `transactionInfo.merchantTransInfo.merchantTransID` in the query response or from the notification, and is **not** `merchantOrderID`.

## `POST /interaction` key fields

| Field | Description |
|---|---|
| `merchantOrderInfo.merchantOrderID` | ≤32, alphanumeric, unique; used to match notifications and queries |
| `merchantOrderInfo.merchantOrderTime` | Required, RFC3339 |
| `merchantOrderInfo.isCollectEmail / isCollectPhoneNumber / isCollectBillingAddress / isCollectShippingAddress` | Make the Drop-in frontend collect the corresponding information; when the switch is true, the matching `userInfo` values passed in are ignored |
| `transAmount.currency / value` | Currency + amount string (major unit) |
| `validTime` | Order validity period 5~43200 minutes, default 60 |
| `returnUrl` / `webhook` | Redirect-back URL and asynchronous notification; `webhook` must be a public HTTPS URL reachable by Evonet |
| `userInfo` | The official OpenAPI marks it as a **required object**, and `reference` and `email` inside it are also marked required (the examples in the official integration steps may not include them). For subscription / saved card, `reference` must be a real user identifier; on `V0001`, fill in the fields named in the error message |
| `paymentMethod.recurringProcessingModel` | OpenAPI enum: `Subscription` / `Unscheduled` (`userInfo.reference` must also be present); there is **no** `COF` |
| `allowAvsCheck`, `tradeInfo` | Optional; AVS and industry-specific additional information, see the official docs |

Response: `result`, `sessionID`, `linkUrl` (ignored by Drop-in), `merchantOrderInfo.status` (`Pending`), `expiryTime`.

**Note:** This request body does **not** have `allowAuthentication` or `captureAfterHours`. 3DS and capture (automatic/manual) for Drop-in are determined by the Evonet merchant configuration, not something you can set in the request; `captured` in the success criteria indicates that the normal configuration is automatic capture. Write "3DS policy and capture method" into the **Items to confirm** of the plan document, and verify it with the account manager.

## Frontend

Read `shared/drop-in-frontend.md` (SDK loading, initialization, the four main events, optional Card BIN verification, test page template). Key points:

- Load `https://cdn.jsdelivr.net/npm/cil-dropin-components@<PINNED_VERSION>/dist/index.min.js` after replacing `<PINNED_VERSION>` with an approved fixed version; self-host a fallback copy in production. Check the deployed CSP permits the required script, connection and frame origins.
- `new DropInSDK({ id, type:'payment', sessionID, locale, mode, environment, … })`; `environment`: `UAT` for the sandbox; in production use `HKG_prod` / `BKK_prod` / `TYO_prod` according to the account's region.
- Callbacks only update the UI; **payment success is determined by the server side**.

## Success criteria

```json
"result.code": "S0000",
"merchantOrderInfo.status": "Paid",
"transactionInfo.status": "captured"
```

Only when all three conditions are met is the order considered paid. Official enum values of `merchantOrderInfo.status`: `Pending` / `Paid` / `Closed` / `Refunded` / `Partial Refunded` / `Cancelled` / `Tokenized`(subscription Token generated). The order status is used only for display and reconciliation; whether to ship is still decided by the three conditions.

## Guardrails

- The `payment_completed` callback **does not mean** the order is paid; the server side must confirm again. Do not treat `payment_cancelled` as a failure either; check the backend as well.
- After the order expires (`validTime`), `sessionID` becomes invalid and the order must be created again (with a new `merchantOrderID`).
- Retry after a network timeout: reuse the same `Idempotency-Key` and the same request body.
- The official docs provide no Webhook signature: add a source IP allowlist + verification by query (see `shared/webhooks.md`).
- Apple Pay / Google Pay require additional domain/merchant registration, see `variants/wallet-pay.md`.
- Subscription / saved card: read `variants/subscription-card.md`; the T&C can be embedded with the SDK `uiOption.TnC`.

## Do not use this branch when

- Want an Evonet-hosted full page and the fastest go-live -> `linkpay`
- Want a fully self-built UI and a pure server-side flow (and have SAQ-D) -> `direct_api`
- Wallet subscription (GCash, DANA, TrueMoney...) -> `variants/subscription-wallet.md`
