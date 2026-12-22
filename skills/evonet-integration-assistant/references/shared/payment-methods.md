# Payment Methods, Aliases, Currencies and Limits

> Source: official Payment Methods Overview. `Alias` is the value of `paymentMethod.e-wallet.paymentBrand` (etc.) in the request. Limits are subject to the merchant's actual enabled configuration, and `/` means the docs set no limit.


## Global

| Name | Alias (paymentBrand) | Currency | Min amount | Max amount |
|---|---|---|---|---|
| VISA | Visa | Most currencies | / | / |
| Mastercard | Mastercard | Most currencies | / | / |
| JCB | JCB | Most currencies | / | / |
| American Express | American_Express | Most currencies | / | / |
| DinersClub/Discover | Diners | Most currencies | / | / |
| Alipay+ | Alipayplus | All wallet currencies | / | / |

## China

| Name | Alias (paymentBrand) | Currency | Min amount | Max amount |
|---|---|---|---|---|
| Alipay | Alipay | CNY,HKD(For HK Entity),JPY(For JP Entity) | 0.01 CNY | / |
| WeChat Pay | WeChat_Pay | CNY,HKD(For HK Entity),JPY(For JP Entity) | 0.01 CNY | / |

## Hong Kong SAR

| Name | Alias (paymentBrand) | Currency | Min amount | Max amount |
|---|---|---|---|---|
| Octopus | Octopus | HKD | 0.1 HKD | 3,000.0 |
| AlipayHK | AlipayHK | CNY,HKD(For HK Entity),JPY(For JP Entity) | 0.01 CNY | 50,000.00 |

## Taiwan

| Name | Alias (paymentBrand) | Currency | Min amount | Max amount |
|---|---|---|---|---|
| JKOPay | Jkopay | TWD | 1 | 50,000 |

## Japan

| Name | Alias (paymentBrand) | Currency | Min amount | Max amount |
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

| Name | Alias (paymentBrand) | Currency | Min amount | Max amount |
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

| Name | Alias (paymentBrand) | Currency | Min amount | Max amount |
|---|---|---|---|---|
| GrabPay SGP | GrabPay_SGP | SGD | 0.01 | / |

## Thailand

| Name | Alias (paymentBrand) | Currency | Min amount | Max amount |
|---|---|---|---|---|
| PromptPay | PromptPay | THB | 20.00 | 150,000.00 |
| TrueMoney Wallet | TrueMoney_Wallet | THB | 20.00 | 100,000.00 |
| Rabbit Line Pay | Rabbit_LINE_Pay | THB | 20.00 | 150,000.00 |
| SCB Easy Net | SCB_Easy_Net | THB | 20.00 | 150,000.00 |
| Krungsri Online | Krungsri_Online | THB | 20.00 | 150,000.00 |
| K PLUS | K_PLUS | THB | 20.00 | 150,000.00 |

## Malaysia

| Name | Alias (paymentBrand) | Currency | Min amount | Max amount |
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

| Name | Alias (paymentBrand) | Currency | Min amount | Max amount |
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

| Name | Alias (paymentBrand) | Currency | Min amount | Max amount |
|---|---|---|---|---|
| GCash | GCash | PHP | 1 | / |
| BPI | BPI | PHP | 1 | / |


# paymentMethod.type and action.type Handling Flow

> Source: official paymentMethod & action Flow. After receiving an `action`, handle it by `action.type`, and **do not hardcode that a given payment method always uses a given action** (for the Japan entity, 3DS may return `redirectUser` or `threeDSRedirect`, and both mean redirecting to the given URL).

