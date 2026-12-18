# Evonet AI Toolkit

为 Evonet 全球支付平台做的 AI 开发工具包，让 AI 编码助手从理解需求、选型、出方案、生成代码，到沙箱联调验证，端到端完成收款集成。由三部分组成：Integration Skill（想清楚）、Developer MCP（动手验证）、参考实现。MCP 支持按分组只启用所需工具。

```
┌──────────────────────────────────────────────────────────────┐
│  AI Agent（Kiro / Cursor / Claude Code / Codex / WorkBuddy） │
├──────────────────────────────────────────────────────────────┤
│  Integration Skill               Developer MCP Server        │
│  ┌──────────────────┐           ┌──────────────────────────┐ │
│  │ 澄清需求         │           │ create_interaction       │ │
│  │ 选型 + 组合校验  │──调用────▶│ create_payment / get_*   │ │
│  │ 方案文档         │  工具     │ capture / refund / cancel│ │
│  │ 生成集成代码     │           │ create_payment_method    │ │
│  └──────────────────┘           │ 测试卡 / 支付方式 / 结果码│ │
│                                 └────────────┬─────────────┘ │
└──────────────────────────────────────────────┼───────────────┘
                                               ▼ HTTPS
                       Evonet Sandbox API（sandbox.evonetonline.com）
```

## 组成

| 组件 | 作用 | 独立可用 |
|---|---|---|
| [Integration Skill](./skills/evonet-integration-assistant) | 方案优先的 4 阶段流程（澄清 → 方案文档并等待确认 → 实现 → 评审）；21 份基于官方文档的参考资料，每个分支都有「写代码前取官方文档」清单 | ✅ |
| [Developer MCP Server](./mcp/evonet-developer-mcp-server) | 19 个工具：沙箱支付/查询/请款/退款/取消、Drop-in/LinkPay 订单、钱包订阅 Token、测试卡、支付方式、200+ 官方结果码，另有 `diagnose_payment` 排障与 `docs_search` / `docs_read` 查官方文档 | ✅ |
| [Docs Skill](./skills/evonet-docs) | 查官方文档：搜索 `llms.txt`、读 `.md` 原文，只访问 developer.evonetonline.com | ✅ |
| [Reconciliation Skill](./skills/evonet-reconciliation) | 对账：三类对账文件、对账键、多账少账、到账金额核算，附 Settlement Detail 比对脚本 | ✅ |
| [Node 参考实现](./examples/node-dropin) | 零依赖的 Drop-in + LinkPay 最小后端与前端页：建单、服务端确认、Webhook（SUCCESS + 幂等 + 查询复核）、退款 | ✅ |

## 快速开始

### 1. 安装 Skill

```bash
cp -r skills/evonet-integration-assistant <你的 Agent 的 skills 目录>   # Kiro: .kiro/skills/
```

详见 [skills/README.md](./skills/README.md)。

### 2. 构建并配置 MCP

```bash
cd mcp/evonet-developer-mcp-server
npm install && npm run build
```

在 IDE 的 MCP 配置里加入（Kiro：`.kiro/settings/mcp.json`）；**凭据用环境变量传入，不要贴进对话**：

```json
{
  "mcpServers": {
    "evonet-developer": {
      "command": "node",
      "args": ["/绝对路径/evonet-ai/mcp/evonet-developer-mcp-server/dist/index.js"],
      "env": { "EVONET_KEY_ID": "<你的 KeyID>", "EVONET_SIGN_KEY": "<你的 SignKey>", "EVONET_ENV": "UAT" }
    }
  }
}
```

沙箱账号需联系 Evonet 客户经理（contact@evonetglobal.com）。

### 3. 开始使用

对 AI 说：

> 我要用 Evonet 接入中国香港 HKD 支付，支持信用卡和八达通，用 Drop-in 方案，并在沙箱里跑一笔测试支付。

Agent 会：确认需求 → 选型并说明理由 → 输出 `EVONET_INTEGRATION_PLAN.md` → 生成代码 → 通过 MCP 建单、查询、验证结果。

## 覆盖能力

