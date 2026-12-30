# Subscription, recurring charges and one-click payment (card / Apple Pay / Google Pay)

The first transaction is a **CIT (customer-initiated)**: it completes the binding and the payment, and Evonet returns a Token (prefix `pmt_`); subsequent transactions are **MIT (merchant-initiated)** and need only the Token. Wallet subscription is a separate flow, see `variants/subscription-wallet.md`.

## Choose this branch when

- `scenario` is `subscription` / `unscheduled` / `cof`, and the payment method is a card, Apple Pay or Google Pay
- The user mentions subscription, recurring charges, auto-renewal, on-demand charges, one-click payment, remembering the card, or password-free payment

## Fetch docs before writing code

If a fetch fails, retry once; if it still fails, tell the user and do not guess the API contract from memory.

| Topic | URL |
|---|---|
| Subscription integration guide (three plans + Apple/Google + wallet) | `https://developer.evonetonline.com/docs/subscription-integration-guide.md` |
| Managing subscriptions and recurring payments (compliance points) | `https://developer.evonetonline.com/docs/manging-subscriptions-recurring-payments.md` |
| `POST /payment` (MIT and fields such as `isFirstCITTxn`) | `https://developer.evonetonline.com/reference/post_payment.md` |
| `POST /interaction` (Drop-in / LinkPay first transaction) | `https://developer.evonetonline.com/reference/post_interaction.md` |
| `GET /interaction/{id}` (get the Token) | `https://developer.evonetonline.com/reference/get_interaction-merchantorderid.md` |
| interaction notification (`Tokenized`) | `https://developer.evonetonline.com/reference/post_interaction-webhook.md` |
| Migrate Tokens from another PSP (if applicable) | `https://developer.evonetonline.com/docs/token-migration-from-other-psp.md` |

## Model

`paymentMethod.recurringProcessingModel`:

| Value | Meaning |
|---|---|
| `Subscription` | Subscription (fixed period) |
| `Unscheduled` | On-demand charges (Auto-debit) |
| `COF` | One-click payment (Card on File). **It appears only in the `POST /payment` enum**; the `POST /interaction` (Drop-in / LinkPay) enum has only `Subscription` / `Unscheduled` |

## First transaction (choose one of three)

| Plan | Request | Additional fields |
|---|---|---|
| Direct API | `POST /payment` | `userInfo.reference` + `paymentMethod.recurringProcessingModel` |
| Drop-in | `POST /interaction` | Same as above; the frontend initializes with `sessionID` |
| LinkPay | `POST /interaction` | Same as above; the user must **tick the agreement to the terms** on the page for a Token to be generated |

```json
{
  "userInfo": { "reference": "your_user_reference" },
  "paymentMethod": { "recurringProcessingModel": "Subscription" }
}
```

From the response/notification take `paymentMethod.token.value` (`pmt_…`, bind it to `userInfo.reference` and store it), `paymentMethod.recurringReference`, and `paymentMethod.token.status` (`enabled`). For Drop-in/LinkPay, get the Token from the Webhook or `GET /interaction`; `merchantOrderInfo.status` of `Tokenized` means the Token has been generated.

Subscription description fields (in `paymentMethod` of `POST /interaction`): `recurringProcessingPeriod` (day/hour/minute/month/year, used for frontend prompts), `recurringProcessingCount`, `recurringPaymentStartDate`, `billingAgreement`, `trialBilling` (`label`, `amount`, `trialProcessingPeriod`, `trialProcessingCount`).

## Subsequent charges (MIT, the same for all plans)

```json
POST /payment
{
  "merchantTransInfo": { "merchantTransID": "sub_20270116_u001", "merchantTransTime": "2027-01-16T10:00:00+08:00" },
  "transAmount": { "currency": "HKD", "value": "100" },
  "paymentMethod": { "type": "token", "token": { "value": "pmt_9a4a8a6355c044ce80903ce3d860eacb" }, "recurringProcessingModel": "Subscription" },
  "captureAfterHours": "0",
  "allowAuthentication": false,
  "webhook": "https://merchant.example/api/evonet/webhook"
}
```

- `captureAfterHours:"0"` captures immediately; if omitted, a manual Capture is required.
- MIT normally uses `allowAuthentication:false` (the cardholder is not present).
- Use a new `merchantTransID` for each period; when retrying the same period, use the same `Idempotency-Key`.
- The result is likewise determined by the Webhook.
- Evonet does not schedule charges for you: your own system triggers the charge within the period disclosed in the T&C.

**Zero-amount authorization**: in special scenarios an ASI with `amount=0` can be used as the first CIT (`paymentMethod.isFirstCITTxn=true`). The approval rate of the ASI and its subsequent payments depends on the issuing bank; if a chargeback occurs on a payment after the ASI, the merchant is liable.

## Apple Pay / Google Pay subscription

**Only Drop-in and LinkPay are supported; Direct API is not supported.** The request structure is the same as above; subsequent charges likewise use `POST /payment` + token. Google Pay recurring supports only `Subscription` and `Unscheduled`. For enablement details see `variants/wallet-pay.md`.

## Compliance points (official Managing Subscriptions)

- **The T&C must state clearly**: the charge frequency, the subscription duration, how variable-amount charges are calculated, and the notice before renewal. Drop-in can embed it with the SDK `uiOption.TnC`; for LinkPay / Direct API it must be shown to the user before the final order is placed.
- For the first transaction, it is recommended to include the CVC and perform 3DS, to obtain liability shift.
- **Cancel a subscription**: immediately delete/deactivate the local `pmt_` Token to prevent erroneous charges; send the user a cancellation confirmation (email/SMS); keep the cancellation request and the notification timestamps (as evidence in case of a chargeback).
- Optional: call the official Delete paymentMethod API to notify Evonet that the recurring relationship has ended.

## Code points

- Bind the Token to `userInfo.reference` and store it (encrypted storage, never logged); **take the user identifier from the server-side session**, and do not trust a `userInfo.reference` or Token sent from the frontend (otherwise one user could charge another user's card).
- Charge jobs must be idempotent: charge a given user only once per period (generate `merchantTransID` from "user + period" and persist it).
- The failure retry policy is defined by the merchant (Evonet does not retry for you); for the failure reason see `payment.failureCode` / `failureReason`. For ad-acquired or trial-based subscriptions, give the merchant the tip in `industries/ad-subscription.md` (official chargeback-prevention guide; failure classes, attempt caps, notifications, consent records).
- Provide a "cancel subscription" entry point and deactivate the Token.

## Guardrails

- Do not print the full Token in logs.
- Continuing to charge after a subscription is cancelled causes "Subscription Not Recognized" type chargebacks, and the risk lies with the merchant.
- Subscription + Direct API + card is still subject to the PCI gate (`variants/direct-api.md`).

## Do not use this branch when

- Wallet subscription (GCash, DANA, TrueMoney, TNG, Kakao Pay, etc.) -> `variants/subscription-wallet.md`
- Only a one-time payment -> the corresponding `drop-in` / `linkpay` / `direct-api`
