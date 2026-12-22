# LinkPay (hosted checkout / payment link)

Evonet hosts a white-label checkout page where the user selects the payment method, and the merchant never touches sensitive data. The new LinkPay uses `POST /interaction` (for the legacy LinkPay API, see the official Migration Guide).

## Choose this branch when

- `integration_mode: linkpay`
- The merchant wants the fastest go-live and the lowest PCI burden, or needs "collect payment by sending a link" (email/chat/QR code)
- There is no need for deep customization of the checkout page appearance

## Fetch docs before writing code

If a fetch fails, retry once; if it still fails, tell the user and do not guess the API contract from memory.

### Step 1: Integration docs

| Topic | URL |
|---|---|
| LinkPay integration steps | `https://developer.evonetonline.com/docs/linkpay-integration-step.md` |
| LinkPay overview | `https://developer.evonetonline.com/docs/linkpay-overview.md` |
| Legacy migration (if the merchant uses the legacy LinkPay API) | `https://developer.evonetonline.com/docs/linkpay-api-migration-guide.md` |
| Idempotency | `https://developer.evonetonline.com/docs/api-idempotency.md` |

### Step 2: API docs

1. `https://developer.evonetonline.com/reference/post_interaction.md`
2. `https://developer.evonetonline.com/reference/get_interaction-merchantorderid.md`
3. `https://developer.evonetonline.com/reference/post_interaction-webhook.md`
4. `https://developer.evonetonline.com/reference/post_payment-merchanttransid-refund.md`
5. `https://developer.evonetonline.com/reference/get_payment-merchanttransid.md`

## Flow

1. `POST /interaction` (request body is the same as in `variants/drop-in.md`); take `linkUrl`; `sessionID` can be ignored.
2. Redirect the user to `linkUrl`, or send the link to the user; `validTime` controls the validity period (5~43200 minutes, default 60).
3. Receive the result (three channels; **Webhook / query is authoritative**):
   - **Webhook**: include `webhook` in the request; after a successful payment you receive a notification with `eventCode: "LinkPay"`.
   - **returnUrl**: after a successful payment Evonet redirects the user back to `returnUrl?merchantOrderID=…&result=success`. Currently the redirect happens only after a successful payment, so `result` is always `success`; it is a user-side redirect and **must not be used as proof of payment success**.
   - **Active query**: `GET /interaction/{merchantOrderID}`.
4. Same as Drop-in: the `POST /interaction` request body does **not** have `allowAuthentication` / `captureAfterHours`; 3DS and the capture method are determined by the Evonet merchant configuration; write them into the Items to confirm.
5. Success criteria (same as Drop-in): `result.code=="S0000"` and `merchantOrderInfo.status=="Paid"` and `transactionInfo.status=="captured"`.
6. Refund: `POST /payment/{merchantTransID}/refund`. `merchantTransID` is taken from `transactionInfo.merchantTransInfo.merchantTransID` in the query response or from the notification, not `merchantOrderID`; use `GET /payment/{merchantTransID}` to check the refund result.

## Guardrails

- The returnUrl landing page must confirm the order status with the **server side** before showing the result.
- After the order expires the link becomes invalid; recreate the order with a new `merchantOrderID`.
- Retry after a network timeout: reuse the same `Idempotency-Key` and the same request body to avoid creating duplicate orders.
- Subscription: include `userInfo.reference` and `paymentMethod.recurringProcessingModel` when creating the link; **the user must tick the agreement to the terms on the LinkPay page** for a Token to be generated (see `variants/subscription-card.md`).
- Apple Pay / Google Pay: LinkPay needs no additional information from the merchant; it is enabled through Evonet back-office configuration (see `variants/wallet-pay.md`).

## Do not use this branch when

- Need an embedded experience that fits the merchant's own checkout page exactly -> `drop_in`
- Need a fully self-built UI -> `direct_api`
- Wallet subscription -> `variants/subscription-wallet.md`
