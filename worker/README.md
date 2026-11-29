# TrendPulse authorised download Worker

This Worker streams only explicitly approved publisher files. It is not an open proxy: callers cannot supply arbitrary URLs, and each downloadable title must be added to the fixed FILES allowlist after its rights and direct-file URL are verified.

## First test: Big Buck Bunny

The Worker exposes:

- `GET /download/big-buck-bunny`
- `HEAD /download/big-buck-bunny`
- HTTP byte-range forwarding for resumable/mobile downloads
- `Content-Disposition: attachment` so supported browsers save the MP4
- CORS restricted to the TrendPulse GitHub Pages origin

The upstream media remains hosted by Blender. The Worker streams it; it does not store a second copy.

## Deploy

1. Sign in to the Cloudflare dashboard with the account that will own the Worker.
2. Open **Workers & Pages** and create a Worker named `trendpulse-authorized-downloads`.
3. Deploy the contents of `worker/index.js` (or deploy this folder with Wrangler).
4. Keep the generated `workers.dev` address enabled. No custom domain is required.
5. Test `https://<your-worker>.<your-subdomain>.workers.dev/download/big-buck-bunny` on a phone. It should download an MP4 rather than open a video player.

For CLI deployment, install Wrangler, authenticate with `wrangler login`, then run `wrangler deploy` from the repository root.

## Connect the website

After deployment, copy the exact generated Worker URL. Configure the TrendPulse download button to use that URL. Do not guess the account subdomain. Keep the publisher URL as the source of truth and add more titles only after checking each rights-holder's download permission.

## Limits and safeguards

- The Worker does not bypass publisher access controls or licensing.
- Publisher outages, bandwidth restrictions, or Cloudflare plan limits can still affect downloads.
- Large files consume mobile data.
- Never add arbitrary URL parameters, open redirects, or user-controlled upstream URLs.
