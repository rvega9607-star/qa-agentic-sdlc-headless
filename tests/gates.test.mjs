import test from 'node:test';
import assert from 'node:assert/strict';
import { gates, command } from '../src/gates.mjs';
import { owners } from '../core/src/orchestrator.ts';
import { sandbox } from '../examples/harness.mjs';

test('every core phase has a review gate, including diagnosis and final evidence', () => {
  assert.deepEqual(Object.keys(gates).sort(), Object.keys(owners).sort());
  for (const phase of Object.keys(owners)) assert.equal(command('/approve ' + phase + ' r1').phase, phase);
  for (const invalid of [
    '/approve cases r1 maybe',
    '> /approve cases r1',
    '/approve cases r1\n/approve ci r2',
    '/approve unknown r1',
  ])
    assert.equal(command(invalid), undefined);
});
test('only an enrolled human on the announced revision can arm a signed phase', async (t) => {
  const h = sandbox();
  t.after(() => h.close());
  h.add('/approve foundation r1');
  await h.run();
  h.add('/approve foundation r1', 8);
  h.add('/approve foundation r1', 7, true);
  h.add('/approve foundation r1', 7, false, 'Bot');
  await h.run();
  assert.equal(h.state.load(17).stage, 'review');
  h.add('/approve foundation r1');
  await h.run();
  assert.equal(h.state.load(17).stage, 'armed');
  h.add('Please fix the case.');
  await h.run();
  assert.equal(h.state.load(17).stage, 'changes');
  h.revise();
  await h.run();
  h.add('/approve foundation r1');
  await h.run();
  assert.equal(h.state.load(17).stage, 'review');
  h.add('/approve foundation r2');
  await h.approve();
  await h.run();
  await h.run();
  assert.equal(h.state.load(17).phase, 'intake');
  assert.equal(h.rows.filter((c) => c.key?.startsWith('result-')).length, 1);
});
test('agent findings invalidate pending approval and are posted once', async (t) => {
  const h = sandbox();
  t.after(() => h.close());
  await h.run();
  h.add('/approve foundation r1');
  await h.approve();
  h.proposal.findings.push('Missing criterion');
  await h.run();
  await h.run();
  assert.equal(h.state.load(17).stage, 'changes');
  assert.equal(h.rows.filter((c) => c.key?.startsWith('finding-')).length, 1);
});
test('restart after possible dispatch pauses for reconciliation', async (t) => {
  const h = sandbox();
  t.after(() => h.close());
  await h.run();
  const s = h.state.load(17);
  s.stage = 'executing';
  h.state.save(17, s);
  await h.run();
  assert.equal(h.state.load(17).stage, 'reconcile');
  assert.equal(h.rows.filter((c) => c.key?.startsWith('recover-')).length, 1);
});
