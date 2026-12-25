#!/usr/bin/env node
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema, Tool, TextContent } from '@modelcontextprotocol/sdk/types.js';
import { loadConfig, safeConfigView, resolveBaseUrl, EvonetConfig } from './config';
import { request, isoNow, newMerchantTransInfo, newMerchantTransID, ApiResponse } from './client';
import { searchDocs, readDoc } from './docs';
import { diagnose } from './diagnose';
import { TEST_CARDS, PAYMENT_METHODS, ACTION_FLOWS, RESULT_CODES, RESULT_CODE_CATEGORIES, STATUS_GUIDE } from './data';

const SERVER_VERSION = '1.2.0';

// ---------------------------------------------------------------------------
// Tool groups and access control (enable only the tools you need)
//   EVONET_TOOLS=config,reference,payments   or   --tools=reference,payments
//   EVONET_READ_ONLY=true                    disables all tools that create/modify transactions
//   EVONET_ALLOW_PROD_WRITES=true            write tools are allowed in production only with this set (denied by default)
//   EVONET_DEBUG_LOG=/path/evonet_debug.log  appends every outbound call (masked) to this file to help troubleshooting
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
    console.error(`Unknown tool group: ${bad.join(', ')}; valid: ${ALL_GROUPS.join(', ')}, all`);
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
  /** Creates or changes transaction/configuration state */
  write: boolean;
  /** Requires configured credentials */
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
      'Evonet credentials are not configured. Set EVONET_KEY_ID and EVONET_SIGN_KEY in the env of your MCP configuration (do not paste keys into the conversation), then restart the MCP server. For a sandbox account, contact your Evonet account manager (contact@evonetglobal.com).'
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
    // Whether the API call succeeded is determined by result.code (S0000), not by the HTTP status
    resultCode: code,
    success: code === 'S0000',
    ...data
  };
}

/** Shallow-merges the advanced fields in extra into the request body; core fields that are already built must not be overwritten */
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
  description: 'Advanced fields, shallow-merged into the request body (core fields already set are not overwritten), e.g. transInitiator, tradeInfo, authentication, metadata, allowAvsCheck. See the official API Explorer for field definitions.'
};

