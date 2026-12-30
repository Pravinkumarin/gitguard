const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { SECRET_RULES, IGNORED_DIRS, IGNORED_FILES } = require('./rules');

const MAX_FILE_BYTES = 1024 * 1024;

function loadIgnoreList(rootDir) {
  const ignorePath = path.join(rootDir, '.gitguardignore');
  if (!fs.existsSync(ignorePath)) return [];

  return fs
    .readFileSync(ignorePath, 'utf8')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'));
}

function isIgnored(relPath, ignoreList) {
  const normalized = relPath.replace(/\\/g, '/');
  return ignoreList.some((entry) => {
    const normalizedEntry = entry.replace(/\\/g, '/').replace(/^\.\/+/, '').replace(/\/+$/, '');
    return normalized === normalizedEntry ||
      normalized.startsWith(`${normalizedEntry}/`);
  });
}

function scanContent(content, filePath) {
  const text = Buffer.isBuffer(content) ? content.toString('utf8') : content;
  const findings = [];
  const lines = text.split(/\r?\n/);

  lines.forEach((line, i) => {
    for (const rule of SECRET_RULES) {
      rule.pattern.lastIndex = 0;
      if (rule.pattern.test(line)) {
        findings.push({
          file: filePath,
          line: i + 1,
          ruleId: rule.id,
          severity: rule.severity,
        });
      }
    }
  });

  return findings;
}

function isBinary(content) {
  return content.subarray(0, 8192).includes(0);
}

function walk(dir, rootDir, ignoreList, results = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!IGNORED_DIRS.has(entry.name)) walk(fullPath, rootDir, ignoreList, results);
    } else if (entry.isFile() && !IGNORED_FILES.has(entry.name)) {
      const relPath = path.relative(rootDir, fullPath);
      if (!isIgnored(relPath, ignoreList)) results.push(fullPath);
    }
  }
  return results;
}

function scanDirectory(targetDir) {
  const ignoreList = loadIgnoreList(targetDir);
  const files = walk(targetDir, targetDir, ignoreList);
  let findings = [];

  for (const file of files) {
    const rel = path.relative(targetDir, file);

    try {
      const stats = fs.statSync(file);
      if (stats.size > MAX_FILE_BYTES) continue;

      const content = fs.readFileSync(file);
      if (isBinary(content)) continue;
      findings = findings.concat(scanContent(content, rel));
    } catch {
      continue;
    }
  }

  return findings;
}

function runGit(args, options = {}) {
  const result = spawnSync('git', args, {
    cwd: options.cwd,
    encoding: options.encoding,
    maxBuffer: 10 * 1024 * 1024,
  });

  if (result.error) throw result.error;
  if (result.status !== 0) {
    const error = (result.stderr || '').toString().trim();
    throw new Error(error || `git ${args[0]} failed`);
  }

  return result.stdout;
}

function getStagedPaths(root) {
  const output = runGit([
    'diff',
    '--cached',
    '--name-only',
    '-z',
    '--diff-filter=ACMR',
    '--find-renames',
  ], { cwd: root, encoding: null });

  return output
    .toString('utf8')
    .split('\0')
    .filter(Boolean);
}

function getIndexBlob(root, file) {
  const output = runGit(['ls-files', '--stage', '-z', '--', file], {
    cwd: root,
    encoding: null,
  });
  const records = output
    .toString('utf8')
    .split('\0')
    .filter(Boolean);

  for (const record of records) {
    const tabIndex = record.indexOf('\t');
    if (tabIndex === -1) continue;

    const metadata = record.slice(0, tabIndex).split(' ');
    const stage = metadata[2];
    if (stage !== '0') continue;

    const mode = metadata[0];
    if (mode === '160000') return null;
    return metadata[1];
  }

  return null;
}

function scanIndexBlob(root, oid) {
  const sizeOutput = runGit(['cat-file', '-s', oid], {
    cwd: root,
    encoding: 'utf8',
  });
  const size = Number.parseInt(sizeOutput.trim(), 10);
  if (!Number.isFinite(size) || size > MAX_FILE_BYTES) return null;

  return runGit(['cat-file', 'blob', oid], {
    cwd: root,
    encoding: null,
  });
}

function scanStaged(root = process.cwd()) {
  const ignoreList = loadIgnoreList(root);
  const files = getStagedPaths(root);
  let findings = [];

  for (const file of files) {
    if (isIgnored(file, ignoreList) || IGNORED_FILES.has(path.basename(file))) continue;

    try {
      const oid = getIndexBlob(root, file);
      if (!oid) continue;

      const content = scanIndexBlob(root, oid);
      if (!content || isBinary(content)) continue;
      findings = findings.concat(scanContent(content, file));
    } catch {
      continue;
    }
  }

  return findings;
}

module.exports = { scanContent, scanDirectory, scanStaged };
