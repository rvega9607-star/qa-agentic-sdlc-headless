// Phase order and recovery routes are decided by the pinned supervised host.
export const gates = {
  foundation: 'Confirm scope, identities, budget and permitted tools',
  intake: 'Review source revision, criteria, ambiguities and QA estimates',
  cases: 'Review criterion coverage, focused cases and the end-to-end journey',
  explore: 'Approve the build, manual observations, fixture ownership and cleanup',
  author: 'Review the test patch against the approved manual handoff',
  review: 'Require independent criterion-by-criterion review',
  'pull-request': 'Approve the exact diff, destination and publication scope',
  local: 'Verify first-attempt workstation evidence for the candidate SHA',
  ci: 'Verify independent CI evidence for the same selection and SHA',
  health: 'Reconcile Playwright, Allure, retries, missing tests and fixture cleanup',
  diagnose: 'Classify the failure and approve a bounded investigation or repair',
  merge: 'Authorize the reviewed candidate after both lanes pass',
  'final-local': 'Re-run local verification against the merged SHA',
  'final-ci': 'Re-run CI against the merged SHA and merge receipt',
  'final-health': 'Reconcile both post-merge lanes and the protected branch head',
  deploy: 'Approve the immutable build and environment',
  observe: 'Check production smoke, health and rollback evidence',
  learn: 'Review the proposed improvement, regression examples and rollback',
};

export function command(body) {
  const match = /^\/(approve|changes) ([a-z-]+) r([1-9]\d{0,8})(?: ([^\r\n]+))?$/.exec(body.trim());
  if (!match || !Object.hasOwn(gates, match[2]) || (match[1] === 'approve' && match[4])) return;
  return { action: match[1], phase: match[2], revision: Number(match[3]) };
}
