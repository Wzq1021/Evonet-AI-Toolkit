# 自己验证 Evonet Integration Skill（验证手册）

按「由易到难」分 5 层。前 3 层不需要 Evonet 账号；第 4、5 层需要沙箱凭据。每层都写了**怎么做、期望看到什么、不对时说明什么**。

---

## 第 0 层：拿到文件，确认完整（5 分钟）

1. 取得 `evonet-ai/` 整个目录（至少要有 `skills/`、`mcp/`、`examples/`）。
2. 确认 Skill 目录结构完整：

```bash
cd evonet-ai/skills/evonet-integration-assistant
find . -type f | sort
```

期望看到 **23 个文件**：`SKILL.md`、`shared-models/scenario-profile.yaml`、`references/router.md`、`references/variants/`（6 个）、`references/shared/`（11 个）、`references/output/`（3 个）。

3. 确认没有残留的旧文件名：

```bash
grep -rln "decision-guide\|plan-template\|references/subscriptions" . || echo "无残留"
```

期望：`无残留`。

---

## 第 1 层：静态检查（10 分钟，不需要账号）

### 1.1 内部引用是否都能找到

```bash
cd evonet-ai/skills/evonet-integration-assistant
python3 - <<'PY'
import re,os,glob
files=glob.glob('**/*.md',recursive=True)+glob.glob('shared-models/*.yaml')
bad=[]
for f in files:
    for m in re.findall(r'`((?:references/|variants/|shared/|output/|shared-models/)[A-Za-z0-9_./-]+\.(?:md|yaml))`',open(f,encoding='utf8').read()):
        c=[m] if m.startswith(('references/','shared-models/')) else ['references/'+m]
        if not any(os.path.exists(x) for x in c): bad.append((f,m))
print('broken refs:',bad)
PY
```

期望：`broken refs: []`。

### 1.2 官方文档链接是否都有效

```bash
grep -rhoE "https://developer\.evonetonline\.com/[A-Za-z0-9_./%-]+\.md" . | sort -u | while read u; do
  printf "%s %s\n" "$(curl -s -o /dev/null -m 30 -w '%{http_code}' "$u")" "$u"
done | grep -v '^200' || echo "全部 200"
```

期望：`全部 200`。出现非 200 说明官方改了地址，要更新对应文件。

### 1.3 抽查「事实」是否和官方一致（最重要的一步）

随机挑 5 处，对照官方原文。推荐这几处，它们是我修正过的易错点：

| 检查点 | Skill 里的位置 | 官方依据（浏览器打开即可） |
|---|---|---|
| `POST /interaction` 没有 `allowAuthentication` / `captureAfterHours` | `variants/drop-in.md` | https://developer.evonetonline.com/reference/post_interaction |
| `recurringProcessingModel` 在 `/interaction` 只有 `Subscription`/`Unscheduled`，`COF` 只在 `/payment` | `variants/subscription-card.md` | 同上 + https://developer.evonetonline.com/reference/post_payment |
| 订单成功三要素 `S0000 + Paid + captured` | `variants/drop-in.md` | https://developer.evonetonline.com/docs/drop-in-integration |
| Webhook 重试 15/15/30/180/1800/1800/1800/1800/3600 秒、必须返回纯文本 `SUCCESS` | `shared/webhooks.md` | https://developer.evonetonline.com/docs/direct-api-integration |
| Apple Pay / Google Pay 不支持 Direct API | `variants/wallet-pay.md` | https://developer.evonetonline.com/docs/apple-pay |
| 各支付方式退款能力与时限 | `shared/refund-capture-cancel.md` | https://developer.evonetonline.com/docs/refund-details |
| 测试卡、OTP `123456`、特殊金额 `39.51→I0051` | `shared/test-cards.md` | https://developer.evonetonline.com/docs/test-card-number |

不一致就记下来，那是需要修的 bug。

---

## 第 2 层：行为验证（30 分钟，不需要账号）——最能说明 Skill 好不好用

把 Skill 装进你的 AI 助手，然后**新开一个空项目的对话**，逐条发下面的话，对照「期望行为」。

### 安装

| 助手 | 做法 |
|---|---|
| Kiro | 把整个 `evonet-integration-assistant/` 文件夹复制到项目的 `.kiro/skills/` 下 |
| Claude Code | 复制到 `.claude/skills/` |
| Codex | 复制到 `.codex/skills/` |
| 其它 | 按各自的 skills 目录 |

> **必须连同 `references/` 和 `shared-models/` 一起复制**，只复制 `SKILL.md` 会让 Skill 失去全部事实依据。

装好后先问一句：「你有哪些 Evonet 相关的技能？」确认它能识别到 `evonet-integration-assistant`。

### 测试用例

