# LinkPay（托管收银台 / 支付链接）

Evonet 托管白标收银台，用户在页面上选择支付方式，商户不接触敏感数据。新版 LinkPay 使用 `POST /interaction`（旧版 LinkPay API 见官方 Migration Guide）。

## Choose this branch when

- `integration_mode: linkpay`
- 要最快上线、PCI 负担最低，或需要「发链接收款」（邮件/聊天/二维码）
- 对收银台外观没有深度定制需求

## Fetch docs before writing code

取不到时重试一次，仍失败就告知用户，不要凭记忆猜 API 契约。

### Step 1：集成文档

| 主题 | URL |
|---|---|
| LinkPay 集成步骤 | `https://developer.evonetonline.com/docs/linkpay-integration-step.md` |
| LinkPay 概览 | `https://developer.evonetonline.com/docs/linkpay-overview.md` |
| 旧版迁移（如商户在用旧 LinkPay API） | `https://developer.evonetonline.com/docs/linkpay-api-migration-guide.md` |
| 幂等 | `https://developer.evonetonline.com/docs/api-idempotency.md` |

### Step 2：API 文档

1. `https://developer.evonetonline.com/reference/post_interaction.md`
2. `https://developer.evonetonline.com/reference/get_interaction-merchantorderid.md`
3. `https://developer.evonetonline.com/reference/post_interaction-webhook.md`
4. `https://developer.evonetonline.com/reference/post_payment-merchanttransid-refund.md`
5. `https://developer.evonetonline.com/reference/get_payment-merchanttransid.md`

## 流程

1. `POST /interaction`（请求体同 `variants/drop-in.md`），取 `linkUrl`；`sessionID` 可忽略。
2. 把用户重定向到 `linkUrl`，或把链接发给用户；`validTime` 控制有效期（5~43200 分钟，默认 60）。
3. 收结果（三条通道，**以 Webhook / 查询为准**）：
   - **Webhook**：请求里带 `webhook`，支付成功后收到 `eventCode: "LinkPay"` 的通知。
   - **returnUrl**：支付成功后 Evonet 把用户跳回 `returnUrl?merchantOrderID=…&result=success`。目前只在支付成功后才跳转，所以 `result` 固定是 `success`；它是用户端跳转，**不能当作支付成功的依据**。
   - **主动查询**：`GET /interaction/{merchantOrderID}`。
4. 与 Drop-in 一样：`POST /interaction` 请求体**没有** `allowAuthentication` / `captureAfterHours`，3DS 与请款方式由 Evonet 商户配置决定，写进待确认项。
5. 成功判定（同 Drop-in）：`result.code=="S0000"` 且 `merchantOrderInfo.status=="Paid"` 且 `transactionInfo.status=="captured"`。
6. 退款：`POST /payment/{merchantTransID}/refund`。`merchantTransID` 取自查询响应的 `transactionInfo.merchantTransInfo.merchantTransID` 或通知，不是 `merchantOrderID`；用 `GET /payment/{merchantTransID}` 查退款结果。

## Guardrails

- returnUrl 落地页必须再向**服务端**确认订单状态后再展示结果（参考实现：`examples/node-dropin/public/return.html`）。
- 订单过期后链接失效，需用新的 `merchantOrderID` 重建订单。
- 网络超时重试：复用同一个 `Idempotency-Key` 与同一请求体，避免生成重复订单。
- 订阅：创建链接时带 `userInfo.reference` 与 `paymentMethod.recurringProcessingModel`；**用户需在 LinkPay 页面勾选同意条款**才会生成 Token（见 `variants/subscription-card.md`）。
- Apple Pay / Google Pay：LinkPay 无需商户额外提供信息，由 Evonet 后台配置开通（见 `variants/wallet-pay.md`）。

## Do not use this branch when

- 需要嵌入式、完全贴合自己结账页的体验 → `drop_in`
- 需要完全自建 UI → `direct_api`
- 钱包订阅 → `variants/subscription-wallet.md`
