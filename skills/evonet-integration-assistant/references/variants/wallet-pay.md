# Apple Pay / Google Pay

**只支持 Drop-in 与 LinkPay，不支持 Direct API。** 商户侧几乎不需要额外开发，主要是开通与验证。

## Choose this branch when

- `payment_method_type` 含 `applePay` 或 `googlePay`
- 集成方案是 `drop_in` 或 `linkpay`（否则按 `router.md` 规则 #1 拒绝并改选）

## Fetch docs before writing code

| 主题 | URL |
|---|---|
| Apple Pay | `https://developer.evonetonline.com/docs/apple-pay.md` |
| Google Pay | `https://developer.evonetonline.com/docs/google-pay.md` |
| Drop-in 集成步骤 | `https://developer.evonetonline.com/docs/drop-in-integration.md` |
| LinkPay 集成步骤 | `https://developer.evonetonline.com/docs/linkpay-integration-step.md` |
| 订阅（如需循环） | `https://developer.evonetonline.com/docs/subscription-integration-guide.md` |
| 责任转移说明 | `https://developer.evonetonline.com/docs/liability-shift.md` |

## Apple Pay

- **前提**：先完成 Drop-in / LinkPay 集成，Apple Pay 再通过配置开通。
- **域名验证（Drop-in 必需，沙箱与生产都要）**：向 Evonet 提供 **HTTPS 域名** → 向 Evonet 索取验证文件 `apple-developer-merchantid-domain-association` → 放到站点根目录 `/.well-known/` 下 → 用 `https://<你的域名>/.well-known/apple-developer-merchantid-domain-association` 能被 Apple 爬虫取到即通过（浏览器是下载还是显示都无所谓）。验证完成前 Apple Pay 不可用。
- **测试环境**：Apple 的安全要求决定了 **只能在 HTTPS 域名上测试，不能在 localhost 或非安全环境**。
- **沙箱测试**两种方式：① Evonet 协助测试（推荐）：集成后给 Evonet 一个有效的支付二维码，由 Evonet 代为完成并反馈结果；② 商户自测：使用官方文档里的 Apple Sandbox tester 账号与测试卡，需 iOS 18+、设备地区为美国或香港、网络出口也在这些地区；验证码短信发到 Evonet 内部手机，需 Evonet 同事转交。**账号、密码、卡号以官方文档为准，本 Skill 不转录，也不要写进代码或仓库。**
- 订阅：仅 Drop-in / LinkPay；设备/系统版本等细节官方订阅指南未写明，以 Evonet 客户经理答复为准，列入待确认项。

## Google Pay

- **无额外开发**：用 Drop-in / LinkPay 时通过配置开通。
- **Drop-in**：需向 Evonet 提供 **商户网站域名** 和 **结账流程（含截图/示例）**，由 Evonet 在 Google Pay API Console 登记商户。
- **LinkPay**：不需要额外信息，Evonet 后台直接配置。
- 支持 Visa、Mastercard 的信用卡/借记卡。
- 流程：用户选 Google Pay → 弹出支付面板 → 选卡确认 → Google 把支付令牌安全交给 Evonet → Evonet 处理并返回结果。
- 订阅：Google Pay 循环支付只支持 `Subscription` 与 `Unscheduled`；绑卡首单需 `isFirstCITTxn=true`（见 `post_payment.md` 的字段说明）。

## 代码层面要做的事

- 无需新增后端接口；沿用 `variants/drop-in.md` / `variants/linkpay.md` 的流程。
- Drop-in 前端：SDK 会按开通情况展示 Apple Pay / Google Pay 按钮。
- 把「向 Evonet 提供域名/结账流程、完成域名验证、Evonet 侧开通」列入方案文档的**待确认项**，并在 `SETUP_GUIDE.md` 里写成步骤。

## Guardrails

- 不要承诺「已开通」：开通动作在 Evonet 侧，没有对方确认就写成待办。
- 不要在代码、README、测试里写 Apple tester 的账号密码或测试卡号。
- Direct API 一律不支持，不要尝试用 `POST /payment` 拼 Apple/Google Pay。
