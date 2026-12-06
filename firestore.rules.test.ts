import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const draftPath = path.resolve(process.cwd(), 'DRAFT_firestore.rules');

function readRules() {
  if (fs.existsSync(rulesPath)) return fs.readFileSync(rulesPath, 'utf8');
  return fs.readFileSync(draftPath, 'utf8');
}

test('rules enforce version 2, global deny, verified email, and validation helpers', () => {
  const rules = readRules();
  assert.match(rules, /rules_version\s*=\s*'2';/);
  assert.match(rules, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
  assert.match(rules, /request\.auth\.token\.email_verified == true/);
  assert.match(rules, /function isValidId\(id\)/);
  assert.match(rules, /function isValidTask\(data, userId\)/);
  assert.match(rules, /function isValidGoal\(data, userId\)/);
  assert.match(rules, /function isValidMilestone\(data, userId, goalId\)/);
  assert.match(rules, /function isValidReminder\(data, userId\)/);
  assert.match(rules, /function isValidJournalEntry\(data, userId\)/);
  assert.match(rules, /function isValidHabit\(data, userId\)/);
});

test('all collections enforce resource.data.ownerId on list and affectedKeys on update', () => {
  const rules = readRules();
  assert.match(rules, /allow list:.*resource\.data\.ownerId == request\.auth\.uid/);
  assert.match(rules, /affectedKeys\(\)\.hasOnly\(/);
  assert.match(rules, /existing\(\)\.status != 'Cancelled'/);
  assert.match(rules, /existing\(\)\.status != 'Archived'/);
  assert.match(rules, /get\(\/databases\/\$\(database\)\/documents\/users\/\$\(userId\)\/goals\/\$\(goalId\)\)/);
});
