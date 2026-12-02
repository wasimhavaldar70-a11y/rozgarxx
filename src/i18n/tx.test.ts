import assert from 'node:assert/strict';
import test from 'node:test';
import { setTxLanguage, tx, txf } from './tx';

test('tx translates to Marathi and Hindi and falls back to English', () => {
  setTxLanguage('mr');
  assert.equal(tx('Apply Now'), 'आता अर्ज करा');
  assert.equal(tx('Some brand new text'), 'Some brand new text');
  setTxLanguage('hi');
  assert.equal(tx('Apply Now'), 'अभी आवेदन करें');
  setTxLanguage('en');
  assert.equal(tx('Apply Now'), 'Apply Now');
});

test('tx keeps surrounding spaces and ignores non-strings', () => {
  setTxLanguage('mr');
  assert.equal(tx(' Apply Now '), ' आता अर्ज करा ');
  assert.equal(tx(42 as unknown as string), 42);
  setTxLanguage('en');
});

test('txf fills placeholders in every language', () => {
  setTxLanguage('hi');
  assert.equal(txf('{n} days ago', { n: 3 }), '3 दिन पहले');
  setTxLanguage('en');
  assert.equal(txf('{n} days ago', { n: 3 }), '3 days ago');
});

test('layout keys resolve in English too', () => {
  setTxLanguage('en');
  assert.equal(tx('hero.before'), 'Get');
  setTxLanguage('mr');
  assert.equal(tx('hero.before'), 'लवकर');
  setTxLanguage('en');
});
