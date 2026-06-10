# AGENTS.md

This repository contains a local, guarded AI development workflow framework. Codex agents working here must follow these rules.

## Default Workflow

- Start with read-only analysis before modifying files.
- For ambiguous tasks, write a short plan before making changes.
- Make the smallest practical change that satisfies the user request.
- Prefer existing project structure and patterns over new abstractions.
- Do not add production dependencies unless the user explicitly approves them.

## Git And Release Safety

- Do not execute destructive git commands such as reset, path checkout, or force-push operations unless the user explicitly requests the exact operation.
- Do not push or create PRs except through explicit user commands such as `cx push --yes`, `cx pr --yes`, or a user message that names the exact Git remote/branch and includes `--yes`.
- GitHub uploads may use ordinary Git commands only when the user explicitly names the target remote/branch and includes `--yes`; never force-push unless the user explicitly requests the exact force-push operation.
- Vercel demo or staging deployments may be prepared or run only when the user explicitly names the target project/environment or URL intent and includes `--yes`.
- A user message with the exact target and `--yes` is the required confirmation for GitHub upload and Vercel demo/staging deployment; do not stop for a second confirmation unless secrets, destructive database changes, force-push, merge, release, or production data are involved.
- Before a Vercel demo/staging deployment, run `pnpm run build` and the relevant tests for the changed surface. Environment variables must be configured outside the repo; do not read, print, commit, or expose secrets.
- If Vercel deployment protection, missing environment variables, or database setup blocks a public demo URL, use authenticated Vercel CLI checks only when already available, never print bypass tokens, and report the exact blocker.
- Do not merge or release; those execution paths are not implemented.
- This MVP must not implement merge, release, MCP, or automatic Codex execution outside the guarded `cx run --yes` flow.
- PRs must be draft by default and protected branches must be refused for PR head branches. Direct pushes to protected branches are refused unless the user names the exact remote and branch with `--yes`, the push is non-forced, and the branch protection policy is known to permit it.
- PR review is read-only analysis only; do not auto-fix findings during `cx pr-review`.
- Do not read, print, commit, or otherwise expose secrets.
- CI analysis must start read-only through `cx ci-analyze`.
- CI fixes must be based on a saved analysis result and must not loop indefinitely.
- `cx fix-ci` must not commit, push, create PRs, merge, release, or deploy.
- Profile and config changes must not enable merge or release paths. Vercel demo/staging deployment paths may be enabled only by explicit user request and must keep the confirmation gates above.
- `cx init` is dry-run by default and must not overwrite existing target files unless `--force` is supplied.
- Resource sync must protect user local edits by default and record `.cx/resource-lock.yaml`.
- Do not overwrite existing AGENTS, skills, policies, prompts, docs, or templates unless the user explicitly uses the guarded overwrite flags.
- Do not install skills from the network or from remote URLs.
- New skills must pass `cx skill-lint`.
- New or changed routing rules must update `evals/golden_prompts.yaml` and pass `cx eval`.
- `cx project-kickoff` only generates planning documents; it must not generate business code.
- `cx task-new` only creates local task cards; it must not execute the task.
- `cx readiness` is a pre-work check and must not modify files.
- Do not weaken safety boundaries just to make tests pass.
- Do not fix unrelated lint, historical issues, or broad refactors while handling CI failures.
- Do not modify secrets, permission models, or deployment configuration unless the user explicitly requests it and approval gates pass.

## Change Policy

- Bug fixes require regression tests when a test can reasonably cover the behavior.
- Features require tests and necessary documentation updates.
- Refactors must preserve behavior and should include test coverage or a clear verification note.
- Keep edits scoped to files relevant to the task.
- For CI failures, stop when the issue requires credentials, permissions, external services, infrastructure, release systems, or deployment environments.

## End Of Task Report

Every final response must include:

- Files changed.
- Tests run.
- Docs decision.
- Risks or follow-up concerns.

# smart-menu-mvp Agent Rules

This project follows the root `AGENTS.md` rules plus Smart Menu domain rules.

# Smart Menu MVP Domain Rules

