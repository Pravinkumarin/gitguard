#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const { scanDirectory, scanStaged } = require('../src/scanner');

const args = process.argv.slice(2);
const cmd = args[0] || 'scan';

function installHook() {
  const hooksDir = path.join(process.cwd(), '.git', 'hooks');
  if (!fs.existsSync(hooksDir)) {
    console.error('error: .git/hooks not found. run this inside a git repo.');
    process.exit(1);
  }

  const hookPath = path.join(hooksDir, 'pre-commit');
  const scriptPath = path.resolve(__filename).replace(/\\/g, '/');
  fs.writeFileSync(hookPath, `#!/bin/sh\nnode "${scriptPath}" --staged\n`, {
    mode: 0o755,
  });
  console.log('installed pre-commit hook at .git/hooks/pre-commit');
}

function report(findings) {
  if (findings.length === 0) {
    console.log('clean: no secrets found');
    process.exit(0);
  }

  console.error(`\nblocked: ${findings.length} possible secret(s) found\n`);
  for (const f of findings) {
    console.error(`  ${f.severity.padEnd(8)} ${f.ruleId.padEnd(18)} ${f.file}:${f.line}`);
  }
  console.error('\nremove them or add the file to .gitguardignore\n');
  process.exit(1);
}

if (cmd === 'init') {
  installHook();
} else if (cmd === '--staged') {
  report(scanStaged());
} else {
  const target = path.resolve(process.cwd(), cmd === 'scan' ? args[1] || '.' : cmd);
  report(scanDirectory(target));
}
