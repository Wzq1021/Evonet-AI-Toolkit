# Code Templates

> When generating integration code, treat this file as the source of truth. Always use placeholders for credentials and read them from environment variables.

## Recommended code structure

| Module | Content |
|---|---|
| Evonet adapter/client | Existing provider/channel interface where available; auth headers, `DateTime`, idempotency key, timeout, `callOk`/`isPaid` checks |
| Backend endpoints | Create order (`POST /interaction`), server-side query confirmation, Webhook (plain text `SUCCESS` + idempotency + query re-check), refund |
| Frontend page | Drop-in initialization and the four callbacks; LinkPay redirect |
| `returnUrl` landing page | Show the result only after server-side confirmation |
| Tests | End-to-end assertions against a mock Evonet, plus connectivity tests against the sandbox |

Implement every backend language (Node.js / Java / Python / Go / PHP, etc.) with the same structure. Key points that must be kept:

1. Request headers: `Authorization`(SignKey), `KeyID`, `SignType: Key-based`, `DateTime`(ISO 8601 with time zone), `Content-Type: application/json`, `Idempotency-Key`.
2. Amounts are strings in major units; convert local minor-unit values with exact decimal/integer arithmetic and the enabled currency exponent, never floats. `merchantTransID` / `merchantOrderID` ≤ 32.
3. Persist each payment attempt and its local-to-Evonet IDs, idempotency key, Store and mapped state; do not truncate IDs to fit a local column.
4. Use `result.code == "S0000"` to determine that the call succeeded, then check the status; for Drop-in/LinkPay, determine paid by three conditions: `result.code=="S0000"`, `merchantOrderInfo.status=="Paid"` and `transactionInfo.status=="captured"`.
5. The Webhook returns **plain text** `SUCCESS`; be idempotent; re-check key business matters by querying; schedule active reconciliation for missed notifications.
6. Refund uses the transaction ID `merchantTransID`, not the order ID.
7. A timeout retry reuses the same `Idempotency-Key` and request body. An unknown or pending result must be resolved before another provider is charged.

## curl quick reference

```bash
export EVONET_KEY_ID='<KEY_ID>'
export EVONET_SIGN_KEY='<SIGN_KEY>'
BASE=https://sandbox.evonetonline.com
NOW=$(date +%Y-%m-%dT%H:%M:%S%:z)

# Create a Drop-in / LinkPay order (returns sessionID and linkUrl)
curl -sS "$BASE/interaction" \
  -H "Authorization: $EVONET_SIGN_KEY" -H "KeyID: $EVONET_KEY_ID" \
  -H "SignType: Key-based" -H "DateTime: $NOW" \
  -H "Content-Type: application/json" -H "Idempotency-Key: order_demo_001" \
  -d '{
    "merchantOrderInfo": {"merchantOrderID":"orderdemo001","merchantOrderTime":"'"$NOW"'"},
    "transAmount": {"currency":"HKD","value":"100"},
    "returnUrl": "https://merchant.example/return",
    "webhook": "https://merchant.example/api/evonet/webhook",
    "userInfo": {"reference":"user_001","email":"buyer@example.com"}
  }'

# Query the order result
curl -sS "$BASE/interaction/orderdemo001" \
  -H "Authorization: $EVONET_SIGN_KEY" -H "KeyID: $EVONET_KEY_ID" \
  -H "SignType: Key-based" -H "DateTime: $NOW" -H "Content-Type: application/json"

# Query a single transaction
curl -sS "$BASE/payment/<merchantTransID>" -H "Authorization: $EVONET_SIGN_KEY" -H "KeyID: $EVONET_KEY_ID" \
  -H "SignType: Key-based" -H "DateTime: $NOW" -H "Content-Type: application/json"

# Capture / refund / cancel (same path pattern, only the action differs)
curl -sS "$BASE/payment/<merchantTransID>/refund" \
  -H "Authorization: $EVONET_SIGN_KEY" -H "KeyID: $EVONET_KEY_ID" \
  -H "SignType: Key-based" -H "DateTime: $NOW" \
  -H "Content-Type: application/json" -H "Idempotency-Key: refund_demo_001" \
  -d '{"merchantTransInfo":{"merchantTransID":"refunddemo001","merchantTransTime":"'"$NOW"'"},"transAmount":{"currency":"HKD","value":"10"}}'
```

> The `date` bundled with macOS does not support `%:z`. Use `date +%Y-%m-%dT%H:%M:%S%z` and insert the colon manually, or generate it with Node/Python.

## Direct API request skeleton

See `direct-api.md` for field meanings. Use only sandbox test cards (`test-cards.md`) for card numbers.

```json
{
  "merchantTransInfo": { "merchantTransID": "<≤32, unique>", "merchantTransTime": "<ISO8601>" },
  "transAmount": { "currency": "HKD", "value": "100" },
  "paymentMethod": { "type": "card", "card": { "cardInfo": { "cardNumber": "<test card>", "expiryDate": "1231" } } },
  "captureAfterHours": "0",
  "allowAuthentication": true,
  "returnURL": "https://merchant.example/pay/return",
  "webhook": "https://merchant.example/api/evonet/webhook"
}
```

## .env.example

```bash
EVONET_KEY_ID=<KEY_ID>
EVONET_SIGN_KEY=<SIGN_KEY>
EVONET_BASE_URL=https://sandbox.evonetonline.com
EVONET_SDK_ENV=UAT
PUBLIC_BASE_URL=https://your-public-host.example
```

## Code review checklist (self-check before delivery)

- [ ] SignKey/KeyID are not in the frontend, repository, or logs
- [ ] Sandbox/production key, base URL, and SDK `environment` are separated
- [ ] Every write request has an `Idempotency-Key`, reused on timeout retry; no cross-provider charge starts while the original result is unknown/pending
- [ ] Exact currency conversion and local-to-Evonet ID mapping are tested
- [ ] Determine success by `result.code == "S0000"` + status, not by HTTP status
- [ ] Shipping/provisioning relies on the Webhook or a server-side query, not on frontend callbacks / `returnUrl`
- [ ] The Webhook returns plain text `SUCCESS`, is idempotent, and returns non-200 on failure
- [ ] Direct API: `authorized` has a follow-up Capture (or `captureAfterHours:"0"`); Drop-in / LinkPay: the capture mode is determined by the merchant configuration, and is listed as a to-confirm item
- [ ] Refund uses `merchantTransID`, and verify that cumulative refunds do not exceed the captured amount
- [ ] Subscription: store the token bound to `userInfo.reference`; disable the token when the subscription is canceled
