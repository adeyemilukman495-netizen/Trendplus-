# TrendPulse commercial download permission workflow

Commercial downloads stay disabled unless the relevant rights holder or an authorised distributor gives TrendPulse explicit written permission.

## 1. Find the correct rights holder

Confirm the company/person that controls the digital distribution rights for the exact title and territory. A production studio, broadcaster, streaming service, sales agent and local distributor may control different rights. Use contact details published on the rights holder's official website; do not assume a general customer-support address can grant distribution rights.

## 2. Send a permission request

Use the **Copy permission request email** action in the private Owner Console. Send it to the verified licensing/business-affairs contact. Ask for written confirmation of:
- the exact title, episodes/seasons and versions covered;
- permission to host the file or link to the approved source;
- permission for end users to download and retain copies;
- permitted countries (including Nigeria, if intended);
- file source, formats, quality and technical restrictions;
- whether advertising, sponsorship or other monetisation is allowed;
- attribution, copyright notices and branding requirements;
- licence start/end dates, renewal, termination and takedown process;
- any fees, reporting or bandwidth limits.

Permission to stream, promote, embed a trailer or link to a streaming service is not permission to distribute downloadable copies.

## 3. Keep evidence in the private Owner Console

Apply the Supabase migration `supabase/migrations/20261129100000_commercial_download_permissions.sql`. The table `public.admin_media_rights` is protected by row-level security and the existing `is_trendpulse_admin()` allowlist. Only authorised TrendPulse admins can read or edit these records.

Record the rights holder, request status, request date, a restricted evidence reference, permission date, expiry, territories, permitted uses, approved original file URL, filename, MIME type, required attribution and licence conditions. Do not put signed contracts or private correspondence at a public URL. Store confidential documents in an appropriately restricted location and record a private reference.

The database rejects an `approved` record unless the essential evidence and licence terms are filled in.

## 4. Independently verify the file and rights

Before enabling anything, check that:
- the grant is from someone authorised to grant the rights;
- the grant explicitly covers hosting or distribution and end-user downloads;
- the territory includes the countries where the button will be available;
- the licence is still in force and covers the intended commercial/advertising model;
- the exact source file is supplied by the rights holder or an authorised distributor;
- the file is safe, complete, mobile-compatible and its media type matches;
- required credits and licence notices are accurate.

A record in the Owner Console is an audit tracker, not automatic approval to publish.

## 5. Enable only the approved title

After review, make a separate code change that:
1. Adds a fixed slug and publisher-hosted HTTPS file URL to `worker/index.js` (never accept a user-supplied upstream URL).
2. Adds the matching `rights-holder-approved` metadata to `topics.js`, including the approval reference/date, rights holder, allowed territories, permitted use, licence conditions, attribution, source and format.
3. Confirms the file route is allowlisted and the public page shows the approved licence/attribution.
4. Runs CI, deploys the Worker and Pages, then tests the download on a phone.
5. Removes or disables the route promptly if permission expires, is withdrawn or is restricted.

The public catalogue code intentionally ignores generic externally injected download lists. A commercial download needs both an explicit approved metadata record and a matching fixed Worker route. The Owner Console does not publish a download by itself.

## Status meanings

- **Not contacted:** no request sent.
- **Contacted:** request sent to the verified rights contact.
- **Under review:** rights holder is considering the request or supplied terms are being reviewed.
- **Approved:** written permission and all required licence details are recorded; the technical allowlist still needs a separate reviewed deployment.
- **Rejected:** permission declined.
- **Expired:** the permission term ended or the grant was withdrawn.
