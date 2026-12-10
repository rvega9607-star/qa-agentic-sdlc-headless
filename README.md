# QA Agentic SDLC Headless

Review one QA story in one GitHub issue. The bot posts the current gate, candidate commit and a private review link. An enrolled reviewer can ask for corrections in the thread. A fresh approval comment starts the approval check. The supervised QA host verifies the signed decision and executes the exact phase.

## Start here

| Your goal | First step | What you should see |
| --- | --- | --- |
| Understand a gate | Run the correction demo below. A **gate** is a checkpoint where a human reviews the exact work proposed for one phase. | A correction, a new revision and an accepted receipt for foundation. |
| Reuse an agent | Pick a role from the [agent catalog and case-design walkthrough](docs/reuse-agents.md). | A test plan you can validate against your own acceptance criteria. |
| Connect a team | Follow the deployment steps below and the [host contract](docs/deployment.md). A **receipt** identifies the exact approval packet and its recorded execution. | One configured issue shows the first gate, candidate commit and private review link. |
| Contribute a change | Read the [documentation and review requirements](CONTRIBUTING.md). | A reproducible example and review evidence accompany the change. |

## Try a correction in five minutes

Install Git and Node.js 24.12+ in the 24.x series. The demo and tests use Node built-ins and run offline after checkout.

```sh
git clone --recurse-submodules https://github.com/rvega9607-star/qa-agentic-sdlc-headless.git
cd qa-agentic-sdlc-headless
npm test
npm run --silent demo
```

Already cloned? Run `git submodule update --init`. In Windows PowerShell, use `npm.cmd` if script execution is disabled.

