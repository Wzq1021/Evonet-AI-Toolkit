# Implementation rules (must read for Phase 3)

> Split out of SKILL.md so that Phase 1/2 do not load all implementation details into context. **You must read this whole file before writing any code in Phase 3.** Use it together with the "Required deliverables checklist" and "Pre-delivery self-check" in SKILL.md.

## Key implementation pitfalls

1. **`result.code=S0000` only means the call succeeded**, not that the payment succeeded; you must also check `payment.status` (single transaction) or the three conditions (order). The HTTP status is not the business status either.
2. **Do not ship goods based on frontend callbacks alone**: Drop-in `payment_completed` and LinkPay `returnUrl?result=success` are only client-side signals; **a server-side query or Webhook is the source of truth**.
3. **Webhook handling must be idempotent**: only final states are sent; retries follow 15/15/30/180/1800/1800/1800/1800/3600 seconds; flow: verify source -> verify amount and currency -> deduplicate -> update status -> respond.
4. **The response format is exact**: plain text `SUCCESS` (not JSON). On a business exception, return non-200 so that it is re-pushed.
5. **The official docs do not provide a Webhook signature**: combine a source IP allowlist with a verification query for key business events (`shared/webhooks.md`).
6. **`Idempotency-Key` is ≤ 64 characters**; on timeout, retry **with the same key and the same request body**; `merchantTransID` / `merchantOrderID` are ≤ 32 and unique, and the two are different mechanisms.
7. **Direct API: an `authorized` payment must have a subsequent Capture** (or set `captureAfterHours:"0"` when creating the payment), otherwise the funds are not settled. **`POST /interaction` for Drop-in / LinkPay has neither of these parameters**; the capture method is determined by the Evonet merchant configuration: put it in the to-confirm items, and confirm during integration testing that the order ends up `captured`; if it stays at `authorized`, close it with the Capture API and ask the account manager to adjust the configuration.
8. **Refunds use the transaction ID `merchantTransID`, not the order ID**; the cumulative amount must not exceed the captured amount; many wallets do not support API refunds (`shared/refund-capture-cancel.md`).
9. **Branch on the response `action.type`**, do not hard-code by payment method (international card 3DS may be `redirectUser` or `threeDSRedirect`).
10. **Field lengths are counted in UTF-8 bytes**. Amounts are strings, in the major unit.
11. **Subscription**: `userInfo.reference` comes from the server-side session and the frontend is not trusted; the Token is bound to the user and stored in the database, not written to logs; subsequent charges use `POST /payment` + token; cancelling a subscription disables the Token immediately (`variants/subscription-card.md`).
12. **Do not trust `returnURL` / `returnUrl` passed in directly by the frontend**: validate it on the server against an allowlist before forwarding.
13. **The frontend never calls Evonet directly**, and never touches the SignKey.

## Status mapping

**Single transaction `payment.status`:**

| Status | Meaning |
|---|---|
| `verify_pending` | Card 3DS authentication in progress |
| `verified` | Authentication-only transaction: authentication completed |
| `auth_pending` | Wallet waiting for the user to pay / card authorization in progress |
| `authorized` | Card authorization succeeded, awaiting capture (can be Cancelled) |
| `captured` | **Payment succeeded** |
| `declined` | Failed; see `failureCode` / `failureReason` |
| `verify_declined` / `identify_declined` | 3DS / identity verification failed (authorization may continue in the `preferred` scenario) |
| `cancel_pending` / `cancelled` | Cancel in progress / cancelled |
| `capture_pending` | Capture in progress (the official OpenAPI enum is `capture_pending`; some text descriptions write `captured_pending`; the enum prevails) |
| `refund_pending` / `refunded_full` / `refunded_partial` | Refund in progress / full / partial |

**Order (Drop-in / LinkPay) success requires three conditions:** `result.code=="S0000"` and `merchantOrderInfo.status=="Paid"` and `transactionInfo.status=="captured"`. When a subscription generates a Token, the order status is `Tokenized`.

## Minimal implementation (backend)

**Rule: the frontend does not call Evonet directly; every call goes through a merchant endpoint that holds the SignKey.**

- Create order: `POST /interaction` (Drop-in / LinkPay) or `POST /payment` (Direct API)
- Webhook receiving endpoint (the `webhook` URL)
- Query fallback: `GET /interaction/{id}` or `GET /payment/{id}`
- Refund (including partial); if there is a capture-after-authorization flow, also add Capture / Cancel
- Drop-in additionally needs frontend JS; LinkPay additionally needs a returnUrl landing page (show the result only after server-side confirmation)
- Subscription additionally needs: Token storage, a follow-up charge job, subscription cancellation
- Wallet subscription additionally needs: `POST /paymentMethod` and the authorization redirect
- Dispute (if the user confirms): an evidence preservation checklist and internal process; **do not** invent a dispute API

## Pre-request validation (mandatory)

