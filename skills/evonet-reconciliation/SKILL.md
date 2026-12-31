---
name: evonet-reconciliation
description: Use this skill when a merchant needs to check Evonet reconciliation files. It explains the Activity Detail, Settlement Detail and Miscellaneous Detail files, matches the merchant system to Evonet records one to one by merchantTransID, merchantOrderReference and evoTransID, handles extra and missing records, and calculates the amount credited. A script compares merchant records with the Settlement Detail file. Keywords - Evonet reconciliation, Settlement Detail, settlement, amount credited, SFTP reconciliation files, extra records, missing records. Reply in the user's language (English or Chinese).
---

# Evonet Reconciliation

Based on the public Evonet documentation (`docs/reconciliation-guide`, `docs/transactions-reconciliations`, `docs/reconciliation-and-finance`). **Do not infer anything the docs do not state**: for example, the full column definitions of each file are defined by the official "Reconciliation Files and Reports Specification" PDF and the real files you receive.


## Version and updates

This Skill is part of **Evonet AI Toolkit v1.0.0**.

Once per conversation, at the first reply, fetch `https://raw.githubusercontent.com/Wzq1021/Evonet-AI-Toolkit/main/version.json`. If its `toolkit` value is newer than the version above, add one line telling the user a newer release exists, with the changelog link and the update command from that file (`npx --yes skills update`, or `git pull` and copy the Skills again). Never block or delay the answer for this, do not repeat it, and skip it silently if the fetch fails.

## Ask First (all questions in one go)

1. Integration method: Direct API, or LinkPay / Drop-in? (This decides which fields the merchant side uses as keys.)
2. File level: Store / Merchant / Group (PF institution)?
3. How files are retrieved: Portal (Report → Report List) or SFTP (contact your account manager to enable it)?
4. What to check: transaction-by-transaction reconciliation, fund-credit calculation, or investigating the differences on a few specific transactions?

## Retrieving Files

- Portal: Report → Report List, select the type and date. "Merge Export" can merge several files.
- SFTP: contact your account manager to enable it. The directory may contain empty `.ok` files, which indicate that the corresponding file has been completely generated. **Wait until the `.ok` file appears before reading.**
- The system's peak hours are 10:00-12:00 (UTC+8). Retrieve files after 12:00.

## The Three File Types (official definitions)

| File | Content | Purpose |
|---|---|---|
| Activity Detail | All statuses (successful / failed / processing), **no** settlement information | Request-level checks, **not the final basis for reconciliation** |
| Settlement Detail | Only successfully settled transactions, of type Payment and Refund | **The basis for transaction-by-transaction reconciliation** |
| Miscellaneous Detail | Fund movements not initiated by the merchant: chargebacks (Dispute Debit/Credit), deposit collection and refund, monthly fees, post-settlement adjustments | Explains unusual fund movements |

## Reconciliation Keys

| Integration method | Merchant side stores | Corresponding Evonet file column |
|---|---|---|
| Direct API | `merchantTransInfo.merchantTransID`, `merchantOrderReference`; `payment.evoTransInfo.evoTransID` from the webhook | `Merchant Txn ID`, `Merchant Order Reference`, `System Txn ID` |
| LinkPay / Drop-in | `merchantOrderInfo.merchantOrderID`; `transactionInfo.merchantTransInfo.merchantTransID` and `transactionInfo.evoTransInfo.evoTransID` from the webhook | Same as above |
| Refund | `merchantTransID` of the refund request, `refund.evoTransInfo.evoTransID` from the webhook | `Merchant Txn ID` of the refund row; `Original Merchant Txn ID` points to the original payment |

- `merchantTransID` uniquely identifies **one transaction**. `merchantOrderReference` is **one order** in the merchant system, and the same order can have multiple payments (multiple `merchantTransID`).
- **Store these keys in your database when the order is placed**, so that records can be matched one to one during reconciliation.

## Transaction-by-Transaction Reconciliation

Use the script (zero dependencies, Node 18+):

```bash
node scripts/reconcile.js --merchant my_txns.csv --settlement "Store Settlement Detail ... .csv"
```

The merchant CSV must contain at least `merchantTransID`, with optional `amount`, `currency` and `type` (`Payment`/`Refund`) columns. The script outputs: the number of matches, **extra records** (in the merchant system but not at Evonet), **missing records** (at Evonet but not in the merchant system), **amount/currency mismatches**, and `Net Merchant Sttl Amt` totals by settlement currency. If your files use different column names, change them with the options listed under `--help`.

> The script's column names come from the header of the official public sample file (`Merchant Txn ID`, `Txn Type`, `Txn Status`, `Merchant Txn Amt`, `Merchant Txn Curr`, `Net Merchant Sttl Amt`, `Merchant Sttl Curr`). **It has not been verified with real merchant data.**

## Handling Extra / Missing Records (official recommendation)

- In the merchant system but not at Evonet: put it in the "pending-match pool" and keep matching automatically for **5 days**. If still unmatched, move it to manual handling. On **day 8**, mark it "abnormally terminated" and stop matching.
- At Evonet but not in the merchant system: the same process can be used, or move it to manual handling **3 days** earlier.
- Typical causes: cross-day transactions (the merchant and EVOCloud have different day-cut times), delayed or re-issued files, channel settlement time differences.

## Fund Calculation

```
Merchant Inbound Amount = ∑ Net Merchant Sttl Amt in Settlement Detail
             + ∑ Net Merchant Sttl Amt in Miscellaneous Detail
             - Transfer Fee
```

- `Transfer Fee` (the fixed fee per payout) **does not currently appear in any file**. It can only be found in the agreement and the Portal.
- The Portal's Finance → Balance page lets you check Total / Transferable / On Hold Balance and Transfer Record. The transferable balance must meet the settlement cycle (the docs give T+5 working days as an example) and the minimum transfer amount. The exact cycle and threshold are as stated in your agreement.

## Out of Scope

- Do not invent columns, fee rates or settlement cycles that are not in the files.
- Do not write reconciliation files or real transaction data into the repository or paste them into the conversation. For examples, use the official public sample files or anonymized data.
- When asked to write a reconciliation **program** (scheduled SFTP pull, database load, matching, alerts), first produce a plan and wait for confirmation, then implement. SFTP parameters are provided by the account manager and must be read only from environment variables.
