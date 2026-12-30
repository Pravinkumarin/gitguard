const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const { SECRET_RULES, IGNORED_DIRS, IGNORED_FILES } = require('./rules');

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
  return ignoreList.some((entry) => normalized === entry || normalized.startsWith(entry));
}

function scanContent(content, filePath) {
  const findings = [];
  const lines = content.split(/\r?\n/);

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

function walk(dir, results = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!IGNORED_DIRS.has(entry.name)) walk(fullPath, results);
    } else if (entry.isFile() && !IGNORED_FILES.has(entry.name)) {
      results.push(fullPath);
    }
  }
  return results;
}

function scanDirectory(targetDir) {
  const ignoreList = loadIgnoreList(targetDir);
  const files = walk(targetDir);
  let findings = [];

  for (const file of files) {
    const rel = path.relative(targetDir, file);
    if (isIgnored(rel, ignoreList)) continue;

    try {
      const content = fs.readFileSync(file, 'utf8');
      if (content.includes('\0')) continue;
      findings = findings.concat(scanContent(content, rel));
    } catch {
      // skip unreadable files
    }
  }

  return findings;
}

function scanStaged() {
  const root = process.cwd();
  const ignoreList = loadIgnoreList(root);
  const out = execSync('git diff --cached --name-only --diff-filter=ACM', {
    encoding: 'utf8',
  });

  const files = out
    .split(/\r?\n/)
    .map((f) => f.trim())
    .filter((f) => f && !IGNORED_FILES.has(path.basename(f)));

  let findings = [];
  for (const file of files) {
    if (isIgnored(file, ignoreList) || !fs.existsSync(file)) continue;
    try {
      const content = fs.readFileSync(file, 'utf8');
      if (content.includes('\0')) continue;
      findings = findings.concat(scanContent(content, file));
    } catch {
      // skip unreadable files
    }
  }

  return findings;
}

module.exports = { scanContent, scanDirectory, scanStaged };
