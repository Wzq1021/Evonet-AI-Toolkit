// Compiled from the official Evonet Payment Methods Overview and paymentMethod & action Flow documentation.

export interface PaymentMethodInfo { name: string; alias: string; currency: string; min: string; max: string }
export interface ActionFlow { region: string; methods: string; brands: string; type: string; action: string; handling: string }

export const PAYMENT_METHODS: Record<string, PaymentMethodInfo[]> = {
  "Global": [
    {
      "name": "VISA",
      "alias": "Visa",
      "currency": "Most currencies",
      "min": "/",
      "max": "/"
    },
    {
      "name": "Mastercard",
      "alias": "Mastercard",
      "currency": "Most currencies",
      "min": "/",
      "max": "/"
    },
    {
      "name": "JCB",
      "alias": "JCB",
      "currency": "Most currencies",
      "min": "/",
      "max": "/"
    },
    {
      "name": "American Express",
      "alias": "American_Express",
      "currency": "Most currencies",
      "min": "/",
      "max": "/"
    },
    {
      "name": "DinersClub/Discover",
      "alias": "Diners",
      "currency": "Most currencies",
      "min": "/",
      "max": "/"
    },
    {
      "name": "Alipay+",
      "alias": "Alipayplus",
      "currency": "All wallet currencies",
      "min": "/",
      "max": "/"
    }
  ],
  "China": [
    {
      "name": "Alipay",
      "alias": "Alipay",
      "currency": "CNY,HKD(For HK Entity),JPY(For JP Entity)",
      "min": "0.01 CNY",
      "max": "/"
    },
    {
      "name": "WeChat Pay",
      "alias": "WeChat_Pay",
      "currency": "CNY,HKD(For HK Entity),JPY(For JP Entity)",
      "min": "0.01 CNY",
      "max": "/"
    }
  ],
  "Hong Kong SAR": [
    {
      "name": "Octopus",
      "alias": "Octopus",
      "currency": "HKD",
      "min": "0.1 HKD",
      "max": "3,000.0"
    },
    {
      "name": "AlipayHK",
      "alias": "AlipayHK",
      "currency": "CNY,HKD(For HK Entity),JPY(For JP Entity)",
      "min": "0.01 CNY",
      "max": "50,000.00"
    }
  ],
  "Taiwan": [
    {
      "name": "JKOPay",
      "alias": "Jkopay",
      "currency": "TWD",
      "min": "1",
      "max": "50,000"
    }
  ],
  "Japan": [
    {
      "name": "Family Mart",
      "alias": "Family_Mart_JPN",
      "currency": "JPY",
      "min": "1",
      "max": "300,000"
    },
    {
      "name": "Lawson",
      "alias": "Lawson_JPN",
      "currency": "JPY",
      "min": "1",
      "max": "300,000"
    },
    {
      "name": "Ministop",
      "alias": "Ministop_JPN",
      "currency": "JPY",
      "min": "1",
      "max": "300,000"
    },
    {
      "name": "Seicomart",
      "alias": "Seicomart",
      "currency": "JPY",
      "min": "1",
      "max": "300,000"
    },
    {
      "name": "Seven Eleven",
      "alias": "Seven_Eleven_JPN",
      "currency": "JPY",
      "min": "1",
      "max": "300,000"
    },
    {
      "name": "Daily Yamazaki",
      "alias": "Daily_Yamazaki",
      "currency": "JPY",
      "min": "1",
      "max": "300,000"
    },
    {
      "name": "Bank Transfer",
      "alias": "Bank_Transfer_JPN",
      "currency": "JPY",
      "min": "1",
      "max": "/"
    },
    {
      "name": "PayEasy",
      "alias": "PayEasy",
      "currency": "JPY",
      "min": "1",
      "max": "300,000"
    },
    {
      "name": "PayPay",
      "alias": "Paypay",
      "currency": "JPY",
      "min": "1",
      "max": "1,000,000"
    },
    {
      "name": "merPay",
      "alias": "Merpay",
      "currency": "JPY",
      "min": "1",
      "max": "1,000,000"
    },
    {
      "name": "au KDDI",
      "alias": "au",
      "currency": "JPY",
      "min": "1",
      "max": "100,000"
    },
    {
      "name": "SoftBank",
      "alias": "SoftBank",
      "currency": "JPY",
      "min": "1",
      "max": "100,000"
    },
    {
      "name": "NTT Docomo",
      "alias": "NTT_Docomo",
      "currency": "JPY",
      "min": "1",
      "max": "100,000"
    },
    {
      "name": "Paidy",
      "alias": "Paidy",
      "currency": "JPY",
      "min": "1",
      "max": "1,000,000"
    },
    {
      "name": "auPAY",
      "alias": "auPAY",
      "currency": "JPY",
      "min": "1",
      "max": "1,000,000"
    }
  ],
  "South Korea": [
    {
      "name": "South Korea Local Cards",
      "alias": "Cards_KOR",
      "currency": "KRW",
      "min": "100",
      "max": "about 5 million KRW"
    },
    {
      "name": "Kakao Pay",
      "alias": "Kakao_Pay",
      "currency": "KRW",
      "min": "100",
      "max": "about 2 million KRW"
    },
    {
      "name": "Naver Pay",
      "alias": "Naver_Pay",
      "currency": "KRW",
      "min": "100",
      "max": "about 2 million KRW"
    },
    {
      "name": "PAYCO",
      "alias": "PAYCO",
      "currency": "KRW",
      "min": "100",
      "max": "about 2 million KRW"
    },
    {
      "name": "Toss Pay",
      "alias": "Toss_Pay",
      "currency": "KRW",
      "min": "100",
      "max": "about 2 million KRW"
    },
    {
      "name": "T-Money",
      "alias": "T_Money",
      "currency": "KRW",
      "min": "100",
      "max": ""
    },
    {
      "name": "Samsung Pay",
      "alias": "Samsung_Pay",
      "currency": "KRW",
      "min": "100",
      "max": ""
    },
    {
      "name": "Korean Bank Transfer",
      "alias": "Bank_Account_KOR",
      "currency": "KRW",
      "min": "100",
      "max": ""
    }
  ],
  "Singapore": [
    {
      "name": "GrabPay SGP",
      "alias": "GrabPay_SGP",
      "currency": "SGD",
      "min": "0.01",
      "max": "/"
    }
  ],
  "Thailand": [
    {
      "name": "PromptPay",
      "alias": "PromptPay",
      "currency": "THB",
      "min": "20.00",
      "max": "150,000.00"
    },
    {
      "name": "TrueMoney Wallet",
      "alias": "TrueMoney_Wallet",
      "currency": "THB",
      "min": "20.00",
      "max": "100,000.00"
    },
    {
      "name": "Rabbit Line Pay",
      "alias": "Rabbit_LINE_Pay",
      "currency": "THB",
      "min": "20.00",
      "max": "150,000.00"
    },
    {
      "name": "SCB Easy Net",
      "alias": "SCB_Easy_Net",
      "currency": "THB",
      "min": "20.00",
      "max": "150,000.00"
    },
    {
      "name": "Krungsri Online",
      "alias": "Krungsri_Online",
      "currency": "THB",
      "min": "20.00",
      "max": "150,000.00"
    },
    {
      "name": "K PLUS",
      "alias": "K_PLUS",
      "currency": "THB",
      "min": "20.00",
      "max": "150,000.00"
    }
  ],
  "Malaysia": [
    {
      "name": "Mcash",
      "alias": "MCash",
      "currency": "MYR",
      "min": "1.00",
      "max": "/"
    },
    {
      "name": "Touch 'n Go",
      "alias": "TNG",
      "currency": "MYR",
      "min": "1.00",
      "max": "/"
    },
    {
      "name": "Shopee Pay Malaysia",
      "alias": "ShopeePay_MYS",
      "currency": "MYR",
      "min": "1.00",
      "max": "/"
    },
    {
      "name": "Boost",
      "alias": "Boost",
      "currency": "MYR",
      "min": "1.00",
      "max": "/"
    },
    {
      "name": "FPX",
      "alias": "FPX_Maybank2u FPX_AffinBank FPX_AgroBank FPX_AllianceBank FPX_AmBank FPX_BankIslam FPX_BankMuamalat FPX_BankRakyat FPX_BankSimpananNasional FPX_CIMBClicks FPX_HongLeongBank FPX_HSBCBank FPX_KuwaitFinanceHouse FPX_OCBCBank FPX_PublicBank FPX_RHBBank FPX_StandardChartered FPX_UnitedOverseasBank",
      "currency": "MYR",
      "min": "1.00",
      "max": "/"
    },
    {
      "name": "Seven Eleven MYS",
      "alias": "Seven_Eleven_MYS",
      "currency": "MYR",
      "min": "1.00",
      "max": "/"
    },
    {
      "name": "GrabPay MYS",
      "alias": "GrabPay_MYS",
      "currency": "MYR",
      "min": "1.00",
      "max": "/"
    },
    {
      "name": "DuitNow",
      "alias": "DuitNow",
      "currency": "MYR",
      "min": "1.00",
      "max": "/"
    },
    {
      "name": "Maybank",
      "alias": "Maybank",
      "currency": "MYR",
      "min": "1.00",
      "max": "/"
    }
  ],
  "Indonesia": [
    {
      "name": "BNI VA",
      "alias": "BNI_VA",
      "currency": "IDR",
      "min": "10000",
      "max": "/"
    },
    {
      "name": "BRI VA",
      "alias": "BRI_VA",
      "currency": "IDR",
      "min": "10000",
      "max": "/"
    },
    {
      "name": "CIMB VA",
      "alias": "CIMB_VA",
      "currency": "IDR",
      "min": "10000",
      "max": "/"
    },
    {
      "name": "Maybank VA",
      "alias": "Maybank_VA",
      "currency": "IDR",
      "min": "10000",
      "max": "/"
    },
    {
      "name": "Permata VA",
      "alias": "Permata_VA",
      "currency": "IDR",
      "min": "10000",
      "max": "/"
    },
    {
      "name": "Mandiri ATM",
      "alias": "Mandiri_VA",
      "currency": "IDR",
      "min": "10000",
      "max": "/"
    },
    {
      "name": "OVO",
      "alias": "OVO",
      "currency": "IDR",
      "min": "10000",
      "max": "/"
    },
    {
      "name": "DANA",
      "alias": "DANA",
      "currency": "IDR",
      "min": "10000",
      "max": "/"
    },
    {
      "name": "Shopee Pay Indonesia",
      "alias": "ShopeePay_IDN",
      "currency": "IDR",
      "min": "10000",
      "max": "/"
    },
    {
      "name": "Akulaku",
      "alias": "Akulaku_IDN",
      "currency": "IDR",
      "min": "10000",
      "max": "/"
    },
    {
      "name": "QRIS",
      "alias": "Nobu_QRIS",
      "currency": "IDR",
      "min": "10000",
      "max": "/"
    }
  ],
  "Philippines": [
    {
      "name": "GCash",
      "alias": "GCash",
      "currency": "PHP",
      "min": "1",
      "max": "/"
    },
    {
      "name": "BPI",
      "alias": "BPI",
      "currency": "PHP",
      "min": "1",
      "max": "/"
    }
  ]
};

