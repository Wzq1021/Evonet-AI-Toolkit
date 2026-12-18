#!/usr/bin/env node
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema, Tool, TextContent } from '@modelcontextprotocol/sdk/types.js';
import { loadConfig, saveConfig, clearConfig, safeConfigView, resolveBaseUrl, EvonetConfig, Environment } from './config';
import { request, isoNow, newMerchantTransInfo, newMerchantTransID, ApiResponse } from './client';
import { searchDocs, readDoc } from './docs';
import { diagnose } from './diagnose';
import { TEST_CARDS, PAYMENT_METHODS, ACTION_FLOWS, RESULT_CODES, RESULT_CODE_CATEGORIES, STATUS_GUIDE } from './data';

const SERVER_VERSION = '1.2.0';

// ---------------------------------------------------------------------------
// 工具分组与访问控制（参考 Adyen MCP 的「只启用所需工具」做法）
//   EVONET_TOOLS=config,reference,payments   或   --tools=reference,payments
//   EVONET_READ_ONLY=true                    禁用所有会创建/修改交易的工具
//   EVONET_ALLOW_PROD_WRITES=true            生产环境下才允许调用写工具（默认拒绝）
//   EVONET_DEBUG_LOG=/path/evonet_debug.log  把每次出站调用（已脱敏）追加到该文件，便于排障
// ---------------------------------------------------------------------------

type Group = 'config' | 'payments' | 'interactions' | 'subscriptions' | 'reference' | 'docs';
const ALL_GROUPS: Group[] = ['config', 'payments', 'interactions', 'subscriptions', 'reference', 'docs'];

function parseGroups(): Set<Group> {
  const argv = process.argv.find((a) => a.startsWith('--tools='))?.slice('--tools='.length);
  const raw = argv ?? process.env.EVONET_TOOLS;
  if (!raw || raw.trim() === '' || raw.trim() === 'all') return new Set(ALL_GROUPS);
  const wanted = raw.split(',').map((s) => s.trim()).filter(Boolean);
  const bad = wanted.filter((w) => !ALL_GROUPS.includes(w as Group));
  if (bad.length) {
    console.error(`未知工具分组: ${bad.join(', ')}；可选: ${ALL_GROUPS.join(', ')}, all`);
    process.exit(1);
  }
  return new Set(wanted as Group[]);
}

const ENABLED_GROUPS = parseGroups();
const READ_ONLY = /^(1|true|yes)$/i.test(process.env.EVONET_READ_ONLY ?? '');
const ALLOW_PROD_WRITES = /^(1|true|yes)$/i.test(process.env.EVONET_ALLOW_PROD_WRITES ?? '');

interface ToolDef {
  tool: Tool;
  group: Group;
  /** 会创建或改变交易/配置状态 */
  write: boolean;
  /** 需要已配置凭据 */
  needsConfig?: boolean;
}

const server = new Server(
  { name: 'evonet-developer-mcp-server', version: SERVER_VERSION },
  { capabilities: { tools: {} } }
);

function textResult(obj: unknown, isError = false): { content: TextContent[]; isError?: boolean } {
  return {
    content: [{ type: 'text', text: typeof obj === 'string' ? obj : JSON.stringify(obj, null, 2) }],
    ...(isError ? { isError: true } : {})
  };
}

function requireConfig(): EvonetConfig {
  const config = loadConfig();
  if (!config) {
    throw new Error(
      'Evonet 尚未配置凭据。请先调用 configure_evonet（提供 keyId 与 signKey），或设置环境变量 EVONET_KEY_ID 与 EVONET_SIGN_KEY。沙箱账号可联系 Evonet 客户经理（contact@evonetglobal.com）获取。'
    );
  }
  return config;
}

function fmtResponse(resp: ApiResponse): Record<string, unknown> {
  const data = resp.data && typeof resp.data === 'object' ? resp.data : { body: resp.data };
  const code: string | undefined = data?.result?.code;
  return {
    httpStatus: resp.status,
    ok: resp.ok,
    // 接口调用是否成功以 result.code 为准（S0000），而不是 HTTP 状态
    resultCode: code,
    success: code === 'S0000',
    ...data
  };
}

/** 把 extra 里的高级字段浅合并进请求体；不允许覆盖已构造好的核心字段 */
function mergeExtra(body: Record<string, any>, extra: unknown): Record<string, any> {
  if (!extra || typeof extra !== 'object') return body;
  for (const [k, v] of Object.entries(extra as Record<string, any>)) {
    if (!(k in body)) body[k] = v;
  }
  return body;
}

function pickString(v: unknown): string | undefined {
  return v === undefined || v === null || v === '' ? undefined : String(v);
}

// ---------------------------------------------------------------------------
// Tool definitions
// ---------------------------------------------------------------------------

const extraProp = {
  type: 'object',
  description: '高级字段，浅合并进请求体（不会覆盖已设置的核心字段），如 transInitiator、tradeInfo、authentication、metadata、allowAvsCheck 等。字段定义见官方 API Explorer。'
};

