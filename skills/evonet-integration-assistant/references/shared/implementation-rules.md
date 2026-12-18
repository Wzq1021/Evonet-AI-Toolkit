# 实现规则（Phase 3 必读）

> 从 SKILL.md 拆出，避免 Phase 1/2 时把实现细节全部载入上下文。**进入 Phase 3 写任何代码之前必须读完本文件。** 与 SKILL.md 的「必须交付的清单」「交付前自查」配合使用。

## 关键实现陷阱

1. **`result.code=S0000` 只表示调用成功**，不是支付成功；必须再看 `payment.status`（单笔）或三要素（订单）。HTTP 状态也不是业务状态。
2. **不要仅凭前端回调发货**：Drop-in 的 `payment_completed`、LinkPay 的 `returnUrl?result=success` 都只是用户端信号，**服务端查询或 Webhook 才是依据**。
3. **Webhook 必须幂等**：只发最终态；按 15/15/30/180/1800/1800/1800/1800/3600 秒重推；流程：校验来源 → 校验金额币种 → 去重 → 状态更新 → 应答。
4. **应答格式精确**：纯文本 `SUCCESS`（不是 JSON）。业务异常时返回非 200 让其重推。
5. **官方未提供 Webhook 签名**：叠加来源 IP 白名单 + 关键业务查询复核（`shared/webhooks.md`）。
6. **`Idempotency-Key` ≤ 64 字符**；超时重试**复用同一个 key 与同一请求体**；`merchantTransID` / `merchantOrderID` ≤ 32 且唯一，两者是不同机制。
7. **Direct API：`authorized` 必须有后续 Capture**（或下单 `captureAfterHours:"0"`），否则资金不结算。**Drop-in / LinkPay 的 `POST /interaction` 没有这两个参数**，请款方式由 Evonet 商户配置决定：写进待确认项，并在联调时确认订单最终是 `captured`；若停在 `authorized`，再用 Capture 接口收口并找客户经理调整配置。
8. **退款用交易号 `merchantTransID`，不是订单号**；累计不得超过已请款金额；很多钱包不支持 API 退款（`shared/refund-capture-cancel.md`）。
9. **按响应 `action.type` 分支**，不要按支付方式硬编码（国际卡 3DS 可能是 `redirectUser` 或 `threeDSRedirect`）。
10. **字段长度按 UTF-8 字节计**。金额是字符串、主单位。
11. **订阅**：`userInfo.reference` 取自服务端会话，不信任前端；Token 与用户绑定存库、不入日志；后续扣款走 `POST /payment` + token；取消订阅立即停用 Token（`variants/subscription-card.md`）。
12. **`returnURL` / `returnUrl` 不要直接信任前端传入**：服务端按白名单校验后再转发。
13. **前端永远不直接调用 Evonet**，也不接触 SignKey。

## 状态映射

**单笔交易 `payment.status`：**

| 状态 | 含义 |
|---|---|
| `verify_pending` | 卡 3DS 认证处理中 |
| `verified` | 仅认证交易：认证完成 |
| `auth_pending` | 钱包等待用户支付 / 卡授权处理中 |
| `authorized` | 卡授权成功，待请款（可 Cancel） |
| `captured` | **支付成功** |
| `declined` | 失败；看 `failureCode` / `failureReason` |
| `verify_declined` / `identify_declined` | 3DS / 身份验证失败（`preferred` 场景可能继续授权） |
| `cancel_pending` / `cancelled` | 取消处理中 / 已取消 |
| `capture_pending` | 请款处理中（官方 OpenAPI 枚举是 `capture_pending`；部分文字说明写成 `captured_pending`，以枚举为准） |
| `refund_pending` / `refunded_full` / `refunded_partial` | 退款处理中 / 全额 / 部分 |

**订单（Drop-in / LinkPay）成功三要素：** `result.code=="S0000"` 且 `merchantOrderInfo.status=="Paid"` 且 `transactionInfo.status=="captured"`。订阅生成 Token 时订单状态为 `Tokenized`。

## 最小实现（后端）

**规则：前端不直接调用 Evonet，每次调用都经过持有 SignKey 的商户接口。**

- 建单：`POST /interaction`（Drop-in / LinkPay）或 `POST /payment`（Direct API）
- Webhook 接收接口（`webhook` 地址）
- 查询兜底：`GET /interaction/{id}` 或 `GET /payment/{id}`
- 退款（含部分）；有授权后请款流程的再加 Capture / Cancel
- Drop-in 另加前端 JS；LinkPay 另加 returnUrl 落地页（服务端确认后再展示结果）
- 订阅另加：Token 存储、后续扣款任务、取消订阅
- 钱包订阅另加：`POST /paymentMethod` 与授权跳转
- 争议（若用户确认）：证据保存清单与内部流程；**不要**编造争议 API

## 请求前校验（强制）

