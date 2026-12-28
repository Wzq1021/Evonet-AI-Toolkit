# SETUP_GUIDE.md template

_Write the generated document in the user's language (English or Chinese)._

After code generation, produce `SETUP_GUIDE.md`. **Keep only the sections relevant to the selected plan**, delete HTML comments, and fill in every `{…}` with actual values.

````markdown
# Evonet integration guide: {project name}

Applicable plan: {Drop-in / LinkPay / Direct API / wallet subscription} · Environment: sandbox UAT

## 1. Prerequisites

1. Get the sandbox **KeyID** and **SignKey**, and a Test Merchant Services Portal account, from your Evonet account manager (contact@evonetglobal.com).
2. Confirm that the following are enabled: currencies {…}, payment methods {…} (if not enabled, `B0006` / `B0007` / `B0046` is returned).
3. Prepare a **public HTTPS** address for the Webhook (use a tunnel for local development).

## 2. Configuration

Copy `.env.example` to `.env` and fill in:

| Variable | Description |
|---|---|
| `EVONET_KEY_ID` | Sandbox KeyID |
| `EVONET_SIGN_KEY` | Sandbox SignKey (**do not commit to the repository**) |
| `EVONET_BASE_URL` | Sandbox `https://sandbox.evonetonline.com` |
| `EVONET_SDK_ENV` | <!-- Drop-in only --> `UAT` |
| `PUBLIC_BASE_URL` | Your public address, used for the Webhook and returnUrl |

## 3. Run

```bash
{install dependencies command}
{start command}
```

## 4. Verification

1. Mock/contract tests: `{test command}` (expected: {assertion}; no sandbox credentials required).
2. Sandbox integration tests: `{integration test command}` (expected: {assertion}; skip with an explicit reason if test credentials or a public Webhook are absent).
3. Complete a payment with a test card: for card numbers see the official Test Cards Number (https://developer.evonetonline.com/docs/test-card-number); 3DS OTP `123456`.
4. Confirm three things:
   - The server-side query returns `result.code=S0000` and (for Drop-in/LinkPay) `merchantOrderInfo.status=Paid` and `transactionInfo.status=captured`
   - The Webhook has arrived, and the response is plain-text `SUCCESS`
   - The order status changes only after server-side confirmation
5. Failure scenarios: special amount `39.51` -> `I0051`, etc.
6. Refund / capture / cancel: {list according to the selected plan}

<!-- Apple Pay / Google Pay only; renumber the sections according to the ones kept, keeping the numbering continuous -->
## 5. Apple Pay / Google Pay enablement

- Apple Pay: provide an HTTPS domain -> ask Evonet for the verification file -> place it at `/.well-known/apple-developer-merchantid-domain-association` -> integration testing must be done on the HTTPS domain.
- Google Pay: for Drop-in, provide Evonet with the merchant domain and checkout flow; LinkPay needs no additional information.

<!-- Subscription only -->
## 6. Subscription notes

- Bind the Token to `userInfo.reference` and store it; when a subscription is cancelled, deactivate the Token immediately and send a confirmation notice.
- Your system triggers charges within the period disclosed in the T&C.

## 7. Go-live checklist

- [ ] All sandbox test cases pass (success / failure / 3DS / fallback for a lost Webhook / timeout retry)
- [ ] Production KeyID / SignKey / endpoint come from the merchant portal or the account manager, **separate from the sandbox**
- [ ] Drop-in `environment` changed to the production region (`HKG_prod` / `BKK_prod` / `TYO_prod`)
- [ ] Webhook source verification is configured for the actual proxy / CDN / WAF topology; response is plain-text `SUCCESS`
- [ ] Scheduled reconciliation handles late/lost Webhooks and unresolved attempts
- [ ] Logs contain no KeyID, SignKey, full card numbers, full Tokens or PII; they use the service's normal retention/access controls
- [ ] The account manager's Go-live Checklist is completed
- [ ] Refund/chargeback process and owners are defined
- [ ] Reconciliation, settlement, fees and exception handling have owners
- [ ] Exact money conversion, identifier mapping, status mapping and unknown-result/failover policy have passed their tests

## 8. FAQ

See the Skill's `shared/troubleshooting.md`; when distributing externally, paste the key points into this file instead of only giving the internal path.
````
