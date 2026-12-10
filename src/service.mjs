import { readFileSync } from 'node:fs';
import { isAbsolute } from 'node:path';
import { pathToFileURL } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { State } from './state.mjs';
import { GitHub } from './github.mjs';
import { tick } from './engine.mjs';

const file = process.env.QA_CONFIG;
if (!file || !isAbsolute(file)) throw new Error('Set QA_CONFIG to an absolute operator-owned JSON file');
const config = JSON.parse(readFileSync(file, 'utf8'));
const positive = (n) => Number.isSafeInteger(n) && n > 0;
if (
  ![config.repositoryId, config.installationId, config.appId].every(positive) ||
  !/^[\w.-]+\/[\w.-]+$/.test(config.repo) ||
  ![config.privateKeyFile, config.projectModule, config.stateDirectory].every(
    (p) => typeof p === 'string' && isAbsolute(p),
  ) ||
  !Object.keys(config.issues).length ||
  new URL(config.reviewOrigin).origin !== config.reviewOrigin ||
  new URL(config.reviewOrigin).protocol !== 'https:'
)
  throw new Error('Invalid installation configuration');
const streams = new Set();
for (const [issue, b] of Object.entries(config.issues)) {
  if (
    !/^[1-9]\d*$/.test(issue) ||
    !positive(Number(issue)) ||
    !b.project ||
    !b.stream ||
    streams.has(b.stream) ||
    !Array.isArray(b.reviewers) ||
    !b.reviewers.length ||
    !b.reviewers.every(positive)
  )
    throw new Error('Invalid story binding');
  streams.add(b.stream);
}
const github = new GitHub(config);
const repository = await github.request('');
if (repository.id !== config.repositoryId) throw new Error('Repository ID mismatch');
const scope = [config.appId, config.installationId, config.repositoryId];
const state = new State(config.stateDirectory, JSON.stringify(scope));
const { openProject } = await import(pathToFileURL(config.projectModule).href);
const project = await openProject(config);
let stop = false;
process.on('SIGTERM', () => {
  stop = true;
});
process.on('SIGINT', () => {
  stop = true;
});
try {
  do {
    for (const key of Object.keys(config.issues)) {
      try {
        await tick(Number(key), { state, github, config, project });
      } catch (error) {
        console.error('Issue ' + key + ' could not synchronize');
        project.reportError?.(error);
      }
    }
    if (!stop) await delay(15000);
  } while (!stop);
} finally {
  await project.close();
  state.close();
}