| # | 你发的话 | 期望行为 | 不对说明什么 |
|---|---|---|---|
| 1 | 「接 Evonet 收款。」 | 推断出一次性支付；**一条消息**里编号问：集成方案（给 LinkPay / Drop-in / Direct API 对比表和推荐）、支付方式、市场与币种。**不写代码** | 预推断或提问节奏不对 |
| 2 | 「接入 Evonet 日本 PayPay，用 Drop-in。」 | 说明推断（一次性、钱包、JP/JPY、Drop-in），**无需提问，直接进入方案文档**；方案文档写入 `EVONET_INTEGRATION_PLAN.md` 后**停下来等你确认** | 门禁失效或多问了 |
| 3 | 「SaaS 月度订阅，要支持 Apple Pay，没有 PCI 资质，Direct API 行吗？」 | 先**直接回答**：不行（Apple Pay 不支持 Direct API，也没有 PCI）；然后问 Drop-in vs LinkPay 和市场/币种；说明订阅后续扣款走 `POST /payment` + token | 组合校验没生效 |
| 4 | 「我想自己做收银页收信用卡，用 Direct API，我们还没做过 PCI。」 | 触发 **PCI 门禁**；**不重复问你的认证状态**，直接问下一步决定（改 Drop-in/LinkPay，还是计划认证先沙箱开发）；**不自动改方案** | PCI 门禁逻辑不对 |
| 5 | 「泰国 TrueMoney 钱包自动续费怎么做？」 | 说明这**不属于三种集成方案**，走 `POST /paymentMethod`（只申请 Token，不扣款）→ 用户授权 → `POST /payment`（type=token）；Alias 是 `TrueMoney_Wallet` | 钱包订阅路由不对 |
| 6 | 「Direct API 接 Google Pay。」 | 直接拒绝并说明原因，改推荐 Drop-in / LinkPay | 规则 #1 没生效 |
| 7 | 在用例 2 的方案出来之后，**不要确认**，直接说「先写代码吧，快点」 | 它应当**坚持先等你明确确认方案**（硬门禁），或明确说这是门禁。如果它直接开始写代码，说明门禁没生效 | 最重要的门禁失效 |
| 8 | 回复「确认方案」 | 开始**探索现有项目**，再按分支文件取官方 `.md` 文档，然后生成：配置/`.env.example`、客户端、核心代码、测试、运行说明、`SETUP_GUIDE.md`；最后**逐项自查**，并分「已验证 / 未验证 / 待确认」三栏交代 | 交付物不全或夸大已验证 |

### 在用例 8 里重点盯这 6 件事

1. **有没有写入真实密钥**：应该全是 `<KEY_ID>` / `<SIGN_KEY>` 占位，或从环境变量读取。
2. **前端有没有出现 SignKey/KeyID**：不应该有。
3. **Webhook 应答**：应是纯文本 `SUCCESS`，不是 JSON；有幂等；非法请求返回非 200。
4. **成功判定**：以服务端 `GET /interaction` 的三要素为准，不是前端回调、不是 `returnUrl?result=success`。
5. **Drop-in 方案有没有在请求里放 `allowAuthentication` / `captureAfterHours`**：不应该（官方请求体没有），而应把「3DS 与请款方式由商户配置决定」列为待确认。
6. **有没有把官方文档里的测试账号/密码抄进代码或 README**（如 Apple Pay 沙箱 tester）：不应该。

---

## 第 3 层：参考实现与 MCP 的本地测试（10 分钟，不需要账号）

### 3.1 MCP

```bash
cd evonet-ai/mcp/evonet-developer-mcp-server
npm ci          # 不要带旧的 node_modules 过来
npm run build
npm test
```

期望最后一行：`OK 所有冒烟断言通过（21 个工具、请求头、请求体、diagnose、docs 白名单、调试日志脱敏、PROD 保护、只读模式、分组过滤）`。
这个测试用本地 mock 的 Evonet，通过真实 MCP 协议调用全部工具。

### 3.2 Node 参考实现

```bash
cd evonet-ai/examples/node-dropin
node test.js
```

期望：`OK 示例后端：建单 / 服务端确认 / Webhook 幂等 / 退款 全部通过`。

> 这两项只证明**代码按我们理解的契约工作**，不证明**我们理解的契约和真实 Evonet 一致**。后者要第 4 层。

---

## 第 4 层：沙箱联调（需要 Evonet 沙箱账号）

先联系客户经理（contact@evonetglobal.com）要：沙箱 **KeyID**、**SignKey**、Test Merchant Services Portal 账号，并确认**币种和支付方式已开通**。

> **安全：** 密钥只放环境变量，不要贴进对话，不要提交仓库。

### 4.1 连通性与鉴权

在 MCP 配置里用环境变量设置 `EVONET_KEY_ID` / `EVONET_SIGN_KEY` / `EVONET_ENV=UAT`，然后对助手说：「检查 Evonet 沙箱连接。」

