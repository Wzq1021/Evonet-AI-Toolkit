# 支付方式、Alias、币种与限额

> 来源：官方 Payment Methods Overview。`Alias` 即请求里 `paymentMethod.e-wallet.paymentBrand`（等）的取值。限额以商户实际开通配置为准，`/` 表示文档未限制。


## Global

| 名称 | Alias（paymentBrand） | 币种 | 最小金额 | 最大金额 |
|---|---|---|---|---|
| VISA | Visa | Most currencies | / | / |
| Mastercard | Mastercard | Most currencies | / | / |
| JCB | JCB | Most currencies | / | / |
| American Express | American_Express | Most currencies | / | / |
| DinersClub/Discover | Diners | Most currencies | / | / |
| Alipay+ | Alipayplus | All wallet currencies | / | / |

## China

| 名称 | Alias（paymentBrand） | 币种 | 最小金额 | 最大金额 |
|---|---|---|---|---|
| Alipay | Alipay | CNY,HKD(For HK Entity),JPY(For JP Entity) | 0.01 CNY | / |
| WeChat Pay | WeChat_Pay | CNY,HKD(For HK Entity),JPY(For JP Entity) | 0.01 CNY | / |

## Hong Kong SAR

| 名称 | Alias（paymentBrand） | 币种 | 最小金额 | 最大金额 |
|---|---|---|---|---|
| Octopus | Octopus | HKD | 0.1 HKD | 3,000.0 |
| AlipayHK | AlipayHK | CNY,HKD(For HK Entity),JPY(For JP Entity) | 0.01 CNY | 50,000.00 |

## Taiwan

| 名称 | Alias（paymentBrand） | 币种 | 最小金额 | 最大金额 |
|---|---|---|---|---|
| JKOPay | Jkopay | TWD | 1 | 50,000 |

## Japan

| 名称 | Alias（paymentBrand） | 币种 | 最小金额 | 最大金额 |
|---|---|---|---|---|
| Family Mart | Family_Mart_JPN | JPY | 1 | 300,000 |
| Lawson | Lawson_JPN | JPY | 1 | 300,000 |
| Ministop | Ministop_JPN | JPY | 1 | 300,000 |
| Seicomart | Seicomart | JPY | 1 | 300,000 |
| Seven Eleven | Seven_Eleven_JPN | JPY | 1 | 300,000 |
| Daily Yamazaki | Daily_Yamazaki | JPY | 1 | 300,000 |
| Bank Transfer | Bank_Transfer_JPN | JPY | 1 | / |
| PayEasy | PayEasy | JPY | 1 | 300,000 |
| PayPay | Paypay | JPY | 1 | 1,000,000 |
| merPay | Merpay | JPY | 1 | 1,000,000 |
| au KDDI | au | JPY | 1 | 100,000 |
| SoftBank | SoftBank | JPY | 1 | 100,000 |
| NTT Docomo | NTT_Docomo | JPY | 1 | 100,000 |
| Paidy | Paidy | JPY | 1 | 1,000,000 |
| auPAY | auPAY | JPY | 1 | 1,000,000 |

## South Korea

| 名称 | Alias（paymentBrand） | 币种 | 最小金额 | 最大金额 |
|---|---|---|---|---|
| South Korea Local Cards | Cards_KOR | KRW | 100 | about 5 million KRW |
| Kakao Pay | Kakao_Pay | KRW | 100 | about 2 million KRW |
| Naver Pay | Naver_Pay | KRW | 100 | about 2 million KRW |
| PAYCO | PAYCO | KRW | 100 | about 2 million KRW |
| Toss Pay | Toss_Pay | KRW | 100 | about 2 million KRW |
| T-Money | T_Money | KRW | 100 |  |
| Samsung Pay | Samsung_Pay | KRW | 100 |  |
| Korean Bank Transfer | Bank_Account_KOR | KRW | 100 |  |

## Singapore

| 名称 | Alias（paymentBrand） | 币种 | 最小金额 | 最大金额 |
|---|---|---|---|---|
| GrabPay SGP | GrabPay_SGP | SGD | 0.01 | / |

## Thailand

| 名称 | Alias（paymentBrand） | 币种 | 最小金额 | 最大金额 |
|---|---|---|---|---|
| PromptPay | PromptPay | THB | 20.00 | 150,000.00 |
| TrueMoney Wallet | TrueMoney_Wallet | THB | 20.00 | 100,000.00 |
| Rabbit Line Pay | Rabbit_LINE_Pay | THB | 20.00 | 150,000.00 |
| SCB Easy Net | SCB_Easy_Net | THB | 20.00 | 150,000.00 |
| Krungsri Online | Krungsri_Online | THB | 20.00 | 150,000.00 |
| K PLUS | K_PLUS | THB | 20.00 | 150,000.00 |

## Malaysia

