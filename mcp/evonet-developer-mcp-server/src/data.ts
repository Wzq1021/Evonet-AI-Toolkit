// 静态参考数据。事实来源：Evonet 官方文档 https://developer.evonetonline.com
// - 测试卡：/docs/test-card-number
// - 状态与 Webhook：/docs/direct-api-integration、/docs/drop-in-integration、/reference/get_interaction-merchantorderid
export { RESULT_CODES, RESULT_CODE_CATEGORIES } from './result-codes';
export type { ResultCodeInfo } from './result-codes';
export { PAYMENT_METHODS, ACTION_FLOWS } from './payment-methods';
export type { PaymentMethodInfo, ActionFlow } from './payment-methods';

export const TEST_CARDS = {
  note: '仅限沙箱（UAT）。3DS 需请求里 allowAuthentication=true；3DS OTP 为 123456；CVV 任意三位数。',
  otp: '123456',
  cvv: '任意三位数字',
  cards: {
    Visa: {
      success_no3ds: [
        { number: '4895330111111119', expiry: '1231' },
        { number: '4012001037141112', expiry: '1227' },
        { number: '4835830052621912', expiry: '1231' }
      ],
      failure_no3ds: { number: '4835830052621912', expiry: '1231', how: '配合特殊金额触发，见 specialAmounts' },
      frictionless_success: { number: '4682361588139983', expiry: '1231' },
      frictionless_failure: { number: '4682361588139983', how: '输入错误的有效期' },
      challenge_success: { number: '4682365000853915', expiry: '1231' },
      challenge_failure: { number: '4682365000853915', expiry: '1231', how: 'OTP 连续输错 3 次' }
    },
    Mastercard: {
      success_no3ds: [
        { number: '5204740000001002', expiry: '1231' },
        { number: '5204730000001003', expiry: '1231' },
        { number: '5413330002001445', expiry: '1231' }
      ],
      failure_no3ds: { number: '5413330002001445', expiry: '1231', how: '配合特殊金额触发' },
      frictionless_success: { number: '5400420600108117', expiry: '1231' },
      frictionless_failure: { number: '5400420600108117', how: '输入错误的有效期' },
      challenge_success: { number: '5400420600108125', expiry: '1231' },
      challenge_failure: { number: '5400420600108125', expiry: '1231', how: 'OTP 连续输错 3 次' }
    },
    UnionPay: {
      success_no3ds: [{ number: '6250946000000016', expiry: '1231' }],
      failure_no3ds: { number: '6250946000000016', expiry: '1231', how: '配合特殊金额触发' },
      frictionless_success: { number: '6250947000000014', expiry: '1233' },
      frictionless_failure: { number: '6250947000000014', how: '输入错误的有效期' },
      challenge_success: { number: '6250940500000006', expiry: '1233' },
      challenge_failure: { number: '6250940500000006', expiry: '1233', how: 'OTP 连续输错 3 次' }
    },
    JCB: {
      success_no3ds: [{ number: '3567150051398107', expiry: '1231' }],
      failure_no3ds: { number: '3567150051398107', expiry: '1231', how: '配合 JPY 特殊金额触发' },
      frictionless_success: { number: '3566703331361203', expiry: '1231' },
      frictionless_failure: { number: '3566703331361203', how: '输入错误的有效期' },
      challenge_success: { number: '3566703331361211', expiry: '1231' },
      challenge_failure: { number: '3566703331361211', expiry: '1231', how: 'OTP 连续输错 3 次' }
    },
    American_Express: {
      success_no3ds: [{ number: '340528001680007', expiry: '1231' }],
      failure_no3ds: { number: '340528001680007', expiry: '1231', how: '配合 JPY 特殊金额触发' },
      frictionless_success: { number: '374245001741007', expiry: '1231' },
      frictionless_failure: { number: '374245001741007', how: '输入错误的有效期' },
      challenge_success: { number: '374245001741015', expiry: '1231' },
      challenge_failure: { number: '374245001741015', expiry: '1231', how: 'OTP 连续输错 3 次' }
    },
    Diners: {
      success_no3ds: [{ number: '6011240800002301', expiry: '1231' }],
      failure_no3ds: { number: '6011240800002301', expiry: '1231', how: '配合 JPY 特殊金额触发' },
      frictionless_success: { number: '6011208811516122', expiry: '1231' },
      frictionless_failure: { number: '6011208811516122', how: '输入错误的有效期' },
      challenge_success: { number: '6011208811516130', expiry: '1231' },
      challenge_failure: { number: '6011208811516130', expiry: '1231', how: 'OTP 连续输错 3 次' }
    }
  },
  specialAmounts: {
    appliesTo: 'Visa、Mastercard（任意币种）',
    triggers: [
      { amount: '39.04', code: 'I0004', scenario: 'Pick up card (no fraud)' },
      { amount: '39.51', code: 'I0051', scenario: 'Not sufficient funds' },
      { amount: '39.61', code: 'I0061', scenario: 'Exceeds amount limit' },
      { amount: '39.05', code: 'I0005', scenario: 'Transaction failed' },
      { amount: '39.96', code: 'P0096', scenario: 'System malfunction' },
      { amount: '39.54', code: 'I0054', scenario: 'Expired card or expiration date missing' }
    ],
    jpyOnly: {
      appliesTo: 'JCB、American Express、Diners（仅 JPY）',
      triggers: [
        { amount: '12100', code: 'I0005', scenario: 'Transaction failed, please contact issuer' },
        { amount: '30103', code: 'I0005', scenario: '保留（取引の判定が保留）' },
        { amount: '56200', code: 'I0014', scenario: '无效卡 / 无此账号' }
      ],
      note: '完整 JPY 触发金额列表见官方 test-card-number 文档'
    }
  },
  ewallet: '非卡支付在沙箱里用官方 Payment Simulation Tool 模拟（https://developer.evonetonline.com/docs/payment-simulation-tool）；e-Wallet 订阅授权的沙箱账号见官方 Subscription Integration Guide 3.2。'
};

