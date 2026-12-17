# Scenario Router（场景路由）

把商户的自然语言需求归一化为结构化的 `scenario_profile`，校验组合是否合法，再路由到对应的 variant 文件。

- 画像 schema：`../shared-models/scenario-profile.yaml`
- 澄清流程（问什么、何时跳过）定义在 `SKILL.md` 的 Phase 1；本文件负责**选型依据、校验、归一化输出、路由**。

## 1. 三种集成方案对比

> 来源：官方 Payment Demo & Comparison。

| 维度 | LinkPay | Drop-in | Direct API |
|---|---|---|---|
| 用户体验 | 跳转到 Evonet 托管的收银台页面 | 嵌入商户页面的 SDK 组件，外观可定制 | 完全自建 UI 与流程，在商户站内完成 |
| 集成难度 | 低：一个重定向链接 | 中：前端 SDK + 后端建单 | 高：全部自建 |
| 定制程度 | 有限（可换 Logo） | 高（颜色/字体/圆角/布局） | 完全可定制 |
| 支付类型 | 一次性、已存卡、循环/订阅 | 同左 | 同左 |
| PCI-DSS | 负担最低 | 负担降低 | 商户全责，需 SAQ-D |
| 后端入口 | `POST /interaction` → `linkUrl` | `POST /interaction` → `sessionID` | `POST /payment` |
| Apple Pay / Google Pay | ✅ | ✅ | ❌ |
| 结果确认 | Webhook / returnUrl / `GET /interaction` | SDK 回调 + Webhook / `GET /interaction` | 响应 + Webhook / `GET /payment` |

`POST /interaction` 一次同时返回 `sessionID` 与 `linkUrl`，选 Drop-in 还是 LinkPay 只取决于用哪一个。

## 2. 推荐逻辑（给「Based on your project, I recommend…」用）

| 信号 | 推荐 |
|---|---|
| 需求/项目含 订阅、循环、代扣、续费、subscription、recurring、auto-debit | 场景 = 订阅（见 §5） |
| 没有前端或前端极简、想最快上线、发链接收款、线下/社交分享 | `linkpay` |
| 已有自定义结账页（React/Vue 表单），想统一风格但不想收原始卡信息 | `drop_in` |
| 完全自控 UI + 纯服务端流程，且有 PCI-DSS（SAQ-D）资质 | `direct_api` |
| 需要 Apple Pay / Google Pay | `drop_in` 或 `linkpay`（Direct API 不支持） |
| 团队没有 PCI 资质 | 排除 `direct_api` |
| 目标市场：东南亚/日韩/港台 | 卡 + 本地钱包（查 `shared/payment-methods.md`） |
| 无法判断 | 卡 + `drop_in` |

## 3. 校验规则

### 合法组合

- `drop_in | linkpay | direct_api` + `one_time`
- `drop_in | linkpay | direct_api` + `saved_card`（绑卡 / 一键支付）
- `drop_in | linkpay | direct_api` + 卡 `subscription | unscheduled | cof`
- `drop_in | linkpay` + Apple Pay / Google Pay（含订阅）
- 钱包订阅：独立流程 `POST /paymentMethod`（不属于三种方案）

### 非法或需要先问的组合

| # | 条件 | 处理 |
|---|---|---|
| 1 | Apple Pay / Google Pay + `direct_api` | **拒绝**，改 `drop_in` 或 `linkpay`，并告知用户 |
| 2 | Apple Pay / Google Pay 订阅 + `direct_api` | **拒绝**，只支持 Drop-in / LinkPay |
| 3 | `direct_api` + 卡 + 用户无 PCI 资质或不想承担 | **先问，不自动改写**：给出 `drop_in` / `linkpay` 备选，由用户决定（PCI 门禁，见 SKILL.md） |
| 4 | 钱包订阅选了三种方案之一 | 改走 `variants/subscription-wallet.md`，并说明原因 |
| 5 | `direct_api` 且 `allowAuthentication=true` 无 `returnURL` | 补 `returnURL`（官方要求）。注意：`POST /interaction`（Drop-in / LinkPay）的请求体**没有** `allowAuthentication` / `captureAfterHours`，那两种方案的 3DS 与请款方式由 Evonet 商户配置决定，不是请求参数 → 写进待确认项 |
| 6 | 订阅 / 绑卡 / 一键支付 缺 `userInfo.reference` | 必须补，Evonet 用它关联 Token。另：官方 OpenAPI 把 `userInfo.reference` 与 `userInfo.email` 标为 `POST /interaction` 必填，`POST /payment` 的必填为 `userInfo.email`、`transInitiator.platform`、`transInitiator.userCreateIP` |
| 6b | `COF`（一键支付）+ `drop_in` / `linkpay` | 官方 `POST /interaction` 的 `recurringProcessingModel` 枚举只有 `Subscription` / `Unscheduled`，`COF` 只出现在 `POST /payment`。**先问**：用 `Subscription`/`Unscheduled` 绑卡，还是改 Direct API，并列入待确认 |
| 7 | 币种或支付方式商户未开通 | 提示联系客户经理（对应 `B0006` / `B0007` / `B0046`），列入待确认项 |
| 8 | 香港主体 + 非 Visa/Mastercard/JCB 的卡品牌；日本主体 + 非 Visa/MC/JCB/AmEx/Diners 的卡品牌 | 提示：官方 Easy Integration Tips 按商户主体限制了支持的卡品牌 |
| 9 | 目标支付方式不在 `payment-methods.md` 的地区列表里 | 不要猜 Alias，列入待确认并去官方 Payment Methods Overview 核对 |
| 10 | `environment=PROD` | 不自动执行任何写操作；先确认密钥与 endpoint 来自客户经理/商户门户 |
| 11 | Webhook 地址是 localhost / 非 HTTPS | 提示 Evonet 访问不到；本地开发需公网隧道 |
| 12 | Apple Pay 在本地或非 HTTPS 域名测试 | 提示：Apple 要求 HTTPS 域名，且需完成域名验证 |

