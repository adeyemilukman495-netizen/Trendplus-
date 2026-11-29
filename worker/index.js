const ALLOWED_ORIGIN = "https://adeyemilukman495-netizen.github.io";

const FILES = {
  "big-buck-bunny": {
    url: "https://video.blender.org/static/webseed/bf1f3fb5-b119-4f9f-9930-8e20e892b898-720.mp4",
    filename: "Big-Buck-Bunny.mp4",
    contentType: "video/mp4"
  }
};

function corsHeaders(origin) {
  return {
    "Access-Control-Allow-Origin": origin === ALLOWED_ORIGIN ? ALLOWED_ORIGIN : "null",
    "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
    "Access-Control-Allow-Headers": "Range",
    "Access-Control-Expose-Headers": "Content-Length, Content-Range, Accept-Ranges, Content-Disposition",
    "Vary": "Origin"
  };
}

function errorResponse(message, status, origin) {
  return new Response(message, {
    status,
    headers: { "Content-Type": "text/plain; charset=utf-8", ...corsHeaders(origin) }
  });
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "";

    if (request.method === "OPTIONS") {
      if (origin !== ALLOWED_ORIGIN) return new Response(null, { status: 403 });
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }

    if (origin && origin !== ALLOWED_ORIGIN) {
      return errorResponse("Origin not allowed.", 403, origin);
    }

    if (request.method !== "GET" && request.method !== "HEAD") {
      return errorResponse("Method not allowed.", 405, origin);
    }

    const match = url.pathname.match(/^\/download\/([a-z0-9-]+)$/);
    if (!match) return errorResponse("Download not found.", 404, origin);

    const file = FILES[match[1]];
    if (!file) return errorResponse("This authorised download is not configured.", 404, origin);

    const upstreamHeaders = new Headers();
    const range = request.headers.get("Range");
    if (range) upstreamHeaders.set("Range", range);

    let upstream;
    try {
      upstream = await fetch(file.url, {
        method: request.method,
        headers: upstreamHeaders,
        redirect: "error"
      });
    } catch {
      return errorResponse("The publisher file is temporarily unavailable.", 502, origin);
    }

    if (![200, 206, 416].includes(upstream.status)) {
      return errorResponse("The publisher did not provide the authorised file.", 502, origin);
    }

    const headers = new Headers(corsHeaders(origin));
    headers.set("Content-Type", file.contentType);
    headers.set("Content-Disposition", 'attachment; filename="' + file.filename + '"');
    headers.set("X-Content-Type-Options", "nosniff");
    headers.set("Cache-Control", "private, no-store");
    for (const name of ["Content-Length", "Content-Range", "Accept-Ranges"]) {
      const value = upstream.headers.get(name);
      if (value) headers.set(name, value);
    }
    if (!headers.has("Accept-Ranges")) headers.set("Accept-Ranges", "bytes");

    return new Response(request.method === "HEAD" ? null : upstream.body, {
      status: upstream.status,
      headers
    });
  }
};
