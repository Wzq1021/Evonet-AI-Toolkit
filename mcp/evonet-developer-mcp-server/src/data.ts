// Static reference data. Source of truth: the official Evonet documentation https://developer.evonetonline.com
// - Test cards: /docs/test-card-number
// - Status and webhook: /docs/direct-api-integration, /docs/drop-in-integration, /reference/get_interaction-merchantorderid
export { RESULT_CODES, RESULT_CODE_CATEGORIES } from './result-codes';
export type { ResultCodeInfo } from './result-codes';
export { PAYMENT_METHODS, ACTION_FLOWS } from './payment-methods';
export type { PaymentMethodInfo, ActionFlow } from './payment-methods';

export const TEST_CARDS = {
  note: 'Sandbox (UAT) only. 3DS requires allowAuthentication=true in the request; the 3DS OTP is 123456; CVV can be any three digits.',
  otp: '123456',
  cvv: 'Any three digits',
  cards: {
    Visa: {
      success_no3ds: [
        { number: '4895330111111119', expiry: '1231' },
        { number: '4012001037141112', expiry: '1227' },
        { number: '4835830052621912', expiry: '1231' }
      ],
      failure_no3ds: { number: '4835830052621912', expiry: '1231', how: 'Triggered together with a special amount, see specialAmounts' },
      frictionless_success: { number: '4682361588139983', expiry: '1231' },
      frictionless_failure: { number: '4682361588139983', how: 'Enter an incorrect expiry date' },
      challenge_success: { number: '4682365000853915', expiry: '1231' },
      challenge_failure: { number: '4682365000853915', expiry: '1231', how: 'Enter a wrong OTP 3 times in a row' }
    },
    Mastercard: {
      success_no3ds: [
        { number: '5204740000001002', expiry: '1231' },
        { number: '5204730000001003', expiry: '1231' },
        { number: '5413330002001445', expiry: '1231' }
      ],
      failure_no3ds: { number: '5413330002001445', expiry: '1231', how: 'Triggered together with a special amount' },
      frictionless_success: { number: '5400420600108117', expiry: '1231' },
      frictionless_failure: { number: '5400420600108117', how: 'Enter an incorrect expiry date' },
      challenge_success: { number: '5400420600108125', expiry: '1231' },
      challenge_failure: { number: '5400420600108125', expiry: '1231', how: 'Enter a wrong OTP 3 times in a row' }
    },
    UnionPay: {
      success_no3ds: [{ number: '6250946000000016', expiry: '1231' }],
      failure_no3ds: { number: '6250946000000016', expiry: '1231', how: 'Triggered together with a special amount' },
      frictionless_success: { number: '6250947000000014', expiry: '1233' },
      frictionless_failure: { number: '6250947000000014', how: 'Enter an incorrect expiry date' },
      challenge_success: { number: '6250940500000006', expiry: '1233' },
      challenge_failure: { number: '6250940500000006', expiry: '1233', how: 'Enter a wrong OTP 3 times in a row' }
    },
    JCB: {
      success_no3ds: [{ number: '3567150051398107', expiry: '1231' }],
      failure_no3ds: { number: '3567150051398107', expiry: '1231', how: 'Triggered together with a special JPY amount' },
      frictionless_success: { number: '3566703331361203', expiry: '1231' },
      frictionless_failure: { number: '3566703331361203', how: 'Enter an incorrect expiry date' },
      challenge_success: { number: '3566703331361211', expiry: '1231' },
      challenge_failure: { number: '3566703331361211', expiry: '1231', how: 'Enter a wrong OTP 3 times in a row' }
    },
    American_Express: {
      success_no3ds: [{ number: '340528001680007', expiry: '1231' }],
      failure_no3ds: { number: '340528001680007', expiry: '1231', how: 'Triggered together with a special JPY amount' },
      frictionless_success: { number: '374245001741007', expiry: '1231' },
      frictionless_failure: { number: '374245001741007', how: 'Enter an incorrect expiry date' },
      challenge_success: { number: '374245001741015', expiry: '1231' },
      challenge_failure: { number: '374245001741015', expiry: '1231', how: 'Enter a wrong OTP 3 times in a row' }
    },
    Diners: {
      success_no3ds: [{ number: '6011240800002301', expiry: '1231' }],
      failure_no3ds: { number: '6011240800002301', expiry: '1231', how: 'Triggered together with a special JPY amount' },
      frictionless_success: { number: '6011208811516122', expiry: '1231' },
      frictionless_failure: { number: '6011208811516122', how: 'Enter an incorrect expiry date' },
      challenge_success: { number: '6011208811516130', expiry: '1231' },
      challenge_failure: { number: '6011208811516130', expiry: '1231', how: 'Enter a wrong OTP 3 times in a row' }
    }
  },
  specialAmounts: {
    appliesTo: 'Visa, Mastercard (any currency)',
    triggers: [
      { amount: '39.04', code: 'I0004', scenario: 'Pick up card (no fraud)' },
      { amount: '39.51', code: 'I0051', scenario: 'Not sufficient funds' },
      { amount: '39.61', code: 'I0061', scenario: 'Exceeds amount limit' },
      { amount: '39.05', code: 'I0005', scenario: 'Transaction failed' },
      { amount: '39.96', code: 'P0096', scenario: 'System malfunction' },
      { amount: '39.54', code: 'I0054', scenario: 'Expired card or expiration date missing' }
    ],
    jpyOnly: {
      appliesTo: 'JCB, American Express, Diners (JPY only)',
      triggers: [
        { amount: '12100', code: 'I0005', scenario: 'Transaction failed, please contact issuer' },
        { amount: '30103', code: 'I0005', scenario: 'On hold (transaction determination pending)' },
        { amount: '56200', code: 'I0014', scenario: 'Invalid card / no such account' }
      ],
      note: 'See the official test-card-number documentation for the full list of JPY trigger amounts'
    }
  },
  ewallet: 'Non-card payments are simulated in the sandbox with the official Payment Simulation Tool (https://developer.evonetonline.com/docs/payment-simulation-tool); for sandbox accounts used to authorize e-Wallet subscriptions, see section 3.2 of the official Subscription Integration Guide.'
};

