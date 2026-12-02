import assert from 'node:assert/strict';
import test from 'node:test';
import { computeCreditBalance, runAtsCheck, buildResumeText, CREDIT_TOOLS, getCreditTool, type CreditLedgerEntry } from './credits';

const day = 86400000;
const t0 = Date.UTC(2026, 0, 1);
const iso = (ms: number) => new Date(ms).toISOString();

test('balance: grants, spend and refund add up', () => {
  const entries: CreditLedgerEntry[] = [
    { delta: 20, kind: 'grant', reason: 'signup', createdAt: iso(t0), expiresAt: null },
    { delta: 120, kind: 'grant', reason: 'toolkit', createdAt: iso(t0 + day), expiresAt: iso(t0 + 366 * day) },
    { delta: -25, kind: 'spend', reason: 'mock', createdAt: iso(t0 + 2 * day) },
    { delta: 25, kind: 'refund', reason: 'refund', createdAt: iso(t0 + 2 * day + 1000), expiresAt: iso(t0 + 367 * day) }
  ];
  assert.equal(computeCreditBalance(entries, new Date(t0 + 3 * day)).balance, 140);
});

test('balance: spends use the soonest-expiring credits first (FIFO)', () => {
  const entries: CreditLedgerEntry[] = [
    { delta: 20, kind: 'grant', reason: 'signup', createdAt: iso(t0), expiresAt: null },
    { delta: 120, kind: 'grant', reason: 'toolkit', createdAt: iso(t0 + day), expiresAt: iso(t0 + 366 * day) },
    { delta: -100, kind: 'spend', reason: 'tools', createdAt: iso(t0 + 2 * day) }
  ];
  // before expiry: 40 left
  assert.equal(computeCreditBalance(entries, new Date(t0 + 10 * day)).balance, 40);
  // after the toolkit credits expire, only the never-expiring signup bonus remains
  assert.equal(computeCreditBalance(entries, new Date(t0 + 400 * day)).balance, 20);
});

test('balance: reports the next expiring amount', () => {
  const entries: CreditLedgerEntry[] = [
    { delta: 120, kind: 'grant', reason: 'toolkit', createdAt: iso(t0), expiresAt: iso(t0 + 365 * day) },
    { delta: -30, kind: 'spend', reason: 'x', createdAt: iso(t0 + day) }
  ];
  const r = computeCreditBalance(entries, new Date(t0 + 2 * day));
  assert.equal(r.balance, 90);
  assert.deepEqual(r.nextExpiry, { amount: 90, expiresAt: iso(t0 + 365 * day) });
});

test('ATS check rewards matching keywords and structure', () => {
  const job = 'CNC operator needed. Must know CNC, VMC, Fanuc controls, drawing reading and quality inspection with vernier.';
  const good = `Summary\nCNC operator with 3 years experience on VMC and Fanuc controls.\nEducation\nITI Machinist 2021\nExperience\n3 years at Shiroli MIDC unit\nSkills\nCNC, VMC, Fanuc, drawing reading, vernier, quality inspection ${'reliable '.repeat(60)}`;
  const weak = 'I am hard working person.';
  const a = runAtsCheck(good, job);
  const b = runAtsCheck(weak, job);
  assert.ok(a.score > b.score, `expected ${a.score} > ${b.score}`);
  assert.ok(a.matched.includes('cnc'));
  assert.ok(b.missing.includes('cnc'));
  assert.ok(a.score >= 0 && a.score <= 100);
});

test('resume text is built from profile fields', () => {
  const text = buildResumeText({
    fullName: 'Ravi Patil',
    city: 'Kolhapur',
    district: 'Kolhapur',
    skills: ['CNC', 'Welding'],
    experience: { id: 'x', isFresher: true, totalExperienceYears: 0, expectedSalary: 18000 }
  });
  assert.match(text, /Ravi Patil/);
  assert.match(text, /Skills\nCNC, Welding/);
  assert.match(text, /Fresher/);
});

test('tool catalog is well formed', () => {
  assert.ok(CREDIT_TOOLS.every(t => t.cost > 0));
  assert.equal(getCreditTool('ats_check')?.usesAi, false);
  assert.equal(getCreditTool('nope'), undefined);
});
