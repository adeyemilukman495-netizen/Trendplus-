# TrendPulse AI Development Team Log

This file is the shared, asynchronous handoff point for AI-assisted development.

## Team roles

- **ChatGPT — Lead coordinator:** defines tasks, tracks decisions, coordinates fixes, and reports status to the project owner.
- **Claude — Development partner:** may inspect and implement approved changes in a dedicated branch or pull request.
- **GPT-6 — Independent reviewer:** reviews code, diffs, security, regressions, and test evidence; does not silently approve risky changes.

These are workflow roles, not a live group chat. The AIs do not automatically message one another. Each assistant must read and update this file (or the related GitHub issue/PR) when it has repository access. The project owner can relay this log when an assistant lacks GitHub access.

## Non-negotiable safeguards

1. Preserve existing features and user data.
2. Never run destructive database operations (DROP, TRUNCATE, destructive ALTER, broad DELETE, or equivalent) without explicit, informed approval.
3. Explain proposed changes and their impact before applying them.
4. Do not put Supabase service-role keys, access tokens, passwords, or other secrets in source files, issues, commits, or this log.
5. Use the Supabase publishable/anon key only in the browser where appropriate, and rely on correctly configured Row Level Security for data protection.
6. Prefer a separate branch and pull request for every change. Do not push unreviewed work directly to `main`.
7. Never claim a feature is tested unless the relevant test was actually run; record the test and result.
8. Do not merge or deploy without project-owner approval.

## Standard workflow

1. ChatGPT records a task and acceptance criteria below.
2. The implementing AI confirms scope, explains its proposed change, and works on a separate branch.
3. The implementer opens a pull request and records changed files, migration impact, and tests.
4. GPT-6 independently reviews the diff for correctness, security, accessibility, and regressions.
5. ChatGPT coordinates requested changes and updates the decision.
6. The project owner approves merge/deployment.

## Task and review entry template

Copy this template for each task:

### Task: [short name]
- **ID:** TP-###
- **Status:** Proposed / Approved / In progress / In review / Changes requested / Approved to merge / Done
- **Coordinator:** ChatGPT
- **Implementer:** Claude / ChatGPT / Human
- **Reviewer:** GPT-6
- **Scope:** [what will change]
- **Out of scope:** [what must not change]
- **Acceptance criteria:** [observable requirements]
- **Risk / database impact:** [none or exact additive migration details]
- **Proposed before implementation:** [explanation and approval]
- **Branch / PR:** [links]
- **Files changed:** [paths]
- **Tests run and results:** [commands/manual checks and outcomes]
- **GPT-6 review:** [findings, severity, file/line references]
- **Decision / owner approval:** [decision and date]

## Current baseline

- Repository: `adeyemilukman495-netizen/Trendplus-`
- Production/default branch: `main`
- Team setup branch: `ai-team/setup`
- This branch contains the shared workflow documentation, initial security review, and a staged authentication UI update. It has not changed main, deployed the site, or modified Supabase configuration, schema, or production data.

## Initial review queue

1. Inspect authentication and session handling, including Google sign-in and profile save.
2. Inspect Shorts upload flow and Supabase Storage policies.
3. Inspect comments, likes, views, and ownership checks.
4. Review RLS policies and ensure users cannot read or modify other users' private data.
5. Check frontend configuration for accidentally exposed secrets.
6. Verify GitHub Pages routing and Supabase authentication redirect URLs.

No item above is considered fixed or verified until the code and test evidence are reviewed.


## Initial independent review — 2026-11-25

GPT-6 completed a static first-pass review of the `main` branch. The findings and proposed (not applied) remediations are recorded in [SECURITY_REVIEW_INITIAL.md](./SECURITY_REVIEW_INITIAL.md).

Highest-priority findings:
- Shorts privacy choices are not persisted by the createShort client method, and the media bucket/public URL means database visibility does not make video bytes private.
- A push-triggered workflow can attempt to apply migrations to the production Supabase project from any branch.
- Two separate migration deployment workflows exist.
- Shorts-specific tables/columns are supplied by a separate SQL file, with unclear versioned setup order.
- Syntax validation currently runs on pushes, not pull requests.

Review was static only. No live database, browser, upload, or workflow execution was performed. No application code or database was changed. All fixes remain pending owner approval.


## Authentication screen implementation — 2026-11-25

