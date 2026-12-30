# gitguard

Small zero-dependency Node CLI that catches hardcoded API keys and secrets before you commit them to git.

Built it because I got tired of accidentally staging `.env` values and test keys in college projects.

## Setup

Requires Node 18+.

```bash
git clone https://github.com/Pravinkumarin/gitguard.git
cd gitguard
npm test
```

## Usage

Scan a folder:

```bash
node bin/gitguard.js scan /path/to/repo
```

Install as a pre-commit hook inside any git repo:

```bash
node /path/to/gitguard/bin/gitguard.js init
```

After that, `git commit` checks staged files automatically and stops the commit if something looks like a secret.

## Ignoring false positives

Create a `.gitguardignore` file in your repo root and list paths line by line:

```text
test/fixtures/
docs/examples.md
```

## License

MIT
