# gitguard

Small zero-dependency Node CLI that catches hardcoded API keys and secrets before you commit them to git.

Built it because I got tired of accidentally staging `.env` values and test keys in college projects.

## Setup

Requires Node 22+.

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

Remove the hook with:

```bash
node /path/to/gitguard/bin/gitguard.js remove
```

## Ignoring false positives

Create a `.gitguardignore` file in your repo root and list paths line by line:

```text
test/fixtures/
docs/examples.md
```

## Limitations

`gitguard` is a lightweight preventive layer for catching common hardcoded keys before committing. It is not a replacement for dedicated secret scanners like Gitleaks or TruffleHog, and it does not scan past git commit history.

## License

MIT
