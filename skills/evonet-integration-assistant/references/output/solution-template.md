# EVONET_INTEGRATION_PLAN.md template

_Write the generated document in the user's language (English or Chinese)._

Phase 2 uses this template to generate `EVONET_INTEGRATION_PLAN.md`. **Fill in every section**; do not leave unknown items blank, write them into "Items to confirm". Sections with a `<!-- condition -->` comment are kept only when the condition is met and are otherwise deleted; delete all HTML comments after generation.

````markdown
# Evonet integration plan: {project name}

## 1. Business understanding

- Merchant / business overview:
- Target markets and currencies:
- Payment usage scenarios: (one-time / saved card / subscription / on-demand charges (Unscheduled) / one-click payment (COF))
- Client: (web / H5 / App)
- Tech stack:
- Existing systems (orders, users, payments):

### Existing payment architecture <!-- keep when one exists -->

| Concern | Existing mechanism / file | Reuse or smallest change for Evonet |
|---|---|---|
| Provider/channel interface | | |
| Business order and payment attempt records | | |
| Unified status machine / fulfilment rule | | |
| Callback/Webhook ingress and trusted proxies | | |
| Idempotency, retry, compensation and reconciliation jobs | | |
| Configuration, Store routing and secret management | | |
| Logging, tracing and tests | | |

- Integration boundary: Evonet is an adapter / no existing abstraction (explain):

## 2. Recommended integration plan

- Integration plan: **Drop-in / LinkPay / Direct API / POST /paymentMethod (wallet subscription)**
- Branch file: `references/variants/…`
- Environment: sandbox UAT (confirmed by the account manager before ramping up in production)

### Normalized scenario_profile

```yaml
scenario_profile:
  market: []
  currency: []
  payment_method_type: []
  payment_brand: []
  integration_mode:
  scenario:
  recurring_processing_model:
  authentication_3ds:
  capture_mode:
  environment: UAT
  stack: {}
  notification: { webhook_url: , return_url: }
  capabilities: { refund: , partial_refund: , dispute: }
  existing_payment_system: { provider_interface: , attempt_model: , state_machine: , store_routing: }
  notes: []
```

### Industry controls <!-- keep for ad-acquired / trial / subscription businesses -->

- Official guide recommended to the merchant: Ad Acquisition and Subscription Chargeback Prevention Guide
- Consent record, notices, descriptor, retry classes and caps, monitoring and dispute owner (see `industries/ad-subscription.md`):

## 3. Why this plan

- Reasons for the choice:
- Rejected alternatives and reasons: (e.g. Direct API: requires SAQ-D; LinkPay: insufficient appearance customization)
- Key constraints:
- PCI-DSS impact:

## 4. Integration flow

```mermaid
sequenceDiagram
  participant B as Browser
  participant M as Merchant backend
  participant E as Evonet
  B->>M: Place order
  M->>E: POST /interaction
  E-->>M: sessionID / linkUrl
  M-->>B: sessionID / linkUrl
  B->>E: Pay (Drop-in / LinkPay)
  E-->>M: Webhook (SUCCESS response)
  M->>E: GET /interaction/{id} (verify)
```

(Adjust the diagram to the selected plan)

## 5. Credentials and configuration checklist

| Item | Source | Storage | Notes |
|---|---|---|---|
| KeyID / SignKey (sandbox) | Account manager / Test Merchant Services Portal | Environment variables / secret management, not committed to the repository | |
| KeyID / SignKey / endpoint (production) | Exported from the merchant portal | Same as above, separate from the sandbox | Before go-live |
| Webhook URL | Provided by the merchant, public HTTPS | Configuration | A tunnel is needed for local development |
| Return URL | Provided by the merchant | Configuration | |
| Drop-in `environment` | UAT / HKG_prod / BKK_prod / TYO_prod | Configuration | <!-- Drop-in only --> |
| Apple Pay domain verification file | Provided by Evonet | `/.well-known/` | <!-- Apple Pay only --> |

## 6. API list and call order

