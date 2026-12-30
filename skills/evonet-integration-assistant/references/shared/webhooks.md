# Webhook and status handling

> Sources: the official Direct API / Drop-in / LinkPay integration steps, Payment Notification and interaction Notification (API Explorer), FAQ (Webhook & Notifications).

## Basic rules

1. The merchant provides the notification URL in the request through the `webhook` field (it can differ per request).
2. Evonet sends JSON with `POST` and **only sends final states**, not intermediate states.
3. After successful processing you must return **plain text** `SUCCESS` (HTTP 200). Otherwise it is re-pushed at **15 / 15 / 30 / 180 / 1800 / 1800 / 1800 / 1800 / 3600 seconds**, until `SUCCESS` is received or the maximum number of attempts is reached.
4. The same event may arrive more than once → handling must be **idempotent**.
5. Notification late or lost → use `GET /payment/{merchantTransID}` or `GET /interaction/{merchantOrderID}` as a fallback. The query result is not necessarily the final state, so check `status`; every final state triggers a notification.
6. If a notification was missed, the v2.1 API reference provides **Resend Event Notification** (`POST /event/{eventID}`, "Merchant can request this interface to trigger the notification of an event") and **Retrieve Event** (`GET /event/{eventID}`). Read their reference pages before using them (`/reference/post_event-evoeventid`, `/reference/get_event-evoeventid`).
7. Implement a scheduled reconciliation/compensation job for unresolved payment attempts after the retry window or an expected Webhook deadline. It must query the provider and move the attempt to a final or manual-review state; a helper function alone is not enough.
8. Outbound IPs (official FAQ, for firewall allowlisting): normal `8.212.28.186`, disaster recovery `18.140.151.69`. The latest official documentation prevails.

## Source verification (important)

The official docs **do not** describe a signature header or encryption mechanism for Webhooks (request authentication is KeyID + Key-based, with no extra signature). Therefore:

- Apply an **IP allowlist** to the Webhook source (the outbound IPs above) + **HTTPS**. Confirm with Evonet whether the listed IPs also apply to the sandbox.
- If the service is behind a load balancer, CDN or WAF, derive the source IP only from headers inserted by explicitly trusted proxies. Do not trust a client-supplied `X-Forwarded-For` header. Document the deployment-specific rule.
- **Do not ship goods / release funds based on the notification content alone**. Re-check the status, amount and currency on the server with `GET /payment/{merchantTransID}` (or `GET /interaction/{merchantOrderID}`), and only then change the order status.
- Verify that the amount and currency in the notification match the local order.
- The SignKey is never sent to, stored in or exposed by the Webhook endpoint. It stays only in the server-side secret mechanism used for authenticated Evonet API queries.

## Payment notification (Direct API; also used for transaction-level events of Drop-in/LinkPay)

`eventCode` values: `Verify`, `Identify`, `Payment`, `Capture`, `Refund`, `Cancel`. Look at `eventCode` first, then the `status` of the corresponding object.

```json
{
  "eventCode": "Payment",
  "payment": {
    "evoTransInfo": { "evoTransID": "pay_...", "evoTransTime": "2026-12-16T19:06:55+08:00" },
    "merchantTransInfo": { "merchantTransID": "pay_...", "merchantTransTime": "2026-12-16T19:06:00+08:00" },
    "status": "captured",
    "transAmount": { "currency": "HKD", "value": "100.00" }
  },
  "paymentMethod": { "card": { "first6No": "489533", "last4No": "1119", "paymentBrand": "Visa" } }
}
```

### Card (paymentMethod.type = card)

| payment.status | Meaning and handling |
|---|---|
| `captured` | Transaction succeeded |
| `verified` | 3DS completed, waiting for `captured` |
| `authorized` | Authorization completed, waiting for `captured`; if the Direct API request did not pass `captureAfterHours:"0"` you must call Capture yourself (for Drop-in / LinkPay it is determined by the merchant configuration, see `variants/drop-in.md`) |
| `identified` | Identity verification completed, continue per the business flow |
| `declined` | Failed, show `failureCode`/`failureReason` |
| `verify_declined` | 3DS failed; (Direct API) if the request had `allowAuthentication=true` and `authentication.preference="preferred"`, you may later receive `authorized` (then wait for `captured`) or `declined`; in other cases treat it as a final failure. Drop-in / LinkPay do not have these two request fields; treat it as a final failure and confirm with a query |
| `identify_declined` | Identity verification failed, final failure |

### Non-card

`captured` = success; `declined` = failure (see `failureCode`/`failureReason`).

### Other events

| Event | Field | Success | Failure |
|---|---|---|---|
| Capture | `capture.status` | `capture_successed` | `capture_declined` |
| Refund | `refund.status` | `refund_successed` | `refund_declined` |
| Cancel | `cancel.status` | `cancel_successed` | `cancel_declined` |

## interaction notification (Drop-in / LinkPay orders)

`eventCode` is `LinkPay` or `Drop-in`. Main fields: `result`, `merchantOrderInfo.merchantOrderID`, `merchantOrderInfo.status` (`Paid` / `Tokenized`), `transactionInfo` (contains `merchantTransInfo.merchantTransID`, which is needed for refunds), `paymentMethod` (contains `token` for subscriptions).

- `Paid`: the order has been paid.
- `Tokenized`: the subscription/card-binding Token has been generated.

## Handling pseudocode

```text
on POST /webhook:
    verify source IP using the deployment's trusted-proxy rule
    parse JSON
    key = eventCode + (evoTransID | merchantTransID | merchantOrderID) + status
    if key already handled: return "SUCCESS"
    (key business) GET query to re-check status/amount/currency
    in a transaction: update local payment attempt/status, record key
    return "SUCCESS"        # plain text, not JSON
on exception: log it and return non-200 so Evonet re-pushes; do not return SUCCESS and then drop the event
```

## Common mistakes

- Returning JSON (such as `{"ok":true}`) instead of plain text `SUCCESS` → Evonet keeps re-pushing.
- Shipping goods based only on the frontend callback or the `returnUrl` redirect.
- No subsequent Capture for `authorized`, so the funds are not settled.
- Treating every `verify_declined` as a failure and ignoring the `preferred` scenario.
- Using `merchantOrderID` to refund (the transaction-level `merchantTransID` should be used).