- Version 1 only implements restaurant ordering and order receiving.
- Do not implement real online payment.
- Do not integrate Stripe.
- Do not integrate POS systems.
- Do not build a full cash register.
- Do not implement complex AI.
- Do not let AI decide prices or invent menu items.
- Menu items, prices, tax rates, and allergens must be structured data.
- The backend must revalidate sold-out state, price, tax rate, and table session before accepting an order.
- Order items must store order-time name, unit price, tax rate, and tax amount snapshots.
- Store money as integer cents, not floating-point prices.
- Allergens must be displayed specifically and visibly.
- `payment_status` must be an enum or explicit state, not a boolean.
- Version 1 payment is handled by the restaurant's existing terminal or cash process.
- Payment, POS, electronic receipt, and AI features are reserved for later explicit tasks and reviews.


## Implementation Rules

- Keep business rules in `src/server/services`.
- Keep database access in repositories.
- Keep page components thin.
- API routes must return `{ data }` or `{ error: { code, message, details? } }`.
- Do not trust client-submitted price, tax, sold-out, or table session state.
- Do not break the Phase 1 data model boundaries: cents for money, Decimal tax rates, structured allergens, translation tables, table sessions, and order snapshots.
- All order-related changes must run pricing and order service tests.
- All menu-related changes must consider allergens, sold-out state, tax rates, and multilingual content.
- All payment, POS, receipt, invoice, or AI-related requests must start with a design task and review. Do not implement them directly inside ordinary feature work.
- Guest flow changes must preserve: sold-out items cannot be added to cart, order submission revalidates sold-out state, order submission reloads current price and tax rate, no payment button appears, allergens remain visible, and closed table sessions cannot submit orders.
- Staff and kitchen changes must preserve the status flow: submitted orders require staff accept/reject, kitchen may move accepted orders to preparing/ready, and served remains a staff action.
- Admin changes must keep menu data structured: translations, cents prices, Decimal tax rates, concrete allergens, dietary tags, sold-out state, and recommendation flags must not be replaced by free-text shortcuts.
- Set menus must use structured modifier groups/options. Do not model entree/plat/dessert choices as free-text notes, validate admin choice groups before saving, and keep admin edits auditable.
- Public menu publish readiness must treat invalid set-menu structures as blockers, the same way it treats unresolved allergens, dietary tags, TVA, translations, and price issues.
- Bulk menu review actions may only confirm rows that have no remaining structured flags after the proposed confirmation. Do not auto-approve TVA, allergen, dietary, alcohol, or set-menu conflicts, and keep large-menu audit history grouped rather than one audit entry per row.
- Locked menu publication snapshots are immutable sign-off records. Do not mutate old `MenuPublication` snapshots; menu edits must create a new version and audit trail.
- Menu import changes must stay dry-run by default, must require explicit `--apply` before writing the database, and must reject missing prices, unknown allergens, unknown dietary tags, duplicate SKUs, duplicate translated names, and unconfigured TVA names.
- Menu import files must not contain secrets, payment provider credentials, POS credentials, AI prompts, or customer personal data.
- The current staff/admin actor is a mock helper only. Do not describe it as production authentication.
- Staff, kitchen, and admin APIs must require an authenticated session and restaurant-scoped authorization.
- Do not reintroduce mock actor access into staff/admin/admin-write routes except inside isolated tests.
- Integration tests must use `TEST_DATABASE_URL`; do not point tests at a shared production or staging database.
- Staging and public demo preparation may add docs and examples. A Vercel demo/staging deployment may run only under the Git And Release Safety gates above; do not create release automation.
- Database migrations must be reviewed manually. Do not run migration commands against staging or production without an explicit user request and backup plan.
- Demo passwords must remain local-only and must be rejected for production-style runtime configuration.
- Auth changes must preserve restaurant-scoped access and disabled-user blocking.
- Auth session management must not expose raw session tokens.
- Auth session metadata must not store or display raw user-agent strings or raw IP addresses; use hashed fingerprints and coarse labels only.
- Session trust and risk fields are manual review aids only. They must not bypass MFA, role checks, restaurant scope, disabled-user blocking, or password verification.
- Invitation and password reset flows must store only hashed tokens and must not print or persist full one-time URLs.
- MFA secrets must be encrypted at rest and must require `AUTH_SECRET` outside local development.
- MFA recovery codes must be one-time only, shown only at generation, and stored only as hashes.
- Login, password reset, and MFA challenge routes must keep basic rate-limit protection.
- Admin audit logs and email delivery metadata must not store raw passwords, invitation tokens, reset tokens, MFA secrets, session tokens, or secrets.
- Public order submission must keep idempotency protection with `clientRequestId`; duplicate taps or retries must not create duplicate orders, status logs, or kitchen tickets.
- Mobile E2E may start a local app server for validation, but must not deploy or expose real secrets.
