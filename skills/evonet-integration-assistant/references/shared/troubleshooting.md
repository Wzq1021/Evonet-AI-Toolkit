# 排障手册（按症状）

> 先读 `shared/result-codes.md` 找码；本文件按**症状**组织，给出排查顺序。原则：**先查再重试**。没读到真实响应（`result.code` / `result.message` / `result.category`）之前不要猜原因。

## 通用第一步

1. 拿到完整响应：`result.code`、`result.message`、`result.category`、`payment.status`、`payment.failureCode` / `failureReason`。
2. 用 `explain_result_code`（MCP）或 `shared/result-codes.md` 查官方含义与建议。
3. 用 `result.category` 判断大类：

| category | 含义 | 动作 |
|---|---|---|
| M | 商户配置问题 | 联系客户经理核对商户/Store/币种/支付方式配置；代码无需重试 |
| N | 接入不合法 | 修请求（字段、格式、重复 ID、状态不允许），修好再发 |
| E | 接口状态与处理错误 | **先查询交易当前状态**，再决定重试或人工处理 |
| S | Soft Decline | 引导用户重试、换卡或换支付方式 |
| H | Hard Decline | 不要重试同一张卡 |
| R | Risk declined | 风控拒绝，不要绕过，联系客户经理 |

## 症状 → 排查

### 1. 认证失败 / 所有请求都报错

| 现象 | 查什么 |
|---|---|
| `V0010` Signature error 或鉴权类报错 | `Authorization` 是否是 **SignKey**（不是 KeyID）；`KeyID` 是否与 SignKey 配对；`SignType` 是否为 `Key-based`；是否把沙箱 key 用在生产或反之；Base URL 是否与环境一致 |
| `V0003` Invalid API version | 官方提示：检查请求路径里的 API 版本；是否误用了旧版 API 的地址（见官方 Migration Guide） |
| `V0005` Request body is not a valid JSON | `Content-Type: application/json`；是否发了重复序列化的字符串 |
| `V0006` HTTP method not supported | GET/POST 用错 |
| `check_connection` 返回 `C0005` | **正常**：说明连通且鉴权通过（订单不存在） |
| 没有任何响应（超时/连接失败） | 网络与 Base URL；`DateTime` 格式需带时区；不要换 `Idempotency-Key` 重试（见 §5） |

### 2. 字段校验类（V / N 类）

- `V0001` 缺字段 / `V0007` 条件必填缺失 / `V0002` 值非法 / `V0000` 格式错：对照官方 API 文档里该字段的 M/O 与条件说明。
- **字段长度按 UTF-8 字节数**计算（中日韩字符 3–4 字节），不要按字符数数。
- 官方 OpenAPI 与官方示例有出入时（如 `transInitiator.platform`、`userInfo`），以返回的 `V0001` 字段名为准补齐。
- `C0010` / `C0009` `merchantTransID` 重复：每次**新**交易用新 ID；同一笔的重试请复用 `Idempotency-Key`，不是复用 ID 发新请求。

### 3. 支付没成功 / 状态不对

| 现象 | 查什么 |
|---|---|
| `result.code=S0000` 但没付款 | `S0000` 只是调用成功；看 `payment.status`：`verify_pending` / `auth_pending` 要按 `action` 引导用户 |
| 一直 `verify_pending` | 3DS 没完成；是否把用户导向了 `threeDSData.url` / `redirectData.url`；`returnURL` 是否可访问 |
| `authorized` 不变成 `captured` | 没设 `captureAfterHours:"0"` 也没调 Capture |
| Drop-in `payment_completed` 触发了但订单没改 | 前端回调不可靠：查 Webhook 是否到达、`GET /interaction` 三要素 |
| LinkPay 用户回跳了但没入账 | `returnUrl` 的 `result=success` 只是用户端跳转，**以 Webhook / 查询为准** |
| `B0012` 状态不允许此操作 | 先 `GET` 查当前状态再操作（如对未请款交易退款、对已 captured 的取消） |
| `B0006` / `B0007` / `B0046` 不支持的品牌/币种/支付方式 | 商户配置未开通；列入待确认，联系客户经理 |

