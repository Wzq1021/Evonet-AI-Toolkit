import { RESULT_CODES, STATUS_GUIDE } from './data';

export interface Diagnosis {
  verdict: 'success' | 'processing' | 'action_required' | 'failed' | 'unknown';
  summary: string;
  findings: string[];
  nextActions: string[];
}

const PAYMENT_STATUS = STATUS_GUIDE.paymentStatus as Record<string, string>;

/**
 * Interprets the current status from the response of GET /payment/{id} or GET /interaction/{id}.
 * Based only on the response content and the official result code / status tables; no guesses beyond the evidence.
 */
export function diagnose(kind: 'payment' | 'interaction', httpStatus: number, data: any): Diagnosis {
  const findings: string[] = [];
  const nextActions: string[] = [];
  if (!data || typeof data !== 'object' || httpStatus === 0) {
    return {
      verdict: 'unknown',
      summary: 'No valid response was received (network error, timeout, or wrong baseUrl).',
      findings: [`Response: ${JSON.stringify(data ?? null).slice(0, 300)}`],
      nextActions: ['Check EVONET_BASE_URL / the network; after a timeout, retry with the same Idempotency-Key and do not use a new key']
    };
  }

  const code: string | undefined = data.result?.code;
  const message: string | undefined = data.result?.message;
  const category: string | undefined = data.result?.category;
  findings.push(`HTTP ${httpStatus}; result.code=${code ?? '(none)'}${message ? ` (${message})` : ''}${category ? `; category=${category}` : ''}`);

  if (!code || !code.startsWith('S')) {
    const info = code ? RESULT_CODES[code.toUpperCase()] : undefined;
    if (code === 'C0005') {
      findings.push('C0005: the queried order ID does not exist. Authentication passed, but this ID has no record in the current environment (sandbox/production).');
      nextActions.push('Confirm whether you used a merchantOrderID (to query /interaction) or a merchantTransID (to query /payment), and that the sandbox/production environment matches');
    } else if (info) {
      findings.push(`Official result code ${code}: ${info.message}${info.advice ? `; advice: ${info.advice}` : ''}`);
      nextActions.push('Follow the official advice; use docs_read to read docs/result-code if you need the original text');
    } else {
      nextActions.push('The result code is not in the built-in table; use explain_result_code or docs_read to check the official Result Code documentation');
    }
    return { verdict: 'failed', summary: `The API call did not succeed (${code ?? 'no result.code'}).`, findings, nextActions };
  }

  if (kind === 'interaction') {
    const order = data.merchantOrderInfo?.status as string | undefined;
    const trans = data.transactionInfo?.status as string | undefined;
    findings.push(`merchantOrderInfo.status=${order ?? '(none)'}; transactionInfo.status=${trans ?? '(none)'}`);
    if (order === 'Paid' && trans === 'captured') {
      return { verdict: 'success', summary: 'The order has been paid successfully (Paid + captured).', findings, nextActions: ['Use this or the webhook as the basis for fulfillment; do not rely on frontend callbacks'] };
    }
    if (order === 'Paid' && trans && trans !== 'captured') {
      findings.push(`Order is Paid but the transaction status is ${trans}: ${PAYMENT_STATUS[trans] ?? 'not in the status table'}`);
      if (trans === 'authorized') nextActions.push('The capture mode for Drop-in / LinkPay is determined by the merchant configuration: confirm the configuration during integration testing; if it stays at authorized, use the Capture API to complete it and contact your account manager to adjust the configuration');
      return { verdict: 'processing', summary: 'The order is Paid, but the transaction is not yet captured.', findings, nextActions };
    }
    if (order === 'Tokenized') return { verdict: 'success', summary: 'The subscription token has been generated (Tokenized).', findings, nextActions: ['Store the token and bind it to userInfo.reference; charge later through POST /payment (type=token)'] };
    if (order === 'Pending') return { verdict: 'processing', summary: 'The order is awaiting payment (Pending).', findings, nextActions: ['The user may not have finished paying or may be in a 3DS/wallet redirect; query again later and confirm that the webhook URL is reachable'] };
    if (order === 'Closed' || order === 'Cancelled') return { verdict: 'failed', summary: `The order has been ${order === 'Closed' ? 'closed' : 'cancelled'}.`, findings, nextActions: ['Check whether validTime has expired; to continue collecting payment, place a new order (with a new merchantOrderID)'] };
    return { verdict: 'unknown', summary: `Order status: ${order ?? 'unknown'}.`, findings, nextActions: ['Compare with the orderLevel description in get_status_guide'] };
  }

  const status = data.payment?.status as string | undefined;
  findings.push(`payment.status=${status ?? '(none)'}${status && PAYMENT_STATUS[status] ? `: ${PAYMENT_STATUS[status]}` : ''}`);
  const action = data.action?.type as string | undefined;
  if (action) findings.push(`action.type=${action} was returned; the user needs to complete the redirect/authentication.`);
  const failureCode = data.payment?.failureCode as string | undefined;
  if (failureCode) findings.push(`failureCode=${failureCode}${data.payment?.failureReason ? `; failureReason=${data.payment.failureReason}` : ''}`);

  switch (status) {
    case 'captured':
      return { verdict: 'success', summary: 'Payment succeeded (captured).', findings, nextActions: ['Confirm that the amount and currency match the order before fulfilling it'] };
    case 'authorized':
      return { verdict: 'action_required', summary: 'Authorized but not captured (authorized).', findings, nextActions: ['Direct API: call capture_payment, or set captureAfterHours:"0" when creating the payment; otherwise the funds will not be settled'] };
    case 'declined':
    case 'verify_declined':
    case 'identify_declined': {
      const info = failureCode ? RESULT_CODES[failureCode.toUpperCase()] : undefined;
      if (info) findings.push(`Official result code ${failureCode}: ${info.message}${info.advice ? `; advice: ${info.advice}` : ''}`);
      return { verdict: 'failed', summary: `Transaction failed (${status}).`, findings, nextActions: ['Follow the official advice for the failureCode; in the sandbox, check whether a special amount was triggered (e.g. 39.51 -> I0051)'] };
    }
    case 'verify_pending':
    case 'auth_pending':
    case 'cancel_pending':
    case 'capture_pending':
    case 'refund_pending':
      return { verdict: action ? 'action_required' : 'processing', summary: `In progress (${status}).`, findings, nextActions: ['Wait for the webhook (only final states are sent) or query again later; do not place the order again'] };
    case 'cancelled':
    case 'refunded_full':
    case 'refunded_partial':
    case 'verified':
      return { verdict: 'success', summary: `Status: ${status}.`, findings, nextActions: [] };
    default:
      return { verdict: 'unknown', summary: `Unrecognized status: ${status ?? '(none)'}.`, findings, nextActions: ['Compare with get_status_guide, or use docs_read to read the official Retrieve API documentation'] };
  }
}
