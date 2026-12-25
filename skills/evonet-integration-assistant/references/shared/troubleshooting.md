# Troubleshooting guide (by symptom)

> Read `shared/result-codes.md` first to look up the code; this file is organized by **symptom** and gives the investigation order. Principle: **query before retrying**. Do not guess the cause before you have read the real response (`result.code` / `result.message` / `result.category`).

## General first steps

1. Get the full response: `result.code`, `result.message`, `result.category`, `payment.status`, `payment.failureCode` / `failureReason`.
2. Use `explain_result_code` (MCP) or `shared/result-codes.md` to look up the official meaning and recommendation.
3. Use `result.category` to determine the broad class:

| category | Meaning | Action |
|---|---|---|
| M | Merchant configuration problem | Contact the account manager to check the merchant/Store/currency/payment method configuration; retrying in code will not help |
| N | Illegal integration | Fix the request (fields, format, duplicate ID, status not allowed), then resend |
| E | API status and processing error | **Query the transaction's current status first**, then decide whether to retry or handle manually |
| S | Soft Decline | Guide the user to retry, change card, or change payment method |
| H | Hard Decline | Do not retry the same card |
| R | Risk declined | Rejected by risk control; do not bypass it, contact the account manager |

## Symptom → investigation

### 1. Authentication failure / all requests error

| Symptom | What to check |
|---|---|
| `V0010` Signature error or authentication-type errors | Whether `Authorization` is the **SignKey** (not the KeyID); whether `KeyID` pairs with the SignKey; whether `SignType` is `Key-based`; whether a sandbox key is used in production or vice versa; whether the Base URL matches the environment |
| `V0003` Invalid API version | Official hint: check the API version in the request path; whether the address of an older API version was used by mistake (see the official Migration Guide) |
| `V0005` Request body is not a valid JSON | `Content-Type: application/json`; whether a double-serialized string was sent |
| `V0006` HTTP method not supported | GET/POST used wrongly |
| `check_connection` shows `C0005` or `B0024` (order not found) | **Normal**: the probe asks for an order that does not exist. If `connected` is `true`, connectivity and authentication are fine; tell the user it succeeded |
| No response at all (timeout/connection failure) | Network and Base URL; the `DateTime` format must include a time zone; do not retry with a different `Idempotency-Key` (see §5) |

### 2. Field validation (V / N categories)

- `V0001` missing field / `V0007` conditionally required field missing / `V0002` invalid value / `V0000` format error: check the field's M/O and condition notes in the official API docs.
- **Field length is calculated in UTF-8 bytes** (CJK characters are 3–4 bytes); do not count by characters.
- When the official OpenAPI and the official examples differ (such as `transInitiator.platform`, `userInfo`), complete the request according to the field name in the returned `V0001`.
- `C0010` / `C0009` duplicate `merchantTransID`: use a new ID for every **new** transaction; to retry the same one, reuse the `Idempotency-Key`, not the ID in a new request.

### 3. Payment did not succeed / wrong status

| Symptom | What to check |
|---|---|
| `result.code=S0000` but no payment | `S0000` only means the call succeeded; look at `payment.status`: for `verify_pending` / `auth_pending`, guide the user per `action` |
| Stuck at `verify_pending` | 3DS was not completed; whether the user was sent to `threeDSData.url` / `redirectData.url`; whether `returnURL` is reachable |
| `authorized` does not become `captured` | `captureAfterHours:"0"` was not set and Capture was not called |
| Drop-in `payment_completed` fired but the order did not change | The frontend callback is unreliable: check whether the Webhook arrived and the three conditions of `GET /interaction` |
| LinkPay user was redirected back but no payment was recorded | `result=success` in `returnUrl` is only a client-side redirect; **rely on the Webhook / query** |
| `B0012` status does not allow this operation | `GET` the current status before operating (e.g. refunding an uncaptured transaction, cancelling an already captured one) |
| `B0006` / `B0007` / `B0046` unsupported brand/currency/payment method | Not enabled in the merchant configuration; add to the to-confirm items and contact the account manager |

