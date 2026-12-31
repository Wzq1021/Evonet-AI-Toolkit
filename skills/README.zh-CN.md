# Evonet Skills

[English](./README.md) | **简体中文**

本目录有三个独立 Skill，各自复制到 skills 目录即可使用：

| Skill | 用途 |
|---|---|
| `evonet-integration-assistant` | 集成：需求澄清 → 方案 → 代码 → 评审 / 排障（下文详述） |
| `evonet-docs` | 查官方文档：搜索 `llms.txt`、读 `.md` 原文（附零依赖脚本 `scripts/evonet-docs.js`） |
| `evonet-reconciliation` | 对账：对账文件、对账键、多账少账、到账核算（附 `scripts/reconcile.js`） |

> **语言说明：** Skill 的参考资料为英文，AI 会按你使用的语言（中文或英文）回复，生成的方案文档和安装指南也会使用你的语言。

没有 onboarding（开户/入驻）Skill：Evonet 公开文档里没有对应的开户 API 或流程说明，开户请联系客户经理（contact@evonetglobal.com）。

---

# Evonet Integration Assistant（Skill）

教 AI 编码助手完成 Evonet 收款集成：需求澄清 → 方案选型（Drop-in / LinkPay / Direct API）→ 方案文档 → 集成代码 → 沙箱验证。遵循 [Agent Skills](https://agentskills.io/) 开放标准。

## 覆盖范围

| 主题 | 内容 |
|---|---|
| 集成方案 | Drop-in、LinkPay、Direct API |
| 业务场景 | 一次性支付、绑卡、订阅、按需代扣、一键支付、零额授权、3DS |
| 支付方式 | 卡（含 Apple Pay / Google Pay）、钱包、网银、便利店、银行转账、BNPL、运营商计费、积分 |
| 运维 | Webhook、幂等、请款/退款/取消、结果码、沙箱测试与验收 |

## 安装（团队用法：从 Git 仓库安装）

```bash
git clone <仓库地址> evonet-ai
```

### Kiro

把 Skill 文件夹**整个**复制到目标项目（只对该项目生效）或用户目录（所有项目生效）：

```bash
# 项目级
mkdir -p <你的项目>/.kiro/skills && cp -r evonet-ai/skills/evonet-integration-assistant <你的项目>/.kiro/skills/
# 用户级
mkdir -p ~/.kiro/skills && cp -r evonet-ai/skills/evonet-integration-assistant ~/.kiro/skills/
```

> 必须连同 `references/` 和 `shared-models/` 一起复制，只复制 `SKILL.md` 会让 Skill 失去全部事实依据。

### 其它助手

| 助手 | 目录 |
|---|---|
| Claude Code | `.claude/skills/evonet-integration-assistant` |
| Codex | `.codex/skills/evonet-integration-assistant` |
| Cursor | 以 Cursor 当前版本的 skills / rules 目录为准 |
| WorkBuddy | `~/.workbuddy/skills/evonet-integration-assistant` |

### 可选：Agent Skills CLI

本仓库的布局（`skills/<name>/SKILL.md`）与 [Agent Skills](https://agentskills.io/) 约定一致，通常可以用 `npx skills add <repo> --skill <name> -a <agent>` 安装。**我们没有实际跑过这条命令**，团队先试一次再写进正式文档。

### 更新与版本

每次发布都打 `v<版本号>` 标签（见仓库根目录 `CHANGELOG.md` 与 `version.json`）。Skill 每次对话检查一次 `version.json`，有新版本时会提示。商户提示内容在使用时从仓库读取，无需更新即保持最新。

更新：`npx --yes skills update`，或 `git pull` 后重新复制（也可用符号链接指向仓库里的目录，更新自动生效）。安装指定版本：在 `npx skills add` 的仓库名后加 `#v<版本号>`，或 `git clone --branch v<版本号>`。

```bash
ln -s "$(pwd)/evonet-ai/skills/evonet-integration-assistant" <你的项目>/.kiro/skills/evonet-integration-assistant
```

## 目录结构

```
evonet-integration-assistant/
├── SKILL.md                              # 主流程：Phase 1 澄清 → Phase 2 方案文档（硬门禁）→ Phase 3 实现 → Phase 4 评审
├── shared-models/
│   └── scenario-profile.yaml             # 需求归一化结构
└── references/
    ├── router.md                         # 方案对比、推荐逻辑、组合校验、路由
    ├── variants/                         # 各分支：取文档清单 + 流程 + 字段 + Guardrails
    │   ├── drop-in.md
    │   ├── linkpay.md
    │   ├── direct-api.md
    │   ├── wallet-pay.md                 # Apple Pay / Google Pay
    │   ├── subscription-card.md          # 卡 / Apple Pay / Google Pay 订阅、按需代扣、一键支付
    │   └── subscription-wallet.md        # 钱包订阅（POST /paymentMethod）
    ├── shared/
    │   ├── implementation-rules.md       # Phase 3 必读：陷阱、状态、最小实现、测试、MCP 验证
    │   ├── authentication.md
    │   ├── webhooks.md
    │   ├── refund-capture-cancel.md      # 含各支付方式退款能力与时限
    │   ├── drop-in-frontend.md
    │   ├── payment-methods.md            # Alias / 币种 / 限额 / action 流程（官方文档整理）
    │   ├── result-codes.md               # 221 条官方结果码（官方文档整理）
    │   ├── test-cards.md
    │   ├── dispute.md
    │   ├── troubleshooting.md
    │   └── code-templates.md
    └── output/
        ├── solution-template.md          # EVONET_INTEGRATION_PLAN.md
        ├── setup-guide-template.md       # SETUP_GUIDE.md
        └── terminal-summary-template.md
```

## 设计要点

- **方案优先，不是代码优先**：Phase 2 产出方案文档后硬门禁，用户确认才写代码。
- **预推断**：能从对话推断的步骤直接跳过，只问真正缺的；所有问题合并成一条消息。
- **写代码前取官方文档**：每个分支文件都有 “Fetch docs before writing code” 清单（官方每页加 `.md` 即原文），取不到不猜。
- **组合校验**：如 Apple Pay / Google Pay 不支持 Direct API；卡 + Direct API 触发 PCI 门禁；钱包订阅走 `POST /paymentMethod`。
- **强制交付物**：配置、核心代码、客户端工具、测试、运行说明、`SETUP_GUIDE.md`；交付前逐项自查。
- **如实交代**：已验证 / 未验证 / 待确认三栏分开；官方没写的（如 Webhook 签名、争议 API）明说「未覆盖」。

配套 MCP：`mcp/evonet-developer-mcp-server`。

## 与 MCP 组合

Skill 负责理解需求、选型、产出方案与代码；MCP 负责在沙箱里真实调用。两者可独立使用，组合体验最佳。

## 维护

`references/` 的事实来源是 https://developer.evonetonline.com （每页加 `.md` 可取原文，索引见 `/llms.txt`）。`payment-methods.md` 与 `result-codes.md` 由官方页面整理生成，官方更新后需重新生成。