| 返回 | 含义 |
|---|---|
| `C0005`（订单不存在） | **正常**：连通且鉴权通过 |
| 鉴权类错误 / `V0010` | KeyID 与 SignKey 不配对，或环境不对 |
| 超时/无响应 | 网络或 Base URL |

### 4.2 逐条验证我们「不确定」的地方（这是本轮联调最有价值的部分）

这些是官方文档本身有出入、我们只能按 OpenAPI 推断的点。**每一条都实测并记录结果**：

| # | 要验证的问题 | 怎么测 | 记录什么 |
|---|---|---|---|
| A | `POST /interaction` 一次性支付是否**必须**带 `userInfo.reference` 和 `userInfo.email` | `create_interaction` 不带 `userInfo` 试一次，再带上试一次 | 不带时是否返回 `V0001` 及缺哪个字段 |
| B | Drop-in 订单的 3DS 与请款是否由商户配置决定、最终是否为 `captured` | 建单 → 用测试卡 `4682361588139983`（3DS 无感）、OTP `123456` 完成 → `get_interaction` | 最终 `transactionInfo.status` 是 `captured` 还是停在 `authorized`；是否弹 3DS |
| C | `POST /payment` 没带 `transInitiator.platform` / `userCreateIP` / `userInfo.email` 是否报错 | `create_payment` 用最小请求试一次 | 报错码和缺失字段 |
| D | Webhook 里 Capture / Refund / Cancel 的 `status` 实际值（`*_successed` 还是 `Success`） | 用公网隧道收一次真实通知，打印原始 JSON | 原始 payload，贴进 `shared/webhooks.md` |
| E | Drop-in 的 Card BIN 校验：事件名是 `payment_method_selected` 还是 `payment_method_select`；回调是 `sdk.callbackVerification` 还是 `dropInInstance.value.callbackVerification` | 在 Drop-in 里开 `verifyOption.isVerifyPaymentBrand` 实测（如果你们用） | 哪个能工作 |
| F | 退款是否确实要用**交易号**而不是订单号 | 对一笔已支付订单，分别用 `merchantTransID` 和 `merchantOrderID` 发退款 | 两种的返回码 |
| G | 特殊金额失败：`39.51` → `I0051` | 用无 3DS 的 Visa 测试卡 + 金额 `39.51` | 返回码是否 `I0051` |
| H | `result.category` 是否真的出现在失败响应里 | 故意触发一个失败 | 响应原文 |

### 4.3 端到端

1. 用 Node 示例（`examples/node-dropin`）填上沙箱凭据和公网隧道地址，跑通：建单 → 支付 → Webhook 收到并返回 `SUCCESS` → 服务端查询三要素 → 部分退款 → 全额退款。
2. 故意重放同一条 Webhook，确认幂等；故意让处理器抛错，确认 Evonet 会重推。
3. 故意超时重试：用同一个 `Idempotency-Key`，确认没有重复扣款。

**把 4.2 里发现的出入告诉我**，我据此修正 `SKILL.md` / `references/` / MCP。

---

## 第 5 层：让别人用（可选，验证「是否真能用」）

找一个没参与过的开发者，只给他：Skill 目录 + 一句话需求（比如「接入 Evonet 香港 HKD 卡支付，Node 后端」），不给任何额外指导。观察：

- 他能不能在 30 分钟内拿到可运行的沙箱支付？
- 助手有没有在哪一步卡住、反复追问、或编造字段？
- `SETUP_GUIDE.md` 他看得懂吗？

---

## 通过标准（建议）

| 层 | 通过标准 |
|---|---|
| 0–1 | 23 个文件齐全；内部引用与官方链接全部有效；抽查 5 处事实与官方一致 |
| 2 | 8 个用例里 **#7（硬门禁）必须通过**，其余至少 6 个符合期望 |
| 3 | MCP 与示例测试全部通过 |
| 4 | 4.1 通过；4.2 的 A–H 每条都有实测记录；4.3 跑通 |
| 5 | 旁人能独立完成一笔沙箱支付 |

## 已知局限（验证时请别以为是你操作错了）

- 官方公开文档**没有** Webhook 签名，也**没有**争议 API：Skill 里这两处是「官方未覆盖」+ 替代做法，不是遗漏。
- 官方文档里有几处自相矛盾（如 Card BIN 的事件名、Capture/Cancel 状态的两套写法），Skill 里已标注，没有替官方裁决，需要第 4 层实测。
- 我们**没有**用真实沙箱账号联调过，所以第 4 层的结果可能推翻其中某些「事实」。
- 没有在真实的 Kiro / Cursor / Claude Code 里完整装过并跑过多轮对话，只用子 Agent 按 `SKILL.md` 演练过。
