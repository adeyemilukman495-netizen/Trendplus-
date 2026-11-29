# TrendPulse authorised download Worker

This Worker streams a fixed allowlist of downloadable files whose open licences or rights-holder permissions have been checked. It is not an open proxy: callers cannot supply arbitrary URLs.

## Configured open-licence films

The Worker currently supports:
- Big Buck Bunny — CC BY 3.0
- Sintel — CC BY 3.0
- Tears of Steel — CC BY 3.0
- Elephants Dream — CC BY 2.5
- Spring — CC BY 4.0
- Glass Half — CC BY 4.0
- Coffee Run — CC BY 4.0
- Charge — CC BY 4.0

Each film's TrendPulse card displays its required credit, licence link, and source-file details. Commercial titles remain without direct-download buttons unless a rights-holder grants written permission.

## Endpoints and behaviour

Each configured title exposes:
- `GET /download/<slug>`
- `HEAD /download/<slug>`
- HTTP byte-range forwarding for resumable/mobile downloads
- `Content-Disposition: attachment` with a safe filename
- CORS restricted to the TrendPulse GitHub Pages origin

The Worker streams publisher-hosted files; it does not store a second copy.

## Deploy

The GitHub Actions workflow deploys this Worker when changes to `worker/**` or `wrangler.toml` reach `main`. It requires the repository secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.

## Limits and safeguards

- The Worker does not bypass publisher access controls or licensing.
- Each slug maps to a fixed HTTPS file URL; no user-supplied upstream URLs are accepted.
- Publisher outages, bandwidth restrictions, or Cloudflare plan limits can affect downloads.
- Large files consume mobile data.
- Preserve each film's licence terms and attribution when reusing or sharing it.
