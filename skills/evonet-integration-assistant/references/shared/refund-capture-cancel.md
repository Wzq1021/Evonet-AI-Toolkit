# Capture, Refund, Cancel

> Source: official Capture / Refund / Cancel API docs and Refund Details. Fetch the original text from:
> `https://developer.evonetonline.com/docs/%E6%8D%95%E8%8E%B7.md` (Capture),
> `https://developer.evonetonline.com/docs/%E9%80%80%E6%AC%BE.md` (Refund),
> `https://developer.evonetonline.com/docs/cancel-api.md` (Cancel),
> `https://developer.evonetonline.com/docs/refund-details.md` (Refund Details).

All three operations act on an **existing payment transaction**. The `merchantTransID` in the path is the transaction ID of the **original payment**; the `merchantTransInfo.merchantTransID` in the request body is the **new transaction ID of this operation itself** (≤32, unique within a Store).

## Which one to use when

| Original transaction status | What you want to do | Use |
|---|---|---|
| `authorized` (card authorization succeeded, not yet captured) | Collect the payment | **Capture** (or set `captureAfterHours:"0"` when creating the order to capture automatically) |
| `authorized` / pending | Do not collect anymore | **Cancel** |
| `captured` | Return the money | **Refund** (full `refunded_full`, partial `refunded_partial`) |

## Capture

`POST /payment/{merchantTransID}/capture`

```json
{
  "merchantTransInfo": { "merchantTransID": "cap_20261216_001", "merchantTransTime": "2026-12-16T19:06:00+08:00" },
  "transAmount": { "currency": "HKD", "value": "100" },
  "webhook": "https://merchant.example/api/evonet/webhook"
}
```

- A card transaction without `captureAfterHours` set **must** be captured manually after `authorized`, otherwise the funds are not settled.
- The capture amount cannot exceed the authorized amount (`B0013`); for scenarios where the amount must match the original authorization, see `B0014`.
- Result: synchronous response + Webhook (`eventCode: "Capture"`, `capture.status`: `capture_successed` / `capture_declined`).

## Refund

`POST /payment/{merchantTransID}/refund`

```json
{
  "merchantTransInfo": { "merchantTransID": "ref_20261216_001", "merchantTransTime": "2026-12-16T19:06:00+08:00" },
  "transAmount": { "currency": "HKD", "value": "10" },
  "webhook": "https://merchant.example/api/evonet/webhook"
}
```

- **Refund by transaction ID, not order ID**. For Drop-in / LinkPay orders, the transaction ID comes from `transactionInfo.merchantTransInfo.merchantTransID` in the `GET /interaction/{merchantOrderID}` response, or from the notification.
- Cumulative refunds must not exceed the captured amount (`B0013`); exceeding the refund time limit returns `B0018`.
- Partial refunds can be made multiple times; each time use a new `merchantTransID` and a new `Idempotency-Key`.
- Result: synchronous response + Webhook (`eventCode: "Refund"`, `refund.status`: `refund_successed` / `refund_declined`); to query, use `GET /payment/{merchantTransID of the refund}`.
- Model the refund status separately: `refund_pending` → `refunded_full` / `refunded_partial` / `declined`, and do not mix it with the payment status in one field.

## Cancel

`POST /payment/{merchantTransID}/cancel`

```json
{
  "merchantTransInfo": { "merchantTransID": "can_20261216_001", "merchantTransTime": "2026-12-16T19:06:00+08:00" },
  "webhook": "https://merchant.example/api/evonet/webhook"
}
```

- Only `authorized` / pending transactions that are **not yet captured** can be canceled; transactions already `captured` go through refund.
- Status: `cancel_pending` → `cancelled`; Webhook `eventCode: "Cancel"`, `cancel.status`: `cancel_successed` / `cancel_declined`.

## Refund capability and time limit per payment method (official Refund Details)

> Payment methods marked `N` in the table **cannot be refunded through the API**, so the product design must account for this early (for example, switch to manual refund, compensation, or no refund support). Time limits are subject to the latest official docs.

| Payment method | Region | Full refund | Partial refund | Chargeback | Refund method | Refund time limit |
|---|---|---|---|---|---|---|
| Visa/Mastercard/JCB/American Express/DinersClub/UnionPay | Global | Y | Y | Y | API | 1 Year |
| Alipay+ | Global | Y | Y | N | API | 1 Year |
| WeChat Pay | China | Y | Y | N | API | 1 Year |
| TrueMoney Wallet | Thailand | Y | Y | N | API | 30 Days |
| Rabbit LINE Pay | Thailand | Y | Y | N | API | 60 Days |
| PromptPay | Thailand | N | N | N | N/A | N/A |
| Online Banking (SCB/KTB/BBL/Krungsri/KBank) | Thailand | N | N | N | N/A | N/A |
| Citi Pay with Points | Thailand | N | N | N | N/A | N/A |
| Tesco Lotus Bill Payment | Thailand | N | N | N | N/A | N/A |
| Boost | Malaysia | N | N | N | N/A | N/A |
| M Cash | Malaysia | N | N | N | N/A | N/A |
| Shopee Pay | Malaysia | N | N | N | N/A | N/A |
| Touch ‘N Go ewallet | Malaysia | N | N | N | N/A | N/A |
| Dana | Indonesia | N | N | N | N/A | N/A |
| OVO | Indonesia | N | N | N | N/A | N/A |
| Shopee Pay | Indonesia | N | N | N | N/A | N/A |
| QRIS | Indonesia | N | N | N | N/A | N/A |
| Akulaku | Indonesia | N | N | N | N/A | N/A |
| Mandiri ATM | Indonesia | N | N | N | N/A | N/A |
| Bank Transfer (BNI/BRI/MayBank/Permata/CIMB) | Indonesia | N | N | N | N/A | N/A |
| Credit Card Japan | Japan | Y | Y | Y | API | 1 Year |
| Konbini | Japan | Y | N | N | N/A | N/A |
| Payeasy | Japan | Y | N | N | N/A | N/A |
| Bank Transfer | Japan | Y | N | N | N/A | N/A |
| PayPay | Japan | Y | Y | N | API | 1 Year |
| Line Pay | Japan | Y | Y | N | API | 30 Days |
| Rakuten Pay | Japan | Y | Y | N | API | 30 Days |
| merPay | Japan | Y | Y | N | API | 1 Year |
| Carrier Payment (NTT Docomo) | Japan | Y | N | Y | API | 179 Days (\~8PM) |
| Carrier Payment (SoftBank) | Japan | Y | N | Y | API | 180 Days |
| Carrier Payment (au KDDI) | Japan | Y | N | Y | API | \~end of next 2 months (full refund); \~end of next 1 month (partial refund) |
| Paidy | Japan | Y | Y | Y | API | 1 Year |
| WebMoney | Japan | Y | Y | N | API | 30 Days |
| NetCash | Japan | Y | N | N | API | 30 Days |
| Bitcash | Japan | Y | N | N | API | 30 Days |
| Local Credit Card | South Korea | Y | Y | N | API | 90 Days |
| Naver Pay | South Korea | Y | Y | N | API | 90 Days |
| Kakao Pay | South Korea | Y | Y | N | API | 90 Days |
| Toss | South Korea | Y | Y | N | API | 90 Days |
| Payco | South Korea | Y | Y | N | API | 90 Days |
| GrabPay | Singapore | Y | Y | N | API | 1 Year |

See `shared/dispute.md` for Chargeback handling.
