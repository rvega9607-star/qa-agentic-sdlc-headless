import { sandbox } from './harness.mjs';
const demo = sandbox();
try {
  await demo.run();
  demo.add('/changes foundation r1 Please verify the acceptance criteria.');
  await demo.run();
  demo.revise();
  await demo.run();
  demo.add('/approve foundation r2');
  await demo.run();
  await demo.approve();
  await demo.run();
  for (const c of demo.rows) console.log(c.user.type + ' | ' + c.body);
  if (demo.state.load(17).phase !== 'intake') throw new Error('Foundation did not complete');
} finally {
  demo.close();
}
