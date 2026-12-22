---
name: evonet-reconciliation
description: 当商户要对 Evonet 的对账文件做核对时使用：理解 Activity / Settlement / Miscellaneous 三类对账文件、用 merchantTransID / merchantOrderReference / evoTransID 把商户系统与 Evonet 记录一一对上、处理多账少账、核算到账金额。可运行脚本比对商户流水与 Settlement Detail。关键词：Evonet 对账、reconciliation、Settlement Detail、结算、到账金额、SFTP 对账文件、多账、少账。 [EN] Use this skill to reconcile Evonet reconciliation files. It explains the Activity, Settlement and Miscellaneous files, matches merchant records to Evonet records by merchantTransID, merchantOrderReference and evoTransID, handles extra and missing records and calculates the amount credited. A script compares merchant records with the Settlement Detail file. Replies in the user's language (English or Chinese).
---

# Evonet Reconciliation

依据 Evonet 公开文档（`docs/reconciliation-guide`、`docs/transactions-reconciliations`、`docs/reconciliation-and-finance`）。**文档没写的不推断**：例如各文件的完整列定义，以官方《对账文件和报表规范》PDF 与你拿到的真实文件为准。

## 先问清楚（一次问完）

1. 集成方式：Direct API，还是 LinkPay / Drop-in？（决定商户侧用哪些字段做键）
2. 文件层级：Store / Merchant / Group（PF 机构）？
3. 取文件方式：Portal（Report → Report List）还是 SFTP（需联系客户经理开通）？
4. 要核对什么：逐笔对账、资金到账核算，还是排查某几笔差异？

## 取文件

- Portal：Report → Report List，选类型与日期，可「Merge Export」合并多份。
- SFTP：联系客户经理开通；目录里可能有 `.ok` 空文件，表示对应文件已完整生成，**等到 `.ok` 出现再读**。
- 系统高峰 10:00–12:00（UTC+8），建议 12:00 之后再取。

## 三类文件（官方定义）

| 文件 | 内容 | 用途 |
|---|---|---|
| Activity Detail | 所有状态（成功/失败/处理中），**不含**结算信息 | 请求级核对，**不作为最终对账依据** |
| Settlement Detail | 仅成功结算的交易，类型为 Payment 与 Refund | **逐笔对账的依据** |
| Miscellaneous Detail | 非商户发起的资金变动：拒付（Dispute Debit/Credit）、保证金收退、月费、结算后调整 | 解释异常资金变动 |

## 对账键

| 集成方式 | 商户侧保存 | 对应 Evonet 文件列 |
|---|---|---|
| Direct API | `merchantTransInfo.merchantTransID`、`merchantOrderReference`；Webhook 里的 `payment.evoTransInfo.evoTransID` | `Merchant Txn ID`、`Merchant Order Reference`、`System Txn ID` |
| LinkPay / Drop-in | `merchantOrderInfo.merchantOrderID`；Webhook 里的 `transactionInfo.merchantTransInfo.merchantTransID`、`transactionInfo.evoTransInfo.evoTransID` | 同上 |
| 退款 | 退款请求的 `merchantTransID`、Webhook 的 `refund.evoTransInfo.evoTransID` | 退款行的 `Merchant Txn ID`，`Original Merchant Txn ID` 指向原支付 |

- `merchantTransID` 用来唯一标识**一笔交易**；`merchantOrderReference` 是商户系统的**一个订单**，同一订单可以有多笔支付（多个 `merchantTransID`）。
- **建议下单时就把这些键存库**，对账时才能一一对上。

## 逐笔对账

用脚本（零依赖，Node 18+）：

```bash
node scripts/reconcile.js --merchant my_txns.csv --settlement "Store Settlement Detail ... .csv"
```

商户 CSV 至少含 `merchantTransID`，可选 `amount`、`currency`、`type`（`Payment`/`Refund`）列。脚本输出：匹配数、**多账**（商户有、Evonet 无）、**少账**（Evonet 有、商户无）、**金额/币种不一致**、以及按结算币种汇总的 `Net Merchant Sttl Amt`。列名与你拿到的文件不同时，用 `--help` 里的参数改。

> 脚本的列名取自官方公开示例文件的表头（`Merchant Txn ID`、`Txn Type`、`Txn Status`、`Merchant Txn Amt`、`Merchant Txn Curr`、`Net Merchant Sttl Amt`、`Merchant Sttl Curr`）。**没有用真实商户数据验证过。**

## 多账 / 少账处理（官方建议）

- 商户有、Evonet 没有：放入「待匹配池」，继续自动匹配 **5 天**；仍未匹配转人工；第 **8 天**标记为「异常终止」，不再匹配。
- Evonet 有、商户没有：可用同样流程，或把转人工的时间提前 **3 天**。
- 典型原因：跨日交易（商户与 EVOCloud 日切时间不同）、文件延迟或补发、渠道结算时间差。

## 资金核算

```
商户入账金额 = ∑ Settlement Detail 的 Net Merchant Sttl Amt
             + ∑ Miscellaneous Detail 的 Net Merchant Sttl Amt
             − Transfer Fee
```

- `Transfer Fee`（每次打款的固定费用）**目前不出现在任何文件里**，只能在协议与 Portal 查看。
- Portal 的 Finance → Balance 页可核对 Total / Transferable / On Hold Balance 与 Transfer Record；可转账余额需满足结算周期（文档示例为 T+5 工作日）和最小转账金额。具体周期与门槛以你的协议为准。

## 不做

- 不编造文件里没有的列、费率或结算周期。
- 不把对账文件、真实交易数据写进仓库或贴到对话；示例用官方公开示例文件或脱敏数据。
- 要写对账**程序**（定时拉 SFTP、入库、匹配、告警）时，先产出方案并等确认，再实现；SFTP 参数由客户经理提供，只从环境变量读取。
