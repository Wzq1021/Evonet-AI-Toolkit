# Drop-in 前端（SDK 集成）

> 来源：官方 Drop-in Integration Step、SDK Parameter Reference、SDK Event Reference、Card BIN Verification。生成前端代码前必须先取原文核对：
> `https://developer.evonetonline.com/docs/drop-in-integration.md`、`…/docs/sdk.md`、`…/docs/sdk-event-reference.md`、`…/docs/card-bin-verification.md`。
> **不要凭记忆编造 CDN 地址、SDK 参数名或事件名。**

## 加载 SDK

```html
<div id="dropInApp"></div>
<script src="https://cdn.jsdelivr.net/npm/cil-dropin-components@latest/dist/index.min.js"></script>
```

- 官方建议把 `index.min.js` 自托管一份，CDN 加载失败时兜底。
- 生产**锁定版本号**，不要用 `@latest`。

## 初始化

`sessionID` 来自后端 `POST /interaction` 的响应（16 位）。

```js
const sdk = new DropInSDK({
  id: '#dropInApp',            // 容器选择器
  type: 'payment',             // 固定值
  sessionID: '<from backend>',
  locale: 'en-US',             // en-US / zh-CN / zh-TW / ja-JP / ko-KR …
  mode: 'embedded',            // embedded | fullPage | bottomUp
  environment: 'UAT',          // 沙箱 UAT；生产 HKG_prod / BKK_prod / TYO_prod（按开户区域）
  appearance: { colorBackground: '#fff' },
  payment_completed: onCompleted,
  payment_failed: onFailed,
  payment_not_preformed: onNotPerformed,   // 官方事件名就是这个拼写
  payment_cancelled: onCancelled
});
```

必填：`id`、`type`、`sessionID`、`environment`、`mode`。可选参数分组（完整字段见官方 SDK 文档）：

| 分组 | 字段 |
|---|---|
| 语言 | `locale` |
| 流程 UI | `uiOption.card.showCardHolderName`、`uiOption.card.CVVForSavedCard`、`uiOption.card.showScanCardButton`、`uiOption.card.autoInvokeCardScanner`、`uiOption.TnC.showTnC / mode(checkbox｜click2accept) / url`、`uiOption.showSaveImage` |
| Card BIN 校验 | `verifyOption.isVerifyPaymentBrand`、`verifyOption.maxWaitTime`（默认 10 秒） |
| 外观 | `appearance.colorAction / colorBackground / colorBoxStroke / colorDisabled / colorError / colorFormBackground / colorFormBorder / colorInverse / colorBoxFillingOutline / colorPlaceholder / colorPrimary / colorSecondary`、各类 `*/font`、`borderRadius`、`logoPosition`；`columns`（两栏布局，默认 false） |

## 主流程事件

| 事件 | 返回 | 前端处理 |
|---|---|---|
| `payment_completed` | `{type, sessionID, merchantTransID, econtext?}` | 保存 `merchantTransID`；界面提示；**立刻让服务端查询确认**（便利店/银行转账等会带 `econtext`，需展示付款信息） |
| `payment_failed` | `{type, sessionID, merchantTransID?, code?, message?}` | 保存并展示 `message` |
| `payment_not_preformed` | `{type, sessionID, code?, message?}` | 支付调用**之前**出错，提示重试 |
| `payment_cancelled` | `{type, sessionID}` | 用户主动取消。**不要当失败**，交易结果以后端查询为准 |

`payment_not_preformed` 的标准码：`V0000`（格式）、`V0001`（缺失/为空）、`V0002`（值非法）、`B2001`（Session ID 不存在）、`B2002`（订单已支付）、`B2003`（订单已关闭）、`B2004`（支付错误）、`B2005`（无可用支付方式）、`B2006`（支付失败兜底）。

## 前端 → 服务端确认

```js
async function confirmOnServer(merchantOrderID) {
  const r = await fetch('/api/orders/' + encodeURIComponent(merchantOrderID));
  const j = await r.json();            // 服务端调用 GET /interaction/{id} 并按三要素判定
  return j.paid;
}
```

参考实现：仓库 `examples/node-dropin/public/index.html`。

## 可选：Card BIN 校验

开启 `verifyOption.isVerifyPaymentBrand: true` 后：

1. Pay 按钮默认置灰；用户输入卡号并离开输入框，通过 Luhn 校验且卡品牌在 Evonet 支持范围内时，SDK 触发 `payment_method_selected`。
2. 事件字段：`type`、`verificationID`（16 位 UUID）、`first6No`、`last4No`、`paymentBrand`，部分场景含 `paymentMethod`（`card` / `applepay` / `googlepay` / `token`）。
3. 商户校验后回调：`callbackVerification({ isValid: true|false, msg, id: verificationID })`；`isValid:true` Pay 才会激活，`false` 显示 `msg`（缺省为 “This card number is not supported.”）。
4. 超过 `maxWaitTime`（默认 10 秒）未响应或响应格式不对，按钮保持禁用并显示错误。用户改卡号后重新触发。
5. **不需要业务校验就不要开**，避免多余耗时和超时风险。

> 官方文档在这一节有不一致：事件名既写 `payment_method_select` 又写 `payment_method_selected`；回调既写 `dropInInstance.value.callbackVerification(...)` 又写 `sdk.callbackVerification(...)`。生成代码时以官方示例 `payment_method_selected` + 你持有的 SDK 实例为准，并在 `SETUP_GUIDE.md` 里注明让用户在沙箱实测。

## 前端测试页（建议生成）

给联调用一个最小页面（`checkout-test.html`），含：金额/币种输入、「创建订单」按钮、Drop-in 容器、结果日志面板（打印四个事件的完整 payload）、「向服务端确认」按钮。禁止在页面里出现任何 SignKey / KeyID。

## Guardrails

- 前端**永远不直接调用 Evonet**，所有调用经商户后端（SignKey 只在服务端）。
- 不要信任前端传来的金额、币种、用户标识：服务端用自己的订单数据建单。
- `sessionID` 一次性、有有效期，订单过期要重新建单。
- Apple Pay 测试必须 HTTPS 域名（见 `variants/wallet-pay.md`）。
