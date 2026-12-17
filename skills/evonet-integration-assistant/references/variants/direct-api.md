# Direct API（直连）

商户自建 UI，全流程 `POST /payment`。**商户承担 PCI-DSS（SAQ-D）**。

## Choose this branch when

- `integration_mode: direct_api`
- 商户要完全自控 UI 与流程（含纯服务端代扣）
- 商户已有 PCI-DSS 资质，或收的是本地钱包/网银/便利店等**不涉及原始卡信息**的支付方式

## PCI-DSS 门禁（卡支付必须先过）

`direct_api` 且支付方式含卡时，**必须先问用户**（SKILL.md Phase 1 的 PCI gate）：已认证 / 未认证且不想承担 / 计划认证且想先在沙箱开发。沙箱开发不受限，生产放量需要认证。未认证且不想承担 → 推荐 `drop_in` 或 `linkpay`，**不自动改写**。

## Fetch docs before writing code

取不到时重试一次，仍失败就告知用户，不要凭记忆猜 API 契约。

### Step 1：集成文档

| 主题 | URL |
|---|---|
| Direct API 集成步骤 | `https://developer.evonetonline.com/docs/direct-api-integration.md` |
| paymentMethod.type 取值与结构 | `https://developer.evonetonline.com/docs/paymentmethodtype-values.md` |
| paymentMethod 与 action 流程 | `https://developer.evonetonline.com/docs/paymentmethod-action-flow.md` |
| 各支付方式的请求/action 提示 | `https://developer.evonetonline.com/docs/easy-integration-tips.md` |
| 国际卡 3DS 认证与授权服务器 | `https://developer.evonetonline.com/docs/international-card-3ds-authentication-authorization-servers.md` |
| 幂等 | `https://developer.evonetonline.com/docs/api-idempotency.md` |
| 结果码 | `https://developer.evonetonline.com/docs/result-code.md` |

按所选支付方式再取对应地区页，例如 WeChat Pay：`https://developer.evonetonline.com/docs/wechat-pay.md`；各国示例见官方 Payment Methods → Payment Flow Example（`japan.md`、`south-korea.md`、`malaysia.md`、`indonesia.md`、`philippine.md`、`china.md`、`global.md`，均在 `https://developer.evonetonline.com/docs/` 下）。

### Step 2：API 文档

1. `https://developer.evonetonline.com/reference/post_payment.md`（体积大，按需要的 `paymentMethod.*` 分支阅读）
2. `https://developer.evonetonline.com/reference/get_payment-merchanttransid.md`
3. `https://developer.evonetonline.com/reference/post_payment-webhook-in-the-request-1.md`
4. `https://developer.evonetonline.com/reference/post_payment-merchanttransid-capture.md`
5. `https://developer.evonetonline.com/reference/post_payment-merchanttransid-refund.md`
6. `https://developer.evonetonline.com/reference/post_payment-merchanttransid-cancel.md`

## 流程

1. 结账页展示支付方式；用户输入后提交到**你的后端**（卡信息只在服务端，绝不落日志/库）。
2. 后端 `POST /payment`（认证头见 `shared/authentication.md`）。
3. 按响应处理：先看 `result.code`，再看 `payment.status`，再看 `action`。
4. 收 Webhook（最终状态）→ 幂等 → 返回纯文本 `SUCCESS`。
5. Webhook 未到：`GET /payment/{merchantTransID}` 兜底。
6. `authorized` 且未设 `captureAfterHours:"0"`：调用 Capture；退款/取消见 `shared/refund-capture-cancel.md`。

## 请求骨架（卡）

```json
{
  "merchantTransInfo": { "merchantTransID": "<≤32 唯一>", "merchantTransTime": "<ISO8601>" },
  "transAmount": { "currency": "HKD", "value": "100" },
  "paymentMethod": { "type": "card", "card": { "cardInfo": { "cardNumber": "<沙箱测试卡>", "expiryDate": "1231", "holderName": "Test User" } } },
  "captureAfterHours": "0",
  "allowAuthentication": true,
  "returnURL": "https://merchant.example/pay/return",
  "webhook": "https://merchant.example/api/evonet/webhook"
}
```

