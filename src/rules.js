const SECRET_RULES = [
  {
    id: 'OPENAI_KEY',
    severity: 'HIGH',
    pattern: /\bsk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{20,}\b/g,
  },
  {
    id: 'GITHUB_TOKEN',
    severity: 'HIGH',
    pattern: /\bgh[pousr]_[A-Za-z0-9]{36,255}\b/g,
  },
  {
    id: 'AWS_KEY',
    severity: 'HIGH',
    pattern: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g,
  },
  {
    id: 'GOOGLE_API_KEY',
    severity: 'HIGH',
    pattern: /\bAIza[0-9A-Za-z_-]{35}\b/g,
  },
  {
    id: 'PRIVATE_KEY',
    severity: 'CRITICAL',
    pattern: /-----BEGIN (?:RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----/g,
  },
  {
    id: 'HARDCODED_SECRET',
    severity: 'MEDIUM',
    pattern: /\b(?:api[_-]?key|secret|password|passwd|token)\b\s*[:=]\s*(['"`])(?!process\.env(?:\.|\[)|\$(?:\{)?[A-Za-z_])([A-Za-z0-9_./+=:@%-]{16,})\1/gi,
  },
  {
    id: 'UNQUOTED_SECRET',
    severity: 'MEDIUM',
    pattern: /\b(?:api[_-]?key|secret|password|passwd|token)\b\s*[:=]\s*(?!process\.env(?:\.|\[)|\$(?:\{)?[A-Za-z_])([A-Za-z0-9_./+=:@%-]{16,})(?:\s*(?:[#;]|$))/gi,
  },
];

const IGNORED_DIRS = new Set([
  'node_modules',
  '.git',
  '.next',
  'dist',
  'build',
  'coverage',
]);

const IGNORED_FILES = new Set([
  'package-lock.json',
  'yarn.lock',
  'pnpm-lock.yaml',
]);

module.exports = { SECRET_RULES, IGNORED_DIRS, IGNORED_FILES };