- **三种方案**：Drop-in SDK、LinkPay 托管收银台、Direct API
- **场景**：一次性支付、绑卡、订阅/按需代扣/一键支付、Apple Pay / Google Pay 订阅、钱包订阅、3DS、请款/退款/取消
- **参考资料**：认证与幂等、Webhook 与状态、测试卡与特殊金额、支付方式 Alias/币种/限额与 action 流程、完整官方结果码

## 设计取舍

- **事实来自官方文档**：所有端点、字段、状态、结果码取自 https://developer.evonetonline.com 的原文（共 88 页，抓取日期 2026-12-16）。官方没写的（比如 Webhook 签名）明确标注「官方文档未覆盖」，并给出替代做法（来源 IP 白名单 + 查询复核），不编造。
- **纠正了上一版的一处事实错误**：`POST /interaction` 一次同时返回 `sessionID` 与 `linkUrl`，没有「mode」区分请求。
- **MCP 安全默认**：生产环境默认拒绝写操作（`EVONET_ALLOW_PROD_WRITES`）；`EVONET_READ_ONLY` 隐藏写工具；`--tools=` 按分组启用；`get_config` 永不回显完整密钥；凭据只通过环境变量传入，不经过对话、不写磁盘。
- **暂不包含**：OAuth 登录、密钥托管、验收自动化、争议处理接口。这些依赖 Evonet 未公开的能力，官方文档没有覆盖，因此不在当前范围。

## 验证情况

| 项 | 方式 | 结果 |
|---|---|---|
| MCP 编译 | `npm run build` | 通过 |
| MCP 工具 | `npm test`：本地 mock Evonet + 真实 MCP stdio，断言请求头/请求体/路径/PROD 保护/只读/分组 | 通过 |
| Node 示例 | `examples/node-dropin` 的 `npm test`：建单/服务端确认/Webhook 幂等/退款 | 通过 |
| **真实 Evonet 沙箱联调** | 需要客户经理提供的测试账号 | **未做** |
| Drop-in 前端页面在浏览器中的渲染 | 需要真实 sessionID | **未做** |

## 目录结构

```
evonet-ai/
├── README.md
├── skills/
│   ├── README.md
│   └── evonet-integration-assistant/
│       ├── SKILL.md
│       ├── shared-models/scenario-profile.yaml
│       └── references/            # router + variants(6) + shared(11) + output(3)
├── mcp/
│   └── evonet-developer-mcp-server/
│       ├── README.md  package.json  tsconfig.json
│       ├── scripts/smoke-test.js
│       └── src/                   # index / config / client / data / result-codes / payment-methods
├── examples/
│   └── node-dropin/               # 零依赖 Drop-in + LinkPay 示例（含测试）
└── site/
    ├── index.html                 # 中文概览页；另有 install.html / skill.html / mcp.html（均自包含，双击即可打开）
    ├── en/                        # 英文版四页（由中文模板 + i18n/en.py 翻译表生成）
    ├── pages/*.tpl.html  i18n/  shared/  build.py  evonet-logo-white.svg   # python3 site/build.py 生成中英两套页面；漏译或中文页改动未同步翻译时构建失败
```

## 资源

- 开发者中心：https://developer.evonetonline.com
- 支付演示：https://payment-demo.everonet.com
- 商户服务门户：https://hub.evonetonline.com
- 生产环境地址、密钥与开通流程：联系 Evonet 客户经理（contact@evonetglobal.com）

## 团队协作

- 验证流程见 [VERIFY.md](./VERIFY.md)（分 5 层，前 3 层不需要 Evonet 账号）。
- 官方文档有出入或沙箱实测结论与 Skill 不一致时，**以实测为准修改 `skills/…/references/`**，并在提交说明里写清「哪条事实、实测结果、官方文档链接」。
- 不要提交任何真实凭据：`.env` 已在 `.gitignore`；官方文档里的测试账号/密码也不要抄进仓库。
- 修改 `skills/` 后，`skills/README.md` 里的目录结构和文件数要同步。
- 提交前建议跑：`cd mcp/evonet-developer-mcp-server && npm ci && npm test`、`cd examples/node-dropin && node test.js`。
