# Webhook 与状态处理

> 来源：官方 Direct API / Drop-in / LinkPay 集成步骤、Payment Notification 与 interaction Notification（API Explorer）、FAQ（Webhook & Notifications）。

## 基本规则

1. 商户在请求里通过 `webhook` 字段给出通知地址（每个请求可不同）。
2. Evonet 以 `POST` 发送 JSON，**只发送最终状态**，不发中间状态。
3. 处理成功后必须返回**纯文本** `SUCCESS`（HTTP 200）。否则按 **15 / 15 / 30 / 180 / 1800 / 1800 / 1800 / 1800 / 3600 秒**重推，直到收到 `SUCCESS` 或达到最大次数。
4. 同一事件可能重复到达 → 处理必须**幂等**。
5. 通知迟到或丢失 → 用 `GET /payment/{merchantTransID}` 或 `GET /interaction/{merchantOrderID}` 兜底。查询返回的不一定是最终状态，需检查 `status`；最终状态都会触发通知。
6. 出站 IP（官方 FAQ，用于防火墙白名单）：正常 `8.212.28.186`，容灾 `18.140.151.69`。以官方最新文档为准。

## 来源校验（重要）

官方文档**没有**描述 Webhook 的签名头或加密机制（请求认证为 KeyID + Key-based，无额外签名）。因此：

- 对 Webhook 来源做 **IP 白名单**（上面的出站 IP）+ **HTTPS**。
- **不要仅凭通知内容发货/放款**。对金额较大或关键业务，收到通知后用 `GET /payment/{merchantTransID}`（或 `GET /interaction/{merchantOrderID}`）服务端复核状态、金额与币种，再改订单状态。
- 校验通知里的金额、币种与本地订单一致。
- 不要把 SignKey 暴露给 Webhook 端点之外的任何位置。

## Payment 通知（Direct API，也用于 Drop-in/LinkPay 的交易级事件）

`eventCode` 取值：`Verify`、`Identify`、`Payment`、`Capture`、`Refund`、`Cancel`。先看 `eventCode`，再看对应对象的 `status`。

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

### 卡（paymentMethod.type = card）

| payment.status | 含义与处理 |
|---|---|
| `captured` | 交易成功 |
| `verified` | 3DS 完成，等待 `captured` |
| `authorized` | 授权完成，等待 `captured`；Direct API 请求没传 `captureAfterHours:"0"` 时必须自己调用 Capture（Drop-in / LinkPay 由商户配置决定，见 `variants/drop-in.md`） |
| `identified` | 身份验证完成，按业务继续 |
| `declined` | 失败，展示 `failureCode`/`failureReason` |
| `verify_declined` | 3DS 失败；（Direct API）若请求为 `allowAuthentication=true` 且 `authentication.preference="preferred"`，之后可能收到 `authorized`（等 `captured`）或 `declined`；其它情况视为最终失败。Drop-in / LinkPay 没有这两个请求字段，按最终失败处理并查询确认 |
| `identify_declined` | 身份验证失败，最终失败 |

### 非卡

`captured` = 成功；`declined` = 失败（看 `failureCode`/`failureReason`）。

### 其它事件

| 事件 | 字段 | 成功 | 失败 |
|---|---|---|---|
| Capture | `capture.status` | `capture_successed` | `capture_declined` |
| Refund | `refund.status` | `refund_successed` | `refund_declined` |
| Cancel | `cancel.status` | `cancel_successed` | `cancel_declined` |

## interaction 通知（Drop-in / LinkPay 订单）

`eventCode` 为 `LinkPay` 或 `Drop-in`。主要字段：`result`、`merchantOrderInfo.merchantOrderID`、`merchantOrderInfo.status`（`Paid` / `Tokenized`）、`transactionInfo`（含 `merchantTransInfo.merchantTransID`，退款要用）、`paymentMethod`（订阅时含 `token`）。

- `Paid`：订单已支付。
- `Tokenized`：订阅/绑卡 Token 已生成。

## 处理伪代码

```text
on POST /webhook:
    校验来源 IP（可选但推荐）
    解析 JSON
    key = eventCode + (evoTransID | merchantTransID | merchantOrderID) + status
    if key 已处理: return "SUCCESS"
    （关键业务）GET 查询复核 状态/金额/币种
    在事务里：更新订单状态、记录 key
    return "SUCCESS"        # 纯文本，不要 JSON
异常: 记录日志并返回非 200，让 Evonet 重推；不要返回 SUCCESS 后丢事件
```

## 常见错误

- 返回 JSON（如 `{"ok":true}`）而不是纯文本 `SUCCESS` → Evonet 持续重推。
- 只信前端回调或 `returnUrl` 跳转就发货。
- 对 `authorized` 没有后续 Capture，资金不结算。
- 把 `verify_declined` 一律当失败而忽略 `preferred` 场景。
- 用 `merchantOrderID` 去退款（应使用交易级 `merchantTransID`）。
