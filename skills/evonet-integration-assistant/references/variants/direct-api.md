# Direct API (direct integration)

The merchant builds its own UI, and the whole flow uses `POST /payment`. **The merchant bears PCI-DSS (SAQ-D).**

## Choose this branch when

- `integration_mode: direct_api`
- The merchant wants full control of the UI and the flow (including pure server-side charges)
- The merchant already holds PCI-DSS qualification, or collects payment through local wallets/online banking/convenience stores or other methods that **do not involve raw card data**

## PCI-DSS gate (must be passed first for card payments)

When the mode is `direct_api` and the payment methods include cards, **you must ask the user first** (the PCI gate in SKILL.md Phase 1): certified / not certified and unwilling to take it on / planning to certify and wanting to develop in the sandbox first. Sandbox development is not restricted; certification is required to ramp up in production. Not certified and unwilling to take it on -> recommend `drop_in` or `linkpay`, **without rewriting automatically**.

## Fetch docs before writing code

If a fetch fails, retry once; if it still fails, tell the user and do not guess the API contract from memory.

### Step 1: Integration docs

| Topic | URL |
|---|---|
| Direct API integration steps | `https://developer.evonetonline.com/docs/direct-api-integration.md` |
| paymentMethod.type values and structure | `https://developer.evonetonline.com/docs/paymentmethodtype-values.md` |
| paymentMethod and action flow | `https://developer.evonetonline.com/docs/paymentmethod-action-flow.md` |
| Request/action tips for each payment method | `https://developer.evonetonline.com/docs/easy-integration-tips.md` |
| International card 3DS authentication and authorization servers | `https://developer.evonetonline.com/docs/international-card-3ds-authentication-authorization-servers.md` |
| Idempotency | `https://developer.evonetonline.com/docs/api-idempotency.md` |
| Result codes | `https://developer.evonetonline.com/docs/result-code.md` |

Then fetch the matching regional page for the selected payment method, for example WeChat Pay: `https://developer.evonetonline.com/docs/wechat-pay.md`; for per-country examples see the official Payment Methods -> Payment Flow Example (`japan.md`, `south-korea.md`, `malaysia.md`, `indonesia.md`, `philippine.md`, `china.md`, `global.md`, all under `https://developer.evonetonline.com/docs/`).

### Step 2: API docs

1. `https://developer.evonetonline.com/reference/post_payment.md`(large file; read the `paymentMethod.*` branches you need)
2. `https://developer.evonetonline.com/reference/get_payment-merchanttransid.md`
3. `https://developer.evonetonline.com/reference/post_payment-webhook-in-the-request-1.md`
4. `https://developer.evonetonline.com/reference/post_payment-merchanttransid-capture.md`
5. `https://developer.evonetonline.com/reference/post_payment-merchanttransid-refund.md`
6. `https://developer.evonetonline.com/reference/post_payment-merchanttransid-cancel.md`

## Flow

1. The checkout page shows the payment methods; after the user enters the details, submit them to **your backend** (card data stays on the server side only and is never written to logs/database).
2. The backend calls `POST /payment` (for authentication headers see `shared/authentication.md`).
3. Handle the response: check `result.code` first, then `payment.status`, then `action`.
4. Receive the Webhook (final status) -> idempotency check -> return plain-text `SUCCESS`.
5. If the Webhook has not arrived: use `GET /payment/{merchantTransID}` as a fallback.
6. If `authorized` and `captureAfterHours:"0"` was not set: call Capture; for refund/cancel see `shared/refund-capture-cancel.md`.

## Request skeleton (card)

```json
{
  "merchantTransInfo": { "merchantTransID": "<≤32 unique>", "merchantTransTime": "<ISO8601>" },
  "transAmount": { "currency": "HKD", "value": "100" },
  "paymentMethod": { "type": "card", "card": { "cardInfo": { "cardNumber": "<sandbox test card>", "expiryDate": "1231", "holderName": "Test User" } } },
  "captureAfterHours": "0",
  "allowAuthentication": true,
  "returnURL": "https://merchant.example/pay/return",
  "webhook": "https://merchant.example/api/evonet/webhook"
}
```