### 4. Webhook not received / received repeatedly

| Symptom | What to check |
|---|---|
| Not received at all | The URL must be a **public HTTPS** address reachable by Evonet; whether the firewall allows the outbound IPs (official FAQ: 8.212.28.186, disaster recovery 18.140.151.69; the latest official documentation prevails); whether `webhook` was actually passed in the request |
| Repeated re-pushes | The response must be **plain text `SUCCESS`** with HTTP 200; do not return JSON; on a business exception return non-200 so that it is re-pushed |
| Duplicate notification causes duplicate shipment | Use `eventCode + transaction/order ID + status` as the idempotency key; deduplicate before processing |
| Notification is late | Fall back to `GET /payment/{id}` or `GET /interaction/{id}`; the query result is not necessarily the final state, so check `status` |
| Suspected forged notification | The official docs do not provide a Webhook signature; use an IP allowlist + a verification query of amount/currency/status |

### 5. Timeout / suspected duplicate charge

- After a timeout, **retry with the same `Idempotency-Key` and the same request body** (valid for 24 hours within the same Store); it will not charge twice; changing the key or the request body makes it a new request.
- `I0028 Late response`: the final result is unknown — **query the transaction status or wait for the Webhook first, then decide whether to retry**, to avoid a duplicate charge.
- `E0002` / `E0003` / `E0004` / `P0098`: the system or PSP is temporarily unavailable; retry later or switch payment method; again query the status first.
- `I0094` / `P0094` duplicate transaction: check whether it was already processed; do not blindly resend.

### 6. 3DS

- When `allowAuthentication:true`, `returnURL` is required.
- Sandbox OTP: `123456`; for failure scenarios see `shared/test-cards.md`.
- `B0021` authentication high risk: have the user complete 3DS again or change card.
- `B0026` / `P0101` / `I0101`: 3DS version not supported/too low.
- For Japan entities, the 3DS redirect `action.type` may be `redirectUser` or `threeDSRedirect`; both are handled the same way.

### 7. Capture / refund / cancel

| Code | Meaning and action |
|---|---|
| `B0013` | Cumulative capture/refund exceeds the limit: check the captured/refunded amounts |
| `B0014` | The amount must match the original transaction (in some scenarios) |
| `B0018` / `I0109` | Refund/cancel time limit exceeded: do not retry; use another process or contact Evonet |
| `I0112` | Refund failed: first check the refund and the original payment status, confirm there is no refund already processed before retrying, and observe idempotency |
| Refund used the wrong ID | Use the **transaction ID** `merchantTransID`, not the `merchantOrderID` of Drop-in/LinkPay |
| A payment method cannot be refunded | See the refund capability table in `shared/refund-capture-cancel.md` |

### 8. Subscription / Token

- `C0008` Token does not exist, `B0015` / `B0016` Token status or scope wrong, `I0108` Token expired or invalid: check whether the Token belongs to this Store and whether it has been disabled.
- A missing `userInfo.reference` means no Token is generated.
- LinkPay subscription: if the user did not tick the agreement to the terms, no Token is generated.
- Wallet subscription: `POST /paymentMethod` only requests a Token and does not charge; the status `tokenized_pending` means waiting for user authorization.
- Apple Pay / Google Pay subscriptions are supported only with Drop-in / LinkPay.

### 9. Drop-in frontend

- `B2001` of `payment_not_preformed` (Session ID does not exist): `sessionID` expired or used wrongly; `B2002` order already paid; `B2003` order closed; `B2005` no available payment method (most likely the currency/payment method is not enabled).
- Blank page: CDN load failed → fall back to the self-hosted `index.min.js`; `environment` does not match the backend environment.
- Apple Pay does not appear: it requires an HTTPS domain and completed domain verification.

## What to include when escalating to Evonet

- Request time, `merchantTransID` / `merchantOrderID`, `Idempotency-Key`, `MsgID` (if any), the complete `result` (including `trace ID` / `error ID`, which `E000x` responses contain). **Do not** include the SignKey or the full card number.
