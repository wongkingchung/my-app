# Deployment Runbook — GitHub → AWS Amplify CI/CD

Repeatable procedure for deploying a Vite + React app with a protected
GitHub → Amplify pipeline. No secrets in this file; all identity-specific
values are marked as `<placeholders>`.

**Stack:** Vite + React (static, output `dist/`) · AWS Amplify Gen 3 hosting ·
GitHub (rulesets + PR previews as UAT)

---

## 0. Prerequisites (once per machine)

- Node.js 22+, npm
- AWS CLI v2 (latest) — `aws amplifygen3` is built in
- GitHub CLI (`gh`)
- Company AWS access: sign in with the **company email** (`aws login`),
  confirm the project region in AWS Settings → project → Overview
- GitHub access: member of the company **organization**, with permission to
  create repos and rulesets

## 1. Create and push the repository

```bash
npm create vite@latest <app-name> -- --template react
cd <app-name> && npm install
# ...build the app, verify: npm run build

gh auth login                      # browser sign-in, company GitHub account
git init -b main && git add . && git commit -m "Initial commit"
gh repo create <org>/<app-name> --public --source . --remote origin --push
```

## 2. Connect Amplify (one-time, admin)

```bash
aws amplifygen3 app list           # verify credentials first
aws amplifygen3 create --name <app-name> --git . --git-branch main
```

First run prints a link to install the **AWS Amplify Gen 3 GitHub App** on
the org — complete it in the browser, then re-run the command. Verify:

```bash
aws amplifygen3 app get --app <app-name>     # repo, branch, build settings
```

Expected: production tracks `main` (push deploys), preview tracks every
other branch, production URL `https://<app>.amplify.app` is live.

## 3. Tune preview: build each PR commit once

```bash
aws amplifygen3 env edit --deploy-on-push disable \
  --deploy-on-pull-request enable --env preview
```

## 4. Protect the production branch (GitHub ruleset)

Create a ruleset on the default branch (`gh api repos/<org>/<app>/rulesets
--method POST --input ruleset.json`):

- Block deletions and force pushes
- Require PR with **1 approval**; dismiss stale approvals on new push
- Require status check `Amplify Gen 3: <app-name> (preview)`, source pinned
  to the `aws-amplify-gen-3` GitHub App (get its `integration_id` from any
  PR check run); require branches up to date before merging
- Add `CODEOWNERS` naming the approving **team** (e.g.
  `@<org>/tech-leads`), never a single person

> Add the required-status-check rule only **after** the first PR build has
> run — otherwise merges block on a check that has never existed.

## 5. Verify end-to-end

1. Push a trivial change on `feat/test`, open a PR
2. Confirm: Amplify comments with a preview URL; the check passes
3. Confirm: merge without approval is blocked
4. Approve (second account) → merge → production URL updates

## 6. Custom domain (when ready)

```bash
aws amplifygen3 domain add <app>.<company-domain> -e production
```

- TLS certificate is provisioned and renewed by Amplify
- With external (company) DNS: hand the printed records to IT; if the domain
  has CAA records they must allow Amazon certificate issuance
- Verify: `aws amplifygen3 domain verify <domain> --watch --timeout 10m`

---

## Day-to-day flow (developers — no AWS access needed)

```
git checkout -b feat/<name>  →  code, commit, push  →  open PR
  → Amplify posts preview URL on the PR (UAT happens here)
  → approval by CODEOWNERS team  →  merge  →  production deploys
```

Developers need **GitHub access only**. AWS access is tiered: none by
default, read-only for debugging if needed, ops only for internal admins.
Never share personal credentials; every human gets their own identity.

## Handover / bus factor

- 2+ org owners on GitHub and 2+ team members on the AWS project from day one
- Pipeline is identity-independent (service roles + GitHub App): it survives
  any individual leaving — handover is just removing access
- This file lives in the repo, so the procedure travels with the code

## Gotchas learned the hard way

- `gh` and `aws` may not be on PATH right after install — open a new shell
- GitHub App authorization cannot be done from the CLI — browser only
- Both push + PR triggers on preview = every PR commit builds twice
- A repo rooted in the wrong folder: check `git rev-parse --show-toplevel`
- Region: apps live where they were created; `app list` in the wrong region
  shows nothing