- **Status:** Implemented on ai-team/setup; pending review and live testing.
- **Scope:** Reworked the existing Profile authentication area to match the supplied DeepSeek-style reference: dark full-screen layout, centered TrendPulse branding, rounded email/password fields, primary blue login button, clear sign-up switch, Google sign-in, password visibility toggle, and password-reset request.
- **Files changed:** profile.html, features.css, features.js, backend-client.js.
- **Preserved:** Existing profile editor, activity statistics, sign-out, Supabase email/password sign-up/sign-in, and Google OAuth flow.
- **Important provider note:** Apple sign-in is not displayed because the current client only implements Google OAuth and Apple provider setup has not been verified. Do not show a nonfunctional Apple button.
- **Database impact:** None. No SQL migration or Supabase schema change.
- **Production impact:** None. Changes are on the review branch only.
- **Tests:** Static code review only so far. Must test mobile layout, email signup/confirmation, password login, Google OAuth callback, password reset, and profile save against the published preview after approval.
- **Next:** Independent diff review, correct any issues, then continue the separate Shorts privacy/upload and migration-workflow fixes.

## Shorts, migration safety, and profile follow-up — 2026-11-25

- **Status:** Code changes staged on ai-team/setup; live Supabase migration and browser verification are still pending.
- **Shorts upload:** New Shorts upload to a new private Storage bucket (trendpulse-short-media). The app stores the object path, creates a one-hour signed playback URL after the Shorts row is visible under RLS, and removes the uploaded object if the database insert fails.
- **Shorts settings:** New Shorts persist visibility, comment permission, and download preference. The additive migration creates/ensures the privacy columns, short_likes and short_comments tables, row-level policies, private bucket, and Storage policies.
- **Legacy media:** Existing videos in the old public bucket are not moved or deleted; their original public URLs remain accessible. This avoids breaking already-posted videos. Owners should re-upload if they need private media storage.
- **Download note:** The download toggle controls the in-app download button only. It cannot prevent screen recording or copying media after a viewer has playback access.
- **Migration safety:** The former push-triggered production migration workflow is disabled. The canonical workflow is manual, restricted to main, serialized, uses the production GitHub Environment, and requires explicit confirmation that the existing manually-applied baseline is reconciled in Supabase migration history. The production Environment still needs required reviewers configured in GitHub repository settings.
- **Code checks:** JavaScript syntax validation now runs on pull requests and main pushes.
- **Profile save:** Duplicate usernames now return a clear message rather than a raw database error. Existing upsert/profile form remains.
- **Static tests:** backend-client.js and features.js parse successfully with JavaScript syntax checks; static assertions confirmed private upload, signed playback, persisted settings, migration policy, and PR workflow triggers.
- **Not tested:** Live Supabase SQL execution, Storage policy behaviour, email signup/confirmation, Google OAuth callback, password reset, profile save against the live database, and real device video playback. Do not mark these as passed until run.
- **No production changes:** No migration was executed, no Supabase secrets/settings were accessed, no production files were modified, and no user data was changed.

## Reliability, homepage performance, and database policy hardening — 2026-12-02

- **Status:** Implemented on `fix/home-engagement-resilience-dec-2026`; PR #138 is awaiting final CI and merge.
- **Homepage reliability:** Public Shorts, creator spotlight, and battle loading now starts independently of the signed-in account lookup. A temporary Auth lookup failure no longer prevents public discovery modules from loading.
- **Homepage performance:** Popular Shorts now retrieve nested `short_likes(count)` in the Shorts query instead of issuing one additional count request per Short.
- **Database policy cleanup:** Applied and recorded migrations `20261202002508` and `20261202002528`. Reviews and Shorts retain their existing row ownership and visibility rules, but overlapping permissive SELECT policies were removed by splitting write policies from public read policies. Supabase's multiple-permissive-policy warning is now clear.
- **Growth attribution hardening:** Applied and recorded migration `20261202002636`. The current public landing-attribution RPC now uses an empty search path, validates input, respects DNT and Global Privacy Control signals, and caps writes at 20 per pseudonymous visitor per day. The unused legacy RPC is no longer executable by browser roles.
- **Database verification:** Confirmed RLS is enabled on every public table. Verified the new attribution RPC rejects a DNT request and an invalid path. Re-ran Supabase issues after the migrations.
- **Remaining Supabase findings:** Leaked-password protection is still disabled and must be enabled in Supabase Auth settings by an authorised project owner. The remaining SECURITY DEFINER findings are retained only for RPCs that require privileged reads/writes; their grants and function bodies require individual review rather than blanket revocation. Forty-one unused-index notices are informational and were not dropped.
- **Migration safety:** The current production migration ledger does not fully match the historical migration filenames in the repository. This is documented in `supabase/README.md`; do not run `supabase db push` until the full history is reconciled.
- **CI:** Expanded JavaScript syntax checking to all first-party JS files, added Playwright browser regression coverage, and pinned the browser-test job to Ubuntu 24.04 because Playwright 1.56.1 does not support the newer Ubuntu 26.04 runner.
- **Browser tests:** Daily Duel account/guest flows, homepage feed regression tests, and a real 390px Playwright viewport test passed on the PR branch. The mobile test exposed that the header navigation was hidden at phone widths without a menu button; `navigation.js` now injects an accessible hamburger toggle, updates `aria-expanded`, closes on navigation, and supports Escape-to-close.
- **External deployment status:** The Cloudflare Workers GitHub App continues to report a failed build for its separate `trendpulse` Worker integration. The changed files do not include Worker source/config; Worker module syntax checks pass. This is not counted as a successful Cloudflare deployment.
- **No destructive data operations:** No tables, user rows, or media were deleted. No schema reset or storage migration was run.


