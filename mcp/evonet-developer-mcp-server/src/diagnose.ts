import { RESULT_CODES, STATUS_GUIDE } from './data';

export interface Diagnosis {
  verdict: 'success' | 'processing' | 'action_required' | 'failed' | 'unknown';
  summary: string;
  findings: string[];
  nextActions: string[];
}

const PAYMENT_STATUS = STATUS_GUIDE.paymentStatus as Record<string, string>;

/**
 * 根据 GET /payment/{id} 或 GET /interaction/{id} 的响应解读当前状态。
 * 只依据响应内容与官方结果码表/状态表，不做超出证据的猜测。
 */
export function diagnose(kind: 'payment' | 'interaction', httpStatus: number, data: any): Diagnosis {
  const findings: string[] = [];
  const nextActions: string[] = [];
  if (!data || typeof data !== 'object' || httpStatus === 0) {
    return {
      verdict: 'unknown',
      summary: '没有拿到有效响应（网络错误、超时或 baseUrl 不对）。',
      findings: [`响应：${JSON.stringify(data ?? null).slice(0, 300)}`],
      nextActions: ['检查 EVONET_BASE_URL / 网络；超时后用同一个 Idempotency-Key 重试，不要换 key']
    };
  }

  const code: string | undefined = data.result?.code;
  const message: string | undefined = data.result?.message;
  const category: string | undefined = data.result?.category;
  findings.push(`HTTP ${httpStatus}；result.code=${code ?? '(无)'}${message ? `（${message}）` : ''}${category ? `；category=${category}` : ''}`);

  if (!code || !code.startsWith('S')) {
    const info = code ? RESULT_CODES[code.toUpperCase()] : undefined;
    if (code === 'C0005') {
      findings.push('C0005：查询的单号不存在。鉴权已通过，但这个 ID 在当前环境（沙箱/生产）下没有记录。');
      nextActions.push('确认用的是 merchantOrderID（查 /interaction）还是 merchantTransID（查 /payment），以及沙箱/生产环境是否对应');
    } else if (info) {
      findings.push(`官方结果码 ${code}：${info.message}${info.advice ? `；建议：${info.advice}` : ''}`);
      nextActions.push('按官方建议处理；需要原文时用 docs_read 读 docs/result-code');
    } else {
      nextActions.push('结果码不在内置表中，用 explain_result_code 或 docs_read 查官方 Result Code 文档');
    }
    return { verdict: 'failed', summary: `接口调用未成功（${code ?? '无 result.code'}）。`, findings, nextActions };
  }

  if (kind === 'interaction') {
    const order = data.merchantOrderInfo?.status as string | undefined;
    const trans = data.transactionInfo?.status as string | undefined;
    findings.push(`merchantOrderInfo.status=${order ?? '(无)'}；transactionInfo.status=${trans ?? '(无)'}`);
    if (order === 'Paid' && trans === 'captured') {
      return { verdict: 'success', summary: '订单已支付成功（Paid + captured）。', findings, nextActions: ['以此或 Webhook 作为发货依据，不要依赖前端回调'] };
    }
    if (order === 'Paid' && trans && trans !== 'captured') {
      findings.push(`订单 Paid 但交易状态为 ${trans}：${PAYMENT_STATUS[trans] ?? '未在状态表中'}`);
      if (trans === 'authorized') nextActions.push('Drop-in / LinkPay 的请款方式由商户配置决定：联调时确认配置；停在 authorized 则用 Capture 接口收口，并联系客户经理调整');
      return { verdict: 'processing', summary: '订单 Paid，但交易尚未 captured。', findings, nextActions };
    }
    if (order === 'Tokenized') return { verdict: 'success', summary: '订阅 Token 已生成（Tokenized）。', findings, nextActions: ['保存 Token 并与 userInfo.reference 绑定；后续扣款走 POST /payment（type=token）'] };
    if (order === 'Pending') return { verdict: 'processing', summary: '订单待支付（Pending）。', findings, nextActions: ['用户可能还没完成支付或在 3DS/钱包跳转中；稍后再查，并确认 Webhook 地址可达'] };
    if (order === 'Closed' || order === 'Cancelled') return { verdict: 'failed', summary: `订单已${order === 'Closed' ? '关闭' : '取消'}。`, findings, nextActions: ['检查 validTime 是否过期；需要继续收款请重新下单（新的 merchantOrderID）'] };
    return { verdict: 'unknown', summary: `订单状态 ${order ?? '未知'}。`, findings, nextActions: ['对照 get_status_guide 的 orderLevel 说明'] };
  }

  const status = data.payment?.status as string | undefined;
  findings.push(`payment.status=${status ?? '(无)'}${status && PAYMENT_STATUS[status] ? `：${PAYMENT_STATUS[status]}` : ''}`);
  const action = data.action?.type as string | undefined;
  if (action) findings.push(`返回了 action.type=${action}，需要用户完成跳转/认证。`);
  const failureCode = data.payment?.failureCode as string | undefined;
  if (failureCode) findings.push(`failureCode=${failureCode}${data.payment?.failureReason ? `；failureReason=${data.payment.failureReason}` : ''}`);

  switch (status) {
    case 'captured':
      return { verdict: 'success', summary: '支付成功（captured）。', findings, nextActions: ['确认金额与币种与订单一致后再发货'] };
    case 'authorized':
      return { verdict: 'action_required', summary: '已授权但未请款（authorized）。', findings, nextActions: ['Direct API：调用 capture_payment，或下单时设置 captureAfterHours:"0"；否则资金不会结算'] };
    case 'declined':
    case 'verify_declined':
    case 'identify_declined': {
      const info = failureCode ? RESULT_CODES[failureCode.toUpperCase()] : undefined;
      if (info) findings.push(`官方结果码 ${failureCode}：${info.message}${info.advice ? `；建议：${info.advice}` : ''}`);
      return { verdict: 'failed', summary: `交易失败（${status}）。`, findings, nextActions: ['按 failureCode 的官方建议处理；沙箱可检查是否触发了特殊金额（如 39.51→I0051）'] };
    }
    case 'verify_pending':
    case 'auth_pending':
    case 'cancel_pending':
    case 'capture_pending':
    case 'refund_pending':
      return { verdict: action ? 'action_required' : 'processing', summary: `处理中（${status}）。`, findings, nextActions: ['等待 Webhook（只发最终态），或稍后再查；不要重复下单'] };
    case 'cancelled':
    case 'refunded_full':
    case 'refunded_partial':
    case 'verified':
      return { verdict: 'success', summary: `状态 ${status}。`, findings, nextActions: [] };
    default:
      return { verdict: 'unknown', summary: `未识别的状态 ${status ?? '(无)'}。`, findings, nextActions: ['对照 get_status_guide，或用 docs_read 读官方 Retrieve API 文档'] };
  }
}
