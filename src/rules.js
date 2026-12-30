const SECRET_RULES = [
  {
    id: 'OPENAI_KEY',
    severity: 'HIGH',
    pattern: /sk-[a-zA-Z0-9_-]{20,}/g,
  },
  {
    id: 'GITHUB_TOKEN',
    severity: 'HIGH',
    pattern: /gh[pousr]_[A-Za-z0-9_]{36,}/g,
  },
  {
    id: 'AWS_KEY',
    severity: 'HIGH',
    pattern: /AKIA[0-9A-Z]{16}/g,
  },
  {
    id: 'GOOGLE_API_KEY',
    severity: 'HIGH',
    pattern: /AIza[0-9A-Za-z\-_]{35}/g,
  },
  {
    id: 'PRIVATE_KEY',
    severity: 'CRITICAL',
    pattern: /-----BEGIN (RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----/g,
  },
  {
    id: 'HARDCODED_SECRET',
    severity: 'MEDIUM',
    pattern: /(api[_-]?key|secret|password|token)\s*[:=]\s*['"`][A-Za-z0-9_\-]{16,}['"`]/gi,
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
