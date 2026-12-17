# 认证与请求规范

> 来源：官方 Direct API / Drop-in / LinkPay 集成步骤与 API Explorer。**所有接口**使用 KeyID + Key-based 认证，**无需额外签名或加解密**。

## 环境

| 环境 | Base URL | 说明 |
|---|---|---|
| 沙箱（UAT） | `https://sandbox.evonetonline.com` | 客户经理提供测试账号与 Test Merchant Services Portal |
| 生产 | `https://api.evonetonline.com` | 来自官方 Migration Guide；**以商户门户导出的生产密钥文件里的 endpoint 为准** |

生产密钥在 Evonet 商户门户（hub.evonetonline.com）导出：Getting Started → Exporting Your Production API Credentials。密钥文件不要通过明文邮件或公开仓库传递。

## 请求头

| Header | 必填 | 值 |
|---|---|---|
| `Authorization` | 是 | SignKey，如 `sk_sandbox_...` / 生产 key |
| `KeyID` | 是 | 如 `kid_...`，≤36 字符 |
| `DateTime` | 是 | ISO 8601，带时区，如 `2026-12-16T19:06:00+08:00` |
| `SignType` | 是 | 固定 `Key-based` |
| `Content-Type` | 是 | `application/json` |
| `Idempotency-Key` | 写操作强烈建议 | ≤64 字符，建议 UUID |
| `MsgID` | 否 | ≤32 字符，Evonet 不校验，原样回显，用于链路追踪 |

## 幂等（Idempotency-Key）

- 作用域是 Store ID，key 至少保留 24 小时。
- 超时后**用同一个 key 和同一份请求体**重试，Evonet 返回首次结果，不会重复扣款。
- 换了 key 或换了请求体就是一笔新请求。
- `merchantTransID`（≤32，同 Store 唯一）重复会返回 `C0010`/`C0009`，它和 Idempotency-Key 是两个独立机制：前者标识业务交易，后者保证重试安全。

## 通用响应规则

- HTTP 层成功不代表业务成功：看 `result.code`。`S0000` 才是接口调用成功。
- 非 `S0000` 时 `result.category` 给出 M/N/E/S/H/R 分类，见 `result-codes.md`。
- 字段长度按 **UTF-8 字节数**计算（中日韩字符 3~4 字节），超长报 `Field xxx invalid format`。
- 金额 `transAmount.value` 是**字符串、主单位**（`"12.34"`、JPY `"100"`）。

## 凭据安全（红线）

- SignKey / KeyID 只在服务端从环境变量或密钥管理服务读取，**绝不**写进前端、仓库、日志或对话。
- 示例代码一律用占位符 `<KEY_ID>` / `<SIGN_KEY>`；文档里出现的 `sk_sandbox_...` 是示例，不是真凭据。
- 日志里对 `Authorization` 脱敏；不打印完整 SignKey。
- 沙箱与生产的密钥、base URL、Drop-in SDK 的 `environment` 必须分开配置。
