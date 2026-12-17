# 请款（Capture）、退款（Refund）、取消（Cancel）

> 来源：官方 Capture / Refund / Cancel API 文档与 Refund Details。取原文：
> `https://developer.evonetonline.com/docs/%E6%8D%95%E8%8E%B7.md`（Capture）、
> `https://developer.evonetonline.com/docs/%E9%80%80%E6%AC%BE.md`（Refund）、
> `https://developer.evonetonline.com/docs/cancel-api.md`（Cancel）、
> `https://developer.evonetonline.com/docs/refund-details.md`（Refund Details）。

三个操作都是对**已有的支付交易**进行，路径里的 `merchantTransID` 是**原支付**的交易号；请求体里的 `merchantTransInfo.merchantTransID` 是**本次操作自己的新交易号**（≤32，同 Store 唯一）。

## 何时用哪个

| 原交易状态 | 想做什么 | 用 |
|---|---|---|
| `authorized`（卡授权成功，未请款） | 收款 | **Capture**（或下单时设 `captureAfterHours:"0"` 自动请款） |
| `authorized` / pending | 不收了 | **Cancel** |
| `captured` | 退钱 | **Refund**（全额 `refunded_full`、部分 `refunded_partial`） |

## Capture

`POST /payment/{merchantTransID}/capture`

```json
{
  "merchantTransInfo": { "merchantTransID": "cap_20261216_001", "merchantTransTime": "2026-12-16T19:06:00+08:00" },
  "transAmount": { "currency": "HKD", "value": "100" },
  "webhook": "https://merchant.example/api/evonet/webhook"
}
```

- 未设 `captureAfterHours` 的卡交易 `authorized` 后**必须**手动 Capture，否则资金不结算。
- 请款金额不能超过授权金额（`B0013`）；金额须与原授权一致的场景见 `B0014`。
- 结果：同步响应 + Webhook（`eventCode: "Capture"`，`capture.status`：`capture_successed` / `capture_declined`）。

## Refund

`POST /payment/{merchantTransID}/refund`

```json
{
  "merchantTransInfo": { "merchantTransID": "ref_20261216_001", "merchantTransTime": "2026-12-16T19:06:00+08:00" },
  "transAmount": { "currency": "HKD", "value": "10" },
  "webhook": "https://merchant.example/api/evonet/webhook"
}
```

- **用交易号退款，不是订单号**。Drop-in / LinkPay 订单的交易号取自 `GET /interaction/{merchantOrderID}` 响应的 `transactionInfo.merchantTransInfo.merchantTransID`，或通知。
- 累计退款不得超过已请款金额（`B0013`）；超过退款时限报 `B0018`。
- 部分退款可多次；每次用新的 `merchantTransID` 和新的 `Idempotency-Key`。
- 结果：同步响应 + Webhook（`eventCode: "Refund"`，`refund.status`：`refund_successed` / `refund_declined`）；查询用 `GET /payment/{refund 的 merchantTransID}`。
- 退款状态单独建模：`refund_pending` → `refunded_full` / `refunded_partial` / `declined`，不要和支付状态混在一个字段里。

## Cancel

`POST /payment/{merchantTransID}/cancel`

```json
{
  "merchantTransInfo": { "merchantTransID": "can_20261216_001", "merchantTransTime": "2026-12-16T19:06:00+08:00" },
  "webhook": "https://merchant.example/api/evonet/webhook"
}
```

- 只能取消**未请款**的 `authorized` / pending 交易；已 `captured` 的走退款。
- 状态：`cancel_pending` → `cancelled`；Webhook `eventCode: "Cancel"`，`cancel.status`：`cancel_successed` / `cancel_declined`。

## 各支付方式的退款能力与时限（官方 Refund Details）

> 表中 `N` 的支付方式**不能通过 API 退款**，产品设计要提前考虑（比如改为人工退款、补偿或不支持退款）。时限以官方最新文档为准。

| 支付方式 | 地区 | 全额退款 | 部分退款 | 拒付 | 退款方式 | 退款时限 |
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

拒付（Chargeback）处理见 `shared/dispute.md`。