export const ACTION_FLOWS: ActionFlow[] = [
  {
    "region": "Cards - Global",
    "methods": "Visa/Mastercard/JCB/American Express/DinersClub/Discover",
    "brands": "Visa/Mastercard/JCB/American_Express/Diners",
    "type": "card",
    "action": "redirectUser",
    "handling": "Usually, a redirect flow is required for 3DS handling. Under such a case, the redirect URL will be provided in redirectData.url. This is usually the case for 3DS transactions of international cards that are not directly connected to the card schemes; payment is completed after redirecting via redirectData.url."
  },
  {
    "region": "Cards - Global",
    "methods": "Visa/Mastercard/JCB/American Express/DinersClub/Discover",
    "brands": "Visa/Mastercard/JCB/American_Express/Diners",
    "type": "card",
    "action": "threeDSRedirect",
    "handling": "This usually occurs during the 3DS process of international card transactions, requiring a redirect to threeDSData.url to complete subsequent operations."
  },
  {
    "region": "China",
    "methods": "WeChat Pay",
    "brands": "WeChat_Pay",
    "type": "e-wallet",
    "action": "redirectUser",
    "handling": "Payment is completed after redirecting via redirectData.url."
  },
  {
    "region": "China",
    "methods": "WeChat Pay",
    "brands": "WeChat_Pay",
    "type": "e-wallet",
    "action": "presentQRCode",
    "handling": "Convert the string returned in qrData.qrCode into a QR code, and complete the payment by scanning it"
  },
  {
    "region": "China",
    "methods": "WeChat Pay",
    "brands": "WeChat_Pay",
    "type": "e-wallet",
    "action": "invokeWallet",
    "handling": "Pass the string returned in walletData.paymentString as the input parameter to the official WeChat Pay SDK to complete the payment flow"
  },
  {
    "region": "Hong Kong",
    "methods": "Alipay",
    "brands": "Alipay",
    "type": "e-wallet",
    "action": "redirectUser",
    "handling": "Payment is completed after redirecting via redirectData.url."
  },
  {
    "region": "Hong Kong",
    "methods": "AlipayHK",
    "brands": "AlipayHK",
    "type": "e-wallet",
    "action": "redirectUser",
    "handling": "Payment is completed after redirecting via redirectData.url. Same as the redirectUser flow (brief handling procedure)."
  },
  {
    "region": "Hong Kong",
    "methods": "Octopus",
    "brands": "Octopus",
    "type": "e-wallet",
    "action": "redirectUser",
    "handling": "Payment is completed after redirecting via redirectData.url."
  },
  {
    "region": "Japan",
    "methods": "PayPay/LINE Pay/merPay",
    "brands": "Paypay/LINE_Pay/Merpay",
    "type": "e-wallet",
    "action": "redirectUser",
    "handling": "Payment is completed after redirecting via redirectData.url."
  },
  {
    "region": "Japan",
    "methods": "Daily Yamazaki/Family Mart/Lawson/Ministop/Seicomart/Seven Eleven",
    "brands": "Daily_Yamazaki/Family_Mart_JPN/Lawson_JPN/Ministop_JPN/Seicomart/Seven_Eleven_JPN",
    "type": "cash",
    "action": "presentEcontext",
    "handling": "Show the confirmationCode, expiryDate, instructionURL and paymentCode in econtext to the customer so they can complete the payment"
  },
  {
    "region": "Japan",
    "methods": "Bank Transfer Japan",
    "brands": "Bank_Transfer_JPN",
    "type": "bankTransfer",
    "action": "presentEcontext",
    "handling": "Show the accountBranchCode, accountBranchName, accountName, accountNumber, accountType, bankID, bankName and instructionURL in econtext to the customer so they can complete the payment"
  },
  {
    "region": "Japan",
    "methods": "PayEasy",
    "brands": "PayEasy",
    "type": "bankTransfer",
    "action": "presentEcontext",
    "handling": "Show the bankID, confirmationCode, customerID, expiryDate and instructionURL in econtext to the customer"
  },
  {
    "region": "Japan",
    "methods": "au KDDI/SoftBank/NTT Docomo",
    "brands": "au/SoftBank/NTT_Docomo",
    "type": "carrierBilling",
    "action": "redirectUser",
    "handling": "Payment is completed after redirecting via redirectData.url."
  },
  {
    "region": "Japan",
    "methods": "Paidy",
    "brands": "Paidy",
    "type": "buyNowPayLater",
    "action": "redirectUser",
    "handling": "Payment is completed after redirecting via redirectData.url."
  },
  {
    "region": "Korea",
    "methods": "Korean Local Credit Card/Bank Transfer Korea",
    "brands": "Cards_KOR/Bank_Account_KOR",
    "type": "onlineBanking",
    "action": "redirectUser",
    "handling": "Payment is completed after redirecting via redirectData.url."
  },
  {
    "region": "Korea",
    "methods": "PAYCO/Naver Pay/Kakao Pay/Toss Pay",
    "brands": "PAYCO/Naver_Pay/Kakao_Pay/Toss_Pay",
    "type": "e-wallet",
    "action": "redirectUser",
    "handling": "Payment is completed after redirecting via redirectData.url."
  },
  {
    "region": "Thailand",
    "methods": "TrueMoney Wallet/Rabbit Line Pay",
    "brands": "TrueMoney_Wallet/Rabbit_LINE_Pay",
    "type": "e-wallet",
    "action": "redirectUser",
    "handling": "Payment is completed after redirecting via redirectData.url."
  },
  {
    "region": "Thailand",
    "methods": "PromptPay",
    "brands": "PromptPay",
    "type": "e-wallet",
    "action": "presentQRCode",
    "handling": "Extract the content of qrData.qrDownloadURL and show the QR code to the customer"
  },
  {
    "region": "Thailand",
    "methods": "Krungsri Online",
    "brands": "Krungsri_Online",
    "type": "onlineBanking",
    "action": "redirectUser",
    "handling": "Payment is completed after redirecting via redirectData.url."
  },
  {
    "region": "Thailand",
    "methods": "Krungsri Online",
    "brands": "Krungsri_Online",
    "type": "onlineBanking",
    "action": "invokeWallet",
    "handling": "Open the app scheme URL using the string returned in walletData.paymentString"
  },
  {
    "region": "Thailand",
    "methods": "K PLUS/ SCB Easy Net",
    "brands": "K_PLUS/SCB_Easy_Net",
    "type": "onlineBanking",
    "action": "redirectUser",
    "handling": "Payment is completed after redirecting via redirectData.url."
  },
  {
    "region": "Thailand",
    "methods": "Pay with Points - Citi Rewards Points",
    "brands": "Citi_Points",
    "type": "points",
    "action": "redirectUser",
    "handling": "Payment is completed after redirecting via redirectData.url."
  },
  {
    "region": "Singapore",
    "methods": "GrabPay",
    "brands": "GrabPay",
    "type": "e-wallet",
    "action": "redirectUser",
    "handling": "Payment is completed after redirecting via redirectData.url."
  },
  {
    "region": "Malaysia",
    "methods": "Mcash/Touch n Go/ShopeePay MY/Boost/GrabPay_MYS/DuitNow/Maybank",
    "brands": "MCash/TNG/ShopeePay_MYS/Boost/GrabPay_MYS/DuitNow/Maybank",
    "type": "e-wallet",
    "action": "redirectUser",
    "handling": "Payment is completed after redirecting via redirectData.url."
  },
  {
    "region": "Malaysia",
    "methods": "FPX",
    "brands": "FPX_Maybank2u/FPX_AffinBank/...",
    "type": "onlineBanking",
    "action": "redirectUser",
    "handling": "Payment is completed after redirecting via redirectData.url."
  },
  {
    "region": "Malaysia",
    "methods": "Seven_Eleven_MYS",
    "brands": "Seven_Eleven_MYS",
    "type": "cash",
    "action": "redirectUser",
    "handling": "Payment is completed after redirecting via redirectData.url."
  },
  {
    "region": "Indonesia",
    "methods": "BNI VA/Mandiri ATM/...",
    "brands": "BNI_VA/...",
    "type": "bankTransfer",
    "action": "redirectUser",
    "handling": "Payment is completed after redirecting via redirectData.url."
  },
  {
    "region": "Indonesia",
    "methods": "OVO/DANA/ShopeePay Indonesia",
    "brands": "OVO/DANA/ShopeePay_IDN",
    "type": "e-wallet",
    "action": "redirectUser",
    "handling": "Payment is completed after redirecting via redirectData.url."
  },
  {
    "region": "Indonesia",
    "methods": "Nobu Bank QRIS",
    "brands": "Nobu_QRIS",
    "type": "e-wallet",
    "action": "presentQRCode",
    "handling": "Convert the string returned in qrData.qrCode into a QR code to complete the payment"
  },
  {
    "region": "Indonesia",
    "methods": "Akulaku IDN",
    "brands": "Akulaku_IDN",
    "type": "buyNowPayLater",
    "action": "redirectUser",
    "handling": "Payment is completed after redirecting via redirectData.url."
  },
  {
    "region": "Philippines",
    "methods": "GCash/BPI",
    "brands": "GCash/BPI",
    "type": "e-wallet",
    "action": "redirectUser",
    "handling": "Payment is completed after redirecting via redirectData.url."
  },
  {
    "region": "Philippines",
    "methods": "Akulaku PHL",
    "brands": "Akulaku_PHL",
    "type": "buyNowPayLater",
    "action": "redirectUser",
    "handling": "Payment is completed after redirecting via redirectData.url."
  }
];
