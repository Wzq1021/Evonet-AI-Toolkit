# 电子钱包订阅（POST /paymentMethod）

钱包订阅不属于 Drop-in / LinkPay / Direct API 三个产品，直接用 `POST /paymentMethod` 申请 Token。**该接口只申请 Token，不扣款**（`transAmount.value` 不适用）。申请到 Token 后，**首次及后续所有扣款**都用 `POST /payment`（`type=token`）。

## Choose this branch when

- 目标是钱包类的自动续费/自动扣款：菲律宾 GCash/Maya、印尼 DANA、泰国 TrueMoney / Rabbit LINE Pay、马来西亚 TNG / Boost、韩国 Kakao Pay / Naver Pay、新加坡 GrabPay、香港 AlipayHK、中国大陆 Alipay

## Fetch docs before writing code

| 主题 | URL |
|---|---|
| 订阅集成指南（第 3 节：e-Wallet 订阅） | `https://developer.evonetonline.com/docs/subscription-integration-guide.md` |
| Payment Method API 概览 | `https://developer.evonetonline.com/docs/payment-method-api.md` |
| `POST /paymentMethod` | `https://developer.evonetonline.com/reference/post_paymentmethod-1.md` |
| `GET /paymentMethod` | `https://developer.evonetonline.com/reference/get_paymentmethod-1.md` |
| `POST /payment`（Token 扣款） | `https://developer.evonetonline.com/reference/post_payment.md` |
| 支付方式 Alias | `https://developer.evonetonline.com/docs/payment-methods-overview.md` |
| 订阅合规要点 | `https://developer.evonetonline.com/docs/manging-subscriptions-recurring-payments.md` |

## 流程

1. **申请 Token**：`POST /paymentMethod`

```json
{
  "merchantTransInfo": { "merchantTransID": "pm_u001", "merchantTransTime": "2026-12-16T19:06:00+08:00" },
  "transAmount": { "currency": "THB" },
  "paymentMethod": { "type": "e-wallet", "e-wallet": { "paymentBrand": "TrueMoney_Wallet" }, "recurringProcessingModel": "Subscription" },
  "userInfo": { "reference": "your_user_reference" },
  "transInitiator": { "userCreateIP": "203.0.113.10", "platform": "WEB" },
  "returnURL": "https://merchant.example/pay/return",
  "webhook": "https://merchant.example/api/evonet/webhook"
}
```

2. **用户授权**：响应里 `paymentMethod.status = tokenized_pending`，把用户重定向到 `action.redirectData.url` 在钱包侧授权。
3. **取 Token**：从 Webhook 或 `GET /paymentMethod?merchantTransID=…` 取 `token.value`，与 `userInfo.reference` 绑定存库。
4. **扣款**：首次及后续都 `POST /payment`：

```json
{ "paymentMethod": { "type": "token", "token": { "value": "<previously-saved-token>" }, "recurringProcessingModel": "Subscription" } }
```

5. **沙箱授权**：测试账号与步骤见官方订阅指南 3.2，**不要把账号密码写进代码或仓库**。

## Guardrails

- 不要把 `POST /paymentMethod` 当成「已收款」；它不扣款。
- `userInfo.reference` 必填且取自服务端会话。
- 合规要点同 `variants/subscription-card.md`（T&C、取消订阅、保留证据）。
- 钱包 Alias 必须来自 `shared/payment-methods.md` / 官方文档，不要猜（如 `TrueMoney_Wallet`）。
- 很多钱包不支持退款（见 `shared/refund-capture-cancel.md` 的退款表），产品设计要提前考虑。

## Do not use this branch when

- 卡 / Apple Pay / Google Pay 订阅 → `variants/subscription-card.md`
