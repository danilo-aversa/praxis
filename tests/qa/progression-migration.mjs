import assert from 'node:assert/strict';
import {dropExplorerSchema} from './explorer-migration.mjs';
// Explicit v5 ownership, no wildcard DROP or modification of live learner data.
// Only used on disposable closed QA profiles to reconstruct a prior schema.
const tables=['progression_review_rewards','progression_allocations','progression_grants','progression_totals','progression_unlocks','progression_reserved','progression_claims','progression_deferred','progression_objective_totals','progression_history','progression_history_info','progression_observations','progression_review_seen','progression_sessions','progression_reviews','progression_path_skips','progression_paths'];
export function dropProgressionSchema(db){
  if(db.prepare('PRAGMA user_version').get().user_version===6)dropExplorerSchema(db);
  assert.equal(db.prepare('PRAGMA user_version').get().user_version,5);
  const names=db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'progression_%'").all().map(r=>r.name).sort();
  assert.deepEqual(names,[...tables].sort(),'v5 schema changed; update explicit downgrade fixture');
  db.exec('BEGIN IMMEDIATE');
  try{for(const t of tables)db.exec('DROP TABLE '+t);db.exec('DROP INDEX learning_evidence_attempt');db.exec('COMMIT');}
  catch(e){db.exec('ROLLBACK');throw e;}
}