| Field | Description |
|---|---|
| `merchantTransInfo.merchantTransID` | String(32), unique within the same Store; used for both query and refund. A duplicate returns `C0009` / `C0010` |
| `paymentMethod.type` | `card` / `e-wallet` / `token` / `onlineBanking` / `bankTransfer` / `cash` / `buyNowPayLater` / `carrierBilling` / `points` / `prepaidCard`, and the structure must match the type |
| `captureAfterHours` | `"0"` captures immediately; if omitted, a manual Capture is required after authorized |
| `allowAuthentication` | Whether to use 3DS, `true` recommended; when `true`, `returnURL` is required |
| `transInitiator.platform` / `userCreateIP` | The official OpenAPI **marks them as required** (the official minimal example does not include them). `platform`: WEB / WAP / APP / MINI / INWALLET, etc.; `userCreateIP`: the user's terminal IP |
| `userInfo.email` | The official OpenAPI marks it as required |
| `userInfo.reference` | Required for subscription / saved card |
| `encryptedCardInfo` | Encrypted card information field (≤2048 characters); for the encryption method see the official API Explorer |

Wallet example: `"paymentMethod": {"type":"e-wallet","e-wallet":{"paymentBrand":"Merpay"}}` + `"transInitiator":{"platform":"WEB","userCreateIP":"<IP>"}`. For aliases see `shared/payment-methods.md`.

## Handling the response

```
result.code == "S0000" ?
├─ No -> Failure: show result.message; handle by result.category (shared/result-codes.md)
└─ Yes -> check payment.status
    ├─ authorized / captured / verified / identified -> success state
    └─ verify_pending / auth_pending / identify_pending -> in progress: guide the user by action.type
```

| action.type | Handling |
|---|---|
| `threeDSRedirect` | Redirect to `action.threeDSData.url` (3DS) |
| `redirectUser` | Redirect to `action.redirectData.url` (wallet/online banking/some 3DS) |
| `redirectInIframe` | Open `redirectData.url` in an iframe |
| `presentQRCode` | Generate a QR code from `action.qrData.qrCode`, or show `qrDownloadURL` |
| `invokeWallet` | Use `action.walletData.paymentString` to invoke the wallet App / SDK |
| `presentEcontext` | Show the payment code/account etc. in `action.econtext` (convenience store, bank transfer) |

**Do not hard-code the action per payment method**: 3DS for international cards may return `redirectUser` or `threeDSRedirect` (especially for Japanese entities); the meaning is the same, namely redirecting to the given URL. Always branch on `action.type` in the response.

## 3DS

- Request `allowAuthentication: true`; after the user finishes, they are redirected back to `returnURL`.
- `authentication.preference`: `required` (no authorization if authentication fails) / `preferred` (authorization may continue even if authentication fails; you may receive `authorized` or `declined`).
- Sandbox OTP: `123456`. For the announcement on Japan JCA mandatory 3DS, see the official Changelog.

## Guardrails

- Card number and CVV must not be logged or stored; use only sandbox test cards during integration testing (`shared/test-cards.md`).
- Duplicate `merchantTransID` -> `C0009` / `C0010`; when retrying after a timeout, reuse the same `Idempotency-Key` and the same request body.
- `payment.status` of the same `merchantTransID` changes: the Webhook is sent only for the final state; in-progress states must be obtained by query.
- The cumulative refund must not exceed the captured amount (`B0013`) and is subject to the refund time limit (`B0018`; for the limit of each payment method see `shared/refund-capture-cancel.md`).

## Do not use this branch when

- No PCI qualification but needs to accept cards -> `drop_in` / `linkpay`
- Needs Apple Pay / Google Pay -> not supported, switch to `drop_in` / `linkpay`
- Wallet subscription Token request -> `variants/subscription-wallet.md` (`POST /paymentMethod`)
