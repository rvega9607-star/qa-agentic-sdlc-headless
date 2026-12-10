import { readFile } from 'node:fs/promises';
import { validatePlan } from '../core/src/policy.ts';

try {
  const [file, ...extras] = process.argv.slice(2);
  if (!file || extras.length) throw new Error('Usage: node examples/check-case-plan.mjs <story.json>');
  const { ref, criteria, requested, cases } = JSON.parse(await readFile(file, 'utf8'));
  const plan = { criteria: criteria.map(({ id }) => id), requested, cases };
  validatePlan(plan);
  console.log(`${ref.key}: ${cases.length} cases cover ${criteria.length} criteria`);
  for (const item of cases) console.log(`${item.id} [${item.criteria.join(', ')}] ${item.expected}`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