### 4. Webhook 收不到 / 重复收

| 现象 | 查什么 |
|---|---|
| 完全收不到 | 地址必须是 Evonet 可访问的**公网 HTTPS**；防火墙是否放行出站 IP（官方 FAQ：8.212.28.186、容灾 18.140.151.69，以官方最新文档为准）；请求里是否真的传了 `webhook` |
| 反复重推 | 响应必须是**纯文本 `SUCCESS`** 且 HTTP 200；不要返回 JSON；业务异常时返回非 200 让其重推 |
| 重复通知导致重复发货 | 用 `eventCode + 交易/订单 ID + 状态` 做幂等键；先去重再处理 |
| 通知迟到 | 用 `GET /payment/{id}` 或 `GET /interaction/{id}` 兜底；查询结果不一定是最终状态，看 `status` |
| 怀疑伪造通知 | 官方未提供 Webhook 签名；做 IP 白名单 + 查询复核金额/币种/状态 |

### 5. 超时 / 疑似重复扣款

- 超时后**用同一个 `Idempotency-Key` 与同一请求体重试**（同 Store 24 小时内有效），不会重复扣款；换 key 或换请求体就是新请求。
- `I0028 Late response`：最终结果未知——**先查询交易状态或等 Webhook，再决定是否重试**，避免重复扣款。
- `E0002` / `E0003` / `E0004` / `P0098`：系统或 PSP 暂时不可用，稍后重试或换支付方式；同样先查状态。
- `I0094` / `P0094` 重复交易：核对是否已处理，不要盲目重发。

### 6. 3DS

- `allowAuthentication:true` 时 `returnURL` 必填。
- 沙箱 OTP：`123456`；失败场景见 `shared/test-cards.md`。
- `B0021` 认证高风险：让用户重新完成 3DS 或换卡。
- `B0026` / `P0101` / `I0101`：3DS 版本不支持/过低。
- 日本主体的 3DS 重定向 `action.type` 可能是 `redirectUser` 或 `threeDSRedirect`，处理方式相同。

### 7. 请款 / 退款 / 取消

| 码 | 含义与动作 |
|---|---|
| `B0013` | 累计请款/退款超过上限：核对已请款/已退款金额 |
| `B0014` | 金额须与原交易一致（部分场景） |
| `B0018` / `I0109` | 超过退款/取消时限：不要重试，改走其它流程或联系 Evonet |
| `I0112` | 退款失败：先查退款与原支付状态，确认没有已处理的退款再重试，并遵守幂等 |
| 退款用错 ID | 要用**交易号** `merchantTransID`，不是 Drop-in/LinkPay 的 `merchantOrderID` |
| 某支付方式不能退款 | 见 `shared/refund-capture-cancel.md` 的退款能力表 |

### 8. 订阅 / Token

- `C0008` Token 不存在、`B0015` / `B0016` Token 状态或范围不对、`I0108` Token 过期或无效：核对 Token 是否属于该 Store、是否已停用。
- `userInfo.reference` 缺失导致不生成 Token。
- LinkPay 订阅：用户没勾选同意条款则不生成 Token。
- 钱包订阅：`POST /paymentMethod` 只申请 Token，不扣款；状态 `tokenized_pending` 表示等待用户授权。
- Apple Pay / Google Pay 订阅只支持 Drop-in / LinkPay。

### 9. Drop-in 前端

- `payment_not_preformed` 的 `B2001`（Session ID 不存在）：`sessionID` 过期或错用；`B2002` 订单已支付；`B2003` 订单已关闭；`B2005` 无可用支付方式（多半是币种/支付方式未开通）。
- 页面空白：CDN 加载失败 → 用自托管的 `index.min.js` 兜底；`environment` 与后端环境不一致。
- Apple Pay 不出现：必须 HTTPS 域名，且已完成域名验证。

## 上报给 Evonet 时带什么

- 请求时间、`merchantTransID` / `merchantOrderID`、`Idempotency-Key`、`MsgID`（如有）、完整 `result`（含 `trace ID` / `error ID`，如 `E000x` 的返回里有）。**不要**带 SignKey 或完整卡号。
