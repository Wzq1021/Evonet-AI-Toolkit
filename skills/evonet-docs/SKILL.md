---
name: evonet-docs
description: Use this skill to look up the official Evonet developer docs at developer.evonetonline.com. It searches the llms.txt index by keyword, reads a page's Markdown source, and checks fields, endpoints, result codes and statuses. Fits questions such as what an Evonet field means, how to call an endpoint, what an error code means, or whether the docs cover a topic. Keywords - Evonet docs, API reference, field, result code, llms.txt. Reply in the user's language (English or Chinese).
---

# Evonet Docs

Look up the official Evonet documentation on demand. Answers must follow the original text of the docs and include the source URL.

## Data Sources

- Index: `https://developer.evonetonline.com/llms.txt` (title, URL and summary of every doc page)
- Single-page source: append `.md` to the page URL, e.g. `https://developer.evonetonline.com/docs/result-code.md`, `https://developer.evonetonline.com/reference/post_payment.md`
- Only access `developer.evonetonline.com`. Do not use any other site as an official source.

## Usage

Script (zero dependencies, Node 18+):

```bash
node scripts/evonet-docs.js search "refund merchantTransID"   # find pages in the index by keyword
node scripts/evonet-docs.js read https://developer.evonetonline.com/docs/result-code.md
node scripts/evonet-docs.js read docs/result-code              # a path fragment is also accepted
```

If the script cannot be run, read the URLs above directly with a web fetch tool.

## Answering Rules

1. Run `search` first to find the relevant page, then `read` the source text. **Do not answer from memory about fields, enumerations or whether a field is required.**
2. Cite the page URL. If the "guide pages" and the "API reference pages" disagree on the same question, the API reference (OpenAPI) takes precedence, and point out the inconsistency.
3. If the docs do not cover something, say "not covered by the official documentation" and do not infer. Examples: webhook signatures, a public dispute API.
4. Do not copy test accounts/passwords from the docs into code or the repository.
5. For long pages, extract only the parts relevant to the question. Do not paste the whole page.

## Out of Scope

Writing integration code and choosing a solution design -> use `evonet-integration-assistant`.