## Community resilience, mobile navigation, and privacy copy — 2026-12-02

- **Community resilience:** The Community page now continues loading public community rooms if the current-account lookup temporarily fails. It shows a clear sign-in/retry explanation while preserving public room discovery. A Playwright fixture covers the auth-failure case.
- **Community state review:** The live database has one active user-created community; four old seeded rooms are archived. They were not silently reactivated because archived demo rooms should not be exposed without owner intent.
- **Mobile navigation:** Added a real accessible menu toggle to the existing mobile header pattern. It updates `aria-expanded`, closes after a navigation choice, and supports Escape-to-close. Updated cache-busting versions in the pages that dynamically load `navigation.js`.
- **Homepage cache:** Bumped the homepage engagement script version so the public Shorts query and auth-resilience fix are not hidden behind an old cached script.
- **Privacy copy:** Updated the privacy page to distinguish the private `trendpulse-short-media` bucket and time-limited signed links from legacy/public media storage. It also clarifies that in-app download settings cannot prevent screen recording or copying.
- **Browser verification:** The Daily Duel, homepage feed, mobile navigation, and Community auth-failure Playwright tests passed on the PR branch before the final privacy-copy-only edit. The final head's checks are being rerun.
- **Outstanding owner setting:** Supabase's leaked-password protection remains disabled. This cannot be changed through the available project/database connector; an authorised owner must enable it in Supabase Auth password-security settings.


## Shorts engagement and responsive control verification — 2026-12-02

- **Feed efficiency:** The Shorts page now fetches creator-follow state once for the visible feed batch and derives each card's follow state from that result. The per-card `currentUser()` and `isFollowing()` request fan-out has been removed.
- **Shorts resilience:** Account lookup failures no longer prevent the public Shorts list from being attempted. Personal like, save, and follow state lookups fail independently and do not blank the playable feed.
- **Engagement regression coverage:** Playwright now verifies the Following filter, creator follow action, like action, and save-to-watchlist action with a mocked Supabase client. The test asserts one batched follows read for the feed instead of one read per card.
- **Mobile layout fix:** The Shorts action stack previously expanded because global button padding was applied to each labelled action, placing the first control underneath the top bar and making controls unclickable. The buttons now have fixed compact dimensions and zero padding; feed filters remain above the video layer. The action stack fits between the top controls and bottom navigation.
- **Verification:** Daily Duel, homepage feed resilience/performance, Community auth-failure, 390px homepage navigation, and 390px Shorts follow/like/save browser tests passed on the PR branch.
- **Cache invalidation:** Bumped the relevant CSS/JS query versions so browsers receive the mobile navigation, community resilience, and Shorts control fixes.


## Legacy service marketplace retirement — 2026-12-02

- Removed the unused service directory and Earn marketplace page handlers from the shared feature bundle.
- Removed the old marketplace methods from the browser backend client; Earn remains the points/challenges experience.
- Applied a database migration that revokes anon/authenticated table access and RPC execution for legacy earn services, requests, orders, order events, test payments and test ledger.
- Dropped the marketplace-specific RLS policies while leaving RLS enabled. The separate admin_services table and admin-only policy were not changed.
- Verified all six marketplace tables still exist but are inaccessible to anon/authenticated, all marketplace policies are gone, and the four marketplace RPCs cannot be executed by anon/authenticated.
- Verified the old earn_services, service_orders and service_requests tables contained zero rows before/after retirement; no user data was deleted.
- Historical database tables remain in place for safe retention; they are not exposed through the browser API.
