# 订阅、循环扣款与一键支付（卡 / Apple Pay / Google Pay）

首次交易是 **CIT（用户发起）**，完成绑定并支付，Evonet 返回 Token（前缀 `pmt_`）；后续是 **MIT（商户发起）**，只需 Token。钱包订阅是另一条流程，见 `variants/subscription-wallet.md`。

## Choose this branch when

- `scenario` 是 `subscription` / `unscheduled` / `cof`，且支付方式是卡、Apple Pay 或 Google Pay
- 用户提到 订阅、循环扣款、自动续费、按需代扣、一键支付、记住卡、免密支付

## Fetch docs before writing code

取不到时重试一次，仍失败就告知用户，不要凭记忆猜 API 契约。

| 主题 | URL |
|---|---|
| 订阅集成指南（三方案 + Apple/Google + 钱包） | `https://developer.evonetonline.com/docs/subscription-integration-guide.md` |
| 订阅与循环支付管理（合规要点） | `https://developer.evonetonline.com/docs/manging-subscriptions-recurring-payments.md` |
| `POST /payment`（MIT 与 `isFirstCITTxn` 等字段） | `https://developer.evonetonline.com/reference/post_payment.md` |
| `POST /interaction`（Drop-in / LinkPay 首次） | `https://developer.evonetonline.com/reference/post_interaction.md` |
| `GET /interaction/{id}`（取 Token） | `https://developer.evonetonline.com/reference/get_interaction-merchantorderid.md` |
| interaction 通知（`Tokenized`） | `https://developer.evonetonline.com/reference/post_interaction-webhook.md` |
| 迁移其它 PSP 的 Token（如适用） | `https://developer.evonetonline.com/docs/token-migration-from-other-psp.md` |

## 模型

`paymentMethod.recurringProcessingModel`：

| 值 | 含义 |
|---|---|
| `Subscription` | 订阅（固定周期） |
| `Unscheduled` | 按需代扣（Auto-debit） |
| `COF` | 一键支付（Card on File）。**只出现在 `POST /payment` 的枚举里**；`POST /interaction`（Drop-in / LinkPay）的枚举只有 `Subscription` / `Unscheduled` |

## 首次（三选一）

| 方案 | 请求 | 追加字段 |
|---|---|---|
| Direct API | `POST /payment` | `userInfo.reference` + `paymentMethod.recurringProcessingModel` |
| Drop-in | `POST /interaction` | 同上；前端用 `sessionID` 初始化 |
| LinkPay | `POST /interaction` | 同上；用户需在页面**勾选同意条款**才会生成 Token |

```json
{
  "userInfo": { "reference": "your_user_reference" },
  "paymentMethod": { "recurringProcessingModel": "Subscription" }
}
```

响应/通知里取 `paymentMethod.token.value`（`pmt_…`，与 `userInfo.reference` 绑定存库）、`paymentMethod.recurringReference`、`paymentMethod.token.status`（`enabled`）。Drop-in/LinkPay 从 Webhook 或 `GET /interaction` 取 Token；`merchantOrderInfo.status` 为 `Tokenized` 表示 Token 已生成。

订阅描述类字段（`POST /interaction` 的 `paymentMethod`）：`recurringProcessingPeriod`（day/hour/minute/month/year，用于前端提示）、`recurringProcessingCount`、`recurringPaymentStartDate`、`billingAgreement`、`trialBilling`（`label`、`amount`、`trialProcessingPeriod`、`trialProcessingCount`）。

## 后续扣款（MIT，所有方案统一）

```json
POST /payment
{
  "merchantTransInfo": { "merchantTransID": "sub_20270116_u001", "merchantTransTime": "2027-01-16T10:00:00+08:00" },
  "transAmount": { "currency": "HKD", "value": "100" },
  "paymentMethod": { "type": "token", "token": { "value": "pmt_9a4a8a6355c044ce80903ce3d860eacb" }, "recurringProcessingModel": "Subscription" },
  "captureAfterHours": "0",
  "allowAuthentication": false,
  "webhook": "https://merchant.example/api/evonet/webhook"
}
```

- `captureAfterHours:"0"` 立即请款；不传则必须手动 Capture。
- MIT 一般 `allowAuthentication:false`（持卡人不在场）。
- 每期用新的 `merchantTransID`；重试同一期用同一个 `Idempotency-Key`。
- 结果同样以 Webhook 为准。
- Evonet 不替你调度：在 T&C 披露的周期内由你自己的系统触发扣款。

**零额授权**：特殊场景可用 `amount=0` 的 ASI 作首次 CIT（`paymentMethod.isFirstCITTxn=true`）。ASI 及其后续支付的通过率取决于发卡行；ASI 之后的支付发生拒付，责任在商户。

## Apple Pay / Google Pay 订阅

**只支持 Drop-in 和 LinkPay，不支持 Direct API。** 请求结构同上；后续扣款同样 `POST /payment` + token。Google Pay 循环只支持 `Subscription` 与 `Unscheduled`。开通细节见 `variants/wallet-pay.md`。

## 合规要点（官方 Managing Subscriptions）

- **T&C 必须写清**：扣款频率、订阅时长、变额扣款的计算方式、续费前的通知。Drop-in 可用 SDK `uiOption.TnC` 嵌入；LinkPay / Direct API 需在最终下单前向用户展示。
- 首次交易建议带 CVC 并做 3DS，以便责任转移。
- **取消订阅**：立刻删除/停用本地 `pmt_` Token，防止误扣；向用户发送取消确认（邮件/短信）；保留取消请求与通知时间戳（拒付时作为证据）。
- 可选：调用官方 Delete paymentMethod API 通知 Evonet 循环关系已结束。

## 代码要点

- Token 与 `userInfo.reference` 绑定存库（加密存储，不入日志）；**用户标识取自服务端会话**，不要信任前端传来的 `userInfo.reference` 或 Token（否则一个用户能扣另一个用户的卡）。
- 扣款任务要幂等：同一期同一用户只扣一次（`merchantTransID` 按「用户+周期」生成并落库）。
- 失败重试策略由商户定义（Evonet 不替你重试）；失败原因看 `payment.failureCode` / `failureReason`。
- 提供「取消订阅」入口并停用 Token。

## Guardrails

- 不要在日志里打印 Token 全文。
- 取消订阅后继续扣款会引发 “Subscription Not Recognized” 类拒付，风险在商户。
- 订阅 + Direct API + 卡仍受 PCI 门禁约束（`variants/direct-api.md`）。

## Do not use this branch when

- 钱包订阅（GCash、DANA、TrueMoney、TNG、Kakao Pay 等）→ `variants/subscription-wallet.md`
- 只是一次性支付 → 对应的 `drop-in` / `linkpay` / `direct-api`