Every outbound Evonet call needs a validation layer first: required fields are non-empty (throw a clear error instead of a null pointer), types and constraints (length, enum, amount format, date format), fail fast.

## Connectivity and critical-path tests (mandatory, cannot be skipped)

Each outbound endpoint needs at least one runnable test, structured as:

1. Read the configuration (through the same mechanism as production code)
2. Build the minimal valid request
3. Send it to the sandbox
4. Assert: an HTTP response is returned and `result.code` exists (the sandbox may reject test data, but receiving a response proves connectivity)
5. Print pass/fail and `result.code` / `result.message`

Endpoints that must be tested for each solution:

| Solution | Must test |
|---|---|
| Drop-in / LinkPay | `POST /interaction`, `GET /interaction/{id}`, `POST /payment/{id}/refund` |
| Direct API | `POST /payment`, `GET /payment/{id}`, `POST /payment/{id}/refund`; for an authorization/capture flow, also capture / cancel |
| Subscription (card) | The above + Token charge `POST /payment` (type=token) |
| Wallet subscription | `POST /paymentMethod`, `GET /paymentMethod` |

In addition, there must be a **Webhook handler test**: plain text `SUCCESS`, idempotency on duplicate notifications, non-200 on invalid JSON.

At the top of each test file, state how to run it, the pass criteria, and common failure hints. **Tests must read the configuration and must not hard-code placeholder credentials; once the configuration is fixed they can run directly.**

## Verify in the sandbox with MCP (if connected)

Prefer verifying with tools; do not make the user assemble curl by hand:

| Purpose | Tool |
|---|---|
| Confirm credentials and connectivity | `get_config` -> `check_connection` (`connected: true` means it works; an embedded `C0005`/`B0024` not-found is expected) |
| Drop-in / LinkPay | `create_interaction` -> `get_interaction` (success only when `paid` is true) |
| Direct API | `create_payment` -> handle 3DS/redirect per `nextStep` -> `get_payment` |
| Capture/refund/cancel | `capture_payment` / `refund_payment` / `cancel_payment` |
| Wallet subscription | `create_payment_method` -> user authorization -> `get_payment_method` -> `create_payment` (type=token) |
| Look up reference material | `list_test_cards`, `list_payment_methods`, `explain_result_code`, `get_status_guide`, `describe_api` |

- When 3DS / a redirect / a QR code is needed, hand the URL or QR code in `action` to the user to complete in a browser, then confirm the final status with a query.
- On failure, use `explain_result_code` to give the official recommendation; do not guess from experience.
- MCP refuses writes to production by default; unless the user explicitly asks and has set `EVONET_ALLOW_PROD_WRITES=true`, do not try to bypass this.
- When MCP is unavailable or there is no sandbox account, fall back to generating curl / code + manual verification steps, and tell the user to contact the account manager (contact@evonetglobal.com) for a test account. **Do not claim verification for anything that was not actually run.**

## Debug log (mandatory)

In the generated code, every outbound Evonet call and every received Webhook is written to `evonet_debug.log` in the project root (added to `.gitignore`), one line per entry:

```
[Evonet][{ISO_time}][{METHOD} {endpoint}] req={redacted_request_body} status={HTTP_status} res={redacted_response_body}
[Evonet][{ISO_time}][WEBHOOK] body={redacted_notification_body}
```

- Redaction: for card numbers keep only the last four digits; CVV / SignKey / the `Authorization` header / the full Token are not written.
- The log file provides evidence for troubleshooting; in production, disable or rotate it as needed, and make sure the file is not accessible over the web.

## Two short sections required in the delivery notes

- **Compliance notes**: briefly state the compliance points relevant to the chosen solution (e.g. Direct API handling card data requires PCI DSS qualification; with Drop-in / LinkPay, card data does not pass through the merchant server), based on the official FAQ, without extending to your own legal conclusions.
- **Documents relied on and validation assumptions**: list the official documentation pages (URLs) actually read this time and the points that have no official basis and are handled by assumption (e.g. the capture method is determined by merchant configuration).

## Next-step guidance (end of the delivery notes)

Tell the user, in order: ① get the sandbox KeyID/SignKey from the account manager (contact@evonetglobal.com) and put them in environment variables; ② run the connectivity tests; ③ walk through payment, Webhook, and refund in the sandbox; ④ self-check against the Go-live Checklist; ⑤ switch to production (separate keys and Base URL).

## Prohibited

- Do not claim a field is required when the official docs give no basis
- Do not mark a payment successful based only on a frontend callback or `returnUrl`
- Do not invent CDN addresses, SDK parameters, field names, or Aliases from memory
- Do not write placeholder credentials (such as `YOUR_KEY`) in tests
- Do not write any string that looks like a real key in code, docs, or tests; always use the `<KEY_ID>` / `<SIGN_KEY>` placeholders
- Do not transcribe test accounts/passwords from the official docs
- Do not initiate real transactions against production
