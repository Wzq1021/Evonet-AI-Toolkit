# 代码模板

> 生成集成代码时以这里为准。凭据一律用占位符并从环境变量读取。

## 参考实现（已用 mock 验证）

仓库 `examples/node-dropin/`（零依赖 Node.js）：

| 文件 | 内容 |
|---|---|
| `evonet-client.js` | 认证头、`DateTime`、幂等键、超时、`callOk`/`isPaid` 判定 |
| `server.js` | 建单（`POST /interaction`）、服务端查询确认、Webhook（纯文本 `SUCCESS` + 幂等 + 查询复核）、退款 |
| `public/index.html` | Drop-in 初始化与四个回调；LinkPay 跳转 |
| `public/return.html` | `returnUrl` 落地页：服务端确认后再展示结果 |
| `test.js` | 对 mock Evonet 的端到端断言（`npm test`） |

其它后端语言（Java/Python/Go/PHP 等）：按同一结构移植，必须保留的要点——

1. 请求头：`Authorization`(SignKey)、`KeyID`、`SignType: Key-based`、`DateTime`(ISO 8601 带时区)、`Content-Type: application/json`、`Idempotency-Key`。
2. 金额用字符串、主单位；`merchantTransID` / `merchantOrderID` ≤ 32。
3. 用 `result.code == "S0000"` 判定调用成功，再看状态；Drop-in/LinkPay 用三要素判定已支付。
4. Webhook 返回**纯文本** `SUCCESS`；幂等；关键业务查询复核。
5. 退款用交易号 `merchantTransID`，不是订单号。
6. 超时重试复用同一个 `Idempotency-Key` 和请求体。

## curl 速查

```bash
export EVONET_KEY_ID='<KEY_ID>'
export EVONET_SIGN_KEY='<SIGN_KEY>'
BASE=https://sandbox.evonetonline.com
NOW=$(date +%Y-%m-%dT%H:%M:%S%:z)

# 创建 Drop-in / LinkPay 订单（返回 sessionID 与 linkUrl）
curl -sS "$BASE/interaction" \
  -H "Authorization: $EVONET_SIGN_KEY" -H "KeyID: $EVONET_KEY_ID" \
  -H "SignType: Key-based" -H "DateTime: $NOW" \
  -H "Content-Type: application/json" -H "Idempotency-Key: order_demo_001" \
  -d '{
    "merchantOrderInfo": {"merchantOrderID":"orderdemo001","merchantOrderTime":"'"$NOW"'"},
    "transAmount": {"currency":"HKD","value":"100"},
    "returnUrl": "https://merchant.example/return",
    "webhook": "https://merchant.example/api/evonet/webhook",
    "userInfo": {"reference":"user_001","email":"buyer@example.com"}
  }'

# 查询订单结果
curl -sS "$BASE/interaction/orderdemo001" \
  -H "Authorization: $EVONET_SIGN_KEY" -H "KeyID: $EVONET_KEY_ID" \
  -H "SignType: Key-based" -H "DateTime: $NOW" -H "Content-Type: application/json"

# 查询单笔交易
curl -sS "$BASE/payment/<merchantTransID>" -H "Authorization: $EVONET_SIGN_KEY" -H "KeyID: $EVONET_KEY_ID" \
  -H "SignType: Key-based" -H "DateTime: $NOW" -H "Content-Type: application/json"

# 请款 / 退款 / 取消（路径相同，仅动作不同）
curl -sS "$BASE/payment/<merchantTransID>/refund" \
  -H "Authorization: $EVONET_SIGN_KEY" -H "KeyID: $EVONET_KEY_ID" \
  -H "SignType: Key-based" -H "DateTime: $NOW" \
  -H "Content-Type: application/json" -H "Idempotency-Key: refund_demo_001" \
  -d '{"merchantTransInfo":{"merchantTransID":"refunddemo001","merchantTransTime":"'"$NOW"'"},"transAmount":{"currency":"HKD","value":"10"}}'
```

> macOS 自带的 `date` 不支持 `%:z`，可改用 `date +%Y-%m-%dT%H:%M:%S%z` 后手工插入冒号，或用 Node/Python 生成。

## Direct API 请求骨架

字段含义见 `direct-api.md`。卡号只用沙箱测试卡（`test-cards.md`）。

```json
{
  "merchantTransInfo": { "merchantTransID": "<≤32 唯一>", "merchantTransTime": "<ISO8601>" },
  "transAmount": { "currency": "HKD", "value": "100" },
  "paymentMethod": { "type": "card", "card": { "cardInfo": { "cardNumber": "<测试卡>", "expiryDate": "1231" } } },
  "captureAfterHours": "0",
  "allowAuthentication": true,
  "returnURL": "https://merchant.example/pay/return",
  "webhook": "https://merchant.example/api/evonet/webhook"
}
```

## .env.example

```bash
EVONET_KEY_ID=<KEY_ID>
EVONET_SIGN_KEY=<SIGN_KEY>
EVONET_BASE_URL=https://sandbox.evonetonline.com
EVONET_SDK_ENV=UAT
PUBLIC_BASE_URL=https://your-public-host.example
```

## 代码评审清单（交付前自查）

- [ ] SignKey/KeyID 不在前端、仓库、日志里
- [ ] 沙箱/生产的 key、base URL、SDK `environment` 分离
- [ ] 每个写请求有 `Idempotency-Key`，超时重试复用
- [ ] 以 `result.code == "S0000"` + 状态判定，不以 HTTP 状态判定
- [ ] 发货/开通以 Webhook 或服务端查询为准，不以前端回调/`returnUrl` 为准
- [ ] Webhook 纯文本 `SUCCESS`、幂等、失败返回非 200
- [ ] Direct API：`authorized` 有后续 Capture（或 `captureAfterHours:"0"`）；Drop-in / LinkPay：请款方式由商户配置决定，已列待确认
- [ ] 退款用 `merchantTransID`，校验累计退款不超过已请款金额
- [ ] 订阅：token 与 `userInfo.reference` 绑定存库；取消订阅时停用 token
