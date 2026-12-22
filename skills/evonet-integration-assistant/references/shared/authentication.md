# Authentication and Request Conventions

> Source: official Direct API / Drop-in / LinkPay integration steps and API Explorer. **All endpoints** use KeyID + Key-based authentication, with **no extra signing or encryption/decryption**.

## Environments

| Environment | Base URL | Notes |
|---|---|---|
| Sandbox (UAT) | `https://sandbox.evonetonline.com` | The account manager provides the test account and the Test Merchant Services Portal |
| Production | `https://api.evonetonline.com` | From the official Migration Guide; **use the endpoint in the production key file exported from the merchant portal as the source of truth** |

Production keys are exported from the Evonet merchant portal (hub.evonetonline.com): Getting Started → Exporting Your Production API Credentials. Do not pass the key file through plaintext email or public repositories.

## Request headers

| Header | Required | Value |
|---|---|---|
| `Authorization` | Yes | SignKey (one each for sandbox and production) |
| `KeyID` | Yes | KeyID, ≤36 characters |
| `DateTime` | Yes | ISO 8601 with time zone, e.g. `2026-12-16T19:06:00+08:00` |
| `SignType` | Yes | Fixed `Key-based` |
| `Content-Type` | Yes | `application/json` |
| `Idempotency-Key` | Strongly recommended for write operations | ≤64 characters, UUID recommended |
| `MsgID` | No | ≤32 characters, not validated by Evonet, echoed back as is, used for tracing |

## Idempotency (Idempotency-Key)

- The scope is the Store ID, and the key is kept for at least 24 hours.
- After a timeout, retry **with the same key and the same request body**, and Evonet returns the first result without charging again.
- A different key or a different request body is a new request.
- A duplicate `merchantTransID` (≤32, unique within a Store) returns `C0010`/`C0009`. It is an independent mechanism from Idempotency-Key: the former identifies the business transaction, the latter makes retries safe.

## General response rules

- HTTP-level success does not mean business success: check `result.code`. Only `S0000` means the API call succeeded.
- When the code is not `S0000`, `result.category` gives the M/N/E/S/H/R category, see `result-codes.md`.
- Field length is counted in **UTF-8 bytes** (Chinese/Japanese/Korean characters take 3~4 bytes), and exceeding it reports `Field xxx invalid format`.
- The amount `transAmount.value` is a **string in major units** (`"12.34"`, JPY `"100"`).

## Credential security (red lines)

- SignKey / KeyID are read only on the server side from environment variables or a secret management service, and are **never** written into the frontend, repositories, logs, or conversations.
- Sample code always uses the placeholders `<KEY_ID>` / `<SIGN_KEY>`;
- Mask `Authorization` in logs; never print the full SignKey.
- Sandbox and production keys, base URL, and the Drop-in SDK `environment` must be configured separately.
