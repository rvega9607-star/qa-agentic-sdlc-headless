import { createHash } from 'node:crypto';
import { createSupervisedHost } from '../core/src/supervised-host.ts';
import { approvalBytes, digest } from '../core/src/policy.ts';
import { nextPhase } from '../core/src/orchestrator.ts';
import { command, gates } from './gates.mjs';

const hash = (text) => createHash('sha256').update(text).digest('hex');
const plain = (value) =>
  String(value)
    .slice(0, 800)
    .replace(/[\r\n]+/g, ' ')
    .replace(/@/g, '@\u200b')
    .replace(/[<>`*_\[\]]/g, '');
function packet(draft) {
  const receipt = digest(approvalBytes(draft.envelope));
  return { receipt, key: hash(receipt + '/' + (draft.teamApproval?.payloadDigest ?? 'solo')) };
}

export async function tick(issue, { state, github, project, config }) {
  const s = state.load(issue);
  const save = () => state.save(issue, s);
  // Messages and transitions are committed together. Lost POST replies can be reconciled by app-authored marker.
  const queue = (key, body, gate = false) => {
    (s.outbox ??= []).push({ key, body, gate });
    save();
  };
  await github.verify(issue);
  const comments = await github.comments(issue);
  const flush = async () => {
    while (s.outbox?.length) {
      const m = s.outbox[0];
      const id = await github.post(issue, m.key, m.body, comments);
      if (m.gate) s.anchor = id;
      s.outbox.shift();
      save();
    }
  };
  await flush();
  if (['closed', 'blocked'].includes(s.stage)) return;
  if (s.stage === 'reconcile') {
    if (!project.recoveredRoute) return;
    const next = await project.recoveredRoute(issue, s.receipt);
    if (!next) return;
    const status = project.options.broker.status(s.receipt);
    const expected = nextPhase(s.phase, status.outcome);
    const diagnosis =
      s.phase === 'diagnose' &&
      status.outcome === 'accepted' &&
      ['author', 'intake', 'explore', 'local', 'ci', 'final-local', 'blocked'].includes(next);
    if (status.state !== 'finished' || status.revoked || (!diagnosis && next !== expected))
      throw new Error('Unverified recovery route');
    s.parent = s.receipt;
    s.phase = next;
    s.key = null;
    s.anchor = null;
    s.feedback = [];
    s.stage = ['blocked', 'closed'].includes(next) ? next : 'new';
    queue('reconciled-' + s.receipt, 'Reconciled the completed receipt. Next: **' + next + '**.');
    return flush();
  }
  if (s.stage === 'executing') {
    s.stage = 'reconcile';
    queue(
      'recover-' + s.receipt,
      'Execution was interrupted. Reconcile the broker receipt before resuming: ' + s.receipt,
    );
    return flush();
  }
  const binding = config.issues[String(issue)];
  const story = JSON.stringify([binding.project, binding.stream]);
  if (s.story && s.story !== story) throw new Error('Story binding changed');
  s.story = story;
  const host = createSupervisedHost(project.options);
  const ctx = () => ({ issue, phase: s.phase, parent: s.parent, revision: s.revision, feedback: [...s.feedback] });
  const read = async () => {
    const proposal = await project.propose(ctx());
    if (!proposal) return;
    const draft = await host.prepare(proposal.draftId);
    if (
      draft.manifest.stream !== binding.stream ||
      draft.envelope.project !== binding.project ||
      draft.envelope.phase !== s.phase ||
      draft.envelope.previousReceipt !== s.parent
    )
      throw new Error('Draft outside the story gate');
    const review = new URL(proposal.reviewUrl);
    if (review.protocol !== 'https:' || review.origin !== config.reviewOrigin || review.username || review.password)
      throw new Error('Invalid private review destination');
    return { proposal, draft, review, ...packet(draft) };
  };
  for (const c of comments) {
    if (c.id <= s.cursor) continue;
    s.cursor = c.id;
    if (
      c.id <= (s.anchor ?? Infinity) ||
      c.user?.type !== 'User' ||
      c.created_at !== c.updated_at ||
      !binding.reviewers.includes(c.user.id) ||
      !['review', 'armed', 'changes'].includes(s.stage)
    )
      continue;
    const cmd = command(c.body);
    if (!cmd && c.body.trim().startsWith('/')) continue;
    if (cmd && (cmd.phase !== s.phase || cmd.revision !== s.revision)) continue;
    if (cmd?.action === 'approve') {
      if (s.stage === 'review') {
        s.stage = 'armed';
        queue(
          'approval-' + c.id,
          'Approval requested for ' +
            s.phase +
            ' r' +
            s.revision +
            '. Waiting for the protected signature or team quorum.',
        );
      }
    } else {
      s.stage = 'changes';
      s.feedback.push(c.id);
      queue(
        'feedback-' + c.id,
        'Review paused on ' +
          s.phase +
          ' r' +
          s.revision +
          '. Feedback #' +
          c.id +
          ' has been recorded for the next revision.',
      );
    }
  }
  save();
  await flush();
  // The project lock also covers trusted draft writers, human decisions and finding updates.
  await project.withDraftLock(issue, async () => {
    const p = await read();
    if (!p) return;
    if (s.key !== p.key) {
      if (!s.feedback.every((id) => p.proposal.addressed?.includes(id))) return;
      s.key = p.key;
      s.receipt = p.receipt;
      s.stage = 'review';
      s.revision++;
      s.anchor = null;
      s.findings = [];
      s.notes = [];
      queue(
        'gate-' + s.phase + '-' + s.revision + '-' + p.key,
        '**' +
          s.phase +
          ' · r' +
          s.revision +
          '** — ' +
          gates[s.phase] +
          '\n\n' +
          plain(p.proposal.summary) +
          '\n\nCandidate: `' +
          p.draft.envelope.candidateSha +
          '` · [Review exact scope and sign](<' +
          p.review.href +
          '>)' +
          '\n\nUse `/approve ' +
          s.phase +
          ' r' +
          s.revision +
          '` or `/changes ' +
          s.phase +
          ' r' +
          s.revision +
          ' reason`.',
        true,
      );
    }
    for (const note of p.proposal.notes ?? []) {
      const id = hash(note);
      if (!s.notes.includes(id)) {
        s.notes.push(id);
        queue('note-' + s.key + id, 'Agent update: ' + plain(note));
      }
    }
    for (const finding of p.proposal.findings ?? []) {
      const id = hash(finding);
      if (!s.findings.includes(id)) {
        s.findings.push(id);
        s.stage = 'changes';
        queue(
          'finding-' + s.key + id,
          '**Gate blocked** · ' + plain(finding) + '\n\nA revised packet and fresh approval are required.',
        );
      }
    }
    if (s.stage !== 'armed') return;
    const decision = await project.decision(ctx(), p.draft);
    if (!decision?.ready) return;
    // The broker independently verifies the signature/quorum, candidate, receipts and release evidence.
    s.stage = 'executing';
    save();
    let result;
    try {
      const broker = project.options.broker;
      const guarded = new Proxy(broker, {
        get(target, name) {
          if (name === 'registerDecision')
            return (envelope, manifest, signature) => {
              const actual = packet({ envelope, teamApproval: target.teamApprovalRequest(envelope, manifest) });
              if (actual.key !== p.key) throw new Error('Reviewed packet changed before dispatch');
              return target.registerDecision(envelope, manifest, signature);
            };
          const value = Reflect.get(target, name);
          return typeof value === 'function' ? value.bind(target) : value;
        },
      });
      result = await createSupervisedHost({ ...project.options, broker: guarded }).apply(
        p.proposal.draftId,
        decision.signature,
      );
      if (result.receipt !== p.receipt) throw new Error('Receipt mismatch');
    } catch (error) {
      s.stage = 'reconcile';
      queue(
        'failed-' + p.key,
        '**Execution paused** · Inspect the protected host for receipt `' + p.receipt + '`. Reconcile before retrying.',
      );
      project.reportError?.(error);
      return;
    }
    const next = result.next;
    if (!['blocked', 'closed'].includes(next) && !Object.hasOwn(gates, next)) throw new Error('Unknown route');
    const finished = s.phase;
    s.parent = result.receipt;
    s.stage = ['closed', 'blocked'].includes(next) ? next : 'new';
    s.phase = next;
    s.key = null;
    s.anchor = null;
    s.feedback = [];
    queue(
      'result-' + result.receipt,
      '**' + finished + '** · ' + result.outcome + '. Next: **' + next + '**. Receipt: `' + result.receipt + '`.',
    );
  });
  await flush();
}
