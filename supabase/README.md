# TrendPulse backend setup (free-tier friendly)

The GitHub Pages website is static, so it cannot run a database or authenticate users by itself. This folder prepares a real Supabase backend for accounts, persistent data, private messages, realtime updates and media uploads.

## Included backend capabilities

- Supabase Auth for member sign-up, sign-in and sessions.
- Postgres tables for profiles, posts, comments, likes, follows, watchlists and reviews.
- Private conversations and messages protected by row-level security.
- Shorts, 24-hour stories, fan clubs, battles and one-vote-per-member records.
- Reports, blocks and private notifications.
- Storage bucket for member-uploaded images/videos.
- Realtime database publication for feed, messages, notifications and other live changes.
- Private conversation channels with presence/typing support and a server-side read-receipt function.
- Row Level Security (RLS) policies across every browser-accessible table.

## What is still needed from the account owner

1. Create a Supabase project using the free plan.
2. Open SQL Editor and run the complete file `supabase/schema.sql`.
3. Open Project Settings → API Keys and copy the Project URL and publishable key.
4. Put those two values in `supabase-config.js` (the publishable key is designed for browser use).
5. Never place a secret/service-role key in the website or GitHub repository.

No TMDB, movie database, or paid entertainment API key is needed for this backend. Supabase account credentials are required because Supabase hosts the database and authentication.

## Files

- `supabase/schema.sql`: complete database, security policies, media bucket and realtime setup.
- `supabase-config.js`: empty configuration placeholders. Add your project URL and publishable key after creating the project.
- `backend-client.js`: browser integration helpers for auth, profiles, watchlists, reviews, community, chat, uploads, fan clubs, battles and reports.

## Important

The SQL schema is designed to be re-runnable: policies and trigger are replaced safely, tables and indexes are created if missing, and realtime publication entries are added only when absent.

The media bucket is public for content intentionally shared to the community. Upload, update and delete operations are restricted to each signed-in member's own folder. Do not upload private documents or sensitive personal files.

Members, Watchlist, Reviews, Shorts, Community and Profiles now use the shared Supabase backend for their core data flows. Continue testing complete signed-in user journeys against the live project before treating every interaction as production-verified.

The admin moderation dashboard is not enabled yet. Reports are saved for review, but a protected moderator role and owner dashboard still need to be configured. It must not be secured with a public or hard-coded password.

Supabase Free is $0, but includes limited database and file storage and pauses projects after a week of inactivity. Check the current limits before launch.

## Production migration history — reconciliation required

The live project has a recorded migration ledger that includes versions and names not currently mirrored exactly by the repository's historical migration filenames. The latest policy-cleanup migrations are recorded in the database as:

- `20261202002508_remove_duplicate_permissive_review_and_shorts_policies`
- `20261202002528_split_review_owner_policy_to_remove_overlap`
- `20261202002636_harden_public_growth_attribution_rpc`

Do **not** run `supabase db push` or the production migration workflow until the full local migration directory has been reconciled against `supabase migration list --linked`. Do not mark old migrations as applied or repair history by guessing. Compare every local file with the live schema and the recorded versions first; preserve all existing data and migration history.


## Retired Earn service marketplace

Earn is now the verified points, streaks and challenge experience only. The old creator-service directory, service requests, orders and test-payment browser methods have been removed. Legacy service tables and records are retained for historical safety, but RLS remains enabled, anon/authenticated table privileges are revoked, and the old marketplace RPCs are no longer executable by browser roles. The separate admin_services table was not changed.

The retirement SQL is in `20261202012000_retire_earn_service_marketplace.sql` and was applied directly to the live project. It has not been registered through the production migration workflow; reconcile the complete local migration directory with the live migration ledger before using `supabase db push`.