const DEFS: ToolDef[] = [
  {
    group: 'config',
    write: true,
    tool: {
      name: 'configure_evonet',
      description:
        '配置 Evonet 凭据与环境。keyId（kid_xxx）与 signKey 必填；environment 为 UAT（默认，沙箱 https://sandbox.evonetonline.com）或 PROD（默认 https://api.evonetonline.com，以客户经理下发的为准，可用 baseUrl 覆盖）。默认以 0600 权限持久化到 ~/.evonet-mcp/config.json，persist=false 则只存内存。优先建议用环境变量配置，避免把密钥贴进对话。',
      inputSchema: {
        type: 'object',
        properties: {
          keyId: { type: 'string', description: 'KeyID，形如 kid_xxx' },
          signKey: { type: 'string', description: '签名密钥 SignKey，形如 sk_sandbox_xxx（对应请求头 Authorization）' },
          environment: { type: 'string', enum: ['UAT', 'PROD'], description: '环境，默认 UAT' },
          baseUrl: { type: 'string', description: 'API 根地址，覆盖默认值' },
          webhook: { type: 'string', description: '默认异步通知地址' },
          returnUrl: { type: 'string', description: '默认支付完成跳转地址' },
          persist: { type: 'boolean', description: '是否写入本地配置文件，默认 true' }
        },
        required: ['keyId', 'signKey']
      }
    }
  },
  {
    group: 'config',
    write: false,
    tool: {
      name: 'get_config',
      description: '查看当前 Evonet 配置（signKey 脱敏，不会返回完整密钥）。',
      inputSchema: { type: 'object', properties: {} },
      annotations: { readOnlyHint: true }
    }
  },
  {
    group: 'config',
    write: true,
    tool: {
      name: 'clear_config',
      description: '清除本地保存的 Evonet 凭据与配置。',
      inputSchema: { type: 'object', properties: {} }
    }
  },
  {
    group: 'config',
    write: false,
    needsConfig: true,
    tool: {
      name: 'check_connection',
      description:
        '用当前配置调用一次 GET /interaction/{merchantOrderID}（只读，不创建交易），验证网络与凭据。返回 C0005（订单不存在）说明鉴权通过；V0010/鉴权类错误说明 keyId/signKey 不对。',
      inputSchema: {
        type: 'object',
        properties: { merchantOrderID: { type: 'string', description: '用于探测的订单号，随意填写' } }
      },
      annotations: { readOnlyHint: true }
    }
  },
  {
    group: 'payments',
    write: true,
    needsConfig: true,
    tool: {
      name: 'create_payment',
      description:
        '发起 Direct API 支付（POST /payment）。支持 card / e-wallet / token 等。返回 result.code、payment.status 与 action（3DS/跳转/二维码）。成功判定：result.code=S0000 且 payment.status 为 authorized/captured/verified/identified；verify_pending/auth_pending 为处理中，需按 action 引导用户并等 Webhook 或轮询。注意：卡号属敏感数据，仅用沙箱测试卡；生产环境需商户具备 PCI-DSS（SAQ-D）资质。',
      inputSchema: {
        type: 'object',
        properties: {
          currency: { type: 'string', description: '币种 ISO-4217，如 HKD / JPY / MYR' },
          value: { type: 'string', description: '金额字符串（主单位），如 "100" 或 "12.34"' },
          paymentMethod: {
            type: 'object',
            description:
              '支付方式对象。卡：{"type":"card","card":{"cardInfo":{"cardNumber":"4895330111111119","expiryDate":"1231","holderName":"Test User"}}}；钱包：{"type":"e-wallet","e-wallet":{"paymentBrand":"Merpay"}}；订阅后续扣款：{"type":"token","token":{"value":"pmt_xxx"},"recurringProcessingModel":"Subscription"}'
          },
          captureAfterHours: { type: 'string', description: '延迟请款小时数；"0" 表示立即请款；不传则需手动 capture_payment' },
          allowAuthentication: { type: 'boolean', description: '是否开启 3DS，推荐 true；为 true 时 returnURL 必填' },
          returnURL: { type: 'string', description: '支付/3DS 完成后的跳转地址' },
          webhook: { type: 'string', description: '异步通知地址' },
          userInfo: { type: 'object', description: '用户信息；订阅/绑卡首次支付需 {"reference":"user_001"}' },
          merchantOrderReference: { type: 'string', description: '商户订单参考号（Evonet 不校验）' },
          merchantTransID: { type: 'string', description: '商户交易号（≤32，同 Store 唯一）；不填自动生成' },
          idempotencyKey: { type: 'string', description: '幂等键（≤64）；不填自动生成。超时重试请复用同一个 key' },
          extra: extraProp
        },
        required: ['currency', 'value', 'paymentMethod']
      }
    }
  },
  {
    group: 'payments',
    write: false,
    needsConfig: true,
    tool: {
      name: 'get_payment',
      description:
        '查询单笔支付/退款/请款/取消状态（GET /payment/{merchantTransID}）。返回的不一定是最终状态，需检查 payment.status 判断。Webhook 未到时用它兜底。',
      inputSchema: {
        type: 'object',
        properties: { merchantTransID: { type: 'string', description: '商户交易号' } },
        required: ['merchantTransID']
      },
      annotations: { readOnlyHint: true }
    }
  },
  {
    group: 'payments',
    write: true,
    needsConfig: true,
    tool: {
      name: 'capture_payment',
      description: '对 authorized 交易请款（POST /payment/{merchantTransID}/capture）。请款金额不能超过授权金额；未设置 captureAfterHours 的卡交易必须手动请款，否则资金不会结算。',
      inputSchema: {
        type: 'object',
        properties: {
          merchantTransID: { type: 'string', description: '原支付的商户交易号（路径参数）' },
          currency: { type: 'string', description: '请款币种' },
          value: { type: 'string', description: '请款金额字符串' },
          webhook: { type: 'string', description: '异步通知地址（可选）' },
          idempotencyKey: { type: 'string', description: '幂等键（可选）' }
        },
        required: ['merchantTransID', 'currency', 'value']
      }
    }
  },
  {
    group: 'payments',
    write: true,
    needsConfig: true,
    tool: {
      name: 'refund_payment',
      description: '对 captured 交易发起全额或部分退款（POST /payment/{merchantTransID}/refund）。累计退款不能超过已请款金额（B0013），且受退款时限限制（B0018）。',
      inputSchema: {
        type: 'object',
        properties: {
          merchantTransID: { type: 'string', description: '原支付的商户交易号（路径参数）。Drop-in/LinkPay 订单取 transactionInfo.merchantTransInfo.merchantTransID' },
          currency: { type: 'string', description: '退款币种' },
          value: { type: 'string', description: '退款金额字符串' },
          webhook: { type: 'string', description: '异步通知地址（可选）' },
          idempotencyKey: { type: 'string', description: '幂等键（可选）' }
        },
        required: ['merchantTransID', 'currency', 'value']
      }
    }
  },
  {
    group: 'payments',
    write: true,
    needsConfig: true,
    tool: {
      name: 'cancel_payment',
      description: '取消未请款的 authorized 或 pending 交易（POST /payment/{merchantTransID}/cancel）。已 captured 的交易应使用退款。',
      inputSchema: {
        type: 'object',
        properties: {
          merchantTransID: { type: 'string', description: '原支付的商户交易号（路径参数）' },
          webhook: { type: 'string', description: '异步通知地址（可选）' },
          idempotencyKey: { type: 'string', description: '幂等键（可选）' }
        },
        required: ['merchantTransID']
      }
    }
  },
  {
    group: 'interactions',
    write: true,
    needsConfig: true,
    tool: {
      name: 'create_interaction',
      description:
        '创建 Drop-in / LinkPay 订单（POST /interaction）。同一个接口一次返回 sessionID（给前端 Drop-in SDK）和 linkUrl（LinkPay 托管收银台链接），按所选方案使用其一即可。订阅/绑卡：传 userInfo.reference 与 recurringProcessingModel。',
      inputSchema: {
        type: 'object',
        properties: {
          mode: { type: 'string', enum: ['dropin', 'linkpay'], description: '仅用于在返回里给出下一步提示（dropin→用 sessionID；linkpay→跳转 linkUrl），不影响请求体' },
          merchantOrderID: { type: 'string', description: '商户订单号（≤32，字母数字；同单唯一）；不填自动生成' },
          currency: { type: 'string', description: '币种' },
          value: { type: 'string', description: '金额字符串' },
          validTime: { type: 'number', description: '订单有效分钟数 5~43200，默认 60' },
          returnUrl: { type: 'string', description: '支付成功后跳转地址；Evonet 会追加 merchantOrderID 与 result=success' },
          webhook: { type: 'string', description: '异步通知地址' },
          userInfo: { type: 'object', description: '用户信息，如 {"reference":"user_001","email":"a@b.com"}。官方 OpenAPI 将 userInfo 及其 reference、email 标为必填（官方集成示例未必带）；遇 V0001 就补齐' },
          recurringProcessingModel: { type: 'string', enum: ['Subscription', 'Unscheduled'], description: '订阅(Subscription)/按需代扣(Unscheduled)；需同时提供 userInfo.reference。官方 POST /interaction 的枚举没有 COF（COF 只在 POST /payment）' },
          isCollectEmail: { type: 'boolean', description: '前端是否收集邮箱' },
          isCollectPhoneNumber: { type: 'boolean', description: '前端是否收集姓名与手机' },
          isCollectBillingAddress: { type: 'boolean', description: '前端是否收集账单地址' },
          isCollectShippingAddress: { type: 'boolean', description: '前端是否收集收货地址' },
          idempotencyKey: { type: 'string', description: '幂等键（可选，默认用 merchantOrderID）' },
          extra: extraProp
        },
        required: ['currency', 'value']
      }
    }
  },
  {
    group: 'interactions',
    write: false,
    needsConfig: true,
    tool: {
      name: 'get_interaction',
      description:
        '查询 Drop-in / LinkPay 订单整体结果（GET /interaction/{merchantOrderID}）。成功判定三要素：result.code=S0000、merchantOrderInfo.status=Paid、transactionInfo.status=captured。订阅场景可从返回里取 paymentMethod.token.value。',
      inputSchema: {
        type: 'object',
        properties: { merchantOrderID: { type: 'string', description: '商户订单号' } },
        required: ['merchantOrderID']
      },
      annotations: { readOnlyHint: true }
    }
  },
  {
    group: 'subscriptions',
    write: true,
    needsConfig: true,
    tool: {
      name: 'create_payment_method',
      description:
        '电子钱包订阅申请 Token（POST /paymentMethod）。只绑定授权，不扣款；返回 action.redirectData.url 让用户到钱包侧授权，授权后从 Webhook 或 get_payment_method 取 token.value，之后首次及后续扣款都用 create_payment（paymentMethod.type=token）。支持 GCash/Maya、DANA、TrueMoney、Rabbit LINE Pay、TNG/Boost、Kakao Pay/Naver Pay、GrabPay、AlipayHK、Alipay。',
      inputSchema: {
        type: 'object',
        properties: {
          currency: { type: 'string', description: '币种（transAmount.currency；此接口不用 value）' },
          paymentBrand: { type: 'string', description: '钱包 Alias，如 TrueMoney_Wallet / GCash / DANA' },
          userReference: { type: 'string', description: '商户用户唯一标识（userInfo.reference）' },
          userCreateIP: { type: 'string', description: '用户终端 IP（transInitiator.userCreateIP）' },
          platform: { type: 'string', description: '终端类型 transInitiator.platform，默认 WEB；可选 WAP/APP/MINI/INWALLET 等' },
          returnURL: { type: 'string', description: '授权完成后的跳转地址' },
          webhook: { type: 'string', description: '异步通知地址' },
          merchantTransID: { type: 'string', description: '商户交易号，不填自动生成' },
          idempotencyKey: { type: 'string', description: '幂等键（可选）' },
          extra: extraProp
        },
        required: ['currency', 'paymentBrand', 'userReference', 'userCreateIP']
      }
    }
  },
  {
    group: 'subscriptions',
    write: false,
    needsConfig: true,
    tool: {
      name: 'get_payment_method',
      description: '查询钱包订阅 Token 申请结果（GET /paymentMethod?merchantTransID=...），取 paymentMethod.token.value 与状态（如 tokenized_pending 表示等待用户授权）。',
      inputSchema: {
        type: 'object',
        properties: { merchantTransID: { type: 'string', description: 'create_payment_method 使用的商户交易号' } },
        required: ['merchantTransID']
      },
      annotations: { readOnlyHint: true }
    }
  },
  {
    group: 'payments',
    write: false,
    needsConfig: true,
    tool: {
      name: 'diagnose_payment',
      description:
        '排障：查询并解读一笔交易或订单的当前状态。kind=payment 查 GET /payment/{id}（Direct API 的 merchantTransID）；kind=interaction 查 GET /interaction/{id}（Drop-in/LinkPay 的 merchantOrderID）。返回结论（success/processing/action_required/failed/unknown）、依据与建议的下一步。只读，不改变任何状态。',
      inputSchema: {
        type: 'object',
        properties: {
          kind: { type: 'string', enum: ['payment', 'interaction'], description: 'payment=单笔交易；interaction=Drop-in/LinkPay 订单' },
          id: { type: 'string', description: 'kind=payment 时为 merchantTransID；kind=interaction 时为 merchantOrderID' }
        },
        required: ['kind', 'id']
      },
      annotations: { readOnlyHint: true }
    }
  },
  {
    group: 'docs',
    write: false,
    tool: {
      name: 'docs_search',
      description: '在 Evonet 官方文档索引（developer.evonetonline.com/llms.txt）里按关键词找页面，返回标题、URL、摘要。索引只含标题与摘要，不含正文；找到页面后用 docs_read 读原文。',
      inputSchema: {
        type: 'object',
        properties: {
          query: { type: 'string', description: '关键词，空格分隔，如 "refund merchantTransID"' },
          limit: { type: 'number', description: '最多返回条数，默认 10，最大 30' }
        },
        required: ['query']
      },
      annotations: { readOnlyHint: true }
    }
  },
  {
    group: 'docs',
    write: false,
    tool: {
      name: 'docs_read',
      description: '读取一页 Evonet 官方文档的 Markdown 原文。只接受 https://developer.evonetonline.com 下的 URL 或路径（如 docs/result-code、reference/post_payment），会自动补 .md；其它域名一律拒绝。超过 60000 字符会截断。',
      inputSchema: {
        type: 'object',
        properties: { url: { type: 'string', description: '文档 URL 或路径片段' } },
        required: ['url']
      },
      annotations: { readOnlyHint: true }
    }
  },
  {
    group: 'reference',
    write: false,
    tool: {
      name: 'list_test_cards',
      description: '列出 Evonet 沙箱测试卡号（Visa/Mastercard/UnionPay/JCB/AmEx/Diners）、3DS OTP（123456）与特殊金额触发规则（39.51→I0051 等）。',
      inputSchema: { type: 'object', properties: {} },
      annotations: { readOnlyHint: true }
    }
  },
  {
    group: 'reference',
    write: false,
    tool: {
      name: 'list_payment_methods',
      description:
        '查询支付方式、Alias（paymentBrand）、币种、最小/最大金额，可按市场筛选。includeActionFlows=true 时同时返回各支付方式对应的 paymentMethod.type 与 action.type 处理流程。数据来自官方文档，实际开通以商户配置为准（B0006/B0007/B0046 表示未开通）。',
      inputSchema: {
        type: 'object',
        properties: {
          market: { type: 'string', description: '市场名，如 Japan / Malaysia / Global；不填返回全部' },
          includeActionFlows: { type: 'boolean', description: '是否附带 action 处理流程' }
        }
      },
      annotations: { readOnlyHint: true }
    }
  },
  {
    group: 'reference',
    write: false,
    tool: {
      name: 'explain_result_code',
      description: '解释 Evonet 结果码/错误码（官方 Result Code 表 200+ 条）：含义、所属分类（M/N/E/S/H/R）与官方处理建议。',
      inputSchema: {
        type: 'object',
        properties: { code: { type: 'string', description: '结果码，如 S0000 / I0051 / B0013 / C0010' } },
        required: ['code']
      },
      annotations: { readOnlyHint: true }
    }
  },
  {
    group: 'reference',
    write: false,
    tool: {
      name: 'get_status_guide',
      description: '返回支付状态机、成功/处理中状态、订单级成功判定、Webhook 规则（eventCode、ACK、重试、出站 IP）与幂等规则。',
      inputSchema: { type: 'object', properties: {} },
      annotations: { readOnlyHint: true }
    }
  },
  {
    group: 'reference',
    write: false,
    tool: {
      name: 'describe_api',
      description: '返回 Evonet API 速查：端点、请求头、三种方案流程、订阅要点。',
      inputSchema: { type: 'object', properties: {} },
      annotations: { readOnlyHint: true }
    }
  }
];

