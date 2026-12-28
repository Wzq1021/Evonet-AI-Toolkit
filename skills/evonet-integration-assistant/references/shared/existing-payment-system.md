# Integrating with an existing payment system

Use this reference whenever the project already has orders, payments, a provider/channel abstraction, or another payment method. The aim is to add Evonet **inside the existing architecture**, not to create a parallel checkout or order system.

## Mandatory discovery before design

When source code is available, inspect and record:

1. The payment provider/channel interface and existing provider implementations.
2. The business-order, payment-attempt and refund data models, including how a single order supports retries or a changed payment method.
3. The internal payment state machine, which states are terminal, and which state permits fulfilment.
4. The callback/Webhook ingress, authentication and trusted-proxy rules.
5. Idempotency, timeout, retry, reconciliation and compensation jobs.
6. Configuration, credential routing, Store/merchant routing, observability and the existing test framework.

When source code is not available, ask these as one compact question set. Do not infer an interface or state machine from a framework name alone.

## Integration boundary

- Implement Evonet as a provider/channel adapter using the existing client, configuration, logging, job and test conventions where they exist.
- Do not create an independent order table, webhook endpoint, logger, configuration mechanism or test application merely because the generic examples contain one.
- Create new shared abstractions only when the project lacks the capability and explain the smallest required addition in the plan.
- Keep each payment attempt separate from the business order. Persist the local attempt ID, provider/Store, Evonet `merchantOrderID` when used, original and operation `merchantTransID`, `evoTransID` when returned, idempotency key, request fingerprint, raw-provider status, mapped local status and timestamps.
- If an Evonet ID cannot fit an existing identifier column, add an explicit mapping; never truncate or transform IDs without a collision-safe, persisted strategy.

## Required design artifacts

The plan and implementation review must include:

1. A mapping from Evonet states/events to local states, whether each state is terminal, whether fulfilment is allowed, and the next action. `authorized` is not a captured payment; `Paid` alone is not sufficient for an order flow.
2. A money-conversion rule between the local representation and Evonet's major-unit decimal string. Use the existing money library or exact integer/decimal arithmetic, never binary floating point. Cover each enabled currency's exponent in tests.
3. A timeout and cross-provider policy. For an unknown, pending or in-progress Evonet result, query Evonet and wait for the final state or a documented manual-resolution policy **before** attempting another provider. Do not automatically fail over to a second charge while the first result is unresolved.
4. A late-payment policy for local expiry versus Evonet `validTime`: define whether to fulfil, refund/compensate or route to manual review. Do not decide this silently.
5. A Store/merchant routing rule if multiple credentials or Stores exist. Idempotency, identifiers and credentials must be scoped consistently.

## Concise path for mature systems

Keep the plan gate, but use a concise adapter decision record instead of generating duplicate standalone artifacts. It must identify the reused interface, touched files, mapping and risk decisions, test cases, and items that need merchant confirmation.
