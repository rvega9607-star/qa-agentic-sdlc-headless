# Deployment contract

Use this guide after the [local demo and GitHub App setup](../README.md). You will need an open story issue, its numeric reviewer IDs, a protected QA host, private storage and a signing service. For a concrete agent input and handoff, work through the [case designer example](reuse-agents.md).

The controller owns the issue conversation. The project host owns the authoritative draft store, execution identity, worker transport, approval service and release evidence. GitHub comments request work. They never become a cryptographic signature.

## Supply trusted host options

Set `projectModule` to the absolute installed path of `deploy/project.mjs` or implement its `openProject(config)` interface. For the file adapter, `hostModule` exports an async `openHeadlessHost()` returning:

| Member | Responsibility |
| --- | --- |
| `options` | The existing core's SupervisedHostOptions for one enrolled project. Its broker and independent evidence journal use persistent private storage. |
| `withDraftLock(issue, work)` | Run and await work under the same per-story lock used by draft writers and finding publishers. This is separate from the core's target execution lock. |
| `close()` | Close host resources on shutdown. |
| `teamReady(context, teamApproval)` | Required for team operation. Consult the protected voting service for the exact payload digest. The broker independently verifies every vote. |
| `reportError(operation, error)` | Optional private diagnostics. Avoid secrets in service logs. |
| `recoveredRoute(issue, receipt)` | Optional read-only recovery hook. Return the next phase from authoritative broker history after reconciliation completes. The controller checks the finished receipt, revocation and allowed route before reopening a gate. |

Provision the signing portal, model identities, reviewed draft store, source adapters and destination policies for your tenant. Scope each worker to its approved actions. Never point operator modules or credentials at a pull-request checkout.

## Publish a proposal

For issue 17 write `<controlDirectory>/stories/17/foundation.json` under the story lock, using a temporary file and atomic rename. The file points at an immutable draft in the core resolver.

```json
{
  "draftId": "DRAFT-17-foundation-v1",
  "summary": "Review the QA scope for updating a draft title.",
  "reviewUrl": "https://qa-review.example.org/drafts/DRAFT-17-foundation-v1",
  "notes": ["The sample contains two acceptance criteria."],
  "findings": [],
  "addressed": []
}
```

The manifest stream, envelope project, phase and previous receipt must match the issue binding. A proposal writer should use the finished receipt as the next draft's parent. Keep public summaries, progress notes and findings short and suitable for the issue audience. Use authenticated portal links without bearer tokens. Raw evidence, signatures and account details stay in protected storage.

For a correction, read the reviewer's original issue comment, change the draft/manifest, issue a fresh nonce and list each handled comment's numeric ID in `addressed`. Explain what changed in the summary. A custom adapter receives issue, phase, parent receipt, revision and feedback IDs in `propose(context)`. For the file adapter, the producer can consume the issue thread and its bot acknowledgements. A blocking agent finding goes into `findings`; publish a fresh packet after resolving it. Emptying findings on the old packet keeps the gate paused.

## Signing and dispatch

To verify the first proposal, start the service with the example configuration adapted to your host. The issue should receive **foundation · r1** with the approved candidate SHA and a private review link. The first approval comment should leave the gate waiting until the required signing decision exists. After execution the bot posts a receipt and the next phase. If the issue stays quiet, use the troubleshooting table below.

For a solo project, the authenticated owner reviews the exact core packet in the private portal and signs `approvalBytes(envelope)` with the owner's Ed25519 key. Store the 64 raw signature bytes as `<controlDirectory>/signatures/<receipt>.sig`. The receipt is the SHA-256 digest of those bytes **before signing**, i.e. of `approvalBytes(envelope)`. The controller reads the signature and the core checks it. The signing key belongs to the owner, outside the bot.

For team projects, collect votes against `teamApproval.payloadDigest` using the core packet's Base64 signing bytes and policy requirements. Configure `teamReady` and the broker's protected authority, approvals and attestation hooks. A team approval comment requests the quorum check. The human who comments must be enrolled for that issue, and the broker independently resolves eligible voters.

## Restart and troubleshooting

| Observation | Next action |
| --- | --- |
| No bot comment | Check service status, repository/installation IDs, Issues permission, open issue, matching stream and available phase proposal. |
| Waiting for approval | Check the latest revision, actor's numeric ID, original unedited comment, current signature or team votes, and packet expiry. |
| Changes requested | Resolve every recorded feedback ID, update the artifact and publish a new packet, with its change summary and a fresh nonce. |
| Execution paused | Fence the old worker. Inspect broker status and provider effects by the displayed receipt. Reconcile against the provider before resuming. |
| Finished receipt after lost response | Supply `recoveredRoute` from protected history. The controller verifies the completed outcome and posts the recovered transition. |
| Product defect or unresolved decision | Route the finding to the owner. Start further work only on a newly authorized stream or via the core's approved recovery path. |

A second controller opening the same state directory is rejected by SQLite. Use a local durable volume and grant access only to the service identity. Keep backups of the controller, broker and evidence stores as a consistent set. Multi-host active/active requires a distributed implementation of the scheduler and locking interfaces.
