# EVONET_INTEGRATION_PLAN.md 模板

Phase 2 用这个模板生成 `EVONET_INTEGRATION_PLAN.md`。**每个章节都要填**；未知项不要留空，写进「待确认项」。带 `<!-- 条件 -->` 注释的段落只在命中条件时保留，其余删除；生成后删除所有 HTML 注释。

````markdown
# Evonet 集成方案：{项目名}

## 1. 业务理解

- 商户 / 业务概述：
- 目标市场与币种：
- 支付使用场景：（一次性 / 绑卡 / 订阅 / 按需代扣 / 一键支付）
- 终端：（web / H5 / App）
- 技术栈：
- 已有系统（订单、用户、支付）：

## 2. 推荐的集成方案

- 集成方案：**Drop-in / LinkPay / Direct API / POST /paymentMethod（钱包订阅）**
- 分支文件：`references/variants/…`
- 环境：沙箱 UAT（生产放量前由客户经理确认）

### 归一化 scenario_profile

```yaml
scenario_profile:
  market: []
  currency: []
  payment_method_type: []
  payment_brand: []
  integration_mode:
  scenario:
  recurring_processing_model:
  authentication_3ds:
  capture_mode:
  environment: UAT
  stack: {}
  notification: { webhook_url: , return_url: }
  capabilities: { refund: , partial_refund: , dispute: }
  notes: []
```

## 3. 为什么是这个方案

- 选型理由：
- 被否决的备选及原因：（如 Direct API：需要 SAQ-D；LinkPay：外观定制度不足）
- 关键约束：
- PCI-DSS 影响：

## 4. 集成流程

```mermaid
sequenceDiagram
  participant B as 浏览器
  participant M as 商户后端
  participant E as Evonet
  B->>M: 下单
  M->>E: POST /interaction
  E-->>M: sessionID / linkUrl
  M-->>B: sessionID / linkUrl
  B->>E: 支付（Drop-in / LinkPay）
  E-->>M: Webhook（SUCCESS 应答）
  M->>E: GET /interaction/{id}（复核）
```

（按所选方案调整图）

## 5. 凭据与配置清单

| 项 | 来源 | 存放 | 备注 |
|---|---|---|---|
| KeyID / SignKey（沙箱） | 客户经理 / Test Merchant Services Portal | 环境变量 / 密钥管理，不入库 | |
| KeyID / SignKey / endpoint（生产） | 商户门户导出 | 同上，与沙箱分离 | 上线前 |
| Webhook URL | 商户提供，公网 HTTPS | 配置 | 本地开发需隧道 |
| Return URL | 商户提供 | 配置 | |
| Drop-in `environment` | UAT / HKG_prod / BKK_prod / TYO_prod | 配置 | <!-- 仅 Drop-in --> |
| Apple Pay 域名验证文件 | Evonet 提供 | `/.well-known/` | <!-- 仅 Apple Pay --> |

## 6. 接口清单与调用顺序

| 步骤 | 接口 | 说明 |
|---|---|---|

<!-- 按方案保留：POST /interaction、GET /interaction/{id}、POST /payment、GET /payment/{id}、capture / refund / cancel、POST /paymentMethod -->

### 回调

- 交易级 Webhook：`eventCode`（Verify / Identify / Payment / Capture / Refund / Cancel）
- 订单级 Webhook：`eventCode`（Drop-in / LinkPay）

## 7. 状态机与 Webhook 策略

- 成功判定：
- 处理中状态与兜底查询：
- Webhook：纯文本 `SUCCESS`、幂等键（`eventCode + ID + status`）、来源 IP 白名单、查询复核金额与币种
- Capture / Refund / Cancel 规则：
- 官方未提供 Webhook 签名，已采取的替代措施：

<!-- 订阅 -->
## 8. 订阅设计

- Token 存储与 `userInfo.reference` 绑定：
- 扣款调度（Evonet 不替你调度）：
- 失败重试策略：
- T&C、续费通知、取消订阅流程：

<!-- 争议 -->
## 9. 争议 / 拒付

- 公开文档无争议 API，门户处理；证据保存清单：
- 待向客户经理索取：争议对接文档

## 10. 需要生成的交付物

- [ ] 配置文件与 `.env.example`
- [ ] 后端：建单 / 查询 / 请款 / 退款 / 取消 / Webhook
- [ ] 前端：Drop-in 或 LinkPay 页面
- [ ] 连通性与关键路径测试
- [ ] `SETUP_GUIDE.md`

## 11. 测试计划

（引用 `shared/test-cards.md` 验收清单，列出本项目具体用例与测试卡）

## 12. 风险与待确认项

- [ ] 币种 / 支付方式是否已在商户配置中开通（`B0006` / `B0007` / `B0046`）
- [ ] 生产 endpoint 与密钥（客户经理 / 商户门户）
- [ ] Webhook 公网地址
- [ ] Apple Pay / Google Pay 开通与域名验证
- [ ] 订阅 T&C 与取消流程
- [ ] 官方文档与实测不一致处（如必填字段）
- [ ] Go-live Checklist（客户经理）

## 13. 下一步

- 修改本文档后告诉我「已更新方案，按最新文件继续」
- 确认后告诉我「确认方案」，我再开始生成代码
- 或：评审现有集成
````

## 填写规则

- **只写依据明确的内容**；官方没写的写成「官方文档未覆盖」并列入待确认。
- 不写任何真实密钥；占位符用 `<KEY_ID>` / `<SIGN_KEY>`。
- 不要声称「已验证」任何没有真实跑过的事项。