export const STATUS_GUIDE = {
  paymentStatus: {
    verify_pending: '卡 3DS 认证处理中；按 action 跳转用户',
    verified: '仅认证交易：认证完成',
    auth_pending: '电子钱包等待用户支付；卡为授权处理中（可查询或取消）',
    authorized: '卡授权成功待请款；Direct API 未设 captureAfterHours 则必须调用 Capture（Drop-in/LinkPay 的 /interaction 没有该参数，由商户配置决定）；也可 Cancel',
    cancel_pending: '取消已受理，待 PSP 确认',
    cancelled: '取消成功',
    capture_pending: '请款处理中（官方 OpenAPI 枚举为 capture_pending；部分文字说明写成 captured_pending）',
    captured: '成功：卡=授权+请款完成；钱包=支付完成',
    refund_pending: '退款处理中',
    refunded_full: '全额退款成功',
    refunded_partial: '部分退款成功',
    declined: '失败；看 payment.failureCode / failureReason',
    verify_declined: '3DS 认证失败（若 authentication.preference=preferred 可能继续授权）',
    identify_declined: '身份验证失败，视为最终失败'
  },
  successStates: ['authorized', 'captured', 'verified', 'identified'],
  processingStates: ['verify_pending', 'auth_pending', 'identify_pending'],
  interceptRule: 'result.code 以 S 开头（S0000）才表示接口调用成功，之后必须再看 payment.status；result.code 非 S 开头即失败，看 result.message 与 result.category。',
  orderLevel: {
    successCheck: ['result.code == "S0000"', 'merchantOrderInfo.status == "Paid"', 'transactionInfo.status == "captured"'],
    merchantOrderInfoStatus: ['Pending', 'Paid', 'Closed', 'Refunded', 'Partial Refunded', 'Cancelled', 'Tokenized（订阅 Token 已生成）'],
    note: 'GET /interaction/{merchantOrderID} 查订单整体结果；GET /payment/{merchantTransID} 查单笔交易（transactionInfo.merchantTransInfo.merchantTransID 得到）。'
  },
  webhook: {
    ack: '收到通知必须返回纯文本 SUCCESS，否则按 15/15/30/180/1800/1800/1800/1800/3600 秒重推',
    onlyFinalStates: '通知只发送最终状态，不发送中间状态；未收到通知时用 GET 查询兜底（查到的不一定是最终状态）',
    outboundIPs: { normal: '8.212.28.186', disasterRecovery: '18.140.151.69', note: '来自官方 FAQ，用于商户侧白名单；以官方最新文档为准' },
    eventCodes: {
      payment: ['Verify', 'Identify', 'Payment', 'Capture', 'Refund', 'Cancel'],
      interaction: ['LinkPay', 'Drop-in'],
      note: '先看 eventCode，再看对应的 payment.status / capture.status / refund.status / cancel.status；Drop-in/LinkPay 订单通知看 merchantOrderInfo.status（Paid / Tokenized）和 transactionInfo.status'
    },
    subStatuses: {
      capture: ['capture_successed', 'capture_declined'],
      refund: ['refund_successed', 'refund_declined'],
      cancel: ['cancel_successed', 'cancel_declined'],
      note: '官方有两套说法：集成步骤文档用 *_successed/*_declined；Payment Notification 的 OpenAPI 枚举为 refund.status=refund_pending/refund_successed/refund_declined，capture.status 与 cancel.status=Success/Failed/Received。处理时两套都兼容，未知值走查询兜底。'
    },
    cardLogic: {
      captured: '成功',
      verified: '3DS 完成，等待 captured',
      authorized: '授权完成，等待 captured；Direct API 未设 captureAfterHours=0 需调用 Capture',
      identified: '身份验证完成，按业务继续',
      declined: '失败，展示 failureReason',
      verify_declined: '3DS 失败（preferred 场景可能随后收到 authorized 或 declined）',
      identify_declined: '最终失败'
    },
    idempotency: '以 evoTransID / merchantTransID + 状态做幂等，重复通知直接返回 SUCCESS'
  },
  idempotencyKey: 'HTTP 头 Idempotency-Key，≤64 字符，建议 UUID；同 Store 范围内唯一，至少保留 24 小时；超时后用同 key 同请求体重试，不会重复扣款'
};
