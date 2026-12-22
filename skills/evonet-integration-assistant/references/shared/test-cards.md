# Sandbox Testing

> Source: official Test Cards Number, Payment Simulation Tool, Subscription Integration Guide. Sandbox (UAT) only.

## General

- 3DS: set `allowAuthentication: true` in the request; **OTP `123456`**; CVV any three digits.
- Sandbox accounts and keys are provided by the Evonet account manager (contact@evonetglobal.com).

## Test cards (expiry format MMYY, e.g. 12/31 → `1231`)

| Card scheme | Success (no 3DS) | 3DS frictionless success | 3DS challenge success |
|---|---|---|---|
| Visa | 4895330111111119 / 4012001037141112 (1227) / 4835830052621912 | 4682361588139983 | 4682365000853915 |
| Mastercard | 5204740000001002 / 5204730000001003 / 5413330002001445 | 5400420600108117 | 5400420600108125 |
| UnionPay | 6250946000000016 | 6250947000000014 (1233) | 6250940500000006 (1233) |
| JCB | 3567150051398107 | 3566703331361203 | 3566703331361211 |
| American Express | 340528001680007 | 374245001741007 | 374245001741015 |
| Diners | 6011240800002301 | 6011208811516122 | 6011208811516130 |

Triggering failures:

- **3DS frictionless failure**: use a frictionless card and enter a **wrong expiry date**.
- **3DS challenge failure**: use a challenge card and **enter the wrong OTP 3 times in a row**.
- **Failure without 3DS**: use a no-3DS card + a special amount.

## Special amounts (Visa, Mastercard, any currency)

| Amount | Error code | Scenario |
|---|---|---|
| 39.04 | I0004 | Pick up card |
| 39.51 | I0051 | Insufficient balance |
| 39.61 | I0061 | Exceeds amount limit |
| 39.05 | I0005 | Transaction failed |
| 39.96 | P0096 | System failure |
| 39.54 | I0054 | Card expired / expiry date missing |

Special amounts for JCB / American Express / Diners take effect **for JPY only** (e.g. 12100 → I0005, 56200 → I0014, etc.; see the official docs for the full list).

The 3DS redirect `action.type` for the Japan entity may be `redirectUser` or `threeDSRedirect`, with the same meaning.

## Non-card payments

Use the official **Payment Simulation Tool** to simulate payment completion/failure in the sandbox; for wallet subscription authorization, use the test accounts given in the official docs in the sandbox.

## Acceptance checklist

- [ ] Successful payments: card (no 3DS), card (3DS frictionless), card (3DS challenge), at least one wallet
- [ ] Failed payments: failure by special amount, 3DS failure; the UI shows `failureReason`
- [ ] Webhook: return the plain text `SUCCESS` after receiving; duplicate notifications are idempotent; simulate a lost notification and use `GET` as a fallback
- [ ] Timeout retry: same `Idempotency-Key` + same request body creates no duplicate transaction
- [ ] Capture: `authorized` → `capture` (if not using `captureAfterHours:"0"`)
- [ ] Refund: full and partial; over-refund is rejected (`B0013`)
- [ ] Cancel: cancel an `authorized` transaction
- [ ] (Subscription) the first time, obtain the token and store it; MIT charge succeeds; the token is invalidated after the subscription is canceled
- [ ] Logs contain no full SignKey / card numbers
- [ ] Sandbox and production configs are separated (key, base URL, SDK `environment`)
- [ ] Complete the official Go-live Checklist with the account manager before going live