const ACTIVE = DEFS.filter((d) => ENABLED_GROUPS.has(d.group) && !(READ_ONLY && d.write && d.group !== 'config'));
const BY_NAME = new Map(ACTIVE.map((d) => [d.tool.name, d]));

server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: ACTIVE.map((d) => d.tool) }));

// ---------------------------------------------------------------------------
// Handlers
// ---------------------------------------------------------------------------

function guardProdWrite(def: ToolDef, config: EvonetConfig | null) {
  if (def.write && def.group !== 'config' && config?.environment === 'PROD' && !ALLOW_PROD_WRITES) {
    throw new Error(
      '当前为生产环境（PROD），出于安全默认禁止通过 MCP 创建/修改真实交易。确需操作请在启动 MCP 前设置 EVONET_ALLOW_PROD_WRITES=true，并在对话中再次向用户确认。'
    );
  }
}

server.setRequestHandler(CallToolRequestSchema, async (req) => {
  const { name, arguments: rawArgs } = req.params;
  const args: Record<string, any> = rawArgs ?? {};
  const def = BY_NAME.get(name);
  try {
    if (!def) throw new Error(`未知或未启用的工具: ${name}`);
    if (def.needsConfig) guardProdWrite(def, loadConfig());

    switch (name) {
      case 'configure_evonet': {
        const environment: Environment = args.environment === 'PROD' ? 'PROD' : 'UAT';
        const config: EvonetConfig = {
          keyId: String(args.keyId),
          signKey: String(args.signKey),
          environment,
          baseUrl: pickString(args.baseUrl),
          webhook: pickString(args.webhook),
          returnUrl: pickString(args.returnUrl)
        };
        saveConfig(config, args.persist !== false);
        return textResult({
          ok: true,
          config: safeConfigView(config),
          ...(environment === 'PROD' ? { warning: '已切换到生产环境。默认禁止写操作，需 EVONET_ALLOW_PROD_WRITES=true；生产地址与密钥请以 Evonet 客户经理/商户门户下发为准。' } : {})
        });
      }

      case 'get_config': {
        const config = loadConfig();
        return textResult(config ? safeConfigView(config) : { configured: false, message: '尚未配置凭据' });
      }

      case 'clear_config': {
        clearConfig();
        return textResult({ ok: true, message: '已清除本地 Evonet 配置' });
      }

      case 'check_connection': {
        const config = requireConfig();
        const orderID = String(args.merchantOrderID ?? `probe${Date.now()}`).slice(0, 32);
        const resp = await request(config, 'GET', `/interaction/${encodeURIComponent(orderID)}`);
        const code = resp.data?.result?.code;
        let verdict = '无法连接，请检查 baseUrl / 网络';
        if (resp.status > 0) {
          verdict = code === 'C0005'
            ? '连通且鉴权通过（C0005=订单不存在，属正常探测结果）'
            : code === 'S0000'
              ? '连通且鉴权通过'
              : `已连通，但返回 ${code ?? resp.status}：${resp.data?.result?.message ?? '请检查 keyId / signKey / 环境'}`;
        }
        return textResult({ environment: config.environment, baseUrl: resolveBaseUrl(config), verdict, ...fmtResponse(resp) });
      }

      case 'create_payment': {
        const config = requireConfig();
        const merchantTransID = pickString(args.merchantTransID) ?? newMerchantTransID('pay');
        const body: Record<string, any> = {
          merchantTransInfo: { merchantTransID, merchantTransTime: isoNow() },
          transAmount: { currency: String(args.currency), value: String(args.value) },
          paymentMethod: args.paymentMethod
        };
        if (pickString(args.merchantOrderReference)) body.merchantTransInfo.merchantOrderReference = String(args.merchantOrderReference);
        if (args.captureAfterHours !== undefined) body.captureAfterHours = String(args.captureAfterHours);
        if (args.allowAuthentication !== undefined) body.allowAuthentication = Boolean(args.allowAuthentication);
        const retURL = pickString(args.returnURL) ?? config.returnUrl;
        const wh = pickString(args.webhook) ?? config.webhook;
        if (retURL) body.returnURL = retURL;
        if (wh) body.webhook = wh;
        if (args.userInfo) body.userInfo = args.userInfo;
        if (body.allowAuthentication === true && !body.returnURL) {
          throw new Error('allowAuthentication=true 时 returnURL 必填（官方要求），请传 returnURL 或先在 configure_evonet 设置默认 returnUrl。');
        }
        mergeExtra(body, args.extra);
        const resp = await request(config, 'POST', '/payment', body, pickString(args.idempotencyKey) ?? merchantTransID);
        return textResult({ merchantTransID, ...fmtResponse(resp), nextStep: nextStepForPayment(resp) });
      }

      case 'get_payment': {
        const config = requireConfig();
        const resp = await request(config, 'GET', `/payment/${encodeURIComponent(String(args.merchantTransID))}`);
        return textResult(fmtResponse(resp));
      }

      case 'capture_payment': {
        const config = requireConfig();
        const id = String(args.merchantTransID);
        const body: Record<string, any> = {
          merchantTransInfo: newMerchantTransInfo('cap'),
          transAmount: { currency: String(args.currency), value: String(args.value) }
        };
        const wh = pickString(args.webhook) ?? config.webhook;
        if (wh) body.webhook = wh;
        const resp = await request(config, 'POST', `/payment/${encodeURIComponent(id)}/capture`, body, pickString(args.idempotencyKey));
        return textResult({ captureMerchantTransID: body.merchantTransInfo.merchantTransID, ...fmtResponse(resp) });
      }

      case 'refund_payment': {
        const config = requireConfig();
        const id = String(args.merchantTransID);
        const body: Record<string, any> = {
          merchantTransInfo: newMerchantTransInfo('ref'),
          transAmount: { currency: String(args.currency), value: String(args.value) }
        };
        const wh = pickString(args.webhook) ?? config.webhook;
        if (wh) body.webhook = wh;
        const resp = await request(config, 'POST', `/payment/${encodeURIComponent(id)}/refund`, body, pickString(args.idempotencyKey));
        return textResult({ refundMerchantTransID: body.merchantTransInfo.merchantTransID, ...fmtResponse(resp) });
      }

      case 'cancel_payment': {
        const config = requireConfig();
        const id = String(args.merchantTransID);
        const body: Record<string, any> = { merchantTransInfo: newMerchantTransInfo('can') };
        const wh = pickString(args.webhook) ?? config.webhook;
        if (wh) body.webhook = wh;
        const resp = await request(config, 'POST', `/payment/${encodeURIComponent(id)}/cancel`, body, pickString(args.idempotencyKey));
        return textResult({ cancelMerchantTransID: body.merchantTransInfo.merchantTransID, ...fmtResponse(resp) });
      }

      case 'create_interaction': {
        const config = requireConfig();
        const merchantOrderID = (pickString(args.merchantOrderID) ?? `order${Date.now()}${Math.random().toString(36).slice(2, 6)}`).slice(0, 32);
        const merchantOrderInfo: Record<string, any> = { merchantOrderID, merchantOrderTime: isoNow() };
        for (const f of ['isCollectEmail', 'isCollectPhoneNumber', 'isCollectBillingAddress', 'isCollectShippingAddress']) {
          if (args[f] !== undefined) merchantOrderInfo[f] = Boolean(args[f]);
        }
        const body: Record<string, any> = {
          merchantOrderInfo,
          transAmount: { currency: String(args.currency), value: String(args.value) }
        };
        if (args.validTime !== undefined) body.validTime = Number(args.validTime);
        const retURL = pickString(args.returnUrl) ?? config.returnUrl;
        const wh = pickString(args.webhook) ?? config.webhook;
        if (retURL) body.returnUrl = retURL;
        if (wh) body.webhook = wh;
        if (args.userInfo) body.userInfo = args.userInfo;
        if (args.recurringProcessingModel) {
          if (!args.userInfo?.reference) {
            throw new Error('订阅/绑卡场景必须提供 userInfo.reference（商户用户唯一标识），Evonet 用它关联 token。');
          }
          body.paymentMethod = { recurringProcessingModel: String(args.recurringProcessingModel) };
        }
        mergeExtra(body, args.extra);
        const resp = await request(config, 'POST', '/interaction', body, pickString(args.idempotencyKey) ?? merchantOrderID);
        const d = resp.data ?? {};
        const mode = args.mode;
        return textResult({
          merchantOrderID,
          ...fmtResponse(resp),
          nextStep:
            d?.result?.code === 'S0000'
              ? mode === 'linkpay'
                ? `把用户重定向到 linkUrl：${d.linkUrl}`
                : mode === 'dropin'
                  ? `把 sessionID 交给前端 DropInSDK（environment=${config.environment === 'UAT' ? 'UAT' : '对应生产区域，如 HKG_prod'}）：${d.sessionID}`
                  : 'Drop-in 用 sessionID 初始化前端 SDK；LinkPay 重定向到 linkUrl。支付结果以 Webhook 或 get_interaction 为准。'
              : '创建失败，见 result.code / result.message，可用 explain_result_code 查看处理建议。'
        });
      }

      case 'get_interaction': {
        const config = requireConfig();
        const resp = await request(config, 'GET', `/interaction/${encodeURIComponent(String(args.merchantOrderID))}`);
        const d = resp.data ?? {};
        const paid =
          d?.result?.code === 'S0000' && d?.merchantOrderInfo?.status === 'Paid' && d?.transactionInfo?.status === 'captured';
        return textResult({ paid, ...fmtResponse(resp) });
      }

      case 'create_payment_method': {
        const config = requireConfig();
        const merchantTransID = pickString(args.merchantTransID) ?? newMerchantTransID('pm');
        const body: Record<string, any> = {
          merchantTransInfo: { merchantTransID, merchantTransTime: isoNow() },
          transAmount: { currency: String(args.currency) },
          paymentMethod: {
            type: 'e-wallet',
            'e-wallet': { paymentBrand: String(args.paymentBrand) },
            recurringProcessingModel: 'Subscription'
          },
          userInfo: { reference: String(args.userReference) },
          transInitiator: { userCreateIP: String(args.userCreateIP), platform: pickString(args.platform) ?? 'WEB' }
        };
        const retURL = pickString(args.returnURL) ?? config.returnUrl;
        const wh = pickString(args.webhook) ?? config.webhook;
        if (retURL) body.returnURL = retURL;
        if (wh) body.webhook = wh;
        mergeExtra(body, args.extra);
        const resp = await request(config, 'POST', '/paymentMethod', body, pickString(args.idempotencyKey) ?? merchantTransID);
        return textResult({
          merchantTransID,
          ...fmtResponse(resp),
          nextStep: '把用户重定向到 action.redirectData.url 完成钱包授权；授权后用 get_payment_method 或 Webhook 取 token.value，再用 create_payment（type=token）扣款。'
        });
      }

      case 'get_payment_method': {
        const config = requireConfig();
        const resp = await request(config, 'GET', `/paymentMethod?merchantTransID=${encodeURIComponent(String(args.merchantTransID))}`);
        return textResult(fmtResponse(resp));
      }

      case 'diagnose_payment': {
        const config = requireConfig();
        const kind = args.kind === 'interaction' ? 'interaction' : 'payment';
        const id = String(args.id ?? '').trim();
        if (!id) throw new Error('请提供 id');
        const resp = await request(config, 'GET', `/${kind}/${encodeURIComponent(id)}`);
        return textResult({ kind, id, environment: config.environment, ...diagnose(kind, resp.status, resp.data) });
      }

      case 'docs_search': {
        const limit = Math.min(Math.max(Number(args.limit) || 10, 1), 30);
        const results = await searchDocs(String(args.query ?? ''), limit);
        return textResult(results.length ? { count: results.length, results } : { count: 0, results: [], hint: '索引只含标题与摘要；换个关键词，或直接用 docs_read 读相关页面。' });
      }

      case 'docs_read':
        return textResult(await readDoc(String(args.url ?? '')));

      case 'list_test_cards':
        return textResult(TEST_CARDS);

      case 'list_payment_methods': {
        const flows = args.includeActionFlows ? { actionFlows: ACTION_FLOWS } : {};
        if (args.market) {
          const key = Object.keys(PAYMENT_METHODS).find((k) => k.toLowerCase() === String(args.market).toLowerCase());
          if (!key) return textResult({ error: '未找到该市场', available: Object.keys(PAYMENT_METHODS) }, true);
          const words = key.toLowerCase().split(' ').filter((w) => w.length > 3 && w !== 'sar');
          const regionFlows = ACTION_FLOWS.filter((f) => words.some((w) => f.region.toLowerCase().includes(w)));
          return textResult({ market: key, methods: PAYMENT_METHODS[key], ...(args.includeActionFlows ? { actionFlows: regionFlows } : {}) });
        }
        return textResult({ markets: PAYMENT_METHODS, ...flows });
      }

      case 'explain_result_code': {
        const code = String(args.code).trim().toUpperCase();
        const info = RESULT_CODES[code];
        if (info) {
          return textResult({
            code,
            message: info.message,
            section: info.section,
            advice: info.advice || (code === 'S0000' ? '成功码。继续判断 payment.status / merchantOrderInfo.status。' : '见官方 Result Code 文档。'),
            categories: RESULT_CODE_CATEGORIES
          });
        }
        return textResult({
          code,
          message: '未在官方结果码表中找到该码',
          hint: '确认拼写；失败时 result.category 为 M/N/E/S/H/R 之一，见 categories。完整表：https://developer.evonetonline.com/docs/result-code',
          categories: RESULT_CODE_CATEGORIES
        });
      }

      case 'get_status_guide':
        return textResult(STATUS_GUIDE);

      case 'describe_api':
        return textResult({
          server: 'evonet-developer-mcp-server',
          version: SERVER_VERSION,
          environments: { UAT: 'https://sandbox.evonetonline.com', PROD: 'https://api.evonetonline.com（以客户经理下发为准）' },
          requiredHeaders: ['Authorization: <SignKey>', 'KeyID: <KeyID>', 'DateTime: <ISO8601，如 2026-12-16T19:06:00+08:00>', 'SignType: Key-based', 'Content-Type: application/json', 'Idempotency-Key（写操作建议，≤64）', 'MsgID（可选，≤32，原样回显）'],
          endpoints: {
            payment: 'POST /payment',
            getPayment: 'GET /payment/{merchantTransID}',
            capture: 'POST /payment/{merchantTransID}/capture',
            refund: 'POST /payment/{merchantTransID}/refund',
            cancel: 'POST /payment/{merchantTransID}/cancel',
            interaction: 'POST /interaction（同时返回 sessionID 与 linkUrl）',
            getInteraction: 'GET /interaction/{merchantOrderID}',
            paymentMethod: 'POST /paymentMethod（钱包订阅申请 Token，不扣款）',
            getPaymentMethod: 'GET /paymentMethod?merchantTransID='
          },
          solutions: {
            DirectAPI: 'POST /payment 全流程自建 UI，商户承担 PCI-DSS（SAQ-D）',
            DropIn: 'POST /interaction 取 sessionID → 前端 DropInSDK（cil-dropin-components）渲染 → 四个回调 + Webhook；以 Webhook/GET /interaction 为准',
            LinkPay: 'POST /interaction 取 linkUrl → 跳转托管收银台 → Webhook / returnUrl / GET /interaction'
          },
          subscriptions:
            '卡：首次（Direct API 的 POST /payment 或 Drop-in/LinkPay 的 POST /interaction）带 userInfo.reference + paymentMethod.recurringProcessingModel 生成 token；后续 MIT 用 POST /payment，paymentMethod.type=token + token.value。钱包：POST /paymentMethod 取 Token，用户授权后同样用 POST /payment 扣款。Apple Pay / Google Pay 订阅只支持 Drop-in/LinkPay。',
          docs: 'https://developer.evonetonline.com'
        });

      default:
        throw new Error(`未实现的工具: ${name}`);
    }
  } catch (err: any) {
    return textResult({ error: true, message: err?.message ?? String(err) }, true);
  }
});

