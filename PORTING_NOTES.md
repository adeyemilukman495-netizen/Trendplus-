# TrendPulse visual refresh — porting notes

This branch layers a single static stylesheet over the existing GitHub Pages site. The visual direction is based on the Lovable TrendPulse preview (deep ink, warm editorial surfaces, vermilion accent, serif display typography), translated into plain CSS so the current HTML/CSS/JS site remains GitHub Pages compatible.

## Changed
- Added `tp-design.css`.
- Added a final stylesheet link to `index.html`, `discover.html`, `shorts.html`, `community.html`, `earn.html`, and `profile.html`.

## Preserved
- Existing page markup, IDs, classes, data attributes, script tags, Supabase config/client, authentication, points logic, catalogue and download scripts, uploads, comments, and community behaviour.
- No database, schema, key, migration, media source, or API change.
- No generated demo posts, videos, users, likes, or balances.
- No production publish or GitHub Pages deployment.

## Scope
The CSS overrides the shared shell, editorial homepage, Discover search/cards, Earn points and XP surfaces, Shorts upload/feed dialogs, Community chat shell, Profile/auth/settings, and the existing mobile bottom navigation. It is intentionally a presentation-only first pass; page-specific interactions and backend state remain governed by their original scripts.

## QA status
- Verified the target six HTML pages exist and identified their actual current classes, IDs, stylesheet and script links through the GitHub repository.
- Verified the new stylesheet link is added after existing styles so it wins the cascade.
- Not yet browser-tested from the GitHub Pages branch; review the pull request and preview before merging.