const DEFS: ToolDef[] = [
  {
    group: 'config',
    write: false,
    tool: {
      name: 'get_config',
      description: 'Shows the current Evonet configuration (signKey is masked; the full key is never returned).',
      inputSchema: { type: 'object', properties: {} },
      annotations: { readOnlyHint: true }
    }
  },
  {
    group: 'config',
    write: false,
    needsConfig: true,
    tool: {
      name: 'check_connection',
      description:
        'Calls GET /interaction/{merchantOrderID} once with the current configuration (read-only, creates no transaction) to verify the network and credentials. Returns connected=true with a plain summary when the network and credentials work (an expected "order not found" such as C0005 or B0024 counts as success); returns connected=false with the fix when the server is unreachable or rejects the credentials (e.g. V0010).',
      inputSchema: {
        type: 'object',
        properties: { merchantOrderID: { type: 'string', description: 'Order ID used for the probe; any value will do' } }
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
        'Creates a Direct API payment (POST /payment). Supports card / e-wallet / token and others. Returns result.code, payment.status and action (3DS / redirect / QR code). Success check: result.code=S0000 and payment.status is authorized/captured/verified/identified; verify_pending/auth_pending mean the payment is in progress, so guide the user according to action and wait for the webhook or poll. Note: card numbers are sensitive data, so use sandbox test cards only; in production the merchant must hold PCI-DSS (SAQ-D) compliance.',
      inputSchema: {
        type: 'object',
        properties: {
          currency: { type: 'string', description: 'Currency, ISO-4217, e.g. HKD / JPY / MYR' },
          value: { type: 'string', description: 'Amount as a string (major unit), e.g. "100" or "12.34"' },
          paymentMethod: {
            type: 'object',
            description:
              'Payment method object. Card: {"type":"card","card":{"cardInfo":{"cardNumber":"4895330111111119","expiryDate":"1231","holderName":"Test User"}}}; wallet: {"type":"e-wallet","e-wallet":{"paymentBrand":"Merpay"}}; subsequent subscription charge: {"type":"token","token":{"value":"pmt_xxx"},"recurringProcessingModel":"Subscription"}'
          },
          captureAfterHours: { type: 'string', description: 'Hours to delay capture; "0" means capture immediately; if omitted, you must call capture_payment manually' },
          allowAuthentication: { type: 'boolean', description: 'Whether to enable 3DS (true recommended); returnURL is required when true' },
          returnURL: { type: 'string', description: 'Redirect URL after payment/3DS completes' },
          webhook: { type: 'string', description: 'Asynchronous notification (webhook) URL' },
          userInfo: { type: 'object', description: 'User information; the first payment of a subscription/saved-card requires {"reference":"user_001"}' },
          merchantOrderReference: { type: 'string', description: 'Merchant order reference (not validated by Evonet)' },
          merchantTransID: { type: 'string', description: 'Merchant transaction ID (at most 32 characters, unique within the Store); generated automatically if omitted' },
          idempotencyKey: { type: 'string', description: 'Idempotency key (at most 64 characters); generated automatically if omitted. When retrying after a timeout, reuse the same key' },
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
        'Queries the status of a single payment/refund/capture/cancel transaction (GET /payment/{merchantTransID}). The returned status is not necessarily final; check payment.status to decide. Use it as a fallback when the webhook has not arrived.',
      inputSchema: {
        type: 'object',
        properties: { merchantTransID: { type: 'string', description: 'Merchant transaction ID' } },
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
      description: 'Captures an authorized transaction (POST /payment/{merchantTransID}/capture). The capture amount cannot exceed the authorized amount; card transactions without captureAfterHours must be captured manually, otherwise the funds will not be settled.',
      inputSchema: {
        type: 'object',
        properties: {
          merchantTransID: { type: 'string', description: 'Merchant transaction ID of the original payment (path parameter)' },
          currency: { type: 'string', description: 'Capture currency' },
          value: { type: 'string', description: 'Capture amount as a string' },
          webhook: { type: 'string', description: 'Asynchronous notification (webhook) URL (optional)' },
          idempotencyKey: { type: 'string', description: 'Idempotency key (optional)' }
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
      description: 'Creates a full or partial refund for a captured transaction (POST /payment/{merchantTransID}/refund). Cumulative refunds cannot exceed the captured amount (B0013) and are subject to the refund time limit (B0018).',
      inputSchema: {
        type: 'object',
        properties: {
          merchantTransID: { type: 'string', description: 'Merchant transaction ID of the original payment (path parameter). For Drop-in/LinkPay orders, use transactionInfo.merchantTransInfo.merchantTransID' },
          currency: { type: 'string', description: 'Refund currency' },
          value: { type: 'string', description: 'Refund amount as a string' },
          webhook: { type: 'string', description: 'Asynchronous notification (webhook) URL (optional)' },
          idempotencyKey: { type: 'string', description: 'Idempotency key (optional)' }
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
      description: 'Cancels an authorized or pending transaction that has not been captured (POST /payment/{merchantTransID}/cancel). Use a refund for transactions that are already captured.',
      inputSchema: {
        type: 'object',
        properties: {
          merchantTransID: { type: 'string', description: 'Merchant transaction ID of the original payment (path parameter)' },
          webhook: { type: 'string', description: 'Asynchronous notification (webhook) URL (optional)' },
          idempotencyKey: { type: 'string', description: 'Idempotency key (optional)' }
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
        'Creates a Drop-in / LinkPay order (POST /interaction). The same API returns both sessionID (for the frontend Drop-in SDK) and linkUrl (the LinkPay hosted checkout link); use whichever fits the chosen integration. Subscription/card binding: pass userInfo.reference and recurringProcessingModel.',
      inputSchema: {
        type: 'object',
        properties: {
          mode: { type: 'string', enum: ['dropin', 'linkpay'], description: 'Only used to give a next-step hint in the response (dropin -> use sessionID; linkpay -> redirect to linkUrl); does not affect the request body' },
          merchantOrderID: { type: 'string', description: 'Merchant order ID (at most 32 characters, alphanumeric; unique per order); generated automatically if omitted' },
          currency: { type: 'string', description: 'Currency' },
          value: { type: 'string', description: 'Amount as a string' },
          validTime: { type: 'number', description: 'Order validity in minutes, 5 to 43200, default 60' },
          returnUrl: { type: 'string', description: 'Redirect URL after successful payment; Evonet appends merchantOrderID and result=success' },
          webhook: { type: 'string', description: 'Asynchronous notification (webhook) URL' },
          userInfo: { type: 'object', description: 'User information, e.g. {"reference":"user_001","email":"a@b.com"}. The official OpenAPI marks userInfo and its reference and email as required (the official integration examples do not always include them); add them if you get V0001' },
          recurringProcessingModel: { type: 'string', enum: ['Subscription', 'Unscheduled'], description: 'Subscription / Unscheduled (merchant-initiated on-demand charge); userInfo.reference must also be provided. The official POST /interaction enum has no COF (COF exists only in POST /payment)' },
          isCollectEmail: { type: 'boolean', description: 'Whether the frontend collects the email' },
          isCollectPhoneNumber: { type: 'boolean', description: 'Whether the frontend collects the name and phone number' },
          isCollectBillingAddress: { type: 'boolean', description: 'Whether the frontend collects the billing address' },
          isCollectShippingAddress: { type: 'boolean', description: 'Whether the frontend collects the shipping address' },
          idempotencyKey: { type: 'string', description: 'Idempotency key (optional; defaults to merchantOrderID)' },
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
        'Queries the overall result of a Drop-in / LinkPay order (GET /interaction/{merchantOrderID}). Success requires all three: result.code=S0000, merchantOrderInfo.status=Paid, transactionInfo.status=captured. In subscription scenarios, paymentMethod.token.value can be taken from the response.',
      inputSchema: {
        type: 'object',
        properties: { merchantOrderID: { type: 'string', description: 'Merchant order ID' } },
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
        'Requests a token for an e-wallet subscription (POST /paymentMethod). It only binds the authorization and does not charge; it returns action.redirectData.url for the user to authorize on the wallet side. After authorization, get token.value from the webhook or get_payment_method, then use create_payment (paymentMethod.type=token) for the first and all subsequent charges. Supports GCash/Maya, DANA, TrueMoney, Rabbit LINE Pay, TNG/Boost, Kakao Pay/Naver Pay, GrabPay, AlipayHK, Alipay.',
      inputSchema: {
        type: 'object',
        properties: {
          currency: { type: 'string', description: 'Currency (transAmount.currency; this API does not use value)' },
          paymentBrand: { type: 'string', description: 'Wallet alias, e.g. TrueMoney_Wallet / GCash / DANA' },
          userReference: { type: 'string', description: 'Unique merchant user identifier (userInfo.reference)' },
          userCreateIP: { type: 'string', description: 'User terminal IP (transInitiator.userCreateIP)' },
          platform: { type: 'string', description: 'Terminal type transInitiator.platform, default WEB; options include WAP/APP/MINI/INWALLET' },
          returnURL: { type: 'string', description: 'Redirect URL after authorization completes' },
          webhook: { type: 'string', description: 'Asynchronous notification (webhook) URL' },
          merchantTransID: { type: 'string', description: 'Merchant transaction ID; generated automatically if omitted' },
          idempotencyKey: { type: 'string', description: 'Idempotency key (optional)' },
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
      description: 'Queries the result of a wallet subscription token request (GET /paymentMethod?merchantTransID=...); read paymentMethod.token.value and the status (e.g. tokenized_pending means waiting for the user to authorize).',
      inputSchema: {
        type: 'object',
        properties: { merchantTransID: { type: 'string', description: 'Merchant transaction ID used in create_payment_method' } },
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
        'Troubleshooting: queries and interprets the current status of a transaction or order. kind=payment queries GET /payment/{id} (the Direct API merchantTransID); kind=interaction queries GET /interaction/{id} (the Drop-in/LinkPay merchantOrderID). Returns a verdict (success/processing/action_required/failed/unknown), the supporting findings and the suggested next steps. Read-only; changes no state.',
      inputSchema: {
        type: 'object',
        properties: {
          kind: { type: 'string', enum: ['payment', 'interaction'], description: 'payment = single transaction; interaction = Drop-in/LinkPay order' },
          id: { type: 'string', description: 'merchantTransID when kind=payment; merchantOrderID when kind=interaction' }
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
      description: 'Searches the Evonet official documentation index (developer.evonetonline.com/llms.txt) by keyword and returns titles, URLs and summaries. The index contains only titles and summaries, not the page body; after finding a page, use docs_read to read the original text.',
      inputSchema: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Keywords separated by spaces, e.g. "refund merchantTransID"' },
          limit: { type: 'number', description: 'Maximum number of results, default 10, maximum 30' }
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
      description: 'Reads the original Markdown of one Evonet official documentation page. Only URLs or paths under https://developer.evonetonline.com are accepted (e.g. docs/result-code, reference/post_payment); .md is appended automatically; all other domains are rejected. Content over 60000 characters is truncated.',
      inputSchema: {
        type: 'object',
        properties: { url: { type: 'string', description: 'Documentation URL or path fragment' } },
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
      description: 'Lists Evonet sandbox test card numbers (Visa/Mastercard/UnionPay/JCB/AmEx/Diners), the 3DS OTP (123456) and the special-amount trigger rules (39.51 -> I0051, etc.).',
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
        'Looks up payment methods, aliases (paymentBrand), currencies and minimum/maximum amounts; can be filtered by market. With includeActionFlows=true it also returns the paymentMethod.type and action.type handling flow for each payment method. The data comes from the official documentation; what is actually enabled depends on the merchant configuration (B0006/B0007/B0046 mean not enabled).',
      inputSchema: {
        type: 'object',
        properties: {
          market: { type: 'string', description: 'Market name, e.g. Japan / Malaysia / Global; all markets are returned if omitted' },
          includeActionFlows: { type: 'boolean', description: 'Whether to include the action handling flows' }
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
      description: 'Explains an Evonet result code / error code (200+ entries in the official Result Code table): its meaning, its category (M/N/E/S/H/R) and the official handling advice.',
      inputSchema: {
        type: 'object',
        properties: { code: { type: 'string', description: 'Result code, e.g. S0000 / I0051 / B0013 / C0010' } },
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
      description: 'Returns the payment state machine, success/processing states, the order-level success check, webhook rules (eventCode, ACK, retries, outbound IPs) and idempotency rules.',
      inputSchema: { type: 'object', properties: {} },
      annotations: { readOnlyHint: true }
    }
  },
  {
    group: 'reference',
    write: false,
    tool: {
      name: 'describe_api',
      description: 'Returns an Evonet API quick reference: endpoints, request headers, the three integration flows and subscription essentials.',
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
      'The current environment is production (PROD). For safety, creating/modifying real transactions through MCP is blocked by default. If the operation is really needed, set EVONET_ALLOW_PROD_WRITES=true before starting the MCP server and confirm with the user again in the conversation.'
    );
  }
}

server.setRequestHandler(CallToolRequestSchema, async (req) => {
  const { name, arguments: rawArgs } = req.params;
  const args: Record<string, any> = rawArgs ?? {};
  const def = BY_NAME.get(name);
  try {
    if (!def) throw new Error(`Unknown or disabled tool: ${name}`);
    if (def.needsConfig) guardProdWrite(def, loadConfig());

    switch (name) {
      case 'get_config': {
        const config = loadConfig();
        return textResult(config ? safeConfigView(config) : { configured: false, message: 'Credentials are not configured. Set EVONET_KEY_ID and EVONET_SIGN_KEY (optionally EVONET_ENV, EVONET_BASE_URL, EVONET_WEBHOOK_URL, EVONET_RETURN_URL) in the env of your MCP configuration, then restart the MCP server.' });
      }

      case 'check_connection': {
        const config = requireConfig();
        const orderID = String(args.merchantOrderID ?? `probe${Date.now()}`).slice(0, 32);
        const resp = await request(config, 'GET', `/interaction/${encodeURIComponent(orderID)}`);
        const code = resp.data?.result?.code;
        // A probe for a non-existent order is *expected* to return "not found": that proves the network
        // path and the credentials both work. Report a plain pass/fail instead of a raw error code.
        const NOT_FOUND = new Set(['C0005', 'B0024']);
        const AUTH_FAIL = new Set(['V0010', 'V0004']);
        let connected = false;
        let summary: string;
        if (resp.status <= 0) {
          summary = 'FAILED: could not reach the Evonet server. Check baseUrl / EVONET_ENV and the network.';
        } else if (resp.status === 401 || resp.status === 403 || (code && AUTH_FAIL.has(code))) {
          summary = `FAILED: the server rejected the credentials (${code ?? 'HTTP ' + resp.status}). Check EVONET_KEY_ID, EVONET_SIGN_KEY and that EVONET_ENV matches the key's environment.`;
        } else if (code === 'S0000' || (code && NOT_FOUND.has(code))) {
          connected = true;
          summary = code === 'S0000'
            ? 'SUCCESS: connected to Evonet and the credentials were accepted.'
            : `SUCCESS: connected to Evonet and the credentials were accepted. The probe asked for an order that does not exist, so "${code}: not found" is the expected answer and is not an error.`;
        } else {
          summary = `INCONCLUSIVE: the server answered with ${code ?? 'HTTP ' + resp.status}${resp.data?.result?.message ? ' (' + resp.data.result.message + ')' : ''}. This is not a known pass or auth-failure code; check the credentials and environment.`;
        }
        return textResult({ connected, summary, environment: config.environment, baseUrl: resolveBaseUrl(config), probe: { httpStatus: resp.status, resultCode: code, message: resp.data?.result?.message }, tellTheUser: connected ? 'Say plainly that the Evonet connection works and credentials are valid; do not present the not-found code as an error.' : 'Say plainly that the connection check failed and give the fix from summary.' });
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
          throw new Error('returnURL is required when allowAuthentication=true (official requirement); pass returnURL, or set EVONET_RETURN_URL in the env of the MCP configuration.');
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
            throw new Error('userInfo.reference (unique merchant user identifier) is required for subscription/saved-card scenarios; Evonet uses it to associate the token.');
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
                ? `Redirect the user to linkUrl: ${d.linkUrl}`
                : mode === 'dropin'
                  ? `Pass the sessionID to the frontend DropInSDK (environment=${config.environment === 'UAT' ? 'UAT' : 'the matching production region, e.g. HKG_prod'}): ${d.sessionID}`
                  : 'For Drop-in, initialize the frontend SDK with sessionID; for LinkPay, redirect to linkUrl. The payment result is determined by the webhook or get_interaction.'
              : 'Creation failed; see result.code / result.message, and use explain_result_code for handling advice.'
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
          nextStep: 'Redirect the user to action.redirectData.url to complete the wallet authorization; after authorization, get token.value via get_payment_method or the webhook, then charge with create_payment (type=token).'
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
        if (!id) throw new Error('Please provide id');
        const resp = await request(config, 'GET', `/${kind}/${encodeURIComponent(id)}`);
        return textResult({ kind, id, environment: config.environment, ...diagnose(kind, resp.status, resp.data) });
      }

      case 'docs_search': {
        const limit = Math.min(Math.max(Number(args.limit) || 10, 1), 30);
        const results = await searchDocs(String(args.query ?? ''), limit);
        return textResult(results.length ? { count: results.length, results } : { count: 0, results: [], hint: 'The index contains only titles and summaries; try another keyword, or use docs_read to read the relevant page directly.' });
      }

      case 'docs_read':
        return textResult(await readDoc(String(args.url ?? '')));

      case 'list_test_cards':
        return textResult(TEST_CARDS);

      case 'list_payment_methods': {
        const flows = args.includeActionFlows ? { actionFlows: ACTION_FLOWS } : {};
        if (args.market) {
          const key = Object.keys(PAYMENT_METHODS).find((k) => k.toLowerCase() === String(args.market).toLowerCase());
          if (!key) return textResult({ error: 'Market not found', available: Object.keys(PAYMENT_METHODS) }, true);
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
            advice: info.advice || (code === 'S0000' ? 'Success code. Continue by checking payment.status / merchantOrderInfo.status.' : 'See the official Result Code documentation.'),
            categories: RESULT_CODE_CATEGORIES
          });
        }
        return textResult({
          code,
          message: 'This code was not found in the official result code table',
          hint: 'Check the spelling; on failure result.category is one of M/N/E/S/H/R, see categories. Full table: https://developer.evonetonline.com/docs/result-code',
          categories: RESULT_CODE_CATEGORIES
        });
      }

      case 'get_status_guide':
        return textResult(STATUS_GUIDE);

      case 'describe_api':
        return textResult({
          server: 'evonet-developer-mcp-server',
          version: SERVER_VERSION,
          environments: { UAT: 'https://sandbox.evonetonline.com', PROD: 'https://api.evonetonline.com (the one provided by your account manager takes precedence)' },
          requiredHeaders: ['Authorization: <SignKey>', 'KeyID: <KeyID>', 'DateTime: <ISO8601, e.g. 2026-12-16T19:06:00+08:00>', 'SignType: Key-based', 'Content-Type: application/json', 'Idempotency-Key (recommended for write operations, at most 64 characters)', 'MsgID (optional, at most 32 characters, echoed back unchanged)'],
          endpoints: {
            payment: 'POST /payment',
            getPayment: 'GET /payment/{merchantTransID}',
            capture: 'POST /payment/{merchantTransID}/capture',
            refund: 'POST /payment/{merchantTransID}/refund',
            cancel: 'POST /payment/{merchantTransID}/cancel',
            interaction: 'POST /interaction (returns both sessionID and linkUrl)',
            getInteraction: 'GET /interaction/{merchantOrderID}',
            paymentMethod: 'POST /paymentMethod (requests a wallet subscription token; does not charge)',
            getPaymentMethod: 'GET /paymentMethod?merchantTransID='
          },
          solutions: {
            DirectAPI: 'POST /payment with a fully self-built UI; the merchant bears PCI-DSS (SAQ-D) responsibility',
            DropIn: 'POST /interaction to get sessionID -> render with the frontend DropInSDK (cil-dropin-components) -> four callbacks + webhook; the webhook/GET /interaction is authoritative',
            LinkPay: 'POST /interaction to get linkUrl -> redirect to the hosted checkout -> webhook / returnUrl / GET /interaction'
          },
          subscriptions:
            'Card: the first payment (POST /payment for Direct API, or POST /interaction for Drop-in/LinkPay) carries userInfo.reference + paymentMethod.recurringProcessingModel to generate the token; subsequent MIT charges use POST /payment with paymentMethod.type=token + token.value. Wallet: get the token via POST /paymentMethod; after the user authorizes, charge with POST /payment in the same way. Apple Pay / Google Pay subscriptions are supported only with Drop-in/LinkPay.',
          docs: 'https://developer.evonetonline.com'
        });

      default:
        throw new Error(`Tool not implemented: ${name}`);
    }
  } catch (err: any) {
    return textResult({ error: true, message: err?.message ?? String(err) }, true);
  }
});

function nextStepForPayment(resp: ApiResponse): string {
  const d = resp.data;
  if (!d || typeof d !== 'object') return 'No response body; check the network/baseUrl.';
  const code: string | undefined = d.result?.code;
  if (code !== 'S0000') return 'Call failed; see result.code / result.message, and use explain_result_code for handling advice.';
  const status: string | undefined = d.payment?.status;
  const action: string | undefined = d.action?.type;
  if (action) {
    const url = d.action?.threeDSData?.url ?? d.action?.redirectData?.url;
    return `User action required (action.type=${action})${url ? `: open ${url}` : ''}. After completion, rely on the final status from the webhook or get_payment.`;
  }
  if (status === 'authorized') return 'Authorized. If captureAfterHours was not set, call capture_payment to capture.';
  if (status === 'captured') return 'Payment succeeded (captured).';
  if (status === 'declined') return `Transaction failed: ${d.payment?.failureCode ?? ''} ${d.payment?.failureReason ?? ''}`.trim();
  return `Current status: ${status ?? 'unknown'}; wait for the webhook or use get_payment to query the final status.`;
}

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  // MCP communicates over stdout, so diagnostic output goes to stderr only
  console.error(
    `evonet-developer-mcp-server v${SERVER_VERSION} started; groups=${[...ENABLED_GROUPS].join(',')}; tools=${ACTIVE.length}${READ_ONLY ? '; read-only' : ''}`
  );
}

main().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