The demo walks through the foundation gate of DRAFT-17. It simulates GitHub comments and a human signer in a temporary directory. Signature verification, the approved story read and SQLite receipts use the real pinned [QA core](https://github.com/rvega9607-star/qa-agentic-sdlc). Expect the last line to report **foundation · accepted. Next: intake**. The demo writes nothing to GitHub. Live model, tracker, application and release adapters are supplied by the adopting project.

## A reviewer's workflow

| In the story issue | Effect |
| --- | --- |
| The bot posts **cases · r4** | Open the private packet. Check the source revision, criterion coverage, candidate SHA and actions. |
| Write `/changes cases r4 Please verify the title after reopening` | The gate pauses. The next proposal must acknowledge the comment ID and present a new signed packet. |
| Leave a normal comment while reviewing | An enrolled reviewer's feedback also pauses the current revision. The project worker can read the referenced comment as untrusted review data. |
| The agent supplies a progress note or blocking finding | The bot posts it in the issue. A blocking finding requires a revised packet and another approval. |
| The bot publishes **cases · r5** | Review the new deliverable and how it addressed the feedback. Earlier approval comments cannot advance r5. |
| Write `/approve cases r5` on its own line | The service waits for the protected solo signature or current team quorum. The supervised host checks the authority and scope again at dispatch. |
| The phase completes | The bot posts the outcome, receipt and next phase. Its next review opens when the project supplies that draft. |

Revision numbers increase across the story, including when diagnosis returns to an earlier gate. Use the exact command in the latest bot message. Only new, unedited comments from configured numeric human user IDs participate. Post a new correction to supersede an earlier comment. Keep confidential test observations, customer records, signatures and raw reports in the private review system.

## Where the quality gates sit

| Gate | Evidence or decision to review |
| --- | --- |
| 1. Foundation | Project, story, roles, allowed tools, environment and budget |
| 2. Intake | Source revision, ambiguity, acceptance criteria and QA estimates |
| 3. Cases | Coverage by criterion, 1–6 focused cases, one E2E and residual risk |
| 4. Explore | Build, observed behavior, locators, fixture ownership and cleanup |
| 5. Author | Candidate patch traced to approved manual observations |
| 6. Review | Independent review of business assertions and test documentation |
| 7. Pull request | Exact files, target, commit and publication scope |
| 8. Local | First-attempt evidence on the candidate SHA |
| 9. CI | Independent CI run for the same SHA, build and selection |
| 10. Health | Playwright/Allure reconciliation, missing cases, retries and cleanup |
| 11. Diagnose, when routed | Failure classification, reproduction evidence and scope of proposed repair |
| 12. Merge | Evidence for both lanes and approval for the exact merge |
| 13. Final local | Fresh local evidence bound to the merge receipt |
| 14. Final CI | Fresh CI evidence against the actual merged SHA |
| 15. Final health | Post-merge evidence and protected branch head still match |
| 16. Deploy | Environment, immutable artifact and independently authorized release |
| 17. Observe | Smoke checks, service health and rollback evidence |
| 18. Learn | Proposed rule, evaluation, owner decision and rollback |

The core determines the route. A failed review can return to authoring. A failed run can enter diagnosis. A confirmed product defect can block the story. Each transition that performs work receives its own gate.

## Deploy for your QA team

1. **Install the controller.** Clone with submodules on a trusted host. Pin the reviewed controller commit and preserve its core gitlink. Use one service instance, Node 24.x and persistent local disk for the coordinator, broker and evidence journal.
2. **Create a GitHub App for the pilot repository.** Set repository **Issues** to **Read and write**. GitHub supplies metadata read access. Leave other permissions unrequested. Disable webhooks for this polling deployment. Install on your selected repository. Record the app ID, installation ID and numeric repository ID. Put the private key in the host secret store or an operator-readable file. [GitHub installation authentication](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/authenticating-as-a-github-app-installation)
3. **Choose a story issue and its reviewers.** Copy [the example configuration](deploy/config.example.json) to an operator-controlled path. Replace every sample ID and path. Each issue maps to one protected project and unique stream. Reviewer entries are numeric GitHub user IDs. Configure the HTTPS origin of your private signing/review portal.
4. **Connect the project's workers and approvals.** Use the included [file adapter](deploy/project.mjs) with your trusted supervised host. Follow the [deployment contract and example packet](docs/deployment.md) to connect real workers, publish proposals, receive correction references and resolve signatures or team votes. The core's [supervised host guide](https://github.com/rvega9607-star/qa-agentic-sdlc/blob/72f34b15232103d4b754ffd038cac18f536f4e55/docs/supervised-host.md) describes the required providers.
5. **Start the service.** Set `QA_CONFIG` to the absolute config path. From the reviewed checkout run `npm start`. In PowerShell use `$env:QA_CONFIG = 'C:\qa\config.local.json'` and `npm.cmd start`. In a POSIX shell use `QA_CONFIG=/etc/qa/config.local.json npm start`. For unattended operation, run the same command under your service manager with a dedicated identity, persistent volumes and restart-on-failure.
6. **Verify the installation.** Publish the foundation draft for a synthetic story in your own test repo. Check that the bot posts the gate, requests changes, ignores the stale revision, waits for the real signer and records one receipt. Restart the service and verify that it keeps the issue cursor and receipt. Check local and CI evidence and an interrupted effect before enabling release adapters.

The service polls the configured open issues every 15 seconds. Each installation token is scoped to the configured repository. Run this controller outside candidate PR jobs. Public source code can operate against private project repositories.

## Repository controls and CI

PRs and pushes run headless integration tests, the pinned core policy suite, formatting and the correction demo. Download the run's Markdown report from Actions, including failed synthetic headless cases and the job log link. This service's own CI tests issue coordination. Playwright, Allure and post-merge release attestations belong to the adopting project's QA lanes.

The [branch ruleset](.github/protect-main.json) mirrors the upstream required QA check, CodeQL thresholds, restricted merges, resolved review threads and linear history. For your own fork, enable code scanning and import the ruleset under **Settings → Rules → Rulesets**, then verify it is active. [MIT license](LICENSE)
