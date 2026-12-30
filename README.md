# gitguard

Small zero-dependency Node CLI that catches hardcoded API keys and secrets before you commit them to git.

Built it because I got tired of accidentally staging `.env` values and test keys in college projects.

## Installation

Requires Node.js 22.x or 24.x.

```bash
git clone https://github.com/Pravinkumarin/gitguard.git
cd gitguard
npm test
```

To use GitGuard in another repository, run the CLI directly from this checkout:

```bash
node /path/to/gitguard/bin/gitguard.js scan /path/to/repository
```

## Usage

Scan a repository or folder:

```bash
node bin/gitguard.js scan /path/to/repo
```

Install GitGuard as a pre-commit hook in the repository you want to protect:

```bash
node /path/to/gitguard/bin/gitguard.js init
```

Run this command from the repository where the hook should be installed. GitGuard scans files staged in Git's index and blocks the commit if it finds a likely secret.

Remove only a GitGuard-managed pre-commit hook:

```bash
node /path/to/gitguard/bin/gitguard.js remove
```

Run the removal command from the repository where GitGuard was installed.

## Supported secret types

GitGuard detects common patterns for:

- OpenAI keys
- GitHub tokens
- AWS access keys
- Google API keys
- RSA, EC, DSA, and OpenSSH private key headers
- Common hardcoded API key, secret, password, passphrase, and token assignments

## Ignoring false positives

Create a `.gitguardignore` file in your repo root and list paths line by line:

```text
test/fixtures/
docs/examples.md
```

Ignored entries are matched as exact paths or directory prefixes.

## Limitations

`gitguard` is a lightweight preventive layer for catching common hardcoded keys before committing. It is not a replacement for dedicated secret scanners like Gitleaks or TruffleHog, and it does not scan past git commit history.

## License

MIT