| 名称 | Alias（paymentBrand） | 币种 | 最小金额 | 最大金额 |
|---|---|---|---|---|
| Mcash | MCash | MYR | 1.00 | / |
| Touch 'n Go | TNG | MYR | 1.00 | / |
| Shopee Pay Malaysia | ShopeePay_MYS | MYR | 1.00 | / |
| Boost | Boost | MYR | 1.00 | / |
| FPX | FPX_Maybank2u FPX_AffinBank FPX_AgroBank FPX_AllianceBank FPX_AmBank FPX_BankIslam FPX_BankMuamalat FPX_BankRakyat FPX_BankSimpananNasional FPX_CIMBClicks FPX_HongLeongBank FPX_HSBCBank FPX_KuwaitFinanceHouse FPX_OCBCBank FPX_PublicBank FPX_RHBBank FPX_StandardChartered FPX_UnitedOverseasBank | MYR | 1.00 | / |
| Seven Eleven MYS | Seven_Eleven_MYS | MYR | 1.00 | / |
| GrabPay MYS | GrabPay_MYS | MYR | 1.00 | / |
| DuitNow | DuitNow | MYR | 1.00 | / |
| Maybank | Maybank | MYR | 1.00 | / |

## Indonesia

| 名称 | Alias（paymentBrand） | 币种 | 最小金额 | 最大金额 |
|---|---|---|---|---|
| BNI VA | BNI_VA | IDR | 10000 | / |
| BRI VA | BRI_VA | IDR | 10000 | / |
| CIMB VA | CIMB_VA | IDR | 10000 | / |
| Maybank VA | Maybank_VA | IDR | 10000 | / |
| Permata VA | Permata_VA | IDR | 10000 | / |
| Mandiri ATM | Mandiri_VA | IDR | 10000 | / |
| OVO | OVO | IDR | 10000 | / |
| DANA | DANA | IDR | 10000 | / |
| Shopee Pay Indonesia | ShopeePay_IDN | IDR | 10000 | / |
| Akulaku | Akulaku_IDN | IDR | 10000 | / |
| QRIS | Nobu_QRIS | IDR | 10000 | / |

## Philippines

| 名称 | Alias（paymentBrand） | 币种 | 最小金额 | 最大金额 |
|---|---|---|---|---|
| GCash | GCash | PHP | 1 | / |
| BPI | BPI | PHP | 1 | / |


# paymentMethod.type 与 action.type 处理流程

> 来源：官方 paymentMethod & action Flow。收到 `action` 后按 `action.type` 处理，**不要硬编码某支付方式一定走某个 action**（日本主体的 3DS 可能返回 `redirectUser` 或 `threeDSRedirect`，二者都表示跳转到给定 URL）。

