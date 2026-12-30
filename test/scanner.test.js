const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { scanContent, scanDirectory } = require('../src/scanner');

const CLI_PATH = path.resolve(__dirname, '..', 'bin', 'gitguard.js');

function makeOpenAIKey() {
  return ['sk', '1234567890abcdefghijklmnop'].join('-');
}

function makeGoogleApiKey() {
  return ['AIza', 'SyD1234567890abcdefghijklmnopqrstuv'].join('');
}

function makeAwsAccessKey() {
  return ['AKIA', 'IOSFODNN7EXAMPLE'].join('');
}

function makePrivateKeyHeader() {
  return ['-----BEGIN', 'RSA PRIVATE', 'KEY-----'].join(' ');
}

function run(command, args, cwd) {
  return spawnSync(command, args, {
    cwd,
    encoding: 'utf8',
  });
}

function createTempRepo() {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'gitguard-repo-'));
  const result = run('git', ['init', '-q'], repo);
  assert.equal(result.status, 0, result.stderr);
  return repo;
}

function removeTempRepo(repo) {
  fs.rmSync(repo, { recursive: true, force: true });
}

test('catches openai key', () => {
  const hits = scanContent(`const k = "${makeOpenAIKey()}";`, 'a.js');
  assert.equal(hits.length, 1);
  assert.equal(hits[0].ruleId, 'OPENAI_KEY');
});

test('catches google api key', () => {
  const fakeKey = 'AIza' + 'SyD1234567890abcdefghijklmnopqrstuv';
  const hits = scanContent(`key="${fakeKey}"`, 'b.js');
  assert.equal(hits.length, 1);
  assert.equal(hits[0].ruleId, 'GOOGLE_API_KEY');
});

test('ignores env var reference', () => {
  const hits = scanContent('const k = process.env.OPENAI_API_KEY;', 'c.js');
  assert.equal(hits.length, 0);
});

test('catches AWS access key', () => {
  const hits = scanContent(`const awsKey = "${makeAwsAccessKey()}";`, 'aws.js');
  assert.equal(hits.length, 1);
  assert.equal(hits[0].ruleId, 'AWS_KEY');
});

test('catches GitHub token', () => {
  const token = `ghp_${'a'.repeat(36)}`;
  const hits = scanContent(`const token = "${token}";`, 'github.js');
  assert.equal(hits.some((hit) => hit.ruleId === 'GITHUB_TOKEN'), true);
});

test('catches private key header', () => {
  const hits = scanContent(makePrivateKeyHeader(), 'private.pem');
  assert.equal(hits.length, 1);
  assert.equal(hits[0].ruleId, 'PRIVATE_KEY');
});

