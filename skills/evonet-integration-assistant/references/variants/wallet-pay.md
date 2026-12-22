# Apple Pay / Google Pay

**Only Drop-in and LinkPay are supported; Direct API is not supported.** The merchant side needs almost no extra development; the work is mainly enabling and verification.

## Choose this branch when

- `payment_method_type` contains `applePay` or `googlePay`
- The integration mode is `drop_in` or `linkpay` (otherwise reject and choose another per `router.md` rule #1)

## Fetch docs before writing code

| Topic | URL |
|---|---|
| Apple Pay | `https://developer.evonetonline.com/docs/apple-pay.md` |
| Google Pay | `https://developer.evonetonline.com/docs/google-pay.md` |
| Drop-in integration steps | `https://developer.evonetonline.com/docs/drop-in-integration.md` |
| LinkPay integration steps | `https://developer.evonetonline.com/docs/linkpay-integration-step.md` |
| Subscription (if recurring is needed) | `https://developer.evonetonline.com/docs/subscription-integration-guide.md` |
| Liability shift description | `https://developer.evonetonline.com/docs/liability-shift.md` |

## Apple Pay

- **Prerequisite**: complete the Drop-in / LinkPay integration first; Apple Pay is then enabled through configuration.
- **Domain verification (required for Drop-in, in both sandbox and production)**: give Evonet an **HTTPS domain** -> ask Evonet for the verification file `apple-developer-merchantid-domain-association` -> place it under the site root `/.well-known/` -> verification passes once `https://<your-domain>/.well-known/apple-developer-merchantid-domain-association` can be fetched by the Apple crawler (it does not matter whether the browser downloads or displays it). Apple Pay is unavailable until verification is complete.
- **Test environment**: because of Apple's security requirements, **testing is only possible on an HTTPS domain, not on localhost or in a non-secure environment**.
- **Sandbox testing** has two methods: (1) Evonet-assisted testing (recommended): after integration, give Evonet a valid payment QR code, and Evonet completes the payment on your behalf and reports the result; (2) merchant self-testing: use the Apple Sandbox tester account and test cards from the official docs; this requires iOS 18+, a device region of the US or Hong Kong, and a network exit in those regions; the verification code SMS is sent to an Evonet internal phone and must be relayed by an Evonet colleague. **Accounts, passwords and card numbers are as stated in the official docs; this Skill does not transcribe them, and they must not be written into code or the repository.**
- Subscription: Drop-in / LinkPay only; details such as device/OS versions are not stated in the official subscription guide, so rely on the Evonet account manager's answer and list them under Items to confirm.

## Google Pay

- **No extra development**: when using Drop-in / LinkPay it is enabled through configuration.
- **Drop-in**: give Evonet the **merchant website domain** and the **checkout flow (including screenshots/examples)**; Evonet registers the merchant in the Google Pay API Console.
- **LinkPay**: no additional information is needed; Evonet configures it directly in the back office.
- Supports Visa and Mastercard credit/debit cards.
- Flow: the user selects Google Pay -> the payment sheet pops up -> the user selects a card and confirms -> Google securely hands the payment token to Evonet -> Evonet processes it and returns the result.
- Subscription: Google Pay recurring payments support only `Subscription` and `Unscheduled`; the first order of a saved card requires `isFirstCITTxn=true` (see the field description in `post_payment.md`).

## What to do at the code level

- No new backend endpoints are needed; reuse the flow in `variants/drop-in.md` / `variants/linkpay.md`.
- Drop-in frontend: the SDK shows the Apple Pay / Google Pay buttons depending on what has been enabled.
- Put "provide the domain/checkout flow to Evonet, complete domain verification, enablement on the Evonet side" into the **Items to confirm** of the plan document, and write them as steps in `SETUP_GUIDE.md`.

## Guardrails

- Do not claim "already enabled": the enabling action happens on the Evonet side; without their confirmation, write it as a to-do.
- Do not write the Apple tester account/password or test card numbers in code, README or tests.
- Direct API is never supported; do not try to assemble Apple/Google Pay using `POST /payment`.
