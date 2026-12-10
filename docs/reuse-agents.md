# Reuse a QA agent in your project

A role card describes the task, inputs, expected handoff and candidate tools. Your project supplies the model transport, tool adapters and protected identities. Start with the case designer if you have a story and need a reviewable test plan. Start with the runner if you already have approved tests and need evidence for a particular build.

## Choose an agent

| Role card | Gate | Give it | Expect back |
| --- | --- | --- | --- |
| [orchestrator](https://github.com/rvega9607-star/qa-agentic-sdlc/blob/72f34b15232103d4b754ffd038cac18f536f4e55/agents/orchestrator/SKILL.md) | foundation | Project policy, story revision and budget | Scoped task manifest and next owner decision |
| [spec-validator](https://github.com/rvega9607-star/qa-agentic-sdlc/blob/72f34b15232103d4b754ffd038cac18f536f4e55/agents/spec-validator/SKILL.md) | intake | Approved tracker item or spec revision | Story snapshot with criterion IDs, provenance and open questions |
| [case-designer](https://github.com/rvega9607-star/qa-agentic-sdlc/blob/72f34b15232103d4b754ffd038cac18f536f4e55/agents/case-designer/SKILL.md) | cases | Accepted criteria and existing coverage | Case plan, automation scores and residual risk |
| [feature-expert](https://github.com/rvega9607-star/qa-agentic-sdlc/blob/72f34b15232103d4b754ffd038cac18f536f4e55/agents/feature-expert/SKILL.md) | explore | Feature context, source and permitted build | Feature map with evidence for each dependency |
| [manual-tester](https://github.com/rvega9607-star/qa-agentic-sdlc/blob/72f34b15232103d4b754ffd038cac18f536f4e55/agents/manual-tester/SKILL.md) | explore | Case plan, feature map and approved fixtures | Per-case observations, expected vs. actual behavior and cleanup evidence |
| [coder](https://github.com/rvega9607-star/qa-agentic-sdlc/blob/72f34b15232103d4b754ffd038cac18f536f4e55/agents/coder/SKILL.md) | author | Verified manual handoff and approved case plan | Test diff, case-to-spec links and matching docs |
| [reviewer](https://github.com/rvega9607-star/qa-agentic-sdlc/blob/72f34b15232103d4b754ffd038cac18f536f4e55/agents/reviewer/SKILL.md) | review | Candidate diff, story and criteria in a fresh context | Independent verdict for each criterion and blocking findings |
| [pr-steward](https://github.com/rvega9607-star/qa-agentic-sdlc/blob/72f34b15232103d4b754ffd038cac18f536f4e55/agents/pr-steward/SKILL.md) | pull-request | Reviewed diff, destination and commit scope | PR draft and, after approval, publication receipt |
| [runner](https://github.com/rvega9607-star/qa-agentic-sdlc/blob/72f34b15232103d4b754ffd038cac18f536f4e55/agents/runner/SKILL.md) | local, ci, final-local, final-ci | Exact commit, build, selection and lane identity | First-attempt run evidence for that lane |
| [pipeline-health](https://github.com/rvega9607-star/qa-agentic-sdlc/blob/72f34b15232103d4b754ffd038cac18f536f4e55/agents/pipeline-health/SKILL.md) | health, final-health | Selected cases, Playwright/Allure results and fixture ledger | Reconciled case counts, mismatches and release eligibility |
| [diagnostician](https://github.com/rvega9607-star/qa-agentic-sdlc/blob/72f34b15232103d4b754ffd038cac18f536f4e55/agents/diagnostician/SKILL.md) | diagnose | First failing observation, run evidence and expected result | Failure classification and proposed repair or defect draft |
| [bug-reporter](https://github.com/rvega9607-star/qa-agentic-sdlc/blob/72f34b15232103d4b754ffd038cac18f536f4e55/agents/bug-reporter/SKILL.md) | Helper during explore or diagnose | Confirmed discrepancy, source criterion and private evidence | Reproducible defect draft for review under the parent worker’s grant |
| [release](https://github.com/rvega9607-star/qa-agentic-sdlc/blob/72f34b15232103d4b754ffd038cac18f536f4e55/agents/release/SKILL.md) | merge, deploy, observe | Eligible candidate, approved target and rollback plan | Action receipt, deployed digest or smoke result |
| [learner](https://github.com/rvega9607-star/qa-agentic-sdlc/blob/72f34b15232103d4b754ffd038cac18f536f4e55/agents/learner/SKILL.md) | learn | Incident, measured trials and proposed rule change | Versioned learning proposal, review date and rollback revision |

## Work through a case design

**Input.** DRAFT-17 has two acceptance criteria. AC1 requires a whitespace-only title to show an error and preserve the stored title. AC2 requires a saved edit to survive reopening the draft. The [synthetic story](https://github.com/rvega9607-star/qa-agentic-sdlc/blob/72f34b15232103d4b754ffd038cac18f536f4e55/examples/story.json) includes the case designer’s example output under `cases`.

**Assignment.** Give the case designer the reviewed story revision, AC1 and AC2, the existing coverage catalog and the request for two focused cases plus one E2E. Grant only the project-approved source and catalog reads. Ask for each case’s ID, linked criteria, steps, observable expected result, fixture and automation assessment. Have the worker flag any criterion whose expected result cannot be inferred from the approved story.

**Check the handoff.** From the repository root with the core submodule initialized, run the example below. It validates the supplied sample plan against the pinned core rules and prints the result. This exercise runs locally without a model or credentials.

```sh
node examples/check-case-plan.mjs core/examples/story.json
```

Expect `DRAFT-17: 3 cases cover 2 criteria` followed by each case and its expected result. The E2E must reopen the same draft and check the saved title. The structural validator checks coverage, counts, scores and traceability. A human reviewer still checks that the assertions actually prove the business behavior.

**Try a real correction.** Make a working copy of the example JSON, add an acceptance criterion named `AC3`, and run the command with your copy’s path. The validator returns a nonzero exit and reports `Uncovered acceptance criterion`. Add a case that actually observes AC3, update `requested` if the number of focused cases changed, and run it again. Changing a case’s design can also change its automation score. Use the [assessment rules](https://github.com/rvega9607-star/qa-agentic-sdlc/blob/72f34b15232103d4b754ffd038cac18f536f4e55/docs/automation-assessment.md) when revising it.

## Connect that role to a real gate

1. In the operator-owned host, bind the case designer’s role card to the worker transport. Use the project’s own approved story revision, test catalog and worker identity. The [supervised host interface](https://github.com/rvega9607-star/qa-agentic-sdlc/blob/72f34b15232103d4b754ffd038cac18f536f4e55/src/supervised-host.ts) defines `worker(task, invoke)`. Map each requested tool through its signed action ID.
2. Keep the accepted source criterion IDs independently in the project’s trusted store. Resolve the candidate case plan through `caseArtifact`, including the structured design and score for each case. The protected host validates the artifact hash and its criteria at the cases gate.
3. Publish a proposal for the issue’s `cases` phase with the current parent receipt. Give reviewers a short public summary and a private link to the exact plan. The [deployment contract](deployment.md) shows the file format and where the host reads it.
4. If a reviewer spots a gap, they can write `/changes cases r4 Reopen the same draft and assert its stored title`, substituting the displayed revision. Address the comment ID, describe the fix and publish a fresh packet. Only the latest review can advance.
5. After `/approve cases r5` and the required signature or votes, look for the bot’s accepted receipt and the next gate, `explore`. The manual tester uses the approved plan to collect observations. The coder consumes those verified observations later at `author`.

To adapt another role, follow its row from input to handoff and use that phase’s authenticated identity. For example, the independent reviewer needs its own identity and fresh context, and the runner needs independent local and CI evidence sources. The [upstream phase guide](https://github.com/rvega9607-star/qa-agentic-sdlc/blob/72f34b15232103d4b754ffd038cac18f536f4e55/docs/supervised-workflow.md) describes the contracts for those roles.
