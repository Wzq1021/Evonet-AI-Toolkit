# Scenario Router

Normalize the merchant's natural-language request into a structured `scenario_profile`, validate that the combination is legal, then route to the matching variant file.

- Profile schema: `../shared-models/scenario-profile.yaml`
- The clarification flow (what to ask and when to skip) is defined in Phase 1 of `SKILL.md`. This file covers the **selection basis, validation, normalized output, and routing**.

## 1. Comparison of the three integration options

> Source: official Payment Demo & Comparison.

| Dimension | LinkPay | Drop-in | Direct API |
|---|---|---|---|
| User experience | Redirects to a checkout page hosted by Evonet | SDK component embedded in the merchant page, customizable appearance | Fully self-built UI and flow, completed within the merchant site |
| Integration difficulty | Low: one redirect link | Medium: frontend SDK + backend order creation | High: everything is self-built |
| Customization | Limited (logo can be changed) | High (color/font/corner radius/layout) | Fully customizable |
| Payment types | One-time, saved card, recurring/subscription | Same as left | Same as left |
| PCI-DSS | Lowest burden | Reduced burden | Merchant fully responsible, SAQ-D required |
| Backend entry point | `POST /interaction` → `linkUrl` | `POST /interaction` → `sessionID` | `POST /payment` |
| Apple Pay / Google Pay | ✅ | ✅ | ❌ |
| Result confirmation | Webhook / returnUrl / `GET /interaction` | SDK callback + Webhook / `GET /interaction` | Response + Webhook / `GET /payment` |

`POST /interaction` returns both `sessionID` and `linkUrl` in one call. Choosing Drop-in or LinkPay depends only on which one you use.

## 2. Recommendation logic (for use in "Based on your project, I recommend…")

| Signal | Recommendation |
|---|---|
| Requirement/project mentions subscription, recurring, auto-debit, or renewal (in any language, e.g. subscription, recurring, auto-debit) | Scenario = subscription (see §5) |
| No frontend or a minimal one, want to go live fastest, collect payment by sending a link, offline/social sharing | `linkpay` |
| Already has a custom checkout page (React/Vue form), wants a consistent style but does not want to collect raw card data | `drop_in` |
| Fully controls the UI + pure server-side flow, and holds PCI-DSS (SAQ-D) qualification | `direct_api` |
| Needs Apple Pay / Google Pay | `drop_in` or `linkpay` (Direct API does not support them) |
| Team has no PCI qualification | Exclude `direct_api` |
| Target market: Southeast Asia / Japan and South Korea / Hong Kong and Taiwan | Card + local wallets (check `shared/payment-methods.md`) |
| Cannot decide | Card + `drop_in` |

## 3. Validation rules

### Legal combinations

- `drop_in | linkpay | direct_api` + `one_time`
- `drop_in | linkpay | direct_api` + `saved_card` (card binding / one-click payment)
- `drop_in | linkpay | direct_api` + card `subscription | unscheduled | cof`
- `drop_in | linkpay` + Apple Pay / Google Pay (including subscription)
- Wallet subscription: separate flow `POST /paymentMethod` (not one of the three options)

### Illegal combinations or ones that require asking first

| # | Condition | Handling |
|---|---|---|
| 1 | Apple Pay / Google Pay + `direct_api` | **Reject**, switch to `drop_in` or `linkpay`, and tell the user |
| 2 | Apple Pay / Google Pay subscription + `direct_api` | **Reject**, only Drop-in / LinkPay are supported |
| 3 | `direct_api` + card + user has no PCI qualification or does not want to take on the burden | **Ask first, do not rewrite automatically**: offer `drop_in` / `linkpay` as alternatives and let the user decide (PCI gate, see SKILL.md) |
| 4 | Wallet subscription with one of the three options selected | Switch to `variants/subscription-wallet.md` and explain why |
| 5 | `direct_api` with `allowAuthentication=true` and no `returnURL` | Add `returnURL` (required by the official docs). Note: the request body of `POST /interaction` (Drop-in / LinkPay) has **no** `allowAuthentication` / `captureAfterHours`. For those two options, the 3DS and capture behavior are determined by the Evonet merchant configuration, not by request parameters → record it as a to-confirm item |
| 6 | Subscription / card binding / one-click payment missing `userInfo.reference` | Must be added, Evonet uses it to associate the Token. Also: the official OpenAPI marks `userInfo.reference` and `userInfo.email` as required for `POST /interaction`; the required fields for `POST /payment` are `userInfo.email`, `transInitiator.platform`, `transInitiator.userCreateIP` |
| 6b | `COF` (one-click payment) + `drop_in` / `linkpay` | In the official `POST /interaction`, the `recurringProcessingModel` enum only has `Subscription` / `Unscheduled`; `COF` appears only in `POST /payment`. **Ask first**: bind the card with `Subscription`/`Unscheduled`, or switch to Direct API, and add it to the to-confirm items |
| 7 | Currency or payment method not enabled for the merchant | Tell the user to contact the account manager (corresponds to `B0006` / `B0007` / `B0046`), add it to the to-confirm items |
| 8 | Hong Kong entity + card brand other than Visa/Mastercard/JCB; Japan entity + card brand other than Visa/MC/JCB/AmEx/Diners | Notify: the official Easy Integration Tips restrict supported card brands by merchant entity |
| 9 | Target payment method is not in the region list of `payment-methods.md` | Do not guess the Alias, add it to the to-confirm items and check the official Payment Methods Overview |
| 10 | `environment=PROD` | Do not run any write operation automatically; first confirm that the keys and endpoint come from the account manager / merchant portal |
| 11 | Webhook URL is localhost / not HTTPS | Notify: Evonet cannot reach it; local development needs a public tunnel |
| 12 | Apple Pay tested locally or on a non-HTTPS domain | Notify: Apple requires an HTTPS domain, and domain verification must be completed |