export const STATUS_GUIDE = {
  paymentStatus: {
    verify_pending: 'Card 3DS authentication in progress; redirect the user according to action',
    verified: 'Authentication-only transaction: authentication completed',
    auth_pending: 'E-wallet: waiting for the user to pay; card: authorization in progress (can be queried or cancelled)',
    authorized: 'Card authorization succeeded, awaiting capture; with Direct API, if captureAfterHours is not set you must call Capture (the Drop-in/LinkPay /interaction has no such parameter; it is determined by the merchant configuration); Cancel is also possible',
    cancel_pending: 'Cancellation accepted, awaiting PSP confirmation',
    cancelled: 'Cancellation succeeded',
    capture_pending: 'Capture in progress (the official OpenAPI enum is capture_pending; some text descriptions write it as captured_pending)',
    captured: 'Success: card = authorization + capture completed; wallet = payment completed',
    refund_pending: 'Refund in progress',
    refunded_full: 'Full refund succeeded',
    refunded_partial: 'Partial refund succeeded',
    declined: 'Failed; check payment.failureCode / failureReason',
    verify_declined: '3DS authentication failed (if authentication.preference=preferred, authorization may still proceed)',
    identify_declined: 'Identity verification failed; treat as final failure'
  },
  successStates: ['authorized', 'captured', 'verified', 'identified'],
  processingStates: ['verify_pending', 'auth_pending', 'identify_pending'],
  interceptRule: 'Only a result.code starting with S (S0000) means the API call succeeded; you must then also check payment.status. A result.code not starting with S means failure; check result.message and result.category.',
  orderLevel: {
    successCheck: ['result.code == "S0000"', 'merchantOrderInfo.status == "Paid"', 'transactionInfo.status == "captured"'],
    merchantOrderInfoStatus: ['Pending', 'Paid', 'Closed', 'Refunded', 'Partial Refunded', 'Cancelled', 'Tokenized (subscription token generated)'],
    note: 'Use GET /interaction/{merchantOrderID} to query the overall order result; use GET /payment/{merchantTransID} to query a single transaction (the merchantTransID is obtained from transactionInfo.merchantTransInfo.merchantTransID).'
  },
  webhook: {
    ack: 'On receiving a notification you must return the plain text SUCCESS; otherwise it is re-sent at intervals of 15/15/30/180/1800/1800/1800/1800/3600 seconds',
    onlyFinalStates: 'Notifications are sent for final states only, not intermediate states; if no notification arrives, fall back to a GET query (the status returned is not necessarily final)',
    outboundIPs: { normal: '8.212.28.186', disasterRecovery: '18.140.151.69', note: 'From the official FAQ, for merchant-side allowlisting; the latest official documentation takes precedence' },
    eventCodes: {
      payment: ['Verify', 'Identify', 'Payment', 'Capture', 'Refund', 'Cancel'],
      interaction: ['LinkPay', 'Drop-in'],
      note: 'Check eventCode first, then the corresponding payment.status / capture.status / refund.status / cancel.status; for Drop-in/LinkPay order notifications, check merchantOrderInfo.status (Paid / Tokenized) and transactionInfo.status'
    },
    subStatuses: {
      capture: ['capture_successed', 'capture_declined'],
      refund: ['refund_successed', 'refund_declined'],
      cancel: ['cancel_successed', 'cancel_declined'],
      note: 'The official documentation uses two conventions: the integration step documents use *_successed/*_declined; the Payment Notification OpenAPI enums are refund.status=refund_pending/refund_successed/refund_declined, and capture.status and cancel.status=Success/Failed/Received. Handle both, and fall back to a query for unknown values.'
    },
    cardLogic: {
      captured: 'Success',
      verified: '3DS completed, awaiting captured',
      authorized: 'Authorization completed, awaiting captured; with Direct API, if captureAfterHours=0 is not set you need to call Capture',
      identified: 'Identity verification completed; continue according to your business flow',
      declined: 'Failed; show failureReason',
      verify_declined: '3DS failed (in the preferred scenario, authorized or declined may follow)',
      identify_declined: 'Final failure'
    },
    idempotency: 'Make handling idempotent on evoTransID / merchantTransID + status; for a duplicate notification, simply return SUCCESS'
  },
  idempotencyKey: 'HTTP header Idempotency-Key, at most 64 characters, UUID recommended; unique within the same Store and retained for at least 24 hours; after a timeout, retry with the same key and the same request body and the customer will not be charged twice'
};
