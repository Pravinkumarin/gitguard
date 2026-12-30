const test = require('node:test');
const assert = require('node:assert/strict');
const { scanContent } = require('../src/scanner');

test('catches openai key', () => {
  const hits = scanContent('const k = "sk-1234567890abcdefghijklmnop";', 'a.js');
  assert.equal(hits.length, 1);
  assert.equal(hits[0].ruleId, 'OPENAI_KEY');
});

test('catches google api key', () => {
  const hits = scanContent('key="AIzaSyD1234567890abcdefghijklmnopqrstuv"', 'b.js');
  assert.equal(hits.length, 1);
  assert.equal(hits[0].ruleId, 'GOOGLE_API_KEY');
});

test('ignores env var reference', () => {
  const hits = scanContent('const k = process.env.OPENAI_API_KEY;', 'c.js');
  assert.equal(hits.length, 0);
});
