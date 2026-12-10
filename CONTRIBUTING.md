# Documentation requirements

Use this standard for the README, guides, role descriptions, examples and runbooks in this repository. Keep shared core contracts in the pinned upstream project. Update the headless guide and its worked example when a core upgrade changes a contract.

| When writing about | What a reader must be able to do |
| --- | --- |
| Getting started | Identify prerequisites, run a minimal example from a fresh recursive checkout and recognize the expected result. |
| An agent or gate | Identify its owner, inputs, allowed actions, output, evidence and next handoff. Explain when feedback pauses execution and what permits it to resume. |
| Reuse in another project | Find the exact role card and example, replace sample inputs and identities, and distinguish the supplied components from the adapters or credentials the team must provide. |
| Deployment or recovery | Find the configuration path, understand placeholders, verify success, recognize a failure and take the documented recovery step. Keep secrets and raw private evidence out of examples. |

Write for the person who will run the example for the first time. Use actual command names and file paths. Explain project-specific terms on first use. Link a reader to the next relevant guide from the README or an already linked guide. Use permalinks at the submodule revision for upstream contracts.

## Review a documentation change

Run `npm test` and `npm run --silent demo` from the root. Try the changed guide as a new reader, including its correction or failure path. Record the command, expected result and observed result in the PR. The contract tests check first-party guide links, agent catalog coverage and the worked case-plan example. Reviewers judge whether the instructions are understandable and whether the proposed case proves the business behavior.

Use [the PR template](.github/pull_request_template.md) and the project’s work item and authorship conventions. For an implementation change, update every affected guide in the same PR. If the instructions still apply, explain why in the PR description.