test('ignores a file listed in .gitguardignore', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gitguard-'));
  const ignoredFile = path.join(tempDir, 'ignored.js');

  try {
    fs.writeFileSync(path.join(tempDir, '.gitguardignore'), 'ignored.js\n');
    fs.writeFileSync(ignoredFile, `const k = "${makeOpenAIKey()}";`);

    assert.deepEqual(scanDirectory(tempDir), []);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('scanContent returns safe metadata', () => {
  const secret = makeOpenAIKey();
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

test('catches unquoted hardcoded secrets', () => {
  const hits = scanContent('password=abcdefghijklmnop', 'config.env');
  assert.equal(hits.some((hit) => hit.ruleId === 'UNQUOTED_SECRET'), true);
});

test('does not flag environment variable references', () => {
  const hits = scanContent('password=$PASSWORD\napi_key=process.env.API_KEY', 'config.env');
  assert.equal(hits.length, 0);
});

test('ignores only exact paths and directory boundaries', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gitguard-ignore-'));
  const ignoredDir = path.join(tempDir, 'fixtures');
  const lookalikeFile = path.join(tempDir, 'fixtures-other.js');

  try {
    fs.mkdirSync(ignoredDir);
    fs.writeFileSync(path.join(tempDir, '.gitguardignore'), 'fixtures/\n');
    fs.writeFileSync(path.join(ignoredDir, 'secret.js'), `const k = "${makeOpenAIKey()}";`);
    fs.writeFileSync(lookalikeFile, `const k = "${makeOpenAIKey()}";`);

    const hits = scanDirectory(tempDir);
    assert.equal(hits.length, 1);
    assert.equal(hits[0].file, 'fixtures-other.js');
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('scanStaged reads secret-bearing staged content instead of the working tree', () => {
  const repo = createTempRepo();

  try {
    const secretPath = path.join(repo, 'config.js');
    fs.writeFileSync(secretPath, `const k = "${makeOpenAIKey()}";`);
    assert.equal(run('git', ['add', 'config.js'], repo).status, 0);
    fs.writeFileSync(secretPath, 'const k = process.env.API_KEY;\n');

    const hits = require('../src/scanner').scanStaged(repo);
    assert.equal(hits.some((hit) => hit.ruleId === 'OPENAI_KEY'), true);
  } finally {
    removeTempRepo(repo);
  }
});

test('scanStaged includes renamed files', () => {
  const repo = createTempRepo();

  try {
    const secretPath = path.join(repo, 'old.js');
    fs.writeFileSync(secretPath, `const k = "${makeOpenAIKey()}";`);
    assert.equal(run('git', ['add', 'old.js'], repo).status, 0);
    assert.equal(run('git', ['mv', 'old.js', 'renamed.js'], repo).status, 0);

    const hits = require('../src/scanner').scanStaged(repo);
    assert.equal(hits.some((hit) => hit.file === 'renamed.js'), true);
  } finally {
    removeTempRepo(repo);
  }
});

test('scanStaged skips deleted, binary and oversized files', () => {
  const repo = createTempRepo();

  try {
    fs.writeFileSync(path.join(repo, 'deleted.js'), `const k = "${makeOpenAIKey()}";`);
    fs.writeFileSync(path.join(repo, 'binary.bin'), Buffer.from([0, 0x73, 0x6b, 0x2d]));
    fs.writeFileSync(path.join(repo, 'oversized.js'), 'x'.repeat(1024 * 1024 + 1));
    assert.equal(run('git', ['add', '.'], repo).status, 0);
    fs.unlinkSync(path.join(repo, 'deleted.js'));
    assert.equal(run('git', ['add', '-u'], repo).status, 0);

    assert.deepEqual(require('../src/scanner').scanStaged(repo), []);
  } finally {
    removeTempRepo(repo);
  }
});

test('pre-commit hook install and removal are safe and idempotent', () => {
  const repo = createTempRepo();
  const hookPath = path.join(repo, '.git', 'hooks', 'pre-commit');

  try {
    assert.equal(run(process.execPath, [CLI_PATH, 'init'], repo).status, 0);
    assert.equal(fs.existsSync(hookPath), true);
    assert.equal(run(process.execPath, [CLI_PATH, 'init'], repo).status, 0);
    assert.equal(run(process.execPath, [CLI_PATH, 'remove'], repo).status, 0);
    assert.equal(fs.existsSync(hookPath), false);
  } finally {
    removeTempRepo(repo);
  }
});

test('installed pre-commit hook blocks staged secrets', () => {
  const repo = createTempRepo();

  try {
    assert.equal(run(process.execPath, [CLI_PATH, 'init'], repo).status, 0);
    fs.writeFileSync(path.join(repo, 'secret.js'), `const k = "${makeOpenAIKey()}";`);
    assert.equal(run('git', ['add', 'secret.js'], repo).status, 0);

    const result = run('git', [
      '-c',
      'user.name=GitGuard Test',
      '-c',
      'user.email=test@example.com',
      'commit',
      '-m',
      'test',
    ], repo);

    assert.equal(result.status, 1);
  } finally {
    removeTempRepo(repo);
  }
});

test('install refuses to overwrite an existing hook', () => {
  const repo = createTempRepo();
  const hookPath = path.join(repo, '.git', 'hooks', 'pre-commit');

  try {
    fs.writeFileSync(hookPath, '#!/bin/sh\necho existing\n');
    const result = run(process.execPath, [CLI_PATH, 'init'], repo);
    assert.equal(result.status, 1);
    assert.equal(fs.readFileSync(hookPath, 'utf8'), '#!/bin/sh\necho existing\n');
  } finally {
    removeTempRepo(repo);
  }
});

test('terminal reports redact secret-like file names', () => {
  const repo = createTempRepo();
  const secret = makeAwsAccessKey();
  const secretPath = path.join(repo, `${secret}.js`);

  try {
    fs.writeFileSync(secretPath, `const key = "${secret}";`);
    assert.equal(run('git', ['add', '.'], repo).status, 0);

    const result = run(process.execPath, [CLI_PATH, '--staged'], repo);
    const output = `${result.stdout}${result.stderr}`;
    assert.equal(result.status, 1);
    assert.equal(output.includes(secret), false);
  } finally {
    removeTempRepo(repo);
  }
});