| Region | Payment method | paymentBrand | paymentMethod.type | action.type | Handling |
|---|---|---|---|---|---|
| Cards - Global | Visa/Mastercard/JCB/American Express/DinersClub/Discover | Visa/Mastercard/JCB/American_Express/Diners | card | redirectUser | Usually, a redirect flow is required for 3DS handling. Under such a case, the redirect URL will be provided in redirectData.url. This usually applies to 3DS transactions of international cards on card schemes that are not directly connected to Evonet, and payment is completed after redirecting via redirectData.url |
| Cards - Global | Visa/Mastercard/JCB/American Express/DinersClub/Discover | Visa/Mastercard/JCB/American_Express/Diners | card | threeDSRedirect | This usually occurs during the 3DS process of international card transactions, requiring a redirect to threeDSData.url to complete subsequent operations |
| China | WeChat Pay | WeChat_Pay | e-wallet | redirectUser | Payment is completed after redirecting via redirectData.url |
| China | WeChat Pay | WeChat_Pay | e-wallet | presentQRCode | Convert the string returned in qrData.qrCode into a QR code, and scan the code to complete payment |
| China | WeChat Pay | WeChat_Pay | e-wallet | invokeWallet | Use the string returned in walletData.paymentString as the input parameter to call the official WeChat Pay SDK to complete the payment flow |
| Hong Kong | Alipay | Alipay | e-wallet | redirectUser | Payment is completed after redirecting via redirectData.url. |
| Hong Kong | AlipayHK | AlipayHK | e-wallet | redirectUser | Payment is completed after redirecting via redirectData.url. Same as the brief redirectUser handling flow above |
| Hong Kong | Octopus | Octopus | e-wallet | redirectUser | Payment is completed after redirecting via redirectData.url. |
| Japan | PayPay/LINE Pay/merPay | Paypay/LINE_Pay/Merpay | e-wallet | redirectUser | Payment is completed after redirecting via redirectData.url. |
| Japan | Daily Yamazaki/Family Mart/Lawson/Ministop/Seicomart/Seven Eleven | Daily_Yamazaki/Family_Mart_JPN/Lawson_JPN/Ministop_JPN/Seicomart/Seven_Eleven_JPN | cash | presentEcontext | Show the confirmationCode, expiryDate, instructionURL and paymentCode in econtext to the customer so they can complete payment |
| Japan | Bank Transfer Japan | Bank_Transfer_JPN | bankTransfer | presentEcontext | Show the accountBranchCode, accountBranchName, accountName, accountNumber, accountType, bankID, bankName and instructionURL in econtext to the customer so they can complete payment |
| Japan | PayEasy | PayEasy | bankTransfer | presentEcontext | Show the bankID, confirmationCode, customerID, expiryDate and instructionURL in econtext to the customer |
| Japan | au KDDI/SoftBank/NTT Docomo | au/SoftBank/NTT_Docomo | carrierBilling | redirectUser | Payment is completed after redirecting via redirectData.url. |
| Japan | Paidy | Paidy | buyNowPayLater | redirectUser | Payment is completed after redirecting via redirectData.url. |
| Korea | Korean Local Credit Card/Bank Transfer Korea | Cards_KOR/Bank_Account_KOR | onlineBanking | redirectUser | Payment is completed after redirecting via redirectData.url. |
| Korea | PAYCO/Naver Pay/Kakao Pay/Toss Pay | PAYCO/Naver_Pay/Kakao_Pay/Toss_Pay | e-wallet | redirectUser | Payment is completed after redirecting via redirectData.url. |
| Thailand | TrueMoney Wallet/Rabbit Line Pay | TrueMoney_Wallet/Rabbit_LINE_Pay | e-wallet | redirectUser | Payment is completed after redirecting via redirectData.url. |
| Thailand | PromptPay | PromptPay | e-wallet | presentQRCode | Extract the content of qrData.qrDownloadURL and show the QRCode to the customer |
| Thailand | Krungsri Online | Krungsri_Online | onlineBanking | redirectUser | Payment is completed after redirecting via redirectData.url. |
| Thailand | Krungsri Online | Krungsri_Online | onlineBanking | invokeWallet | Use the string returned in walletData.paymentString to open the APP schema url |
| Thailand | K PLUS/ SCB Easy Net | K_PLUS/SCB_Easy_Net | onlineBanking | redirectUser | Payment is completed after redirecting via redirectData.url. |
| Thailand | Pay with Points - Citi Rewards Points | Citi_Points | points | redirectUser | Payment is completed after redirecting via redirectData.url. |
| Singapore | GrabPay | GrabPay | e-wallet | redirectUser | Payment is completed after redirecting via redirectData.url. |
| Malaysia | Mcash/Touch n Go/ShopeePay MY/Boost/GrabPay_MYS/DuitNow/Maybank | MCash/TNG/ShopeePay_MYS/Boost/GrabPay_MYS/DuitNow/Maybank | e-wallet | redirectUser | Payment is completed after redirecting via redirectData.url. |
| Malaysia | FPX | FPX_Maybank2u/FPX_AffinBank/... | onlineBanking | redirectUser | Payment is completed after redirecting via redirectData.url. |
| Malaysia | Seven_Eleven_MYS | Seven_Eleven_MYS | cash | redirectUser | Payment is completed after redirecting via redirectData.url. |
| Indonesia | BNI VA/Mandiri ATM/... | BNI_VA/... | bankTransfer | redirectUser | Payment is completed after redirecting via redirectData.url. |
| Indonesia | OVO/DANA/ShopeePay Indonesia | OVO/DANA/ShopeePay_IDN | e-wallet | redirectUser | Payment is completed after redirecting via redirectData.url. |
| Indonesia | Nobu Bank QRIS | Nobu_QRIS | e-wallet | presentQRCode | Convert the string returned in qrData.qrCode into a QR code to complete payment |
| Indonesia | Akulaku IDN | Akulaku_IDN | buyNowPayLater | redirectUser | Payment is completed after redirecting via redirectData.url. |
| Philippines | GCash/BPI | GCash/BPI | e-wallet | redirectUser | Payment is completed after redirecting via redirectData.url. |
| Philippines | Akulaku PHL | Akulaku_PHL | buyNowPayLater | redirectUser | Payment is completed after redirecting via redirectData.url. |
