import { generateKeyPairSync, sign, randomUUID } from 'node:crypto';
import { mkdtempSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openHeadlessHost } from '../core/examples/headless/host.ts';
import { digest, approvalBytes } from '../core/src/policy.ts';
import { State } from '../src/state.mjs';
import { tick } from '../src/engine.mjs';

export function sandbox() {
  const directory = mkdtempSync(join(tmpdir(), 'qa-gates-'));
  const owner = generateKeyPairSync('ed25519');
  const pub = (k) => k.export({ type: 'spki', format: 'pem' });
  const independent = () => pub(generateKeyPairSync('ed25519').publicKey);
  const story = readFileSync(new URL('../core/examples/story.json', import.meta.url));
  writeFileSync(join(directory, 'story.json'), story);
  writeFileSync(
    join(directory, 'public.json'),
    JSON.stringify({
      owner: pub(owner.publicKey),
      local: independent(),
      ci: independent(),
      nonce: randomUUID(),
      expiresAt: new Date(Date.now() + 600000).toISOString(),
      storyHash: digest(story),
    }),
  );
  const prior = process.env.QA_HEADLESS_DEMO_DIR;
  process.env.QA_HEADLESS_DEMO_DIR = directory;
  const host = openHeadlessHost();
  if (prior === undefined) delete process.env.QA_HEADLESS_DEMO_DIR;
  else process.env.QA_HEADLESS_DEMO_DIR = prior;
  const state = new State(directory, 'offline');
  const rows = [];
  function add(body, id = 7, edited = false, type = 'User') {
    const row = {
      id: rows.length + 1,
      body,
      user: { id, type },
      created_at: 'now',
      updated_at: edited ? 'later' : 'now',
    };
    rows.push(row);
    return row.id;
  }
  const github = {
    verify: async () => {},
    comments: async () => [...rows],
    post: async (_issue, key, body) =>
      rows.find((row) => row.key === key)?.id ?? Object.assign(rows[add(body, 99, false, 'Bot') - 1], { key }).id,
  };
  let signature;
  const proposal = {
    draftId: 'DRAFT-17',
    summary: 'Review the two draft editor criteria.',
    reviewUrl: 'https://review.example.test/story/17',
    findings: [],
    addressed: [],
  };
  let nonce = randomUUID();
  const original = host.options.resolvers.draft;
  host.options.resolvers.draft = async (id) => {
    const d = await original(id);
    d.envelope.nonce = nonce;
    return d;
  };
  const project = {
    options: host.options,
    propose: async (ctx) => (ctx.phase === 'foundation' ? proposal : undefined),
    decision: async () => ({ ready: !!signature, signature }),
    withDraftLock: async (_issue, fn) => fn(),
  };
  const config = {
    issues: { 17: { reviewers: [7], project: 'demo', stream: 'demo/DRAFT-17' } },
    reviewOrigin: 'https://review.example.test',
  };
  return {
    rows,
    state,
    project,
    proposal,
    add,
    run: () => tick(17, { state, github, project, config }),
    approve: async () => {
      const { createSupervisedHost } = await import('../core/src/supervised-host.ts');
      const { envelope } = await createSupervisedHost(project.options).prepare('DRAFT-17');
      signature = sign(null, approvalBytes(envelope), owner.privateKey);
    },
    revise: () => {
      nonce = randomUUID();
      signature = undefined;
      proposal.addressed = [...state.load(17).feedback];
      proposal.findings = [];
    },
    close: () => {
      host.close();
      state.close();
      rmSync(directory, { recursive: true, force: true });
    },
  };
}