## 4. 归一化输出格式

```yaml
scenario_profile:
  market: [HK]
  currency: [HKD]
  payment_method_type: [card, e-wallet]     # card / e-wallet / onlineBanking / bankTransfer / cash / buyNowPayLater / carrierBilling / points / prepaidCard / applePay / googlePay
  payment_brand: [Octopus]                  # 钱包 / 本地支付的 Alias，来自 payment-methods.md
  integration_mode: drop_in                 # drop_in / linkpay / direct_api / payment_method_api（钱包订阅）
  scenario: one_time                        # one_time / saved_card / subscription / unscheduled / cof / auth_only
  recurring_processing_model: null          # Subscription / Unscheduled / COF
  authentication_3ds: true
  capture_mode: immediate                   # immediate / delayed / manual
  environment: UAT
  stack: { backend: node, frontend: react }
  notification: { webhook_url: "https://…", return_url: "https://…" }
  capabilities: { refund: true, partial_refund: true, dispute: false }
  notes: []                                 # 如 "PCI-DSS: certified"
workflow_branch: drop-in
variant_file: references/variants/drop-in.md
```

## 5. 路由到 variant

| 集成方案 | 场景 | Variant 文件 | 另需读取 |
|---|---|---|---|
| `drop_in` | 一次性 / 绑卡 | `variants/drop-in.md` | `shared/drop-in-frontend.md` |
| `linkpay` | 一次性 / 绑卡 | `variants/linkpay.md` | |
| `direct_api` | 一次性 / 绑卡 | `variants/direct-api.md` | |
| `drop_in` / `linkpay` | 含 Apple Pay / Google Pay | 对应方案文件 + `variants/wallet-pay.md` | |
| 任一方案 | 卡 订阅 / 按需代扣 / 一键支付 | 对应方案文件 + `variants/subscription-card.md` | |
| `payment_method_api` | 钱包订阅 | `variants/subscription-wallet.md` | `variants/subscription-card.md` 的合规章节 |

所有分支都要读：`shared/authentication.md`、`shared/webhooks.md`、`shared/refund-capture-cancel.md`；失败排查读 `shared/troubleshooting.md`；联调读 `shared/test-cards.md`。有争议/拒付需求再读 `shared/dispute.md`。

## 6. 示例

**例 1** 「接入 Evonet 日本 JPY，信用卡 + PayPay，用 Drop-in」
```yaml
scenario_profile: { market: [JP], currency: [JPY], payment_method_type: [card, e-wallet], payment_brand: [Paypay], integration_mode: drop_in, scenario: one_time, authentication_3ds: true, environment: UAT }
variant_file: references/variants/drop-in.md
```

**例 2** 「SaaS 月度订阅，要 Apple Pay，没有 PCI 资质」
→ 排除 Direct API；`drop_in` 或 `linkpay`；`scenario: subscription`；Apple Pay 订阅仅限这两种；读 `variants/drop-in.md` + `variants/wallet-pay.md` + `variants/subscription-card.md`。

**例 3** 「泰国 TrueMoney 钱包自动续费」
→ `integration_mode: payment_method_api`；读 `variants/subscription-wallet.md`；后续扣款走 `POST /payment`（type=token）。

**例 4（拒绝）** 「Direct API 接 Google Pay」
→ 规则 #1：Direct API 不支持 Google Pay，改 `drop_in` / `linkpay`，并说明原因。