| 地区 | 支付方式 | paymentBrand | paymentMethod.type | action.type | 处理 |
|---|---|---|---|---|---|
| Cards - Global | Visa/Mastercard/JCB/American Express/DinersClub/Discover | Visa/Mastercard/JCB/American_Express/Diners | card | redirectUser | Usually, a redirect flow is required for 3DS handling. Under such a case, the redirect URL will be provided in redirectData.url 通常是非直连卡组的国际卡 3DS 交易情况，需要通过 redirectData.url 跳转后完成支付 |
| Cards - Global | Visa/Mastercard/JCB/American Express/DinersClub/Discover | Visa/Mastercard/JCB/American_Express/Diners | card | threeDSRedirect | This usually occurs during the 3DS process of international card transactions, requiring a redirect to threeDSData.url to complete subsequent operations. 通常出现在国际卡交易 3DS 过程中，需要跳转至 threeDSData.url 来完成后续操作 |
| China | WeChat Pay | WeChat_Pay | e-wallet | redirectUser | 通过 redirectData.url 跳转后完成支付 |
| China | WeChat Pay | WeChat_Pay | e-wallet | presentQRCode | 通过 qrData.qrCode 返回的字符串，转换成二维码后，扫码完成支付 |
| China | WeChat Pay | WeChat_Pay | e-wallet | invokeWallet | 通过 walletData.paymentString 返回的字符串作为入参，调用 WeChat Pay 官方 SDK 完成支付流程 |
| Hong Kong | Alipay | Alipay | e-wallet | redirectUser | Payment is completed after redirecting via redirectData.url. 通过 redirectData.url 跳转后完成支付 |
| Hong Kong | AlipayHK | AlipayHK | e-wallet | redirectUser | Payment is completed after redirecting via redirectData.url.通过 redirectData.url 跳转后完成支付 通过 redirectData.url 跳转后完成支付同上 redirectUser 简要处理流程 |
| Hong Kong | Octopus | Octopus | e-wallet | redirectUser | Payment is completed after redirecting via redirectData.url. 通过 redirectData.url 跳转后完成支付 |
| Japan | PayPay/LINE Pay/merPay | Paypay/LINE_Pay/Merpay | e-wallet | redirectUser | Payment is completed after redirecting via redirectData.url. 通过 redirectData.url 跳转后完成支付 |
| Japan | Daily Yamazaki/Family Mart/Lawson/Ministop/Seicomart/Seven Eleven | Daily_Yamazaki/Family_Mart_JPN/Lawson_JPN/Ministop_JPN/Seicomart/Seven_Eleven_JPN | cash | presentEcontext | 将 econtext 中的 confirmationCode、expiryDate、instructionURL、paymentCode 展示给顾客，便于完成支付 |
| Japan | Bank Transfer Japan | Bank_Transfer_JPN | bankTransfer | presentEcontext | 将 econtext 中的 accountBranchCode、accountBranchName、accountName、accountNumber、accountType、bankID、bankName、instructionURL 展示给顾客，便于完成支付 |
| Japan | PayEasy | PayEasy | bankTransfer | presentEcontext | 将 econtext 中的 bankID、confirmationCode、customerID、expiryDate、instructionURL 展示给顾客 |
| Japan | au KDDI/SoftBank/NTT Docomo | au/SoftBank/NTT_Docomo | carrierBilling | redirectUser | Payment is completed after redirecting via redirectData.url. 通过 redirectData.url 跳转后完成支付 |
| Japan | Paidy | Paidy | buyNowPayLater | redirectUser | Payment is completed after redirecting via redirectData.url. 通过 redirectData.url 跳转后完成支付 |
| Korea 韩国 | Korean Local Credit Card/Bank Transfer Korea | Cards_KOR/Bank_Account_KOR | onlineBanking | redirectUser | Payment is completed after redirecting via redirectData.url. 通过 redirectData.url 跳转后完成支付 |
| Korea 韩国 | PAYCO/Naver Pay/Kakao Pay/Toss Pay | PAYCO/Naver_Pay/Kakao_Pay/Toss_Pay | e-wallet | redirectUser | Payment is completed after redirecting via redirectData.url. 通过 redirectData.url 跳转后完成支付 |
| Thailand 泰国 | TrueMoney Wallet/Rabbit Line Pay | TrueMoney_Wallet/Rabbit_LINE_Pay | e-wallet | redirectUser | Payment is completed after redirecting via redirectData.url. 通过 redirectData.url 跳转后完成支付 |
| Thailand 泰国 | PromptPay | PromptPay | e-wallet | presentQRCode | 将 qrData.qrDownloadURL 的内容提取并展示 QRCode 给顾客查看 |
| Thailand 泰国 | Krungsri Online | Krungsri_Online | onlineBanking | redirectUser | Payment is completed after redirecting via redirectData.url. 通过 redirectData.url 跳转后完成支付 |
| Thailand 泰国 | Krungsri Online | Krungsri_Online | onlineBanking | invokeWallet | 通过 walletData.paymentString 返回的字符串打开 APP schema url |
| Thailand 泰国 | K PLUS/ SCB Easy Net | K_PLUS/SCB_Easy_Net | onlineBanking | redirectUser | Payment is completed after redirecting via redirectData.url. 通过 redirectData.url 跳转后完成支付 |
| Thailand 泰国 | Pay with Points - Citi Rewards Points | Citi_Points | points | redirectUser | Payment is completed after redirecting via redirectData.url. 通过 redirectData.url 跳转后完成支付 |
| Singapore 新加坡 | GrabPay | GrabPay | e-wallet | redirectUser | Payment is completed after redirecting via redirectData.url. 通过 redirectData.url 跳转后完成支付 |
| Malaysia 马来西亚 | Mcash/Touch n Go/ShopeePay MY/Boost/GrabPay_MYS/DuitNow/Maybank | MCash/TNG/ShopeePay_MYS/Boost/GrabPay_MYS/DuitNow/Maybank | e-wallet | redirectUser | Payment is completed after redirecting via redirectData.url. 通过 redirectData.url 跳转后完成支付 |
| Malaysia 马来西亚 | FPX | FPX_Maybank2u/FPX_AffinBank/... | onlineBanking | redirectUser | Payment is completed after redirecting via redirectData.url. 通过 redirectData.url 跳转后完成支付 |
| Malaysia 马来西亚 | Seven_Eleven_MYS | Seven_Eleven_MYS | cash | redirectUser | Payment is completed after redirecting via redirectData.url. 通过 redirectData.url 跳转后完成支付 |
| Indonesia 印尼 | BNI VA/Mandiri ATM/... | BNI_VA/... | bankTransfer | redirectUser | Payment is completed after redirecting via redirectData.url. 通过 redirectData.url 跳转后完成支付 |
| Indonesia 印尼 | OVO/DANA/ShopeePay Indonesia | OVO/DANA/ShopeePay_IDN | e-wallet | redirectUser | Payment is completed after redirecting via redirectData.url. 通过 redirectData.url 跳转后完成支付 |
| Indonesia 印尼 | Nobu Bank QRIS | Nobu_QRIS | e-wallet | presentQRCode | 通过 qrData.qrCode 返回的字符串，转换成二维码后完成支付 |
| Indonesia 印尼 | Akulaku IDN | Akulaku_IDN | buyNowPayLater | redirectUser | Payment is completed after redirecting via redirectData.url. 通过 redirectData.url 跳转后完成支付 |
| Philippines 菲律宾 | GCash/BPI | GCash/BPI | e-wallet | redirectUser | Payment is completed after redirecting via redirectData.url. 通过 redirectData.url 跳转后完成支付 |
| Philippines 菲律宾 | Akulaku PHL | Akulaku_PHL | buyNowPayLater | redirectUser | Payment is completed after redirecting via redirectData.url. 通过 redirectData.url 跳转后完成支付 |
