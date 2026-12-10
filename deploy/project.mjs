// Production file adapter. The operator's deployment owns the lock, core resolvers and worker transport.
import { readFile } from 'node:fs/promises';
import { join, isAbsolute } from 'node:path';
import { pathToFileURL } from 'node:url';
import { digest, approvalBytes } from '../core/src/policy.ts';
async function optional(path, encoding) {
  try {
    return await readFile(path, encoding);
  } catch (error) {
    if (error.code === 'ENOENT') return;
    throw error;
  }
}
export async function openProject(config) {
  if (![config.hostModule, config.controlDirectory].every((p) => typeof p === 'string' && isAbsolute(p)))
    throw new Error('Configure absolute host and control paths');
  const { openHeadlessHost } = await import(pathToFileURL(config.hostModule).href);
  const deployment = await openHeadlessHost();
  if (typeof deployment.withDraftLock !== 'function')
    throw new Error('The deployment must serialize draft and finding updates');
  return {
    options: deployment.options,
    withDraftLock: deployment.withDraftLock.bind(deployment),
    close: deployment.close.bind(deployment),
    reportError: deployment.reportError ? (e) => deployment.reportError('headless', e) : undefined,
    recoveredRoute: deployment.recoveredRoute?.bind(deployment),
    async propose(ctx) {
      const body = await optional(
        join(config.controlDirectory, 'stories', String(ctx.issue), ctx.phase + '.json'),
        'utf8',
      );
      return body && JSON.parse(body);
    },
    async decision(ctx, draft) {
      if (draft.teamApproval) return { ready: (await deployment.teamReady?.(ctx, draft.teamApproval)) === true };
      const bytes = approvalBytes(draft.envelope);
      const signature = await optional(join(config.controlDirectory, 'signatures', digest(bytes) + '.sig'));
      return { ready: signature !== undefined, signature };
    },
  };
}