| Step | API | Description |
|---|---|---|

<!-- Keep per plan: POST /interaction, GET /interaction/{id}, POST /payment, GET /payment/{id}, capture / refund / cancel, POST /paymentMethod -->

### Callbacks

- Transaction-level Webhook: `eventCode` (Verify / Identify / Payment / Capture / Refund / Cancel)
- Order-level Webhook: `eventCode` (Drop-in / LinkPay)

## 7. State machine and Webhook strategy

- Success criteria:
- In-progress states and fallback queries:
- Webhook: plain-text `SUCCESS`, idempotency key (`eventCode + ID + status`), source verification designed for the deployed proxy/WAF topology, amount and currency verified by query:
- Scheduled reconciliation/compensation job for late or lost notifications:
- Capture / Refund / Cancel rules:
- The official docs provide no Webhook signature; alternative measures taken:

### Evonet to local-state mapping

| Evonet event / status | Local payment-attempt status | Terminal? | Fulfilment allowed? | Next action |
|---|---|---|---|---|

### Identifier, money and failover policy

- Business order → payment attempt → Evonet identifiers (`merchantOrderID`, original/operation `merchantTransID`, `evoTransID`) and persistence:
- Exact local minor-unit ↔ Evonet major-unit conversion, enabled-currency exponents and tests:
- Local expiry versus Evonet `validTime` / late-success policy:
- Timeout, `I0028` and cross-provider policy: no new charge until the original attempt is final or explicitly resolved:

<!-- Subscription -->
## 8. Subscription design

- Token storage and binding to `userInfo.reference`:
- Charge scheduling (Evonet does not schedule for you):
- Failure retry policy:
- T&C, renewal notices, subscription cancellation flow:

<!-- Dispute -->
## 9. Disputes / chargebacks

- Dispute API: listed in v2.1 docs; contract readable / not readable (if not, disputes are handled in the portal); evidence retention checklist:
- To request from the account manager if needed: Dispute API documentation

## 10. Deliverables to generate

- [ ] Existing configuration / secret mechanism updated (or new configuration only when absent)
- [ ] Provider/channel adapter: create order / query / capture / refund / cancel / Webhook
- [ ] Payment-attempt persistence, identifier and state mapping
- [ ] Frontend: integrate the existing checkout surface, or Drop-in / LinkPay page only when needed
- [ ] Mock/contract tests; separately labelled sandbox integration tests
- [ ] `SETUP_GUIDE.md`

## 11. Test plan

(Reference the acceptance checklist in `shared/test-cards.md` and list this project's specific test cases and test cards. Separate mock/contract tests from sandbox integration tests, and include exact money conversion, duplicate Webhook, lost Webhook compensation, timeout/unknown result, late success and cross-provider failover guards.)

## 12. Risks and items to confirm

- [ ] Whether the currencies / payment methods are enabled in the merchant configuration (`B0006` / `B0007` / `B0046`)
- [ ] Production endpoint and keys (account manager / merchant portal)
- [ ] Webhook public address
- [ ] Apple Pay / Google Pay enablement and domain verification
- [ ] Subscription T&C and cancellation flow
- [ ] Places where the official docs and actual testing disagree (e.g. required fields)
- [ ] Go-live Checklist (account manager)
- [ ] Reconciliation, settlement, fees and exception-handling ownership evaluated; use `evonet-reconciliation` where needed
- [ ] CSP / WAF / load-balancer rules support the chosen checkout and Webhook flow
- [ ] Multiple Store credential routing and idempotency scope confirmed <!-- multi-Store only -->

## 13. Next steps

- After editing this document, tell me "plan updated, continue with the latest file"
- After confirming, tell me "confirm plan", and I will start generating code
- Or: review an existing integration
````

## Filling rules

- **Write only what has a clear basis**; anything the official docs do not state should be written as "not covered by the official docs" and listed under Items to confirm.
- Never write any real keys; use `<KEY_ID>` / `<SIGN_KEY>` as placeholders.
- Do not claim anything as "Verified" that has not actually been run.
