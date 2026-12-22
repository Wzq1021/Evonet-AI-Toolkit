# E-wallet subscription (POST /paymentMethod)

Wallet subscription does not belong to the three products Drop-in / LinkPay / Direct API; request the Token directly with `POST /paymentMethod`. **This endpoint only requests a Token and does not charge** (`transAmount.value` does not apply). After the Token is obtained, **the first and all subsequent charges** use `POST /payment` (`type=token`).

## Choose this branch when

- The goal is wallet-based auto-renewal/auto-charging: GCash/Maya in the Philippines, DANA in Indonesia, TrueMoney / Rabbit LINE Pay in Thailand, TNG / Boost in Malaysia, Kakao Pay / Naver Pay in South Korea, GrabPay in Singapore, AlipayHK in Hong Kong, Alipay in mainland China

## Fetch docs before writing code

| Topic | URL |
|---|---|
| Subscription integration guide (Section 3: e-Wallet subscription) | `https://developer.evonetonline.com/docs/subscription-integration-guide.md` |
| Payment Method API overview | `https://developer.evonetonline.com/docs/payment-method-api.md` |
| `POST /paymentMethod` | `https://developer.evonetonline.com/reference/post_paymentmethod-1.md` |
| `GET /paymentMethod` | `https://developer.evonetonline.com/reference/get_paymentmethod-1.md` |
| `POST /payment` (Token charge) | `https://developer.evonetonline.com/reference/post_payment.md` |
| Payment method Alias | `https://developer.evonetonline.com/docs/payment-methods-overview.md` |
| Subscription compliance points | `https://developer.evonetonline.com/docs/manging-subscriptions-recurring-payments.md` |

## Flow

1. **Request a Token**: `POST /paymentMethod`

```json
{
  "merchantTransInfo": { "merchantTransID": "pm_u001", "merchantTransTime": "2026-12-16T19:06:00+08:00" },
  "transAmount": { "currency": "THB" },
  "paymentMethod": { "type": "e-wallet", "e-wallet": { "paymentBrand": "TrueMoney_Wallet" }, "recurringProcessingModel": "Subscription" },
  "userInfo": { "reference": "your_user_reference" },
  "transInitiator": { "userCreateIP": "203.0.113.10", "platform": "WEB" },
  "returnURL": "https://merchant.example/pay/return",
  "webhook": "https://merchant.example/api/evonet/webhook"
}
```

2. **User authorization**: the response has `paymentMethod.status = tokenized_pending`; redirect the user to `action.redirectData.url` to authorize on the wallet side.
3. **Get the Token**: take `token.value` from the Webhook or `GET /paymentMethod?merchantTransID=…`, bind it to `userInfo.reference` and store it.
4. **Charge**: the first and all subsequent charges use `POST /payment`:

```json
{ "paymentMethod": { "type": "token", "token": { "value": "<previously-saved-token>" }, "recurringProcessingModel": "Subscription" } }
```

5. **Sandbox authorization**: for test accounts and steps see section 3.2 of the official subscription guide; **do not write account names or passwords into code or the repository**.

## Guardrails

- Do not treat `POST /paymentMethod` as "payment received"; it does not charge.
- `userInfo.reference` is required and must be taken from the server-side session.
- Compliance points are the same as in `variants/subscription-card.md` (T&C, cancelling subscriptions, keeping evidence).
- The wallet Alias must come from `shared/payment-methods.md` / the official docs; do not guess it (e.g. `TrueMoney_Wallet`).
- Many wallets do not support refunds (see the refund table in `shared/refund-capture-cancel.md`); take this into account early in the product design.

## Do not use this branch when

- Card / Apple Pay / Google Pay subscription -> `variants/subscription-card.md`
