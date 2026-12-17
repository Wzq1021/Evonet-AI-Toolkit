# Drop-in（嵌入式收银组件）

敏感数据在 Evonet 安全环境内处理，商户 PCI 负担降低；外观可定制。前后端两部分都要生成。

## Choose this branch when

- `integration_mode: drop_in`
- 商户要自己控制结账页布局，但不想收原始卡信息
- 需要卡、Apple Pay、Google Pay 或本地钱包，且想用一个 SDK 覆盖

## Fetch docs before writing code

生成代码前必须先取官方原文（站点每页加 `.md` 即为 Markdown）。**取不到时重试一次，仍失败就告知用户，不要凭记忆猜 API 契约。**

### Step 1：集成文档

| 主题 | URL |
|---|---|
| Drop-in 集成步骤 | `https://developer.evonetonline.com/docs/drop-in-integration.md` |
| SDK 参数参考 | `https://developer.evonetonline.com/docs/sdk.md` |
| SDK 事件参考 | `https://developer.evonetonline.com/docs/sdk-event-reference.md` |
| Card BIN 校验（需要时） | `https://developer.evonetonline.com/docs/card-bin-verification.md` |
| 幂等 | `https://developer.evonetonline.com/docs/api-idempotency.md` |
| 结果码 | `https://developer.evonetonline.com/docs/result-code.md` |

### Step 2：API 文档

1. `https://developer.evonetonline.com/reference/post_interaction.md`
2. `https://developer.evonetonline.com/reference/get_interaction-merchantorderid.md`
3. `https://developer.evonetonline.com/reference/post_interaction-webhook.md`
4. `https://developer.evonetonline.com/reference/post_payment-webhook-in-the-request-1.md`（交易级事件：Capture/Refund/Cancel）
5. `https://developer.evonetonline.com/reference/post_payment-merchanttransid-refund.md`
6. `https://developer.evonetonline.com/reference/get_payment-merchanttransid.md`

仅在涉及时再取：capture / cancel（见 `shared/refund-capture-cancel.md`）、订阅的 `post_payment.md`。

## 后端流程

1. `POST /interaction`，请求体见下表；响应取 `sessionID`（给前端）。
2. 把 `sessionID` 返回给前端；**不要**把 SignKey、KeyID 或整个 Evonet 响应原样透传给浏览器。
3. 收 Webhook（`eventCode: "Drop-in"`）→ 幂等 → 查询复核 → 改订单状态 → 返回纯文本 `SUCCESS`。
4. `GET /interaction/{merchantOrderID}` 作为兜底；成功判定三要素（见下）。
5. 退款：`POST /payment/{merchantTransID}/refund`，其中 `merchantTransID` 取自查询响应的 `transactionInfo.merchantTransInfo.merchantTransID` 或通知，**不是** `merchantOrderID`。

## `POST /interaction` 关键字段

| 字段 | 说明 |
|---|---|
| `merchantOrderInfo.merchantOrderID` | ≤32，字母数字，唯一；用于匹配通知与查询 |
| `merchantOrderInfo.merchantOrderTime` | 必填，RFC3339 |
| `merchantOrderInfo.isCollectEmail / isCollectPhoneNumber / isCollectBillingAddress / isCollectShippingAddress` | 让 Drop-in 前端收集对应信息；开关为 true 时忽略同类 `userInfo` 传入值 |
| `transAmount.currency / value` | 币种 + 金额字符串（主单位） |
| `validTime` | 订单有效期 5~43200 分钟，默认 60 |
| `returnUrl` / `webhook` | 回跳与异步通知；`webhook` 必须是 Evonet 可访问的公网 HTTPS |
| `userInfo` | 官方 OpenAPI 标为**必填对象**，其中 `reference` 与 `email` 也标为必填（官方集成步骤的示例未必带）。`reference` 订阅/绑卡时必须是真实用户标识；遇 `V0001` 就按提示字段补齐 |
| `paymentMethod.recurringProcessingModel` | OpenAPI 枚举：`Subscription` / `Unscheduled`（需同时有 `userInfo.reference`）；**没有** `COF` |
| `allowAvsCheck`、`tradeInfo` | 可选；AVS 与行业附加信息，见官方文档 |

响应：`result`、`sessionID`、`linkUrl`（Drop-in 忽略）、`merchantOrderInfo.status`（`Pending`）、`expiryTime`。

**注意：** 这个请求体**没有** `allowAuthentication`、`captureAfterHours`。Drop-in 的 3DS 与请款（自动/手动）由 Evonet 商户配置决定，不是你能在请求里设置的；成功判定里的 `captured` 说明常规配置是自动请款。把「3DS 策略与请款方式」写进方案文档的**待确认项**，向客户经理核实。

## 前端

读 `shared/drop-in-frontend.md`（SDK 加载、初始化、四个主事件、可选 Card BIN 校验、测试页模板）。要点：

- 加载 `https://cdn.jsdelivr.net/npm/cil-dropin-components@latest/dist/index.min.js`；生产**锁定版本号**并自托管一份兜底。
- `new DropInSDK({ id, type:'payment', sessionID, locale, mode, environment, … })`；`environment`：沙箱 `UAT`，生产按开户区域 `HKG_prod` / `BKK_prod` / `TYO_prod`。
- 回调只更新界面，**支付成功以服务端为准**。

## 成功判定

```json
"result.code": "S0000",
"merchantOrderInfo.status": "Paid",
"transactionInfo.status": "captured"
```

三项同时满足才算已支付。`merchantOrderInfo.status` 官方枚举：`Pending` / `Paid` / `Closed` / `Refunded` / `Partial Refunded` / `Cancelled` / `Tokenized`（订阅 Token 已生成）。订单状态只用于展示和对账，是否发货仍以三要素为准。

## Guardrails

- `payment_completed` 回调**不等于**已支付，必须服务端再确认；`payment_cancelled` 不要当作失败，也要查后端。
- 订单过期（`validTime`）后 `sessionID` 失效，需重新建单（新的 `merchantOrderID`）。
- 网络超时重试：复用同一个 `Idempotency-Key` 与同一请求体。
- 官方未提供 Webhook 签名：叠加来源 IP 白名单 + 查询复核（见 `shared/webhooks.md`）。
- Apple Pay / Google Pay 需额外域名/商户登记，见 `variants/wallet-pay.md`。
- 订阅/绑卡：读 `variants/subscription-card.md`；T&C 可用 SDK `uiOption.TnC` 嵌入。

## Do not use this branch when

- 想要 Evonet 托管整页、最快上线 → `linkpay`
- 想完全自建 UI、纯服务端流程（且有 SAQ-D）→ `direct_api`
- 钱包订阅（GCash、DANA、TrueMoney…）→ `variants/subscription-wallet.md`
