# Evonet Developer MCP Server

[English](./README.md) | **简体中文**

把 AI 编码助手连接到 Evonet 沙箱支付 API 的 MCP 服务：在 IDE 里直接创建 Drop-in / LinkPay 订单、发起支付、查询、请款、退款、取消、申请钱包订阅 Token，并查询测试卡、支付方式与错误码，无需手工拼 curl。

> **语言说明：** 工具描述和返回内容均为英文，AI 助手会按你使用的语言回复。

## 状态说明

基于 Evonet **公开 REST API**（`KeyID` + `Key-based` 认证）实现，所有端点与字段取自官方文档 https://developer.evonetonline.com 。

- ✅ 已实现：连通检查、支付/查询/请款/退款/取消、`/interaction`（Drop-in/LinkPay）、钱包订阅 `/paymentMethod`、测试卡、支付方式（含 action 流程）、200+ 条官方结果码、状态与 Webhook 指南。
- ⏳ 暂不包含：OAuth 登录、密钥自动生成与上传、验收测试自动化（官方文档未公开相关接口），以及争议处理（v2.1 文档列出了 Dispute API，但构建本 MCP 时其接口内容无法读取）。
- 验证情况：本仓库的 `npm test` 用本地 mock 的 Evonet 通过真实 MCP stdio 协议验证了全部工具的请求头、请求体、路径与返回；**尚未用真实沙箱账号联调**（需要 Evonet 客户经理提供测试账号）。

## 前置条件

- Node.js 18+
- 支持 MCP 的 AI 编码助手（Kiro、Cursor、Claude Code、VS Code Copilot 等）
- Evonet 沙箱凭据：`KeyID`（`kid_...`）与 `SignKey`。联系客户经理获取：contact@evonetglobal.com

## 安装与构建

```bash
cd mcp/evonet-developer-mcp-server
npm install
npm run build
npm test        # 可选：本地 mock 冒烟测试
```

产物在 `dist/index.js`。

## 配置到 IDE

**推荐用环境变量传凭据**，这样密钥不会出现在对话里：

```json
{
  "mcpServers": {
    "evonet-developer": {
      "command": "node",
      "args": ["/绝对路径/evonet-ai/mcp/evonet-developer-mcp-server/dist/index.js"],
      "env": {
        "EVONET_KEY_ID": "<你的 KeyID>",
        "EVONET_SIGN_KEY": "<你的 SignKey>",
        "EVONET_ENV": "UAT"
      }
    }
  }
}
```

| IDE | 配置文件 |
|---|---|
| Kiro | `.kiro/settings/mcp.json` |
| Cursor | `.cursor/mcp.json` |
| Claude Code | `claude_desktop_config.json` / `.mcp.json` |
| VS Code Copilot | `.vscode/mcp.json` |

**密钥只通过环境变量传入**：MCP 不提供「在对话里配置密钥」的工具，且自身不会把密钥写入磁盘。但若在 IDE 的 `env` 块直接填写真实值，密钥就会存进该配置文件。优先使用用户级配置，或通过启动器 / 密钥管理服务注入环境变量；项目级配置中含有 KeyID / SignKey 时绝不可提交。修改 `env` 后重启 MCP 生效。

### 环境变量

| 变量 | 说明 |
|---|---|
| `EVONET_KEY_ID` / `EVONET_SIGN_KEY` | 凭据 |
| `EVONET_ENV` | `UAT`（默认）或 `PROD` |
| `EVONET_BASE_URL` | 可选 API 根地址。默认自动使用两个官方地址；不同的 HTTPS 地址会被拒绝，除非设置 `EVONET_ALLOW_CUSTOM_BASE_URL=true`，且该地址由 Evonet 下发。 |
| `EVONET_ALLOW_CUSTOM_BASE_URL` | 仅在使用 Evonet 下发的 HTTPS 地址时设为 `true`，避免误将凭据发给其他主机。 |
| `EVONET_WEBHOOK_URL` / `EVONET_RETURN_URL` | 默认的异步通知 / 跳转地址 |
| `EVONET_TOOLS` 或 `--tools=` | 只启用指定工具分组，逗号分隔：`config`、`payments`、`interactions`、`subscriptions`、`reference`、`docs`，默认全部 |
| `EVONET_READ_ONLY` | `true` 时隐藏所有会创建/修改交易的工具 |
| `EVONET_ALLOW_PROD_WRITES` | 生产环境下默认**拒绝**写操作；设为 `true` 才放行 |
| `EVONET_DEBUG_LOG` | 设为文件路径后，每次出站调用追加一行脱敏日志（见「安全」）。默认关闭 |

建议只启用你需要的分组，例如只做联调查询：`--tools=reference,interactions` 加 `EVONET_READ_ONLY=true`。

## 快速开始

1. 配好 MCP 后对 Agent 说：「检查 Evonet 沙箱连接」→ 调用 `check_connection`。结果为 `connected: true` 且摘要以 `SUCCESS` 开头即连通且鉴权通过；其中的 `C0005`、`B0024`（订单不存在）是探测用的预期返回，不是错误。
2. 「用测试卡发起一笔 100 HKD 的沙箱支付并开启 3DS」。
3. 「创建一个 100 HKD 的 Drop-in 订单，并告诉我 sessionID」。

