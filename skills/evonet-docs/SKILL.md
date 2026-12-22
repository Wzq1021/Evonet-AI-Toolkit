---
name: evonet-docs
description: 当需要查阅 Evonet 官方开发者文档（developer.evonetonline.com）时使用：按关键词搜索文档、读取某一页的 Markdown 原文、核对字段/接口/结果码/状态。适用于回答 “Evonet 某字段是什么 / 某接口怎么调 / 某错误码什么意思 / 文档里有没有 XX”。关键词：Evonet 文档、API 参考、字段、结果码、llms.txt。 [EN] Use this skill to look up the official Evonet developer docs at developer.evonetonline.com. It searches the llms.txt index, reads a page's Markdown source, and checks fields, endpoints, result codes and statuses. Replies in the user's language (English or Chinese).
---

# Evonet Docs

按需查阅 Evonet 官方文档，回答时以文档原文为准，并附上来源 URL。

## 数据源

- 索引：`https://developer.evonetonline.com/llms.txt`（全部文档页的标题、URL、摘要）
- 单页原文：把页面 URL 末尾加 `.md`，如 `https://developer.evonetonline.com/docs/result-code.md`、`https://developer.evonetonline.com/reference/post_payment.md`
- 只访问 `developer.evonetonline.com`，不使用其它站点当作官方依据。

## 用法

脚本（零依赖，Node 18+）：

```bash
node scripts/evonet-docs.js search "refund merchantTransID"   # 在索引里按关键词找页面
node scripts/evonet-docs.js read https://developer.evonetonline.com/docs/result-code.md
node scripts/evonet-docs.js read docs/result-code              # 也可只给路径片段
```

不能运行脚本时，直接用网页抓取工具读取上面的 URL。

## 回答规则

1. 先 `search` 找到相关页，再 `read` 原文，**不凭记忆回答字段、枚举、必填性**。
2. 引用时给出页面 URL；同一问题在「指南页」和「API 参考页」说法不一致时，以 API 参考（OpenAPI）为准，并指出不一致。
3. 文档没有的内容，直接说「官方文档未覆盖」，不要推断。例如：Webhook 签名、公开的争议 API。
4. 不转录文档里的测试账号/密码到代码或仓库。
5. 页面很长时，只摘与问题相关的部分，不整页粘贴。

## 不负责

写集成代码、做方案选型 → 用 `evonet-integration-assistant`。
