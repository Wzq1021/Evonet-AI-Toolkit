# SETUP_GUIDE.md 模板

代码生成后产出 `SETUP_GUIDE.md`。**只保留与所选方案相关的章节**，删除 HTML 注释，所有 `{…}` 用实际值填写。

````markdown
# Evonet 接入指南：{项目名}

适用方案：{Drop-in / LinkPay / Direct API / 钱包订阅} · 环境：沙箱 UAT

## 1. 前置准备

1. 向 Evonet 客户经理（contact@evonetglobal.com）获取沙箱 **KeyID** 与 **SignKey**，以及 Test Merchant Services Portal 账号。
2. 确认已开通：币种 {…}、支付方式 {…}（未开通会返回 `B0006` / `B0007` / `B0046`）。
3. 准备 Webhook 的**公网 HTTPS** 地址（本地开发用隧道）。

## 2. 配置

复制 `.env.example` 为 `.env`，填写：

| 变量 | 说明 |
|---|---|
| `EVONET_KEY_ID` | 沙箱 KeyID |
| `EVONET_SIGN_KEY` | 沙箱 SignKey（**不要提交到仓库**） |
| `EVONET_BASE_URL` | 沙箱 `https://sandbox.evonetonline.com` |
| `EVONET_SDK_ENV` | <!-- 仅 Drop-in --> `UAT` |
| `PUBLIC_BASE_URL` | 你的公网地址，用于 Webhook 与 returnUrl |

## 3. 运行

```bash
{安装依赖命令}
{启动命令}
```

## 4. 验证

1. 连通性与关键路径测试：`{测试命令}`（期望：{断言}）。
2. 用测试卡完成一笔支付：卡号见官方 Test Cards Number（https://developer.evonetonline.com/docs/test-card-number），3DS OTP `123456`。
3. 确认三件事：
   - 服务端查询返回 `result.code=S0000` 且（Drop-in/LinkPay）`merchantOrderInfo.status=Paid`、`transactionInfo.status=captured`
   - Webhook 已到达，且应答是纯文本 `SUCCESS`
   - 订单状态只在服务端确认后才变更
4. 失败场景：特殊金额 `39.51` → `I0051` 等。
5. 退款 / 请款 / 取消：{按所选方案列出}

<!-- 仅 Apple Pay / Google Pay；章节编号按保留的章节顺延，保持连续 -->
## 5. Apple Pay / Google Pay 开通

- Apple Pay：提供 HTTPS 域名 → 向 Evonet 索取验证文件 → 放在 `/.well-known/apple-developer-merchantid-domain-association` → 联调必须在 HTTPS 域名上。
- Google Pay：Drop-in 需向 Evonet 提供商户域名与结账流程；LinkPay 无需额外信息。

<!-- 仅订阅 -->
## 6. 订阅注意事项

- Token 与 `userInfo.reference` 绑定存库；取消订阅时立即停用 Token 并发确认通知。
- 在 T&C 披露的周期内由你的系统触发扣款。

## 7. 上线检查清单

- [ ] 沙箱用例全部通过（成功 / 失败 / 3DS / Webhook 丢失兜底 / 超时重试）
- [ ] 生产 KeyID / SignKey / endpoint 来自商户门户或客户经理，**与沙箱分离**
- [ ] Drop-in `environment` 改为生产区域（`HKG_prod` / `BKK_prod` / `TYO_prod`）
- [ ] Webhook 来源 IP 白名单已配置；应答纯文本 `SUCCESS`
- [ ] 日志中没有 SignKey、完整卡号、完整 Token
- [ ] 完成客户经理的 Go-live Checklist
- [ ] 退款/拒付流程与责任人已明确

## 8. 常见问题

见 Skill 的 `shared/troubleshooting.md`；对外分发时把要点贴进本文件，不要只写内部路径。
````