| 字段 | 说明 |
|---|---|
| `merchantTransInfo.merchantTransID` | String(32)，同 Store 唯一；查询/退款都用它。重复报 `C0009` / `C0010` |
| `paymentMethod.type` | `card` / `e-wallet` / `token` / `onlineBanking` / `bankTransfer` / `cash` / `buyNowPayLater` / `carrierBilling` / `points` / `prepaidCard`，结构体需与 type 对应 |
| `captureAfterHours` | `"0"` 立即请款；不传则 authorized 后必须手动 Capture |
| `allowAuthentication` | 是否 3DS，推荐 `true`；为 `true` 时 `returnURL` 必填 |
| `transInitiator.platform` / `userCreateIP` | 官方 OpenAPI **标为必填**（官方最小示例没带）。`platform`：WEB / WAP / APP / MINI / INWALLET 等；`userCreateIP`：用户终端 IP |
| `userInfo.email` | 官方 OpenAPI 标为必填 |
| `userInfo.reference` | 订阅/绑卡必填 |
| `encryptedCardInfo` | 加密卡信息字段（≤2048 字符），加密方式见官方 API Explorer |

钱包示例：`"paymentMethod": {"type":"e-wallet","e-wallet":{"paymentBrand":"Merpay"}}` + `"transInitiator":{"platform":"WEB","userCreateIP":"<IP>"}`。Alias 见 `shared/payment-methods.md`。

## 处理响应

```
result.code == "S0000" ?
├─ 否 → 失败：展示 result.message；按 result.category 处理（shared/result-codes.md）
└─ 是 → 看 payment.status
    ├─ authorized / captured / verified / identified → 成功态
    └─ verify_pending / auth_pending / identify_pending → 处理中：按 action.type 引导用户
```

| action.type | 处理 |
|---|---|
| `threeDSRedirect` | 跳转 `action.threeDSData.url`（3DS） |
| `redirectUser` | 跳转 `action.redirectData.url`（钱包/网银/部分 3DS） |
| `redirectInIframe` | 在 iframe 中打开 `redirectData.url` |
| `presentQRCode` | 用 `action.qrData.qrCode` 生成二维码，或展示 `qrDownloadURL` |
| `invokeWallet` | 用 `action.walletData.paymentString` 唤起钱包 App / SDK |
| `presentEcontext` | 展示 `action.econtext` 的付款码/账号等（便利店、银行转账） |

**不要按支付方式硬编码 action**：国际卡的 3DS 可能返回 `redirectUser` 或 `threeDSRedirect`（日本主体尤其如此），含义相同，都是跳转到给定 URL。永远按响应里的 `action.type` 分支。

## 3DS

- 请求 `allowAuthentication: true`；用户完成后回跳 `returnURL`。
- `authentication.preference`：`required`（认证失败不授权）/ `preferred`（认证失败仍可继续授权，可能收到 `authorized` 或 `declined`）。
- 沙箱 OTP：`123456`。日本 JCA 强制 3DS 的公告见官方 Changelog。

## Guardrails

- 卡号、CVV 不落日志、不入库；联调只用沙箱测试卡（`shared/test-cards.md`）。
- `merchantTransID` 重复 → `C0009` / `C0010`；超时重试要复用同一 `Idempotency-Key` 与同一请求体。
- 同一个 `merchantTransID` 的 `payment.status` 会变：Webhook 只发最终态，处理中态靠查询。
- 退款累计不得超过已请款金额（`B0013`），并受退款时限限制（`B0018`，各支付方式时限见 `shared/refund-capture-cancel.md`）。

## Do not use this branch when

- 没有 PCI 资质又要收卡 → `drop_in` / `linkpay`
- 需要 Apple Pay / Google Pay → 不支持，改 `drop_in` / `linkpay`
- 钱包订阅申请 Token → `variants/subscription-wallet.md`（`POST /paymentMethod`）
