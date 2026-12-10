import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

export class State {
  constructor(directory, binding) {
    mkdirSync(directory, { recursive: true, mode: 0o700 });
    this.lock = new DatabaseSync(join(directory, 'worker-lock.sqlite'));
    this.lock.exec('BEGIN IMMEDIATE');
    this.db = new DatabaseSync(join(directory, 'threads.sqlite'));
    this.db.exec(
      'PRAGMA synchronous=FULL; CREATE TABLE IF NOT EXISTS config(binding TEXT PRIMARY KEY); CREATE TABLE IF NOT EXISTS threads(issue INTEGER PRIMARY KEY, value TEXT NOT NULL)',
    );
    const existing = this.db.prepare('SELECT binding FROM config').get();
    if (existing && existing.binding !== binding)
      throw new Error('State belongs to another installation or repository');
    this.db.prepare('INSERT OR IGNORE INTO config VALUES(?)').run(binding);
  }
  load(issue) {
    const row = this.db.prepare('SELECT value FROM threads WHERE issue=?').get(issue);
    return row
      ? JSON.parse(row.value)
      : { phase: 'foundation', revision: 0, parent: 'GENESIS', cursor: 0, stage: 'new', feedback: [] };
  }
  save(issue, state) {
    this.db
      .prepare('INSERT INTO threads VALUES(?,?) ON CONFLICT(issue) DO UPDATE SET value=excluded.value')
      .run(issue, JSON.stringify(state));
  }
  close() {
    this.db.close();
    this.lock.close();
  }
}