每个出站 Evonet 调用前都要有校验层：必填字段非空（抛出清晰错误，而不是空指针）、类型与约束（长度、枚举、金额格式、日期格式）、快速失败。

## 连通性与关键路径测试（强制，不可跳过）

每个出站接口至少一个可运行测试，结构为：

1. 读配置（与生产代码同一机制）
2. 构造最小合法请求
3. 发送到沙箱
4. 断言：HTTP 返回且 `result.code` 存在（沙箱可能拒绝测试数据，但收到响应即证明连通）
5. 打印通过/失败与 `result.code` / `result.message`

各方案必测接口：

| 方案 | 必测 |
|---|---|
| Drop-in / LinkPay | `POST /interaction`、`GET /interaction/{id}`、`POST /payment/{id}/refund` |
| Direct API | `POST /payment`、`GET /payment/{id}`、`POST /payment/{id}/refund`，授权/请款流程再加 capture / cancel |
| 订阅（卡） | 上面 + Token 扣款 `POST /payment`（type=token） |
| 钱包订阅 | `POST /paymentMethod`、`GET /paymentMethod` |

另外必须有 **Webhook 处理器测试**：纯文本 `SUCCESS`、重复通知幂等、非法 JSON 返回非 200。

每个测试文件顶部写明怎么运行、通过标准、常见失败提示。**测试必须读配置，不硬编码占位凭据，改好配置即可直接运行。**

## 用 MCP 在沙箱验证（如已连接）

优先用工具验证，不要让用户手拼 curl：

| 目的 | 工具 |
|---|---|
| 确认凭据与连通 | `get_config` → `check_connection`（`C0005` 表示鉴权通过） |
| Drop-in / LinkPay | `create_interaction` → `get_interaction`（`paid` 为 true 才算成功） |
| Direct API | `create_payment` → 按 `nextStep` 处理 3DS/跳转 → `get_payment` |
| 请款/退款/取消 | `capture_payment` / `refund_payment` / `cancel_payment` |
| 钱包订阅 | `create_payment_method` → 用户授权 → `get_payment_method` → `create_payment`（type=token） |
| 查资料 | `list_test_cards`、`list_payment_methods`、`explain_result_code`、`get_status_guide`、`describe_api` |

- 需要 3DS / 跳转 / 二维码时，把 `action` 里的 URL 或二维码交给用户在浏览器完成，再用查询确认最终状态。
- 失败时用 `explain_result_code` 给官方建议，不要凭经验猜。
- MCP 默认拒绝在生产环境写；除非用户明确要求并已设置 `EVONET_ALLOW_PROD_WRITES=true`，不要尝试绕过。
- MCP 不可用或没有沙箱账号时，退回生成 curl / 代码 + 手工验证步骤，并提示联系客户经理（contact@evonetglobal.com）获取测试账号。**没有真实跑过的，不要声称已验证。**

## 调试日志（强制）

生成的代码里，每次出站 Evonet 调用与每次 Webhook 接收都写入项目根目录的 `evonet_debug.log`（已加入 `.gitignore`），一行一条：

```
[Evonet][{ISO时间}][{METHOD} {endpoint}] req={脱敏请求体} status={HTTP状态} res={脱敏响应体}
[Evonet][{ISO时间}][WEBHOOK] body={脱敏通知体}
```

- 脱敏：卡号只留后四位，CVV / SignKey / `Authorization` 头 / 完整 Token 不写入。
- 日志文件用于排障时提供证据；生产环境按需关闭或轮转，并保证文件不被 Web 访问。

## 交付说明必带的两小段

- **合规提示**：简述与所选方案相关的合规点（如 Direct API 处理卡数据需 PCI DSS 资质；Drop-in / LinkPay 卡数据不经过商户服务器），依据官方 FAQ，不自行扩展法律结论。
- **所依据的文档与校验假设**：列出本次实际读取的官方文档页（URL）和没有官方依据、按假设处理的点（如请款方式由商户配置决定）。

## 下一步指引（交付说明末尾）

按顺序告诉用户：① 向客户经理（contact@evonetglobal.com）获取沙箱 KeyID/SignKey 并写入环境变量；② 跑连通性测试；③ 沙箱走一遍支付、Webhook、退款；④ 对照 Go-live Checklist 自查；⑤ 切生产（单独的密钥与 Base URL）。

## 禁止

- 不要在官方文档没有依据时声称某字段必填
- 不要仅凭前端回调或 `returnUrl` 标记支付成功
- 不要凭记忆编造 CDN 地址、SDK 参数、字段名、Alias
- 不要在测试里写占位凭据（`YOUR_KEY` 之类）
- 不要在代码、文档、测试里写任何看起来像真实密钥的字符串，一律用 `<KEY_ID>` / `<SIGN_KEY>` 占位
- 不要转录官方文档里的测试账号/密码
- 不要对生产环境发起真实交易