function nextStepForPayment(resp: ApiResponse): string {
  const d = resp.data;
  if (!d || typeof d !== 'object') return '无响应体，检查网络/baseUrl。';
  const code: string | undefined = d.result?.code;
  if (code !== 'S0000') return '调用失败：见 result.code / result.message，可用 explain_result_code 获取处理建议。';
  const status: string | undefined = d.payment?.status;
  const action: string | undefined = d.action?.type;
  if (action) {
    const url = d.action?.threeDSData?.url ?? d.action?.redirectData?.url;
    return `需要用户操作（action.type=${action}）${url ? `：打开 ${url}` : ''}。完成后以 Webhook 或 get_payment 的最终状态为准。`;
  }
  if (status === 'authorized') return '已授权。若未设置 captureAfterHours，需调用 capture_payment 请款。';
  if (status === 'captured') return '支付成功（captured）。';
  if (status === 'declined') return `交易失败：${d.payment?.failureCode ?? ''} ${d.payment?.failureReason ?? ''}`.trim();
  return `当前状态 ${status ?? '未知'}，等待 Webhook 或用 get_payment 查询最终状态。`;
}

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  // MCP 使用 stdout 通信，诊断信息只写 stderr
  console.error(
    `evonet-developer-mcp-server v${SERVER_VERSION} started; groups=${[...ENABLED_GROUPS].join(',')}; tools=${ACTIVE.length}${READ_ONLY ? '; read-only' : ''}`
  );
}

main().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
