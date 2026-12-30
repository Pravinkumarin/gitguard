const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { scanContent, scanDirectory } = require('../src/scanner');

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

test('catches AWS access key', () => {
  const hits = scanContent('const awsKey = "AKIAIOSFODNN7EXAMPLE";', 'aws.js');
  assert.equal(hits.length, 1);
  assert.equal(hits[0].ruleId, 'AWS_KEY');
});

test('catches GitHub token', () => {
  const token = `ghp_${'a'.repeat(36)}`;
  const hits = scanContent(`const token = "${token}";`, 'github.js');
  assert.equal(hits.some((hit) => hit.ruleId === 'GITHUB_TOKEN'), true);
});

test('catches private key header', () => {
  const hits = scanContent('-----BEGIN RSA PRIVATE KEY-----', 'private.pem');
  assert.equal(hits.length, 1);
  assert.equal(hits[0].ruleId, 'PRIVATE_KEY');
});

test('ignores a file listed in .gitguardignore', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gitguard-'));
  const ignoredFile = path.join(tempDir, 'ignored.js');

  try {
    fs.writeFileSync(path.join(tempDir, '.gitguardignore'), 'ignored.js\n');
    fs.writeFileSync(ignoredFile, 'const k = "sk-1234567890abcdefghijklmnop";');

    assert.deepEqual(scanDirectory(tempDir), []);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('scanContent returns safe metadata', () => {
  const secret = 'sk-1234567890abcdefghijklmnop';
  const hits = scanContent(`const k = "${secret}";`, 'safe.js');

  assert.deepEqual(hits, [
    {
      file: 'safe.js',
      line: 1,
      ruleId: 'OPENAI_KEY',
      severity: 'HIGH',
    },
  ]);
  assert.equal(JSON.stringify(hits).includes(secret), false);
});