## 可用工具（19 个）

### config

| 工具 | 说明 |
|---|---|
| `get_config` | 查看当前配置（KeyID、SignKey 均脱敏） |
| `check_connection` | 只读探测连通性与鉴权（`GET /interaction/{id}`，不创建交易） |

### payments（Direct API）

| 工具 | 说明 |
|---|---|
| `create_payment` | `POST /payment`：card / e-wallet / token；`allowAuthentication=true` 缺 `returnURL` 会提前报错；返回 `nextStep` 提示 |
| `get_payment` | `GET /payment/{merchantTransID}` |
| `capture_payment` | 对 authorized 请款 |
| `refund_payment` | 对 captured 全额/部分退款 |
| `cancel_payment` | 取消未请款交易 |
| `diagnose_payment` | 排障（只读）：`kind=payment` 查 `GET /payment/{id}`，`kind=interaction` 查 `GET /interaction/{id}`，返回结论、依据与建议的下一步 |

### interactions（Drop-in / LinkPay）

| 工具 | 说明 |
|---|---|
| `create_interaction` | `POST /interaction`：一次返回 `sessionID` 与 `linkUrl`；订阅需 `userInfo.reference` + `recurringProcessingModel` |
| `get_interaction` | 查询订单；`paid` 字段按「S0000 + Paid + captured」三要素计算 |

### subscriptions

| 工具 | 说明 |
|---|---|
| `create_payment_method` | 钱包订阅 `POST /paymentMethod`（只申请 Token，不扣款） |
| `get_payment_method` | 查询 Token 申请结果 |

### reference（离线，无需凭据）

| 工具 | 说明 |
|---|---|
| `list_test_cards` | 沙箱测试卡、3DS OTP、特殊金额触发 |
| `list_payment_methods` | 支付方式、Alias、币种、限额，可按市场筛选，可附带 action 流程 |
| `explain_result_code` | 官方结果码含义、分类与处理建议 |
| `get_status_guide` | 状态机、成功判定、Webhook 规则 |
| `describe_api` | 端点/请求头/三种方案速查 |

### docs（需要访问 developer.evonetonline.com，无需凭据）

| 工具 | 说明 |
|---|---|
| `docs_search` | 在官方 `llms.txt` 索引里按关键词找页面（索引只含标题与摘要） |
| `docs_read` | 读一页官方文档 Markdown 原文；只接受 `https://developer.evonetonline.com` 下的地址，其它域名、`http`、带账号密码的 URL 一律拒绝，不跟随重定向；超过 60000 字符截断 |

`create_*` 工具都支持 `extra` 参数，用来传 `transInitiator`、`tradeInfo`、`authentication`、`metadata` 等未单独列出的字段（不会覆盖核心字段）。

## 已知限制与注意

- `POST /interaction` 的官方 OpenAPI 把 `userInfo` 标为必填对象。若沙箱返回缺字段（`V0001`），请补 `userInfo.reference` / `email`。
- `POST /payment` 的官方 OpenAPI 把 `transInitiator.platform` 等标为必填，而官方最小示例没带；遇到 `V0001` 用 `extra.transInitiator` 补上。
- 结果判定以 `result.code`（`S0000`）为准，不是 HTTP 状态；`fmtResponse` 已在返回里加了 `resultCode` / `success`。
- 沙箱里的非卡支付需配合官方 Payment Simulation Tool。

## 安全

- `get_config` 会脱敏 KeyID 与 SignKey。
- 默认只向官方沙箱或生产地址发送含凭据的请求。非默认 HTTPS 地址需要显式设置 `EVONET_ALLOW_CUSTOM_BASE_URL=true`；请求拒绝跟随重定向，避免把凭据转发给另一主机。
- 生产环境默认禁止通过 MCP 创建/修改交易（`EVONET_ALLOW_PROD_WRITES`）。
- 卡号属敏感数据，仅用沙箱测试卡。默认不记录请求体到磁盘；设置 `EVONET_DEBUG_LOG=<文件>` 后才会把每次出站调用追加到该文件（权限 `0600`），其中卡号只留后四位；CVV、KeyID、SignKey、授权头、Token 值及常见 PII（邮箱、电话、地址、姓名、IP）都会脱敏。即使日志文件已存在，也会强制收紧为 `0600` 权限。排障完成后请关闭或删除该文件。

## 版本

遵循 Semver。当前 `1.3.0`（属于 Evonet AI Toolkit 1.0.0，见仓库根目录 `CHANGELOG.md`。1.2.0 → 1.3.0：`check_connection` 返回 `connected` / `summary`；含凭据的请求只发往官方地址；拒绝重定向；KeyID 与 PII 脱敏；调试日志强制权限。更早：凭据改为仅环境变量，移除 `configure_evonet` / `clear_config`；1.1.0 → 1.2.0：新增 `diagnose_payment`、`docs_search`、`docs_read`、`EVONET_DEBUG_LOG`、`docs` 分组。1.0.0 → 1.1.0：相对 1.0.0：补全缺失源文件、`create_interaction` 修正为同时返回 sessionID/linkUrl、新增钱包订阅工具、官方 200+ 结果码、工具分组/只读/生产保护）。

## License

[MIT](../../LICENSE)