## 4. Normalized output format

```yaml
scenario_profile:
  market: [HK]
  currency: [HKD]
  payment_method_type: [card, e-wallet]     # card / e-wallet / onlineBanking / bankTransfer / cash / buyNowPayLater / carrierBilling / points / prepaidCard / applePay / googlePay
  payment_brand: [Octopus]                  # Alias of wallet / local payment, from payment-methods.md
  integration_mode: drop_in                 # drop_in / linkpay / direct_api / payment_method_api (wallet subscription)
  scenario: one_time                        # one_time / saved_card / subscription / unscheduled / cof / auth_only
  recurring_processing_model: null          # Subscription / Unscheduled / COF
  authentication_3ds: true
  capture_mode: immediate                   # immediate / delayed / manual
  environment: UAT
  stack: { backend: node, frontend: react }
  notification: { webhook_url: "https://…", return_url: "https://…" }
  capabilities: { refund: true, partial_refund: true, dispute: false }
  notes: []                                 # e.g. "PCI-DSS: certified"
workflow_branch: drop-in
variant_file: references/variants/drop-in.md
```

## 5. Route to variant

| Integration option | Scenario | Variant file | Also read |
|---|---|---|---|
| `drop_in` | One-time / card binding | `variants/drop-in.md` | `shared/drop-in-frontend.md` |
| `linkpay` | One-time / card binding | `variants/linkpay.md` | |
| `direct_api` | One-time / card binding | `variants/direct-api.md` | |
| `drop_in` / `linkpay` | Includes Apple Pay / Google Pay | Matching option file + `variants/wallet-pay.md` | |
| Any option | Card subscription / on-demand debit / one-click payment | Matching option file + `variants/subscription-card.md` | |
| `payment_method_api` | Wallet subscription | `variants/subscription-wallet.md` | Compliance section of `variants/subscription-card.md` |

Read for all branches: `shared/authentication.md`, `shared/webhooks.md`, `shared/refund-capture-cancel.md`. Read `shared/troubleshooting.md` for failure diagnosis, and `shared/test-cards.md` for integration testing. Read `shared/dispute.md` when there are dispute/chargeback requirements.

## 6. Examples

**Example 1** "Integrate Evonet Japan JPY, credit card + PayPay, using Drop-in"
```yaml
scenario_profile: { market: [JP], currency: [JPY], payment_method_type: [card, e-wallet], payment_brand: [Paypay], integration_mode: drop_in, scenario: one_time, authentication_3ds: true, environment: UAT }
variant_file: references/variants/drop-in.md
```

**Example 2** "SaaS monthly subscription, wants Apple Pay, no PCI qualification"
→ Exclude Direct API; `drop_in` or `linkpay`; `scenario: subscription`; Apple Pay subscription is limited to these two; read `variants/drop-in.md` + `variants/wallet-pay.md` + `variants/subscription-card.md`.

**Example 3** "Thailand TrueMoney wallet auto-renewal"
→ `integration_mode: payment_method_api`; read `variants/subscription-wallet.md`; subsequent charges go through `POST /payment` (type=token).

**Example 4 (reject)** "Connect Google Pay via Direct API"
→ Rule #1: Direct API does not support Google Pay, switch to `drop_in` / `linkpay` and explain why.
