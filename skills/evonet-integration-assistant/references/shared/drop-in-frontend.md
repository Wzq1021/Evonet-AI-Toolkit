# Drop-in frontend (SDK integration)

> Sources: the official Drop-in Integration Step, SDK Parameter Reference, SDK Event Reference, and Card BIN Verification. Before generating frontend code you must fetch the original text and check against it:
> `https://developer.evonetonline.com/docs/drop-in-integration.md`, `…/docs/sdk.md`, `…/docs/sdk-event-reference.md`, `…/docs/card-bin-verification.md`.
> **Do not invent CDN addresses, SDK parameter names, or event names from memory.**

## Load the SDK

```html
<div id="dropInApp"></div>
<script src="https://cdn.jsdelivr.net/npm/cil-dropin-components@<PINNED_VERSION>/dist/index.min.js"></script>
```

- The official recommendation is to self-host a copy of `index.min.js` as a fallback when the CDN fails to load.
- Replace `<PINNED_VERSION>` with an approved, fixed version before use. In production, never use `@latest`; retain a self-hosted fallback according to the project deployment policy.
- Update the site's Content Security Policy before testing: allow the approved Drop-in script origin in `script-src`, and add only the documented required Evonet origins to `connect-src` / `frame-src`. Confirm the exact directives against the selected SDK version and deployed flow.

## Initialization

`sessionID` comes from the response of the backend `POST /interaction` (16 characters).

```js
const sdk = new DropInSDK({
  id: '#dropInApp',            // container selector
  type: 'payment',             // fixed value
  sessionID: '<from backend>',
  locale: 'en-US',             // en-US / zh-CN / zh-TW / ja-JP / ko-KR …
  mode: 'embedded',            // embedded | fullPage | bottomUp
  environment: 'UAT',          // sandbox UAT; production HKG_prod / BKK_prod / TYO_prod (by account region)
  appearance: { colorBackground: '#fff' },
  payment_completed: onCompleted,
  payment_failed: onFailed,
  payment_not_preformed: onNotPerformed,   // this is the official event name's spelling
  payment_cancelled: onCancelled
});
```

Required: `id`, `type`, `sessionID`, `environment`, `mode`. Optional parameter groups (see the official SDK docs for the full fields):

| Group | Fields |
|---|---|
| Language | `locale` |
| Flow UI | `uiOption.card.showCardHolderName`, `uiOption.card.CVVForSavedCard`, `uiOption.card.showScanCardButton`, `uiOption.card.autoInvokeCardScanner`, `uiOption.TnC.showTnC / mode (checkbox or click2accept) / url`, `uiOption.showSaveImage` |
| Card BIN verification | `verifyOption.isVerifyPaymentBrand`, `verifyOption.maxWaitTime` (default 10 seconds) |
| Appearance | `appearance.colorAction / colorBackground / colorBoxStroke / colorDisabled / colorError / colorFormBackground / colorFormBorder / colorInverse / colorBoxFillingOutline / colorPlaceholder / colorPrimary / colorSecondary`, the various `*/font`, `borderRadius`, `logoPosition`; `columns` (two-column layout, default false) |

## Main flow events

| Event | Returns | Frontend handling |
|---|---|---|
| `payment_completed` | `{type, sessionID, merchantTransID, econtext?}` | Save `merchantTransID`; show a message in the UI; **immediately have the server query to confirm** (convenience store / bank transfer etc. come with `econtext`, and the payment information must be shown) |
| `payment_failed` | `{type, sessionID, merchantTransID?, code?, message?}` | Save and show `message` |
| `payment_not_preformed` | `{type, sessionID, code?, message?}` | An error occurred **before** the payment call; prompt to retry |
| `payment_cancelled` | `{type, sessionID}` | The user cancelled. **Do not treat it as a failure**; the transaction result is determined by the backend query |

Standard codes for `payment_not_preformed`: `V0000` (format), `V0001` (missing/empty), `V0002` (invalid value), `B2001` (Session ID does not exist), `B2002` (order already paid), `B2003` (order closed), `B2004` (payment error), `B2005` (no available payment method), `B2006` (payment failed fallback).

## Frontend → server confirmation

```js
async function confirmOnServer(merchantOrderID) {
  // The server must authenticate the caller and verify that this order belongs to
  // the current user/merchant. Never treat an arbitrary merchantOrderID as authorized.
  const r = await fetch('/api/orders/' + encodeURIComponent(merchantOrderID));
  const j = await r.json();            // the server calls GET /interaction/{id} and decides by the three conditions
  return j.paid;
}
```

## Optional: Card BIN verification

After enabling `verifyOption.isVerifyPaymentBrand: true`:

1. The Pay button is greyed out by default; when the user enters a card number and leaves the input, and it passes the Luhn check and the card brand is within the range Evonet supports, the SDK triggers `payment_method_selected`.
2. Event fields: `type`, `verificationID` (16-character UUID), `first6No`, `last4No`, `paymentBrand`, and in some scenarios `paymentMethod` (`card` / `applepay` / `googlepay` / `token`).
3. After the merchant validates, call back: `callbackVerification({ isValid: true|false, msg, id: verificationID })`; the Pay button is activated only with `isValid:true`; with `false`, `msg` is shown (default “This card number is not supported.”).
4. If there is no response within `maxWaitTime` (default 10 seconds) or the response format is wrong, the button stays disabled and an error is shown. It is triggered again after the user changes the card number.
5. **Do not enable it if no business validation is needed**, to avoid extra latency and timeout risk.

> The official docs are inconsistent in this section: the event name is written both as `payment_method_select` and `payment_method_selected`; the callback is written both as `dropInInstance.value.callbackVerification(...)` and `sdk.callbackVerification(...)`. When generating code, follow the official example `payment_method_selected` + the SDK instance you hold, and note in `SETUP_GUIDE.md` that the user should test it in the sandbox.

## Frontend test page (recommended to generate)

For integration testing, a minimal page (`checkout-test.html`) containing: amount/currency inputs, a "Create order" button, the Drop-in container, a result log panel (prints the full payload of the four events), and a "Confirm with server" button. No SignKey / KeyID may appear in the page.

## Guardrails

- The frontend **never calls Evonet directly**; all calls go through the merchant backend (the SignKey stays on the server only).
- Do not trust the amount, currency, or user identifier sent from the frontend: the server creates the order from its own order data.
- `sessionID` is single-use and has a validity period; when the order expires, create a new order.
- Apple Pay testing requires an HTTPS domain (see `variants/wallet-pay.md`).
