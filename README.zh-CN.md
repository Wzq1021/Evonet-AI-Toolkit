# Evonet AI Toolkit

[English](./README.md) | **简体中文**

让 AI 编码助手完成 Evonet 收款集成：理解需求、选型、出方案、生成代码，并在沙箱里真实调用接口验证。

**网站与安装指南**：[中文](https://wzq1021.github.io/Evonet-AI-Toolkit/) | [English](https://wzq1021.github.io/Evonet-AI-Toolkit/en/)

## 组成

| 目录 | 内容 |
|---|---|
| [`skills/evonet-integration-assistant`](./skills/evonet-integration-assistant) | **集成 Skill**：方案优先的流程（澄清需求 → 方案文档并等待确认 → 实现 → 评审 / 排障）。覆盖 Drop-in、LinkPay、Direct API，以及订阅、Apple Pay / Google Pay、钱包订阅、3DS、Webhook、请款 / 退款 / 取消。每个分支都附有「写代码前先读官方文档」清单 |
| [`skills/evonet-docs`](./skills/evonet-docs) | **文档 Skill**：搜索官方 `llms.txt` 索引，读取页面 Markdown 原文，只访问 developer.evonetonline.com |
| [`skills/evonet-reconciliation`](./skills/evonet-reconciliation) | **对账 Skill**：三类对账文件、对账键、多账少账处理、到账金额核算，附 Settlement Detail 比对脚本 |
| [`mcp/evonet-developer-mcp-server`](./mcp/evonet-developer-mcp-server) | **Developer MCP**：19 个工具，在沙箱里建单、查询、请款、退款、取消，并提供交易诊断、官方文档查询与官方结果码 |

Skill 负责「想清楚」，MCP 负责「动手验证」。两者可以单独使用，组合效果最好。

> **语言说明：** Skill 的参考资料和 MCP 的工具说明、返回内容均为英文。AI 会按你使用的语言（中文或英文）回复，生成的方案文档、安装指南也会使用你的语言。

## 快速开始

### 1. 安装 Skill

```bash
git clone https://github.com/Wzq1021/Evonet-AI-Toolkit.git evonet-ai
mkdir -p .kiro/skills        # 其它工具的目录见 skills/README.zh-CN.md
cp -r evonet-ai/skills/evonet-integration-assistant evonet-ai/skills/evonet-docs evonet-ai/skills/evonet-reconciliation .kiro/skills/
```

需要整个目录一起复制（含 `references/`），详见 [skills/README.zh-CN.md](./skills/README.zh-CN.md)。

### 2. 构建并配置 MCP

```bash
cd evonet-ai/mcp/evonet-developer-mcp-server
npm ci && npm run build
```

在 AI 工具的 MCP 配置里加入（Kiro：`.kiro/settings/mcp.json`）。**凭据只通过环境变量传入，不要粘贴到对话里，也不要提交进仓库**：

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

沙箱账号请联系 Evonet 客户经理（contact@evonetglobal.com）。

### 3. 开始使用

> 我要用 Evonet 接入中国香港 HKD 支付，支持信用卡，用 Drop-in 方案，Node 后端，并在沙箱里跑一笔测试支付。

AI 会先确认需求并选型，输出 `EVONET_INTEGRATION_PLAN.md` 等你确认，再生成代码，最后通过 MCP 建单并验证结果。

## 版本与更新

当前版本：**v1.0.0**（更新记录见 [CHANGELOG.md](./CHANGELOG.md)，最新版本号始终在 [version.json](./version.json)）。

- **大部分提示内容自动更新**：集成 Skill 每次使用时从本仓库读取最新的商户提示文件，新增的提示和链接无需重装即可生效；读取失败时使用本地安装的版本。
- **Skill 会提醒更新**：每次对话检查一次 `version.json`，有新版本时附一句提示和更新命令。
- **更新到最新版**：`npx --yes skills update`，或 `git pull` 后重新复制 `skills/` 目录（用符号链接的目录会自动更新）。MCP 更新后需重新构建并重启（`npm ci && npm run build`）。
- **安装指定版本**：`npx --yes skills add Wzq1021/Evonet-AI-Toolkit#v1.0.0 --project --skill "*" --agent <agent> --yes`，或 `git clone --branch v1.0.0 https://github.com/Wzq1021/Evonet-AI-Toolkit.git evonet-ai`。

## 设计原则

- **事实来自官方文档**：端点、字段、状态、结果码取自 [Evonet 开发者中心](https://developer.evonetonline.com)。官方没写的（如 Webhook 签名），明确标注「官方文档未覆盖」，不编造。
- **MCP 安全默认**：生产环境默认拒绝写操作（需 `EVONET_ALLOW_PROD_WRITES=true`）；`EVONET_READ_ONLY` 隐藏写工具；`--tools=` 按分组启用；`get_config` 不回显完整密钥；密钥不经过对话、不写入磁盘。
- **成功以服务端为准**：发货依据是 Webhook 或服务端查询，不是前端回调。

## 验证情况

| 项 | 方式 | 结果 |
|---|---|---|
| MCP 全部工具 | `npm test`：本地 mock Evonet + 真实 MCP stdio，断言请求头、请求体、路径、diagnose、文档域名白名单、日志脱敏、生产保护、只读、分组 | 通过 |
| 对账脚本 | 用官方公开示例文件核对 | 通过（非真实商户数据） |
| **真实 Evonet 沙箱联调** | 需要客户经理提供的测试账号 | **未做** |
| **在真实 AI 工具中安装并完整对话** | — | **未做** |

## 资源

- 开发者中心：https://developer.evonetonline.com
- 商户服务门户：https://hub.evonetonline.com
- 生产环境地址、密钥与开通流程：联系 Evonet 客户经理（contact@evonetglobal.com）

## 贡献

官方文档与沙箱实测不一致时，以实测为准修改 `skills/…/references/`，并在提交说明里写清事实、实测结果和官方文档链接。请勿提交任何真实凭据。

## License

[MIT](./LICENSE)
