#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const { scanDirectory, scanStaged } = require('../src/scanner');
const { SECRET_RULES } = require('../src/rules');

const args = process.argv.slice(2);
const cmd = args[0] || 'scan';
const HOOK_MARKER = '# gitguard managed pre-commit hook';

function shellQuoteDouble(value) {
  return value
    .replace(/\\/g, '/')
    .replace(/(["$`])/g, '\\$1');
}

function redactSecrets(value) {
  let result = String(value);
  for (const rule of SECRET_RULES) {
    rule.pattern.lastIndex = 0;
    result = result.replace(rule.pattern, '[REDACTED]');
  }
  return result;
}

function installHook() {
  const hooksDir = path.join(process.cwd(), '.git', 'hooks');
  if (!fs.existsSync(hooksDir)) {
    console.error('error: .git/hooks not found. run this inside a git repo.');
    process.exit(1);
  }

  const hookPath = path.join(hooksDir, 'pre-commit');
  const scriptPath = shellQuoteDouble(path.resolve(__filename));
  const nodePath = shellQuoteDouble(process.execPath);
  const script = `#!/bin/sh\n${HOOK_MARKER}\nexec "${nodePath}" "${scriptPath}" --staged\n`;

  if (fs.existsSync(hookPath)) {
    const existing = fs.readFileSync(hookPath, 'utf8');
    if (!existing.includes(HOOK_MARKER)) {
      console.error('error: a pre-commit hook already exists. gitguard will not overwrite it.');
      process.exit(1);
    }
  }

  fs.writeFileSync(hookPath, script, { mode: 0o755 });
  console.log('installed pre-commit hook at .git/hooks/pre-commit');
}

function removeHook() {
  const hooksDir = path.join(process.cwd(), '.git', 'hooks');
  const hookPath = path.join(hooksDir, 'pre-commit');

  if (!fs.existsSync(hookPath)) {
    console.log('no pre-commit hook is installed');
    return;
  }

  const existing = fs.readFileSync(hookPath, 'utf8');
  if (!existing.includes(HOOK_MARKER)) {
    console.error('error: the existing pre-commit hook is not managed by gitguard.');
    process.exit(1);
  }

  fs.unlinkSync(hookPath);
  console.log('removed gitguard pre-commit hook');
}

function report(findings) {
  if (findings.length === 0) {
    console.log('clean: no secrets found');
    process.exit(0);
  }

  console.error(`\nblocked: ${findings.length} possible secret(s) found\n`);
  for (const f of findings) {
    const safeFile = redactSecrets(f.file);
    console.error(`  ${f.severity.padEnd(8)} ${f.ruleId.padEnd(18)} ${safeFile}:${f.line}`);
  }
  console.error('\nremove them or add the file to .gitguardignore\n');
  process.exit(1);
}

if (cmd === 'init') {
  installHook();
} else if (cmd === 'remove') {
  removeHook();
} else if (cmd === '--staged') {
  report(scanStaged());
} else {
  const target = path.resolve(process.cwd(), cmd === 'scan' ? args[1] || '.' : cmd);
  report(scanDirectory(target));
}
