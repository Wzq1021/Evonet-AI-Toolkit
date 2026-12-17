# 争议 / 拒付（Chargeback）

> 来源：官方 Dispute: Merchant Operating Instructions、Evonet Merchant Chargeback and Fraud Monitoring Guideline。仅在用户确认需要争议/拒付能力时读取。
> 取原文：`https://developer.evonetonline.com/docs/dispute-merchant-operating-instructions.md`、`https://developer.evonetonline.com/docs/evonet-merchant-chargeback-and-fraud-monitoring-guideline.md`。

## 先说清楚：公开文档里没有争议 API

官方公开的 API Explorer 里**没有**争议通知、案例查询或抗辩接口。公开的处理方式是在**商户门户**操作（清算管理 › 差错交易）。官方文档提到平台页面可以展示「接口调用记录——如已对接抗辩接口」，说明可能存在对接方式，但**没有公开契约**。

因此：

- **不要编造**争议相关的回调字段、端点或请求体。
- 用户要「自动接收拒付通知 / 程序化提交抗辩」时，写进方案文档的**待确认项**：向 Evonet 客户经理索取争议对接文档。
- 在拿到文档之前，代码层面能做的是：保存足够的**证据材料**（订单、发货/物流、3DS 结果、设备与 IP、客服沟通），并提供内部流程提醒。

## 处理流程（门户）

| 你的选择 | 平台行为 | 资金结果 |
|---|---|---|
| 接受差错 | 抗辩状态直接「抗辩结束」 | 承担该笔差错扣款 |
| 提交抗辩 | 进入「抗辩中」，收单方据材料向卡组织抗辩 | 取决于卡组织裁决 |
| 不做任何处理 | 超过截止时间变为「案例完成」 | 等同放弃，承担扣款 |

- **截止时间**：Visa / Mastercard / JCB / Diners / Discover / American Express 默认「通知发送当日 + 7 天，当日 00:00:00（UTC+8）」；每笔案例只计算一次，之后不会顺延；实际以 Evonet 差错团队评估为准。门户不直接显示截止时间，用差错列表的「待处理天数」判断。
- **接受差错不可撤销**。
- **抗辩材料**：Word / PDF / PNG / JPG，单次最多 5 个，单文件 ≤ 5 MB；按差错的 **Reason Code** 准备（持卡人否认交易 → 授权与 3DS 记录、设备与 IP；商品未收到 → 物流签收与发货记录；商品与描述不符 → 页面截图、规格、退换货政策；重复扣款 → 证明是两笔独立消费）。
- **状态**：已通知 → 抗辩中 → 资料更新中 / 资料已更新，抗辩继续 → 抗辩结束 / 案例完成（终态）。「资料更新中」**不延长**截止时间。
- 通知渠道：邮件只是渠道之一，也要登录门户按状态筛选核对（注意垃圾邮件与收件人配置）。

## 商户监控指标（参考）

Evonet 按 Store ID、自然月、卡组织、市场，每月评估两次（上月整月 + 本月 1–15 日）。

| 等级 | 拒付+欺诈比例（参考） |
|---|---|
| Normal | < 0.5% |
| Early Warning | ≈ 0.5%–1%，需提交改进计划 |
| High Risk | > 1%，强制管控并收取超额拒付费 |
| Critical Risk | > 2% 且 ≤ 3%（且笔数高） |
| Termination | 显著高于 3% |

具体措施、阈值以官方指南最新版为准（该指南生效日期 2026-10-23）。

## 能帮助降低拒付的工程实践

- 开启 3DS，并保存 3DS 结果（责任转移，见官方 Liability Shift 文档）。
- 动态账单描述符（Dynamic Billing Descriptor）让持卡人认得出扣款；订阅场景尤其重要。
- 订阅：T&C 清晰、续费前通知、取消订阅后立即停用 Token 并保留证据（`variants/subscription-card.md`）。
- 保存 ARN 查询入口，必要时按官方 Merchant ARN Retrieval Guide 取 ARN。
