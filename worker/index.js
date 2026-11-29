const ALLOWED_ORIGIN = "https://adeyemilukman495-netizen.github.io";

const FILES = {
  "big-buck-bunny": {
    url: "https://upload.wikimedia.org/wikipedia/commons/transcoded/4/41/Big_Buck_Bunny_medium.ogv/Big_Buck_Bunny_medium.ogv.480p.vp9.webm",
    filename: "Big-Buck-Bunny.webm",
    contentType: "video/webm"
  },
  "sintel": {
    url: "https://upload.wikimedia.org/wikipedia/commons/transcoded/f/f1/Sintel_movie_4K.webm/Sintel_movie_4K.webm.720p.vp9.webm",
    filename: "Sintel-720p.webm",
    contentType: "video/webm"
  },
  "tears-of-steel": {
    url: "https://upload.wikimedia.org/wikipedia/commons/transcoded/c/cb/Tears_of_Steel_1080p.webm/Tears_of_Steel_1080p.webm.720p.vp9.webm",
    filename: "Tears-of-Steel-720p.webm",
    contentType: "video/webm"
  },
  "elephants-dream": {
    url: "https://upload.wikimedia.org/wikipedia/commons/transcoded/2/28/Elephants_Dream_%282006%29_1080p24.webm/Elephants_Dream_%282006%29_1080p24.webm.720p.vp9.webm",
    filename: "Elephants-Dream-720p.webm",
    contentType: "video/webm"
  },
  "spring": {
    url: "https://upload.wikimedia.org/wikipedia/commons/transcoded/a/a5/Spring_-_Blender_Open_Movie.webm/Spring_-_Blender_Open_Movie.webm.720p.vp9.webm",
    filename: "Spring-720p.webm",
    contentType: "video/webm"
  },
  "glass-half": {
    url: "https://upload.wikimedia.org/wikipedia/commons/transcoded/0/02/Glass_Half_-_Blender_Open_Movie-full_movie.webm/Glass_Half_-_Blender_Open_Movie-full_movie.webm.720p.vp9.webm",
    filename: "Glass-Half-720p.webm",
    contentType: "video/webm"
  },
  "coffee-run": {
    url: "https://upload.wikimedia.org/wikipedia/commons/transcoded/3/3f/Coffee_Run_-_Blender_Open_Movie-full_movie.webm/Coffee_Run_-_Blender_Open_Movie-full_movie.webm.720p.vp9.webm",
    filename: "Coffee-Run-720p.webm",
    contentType: "video/webm"
  },
  "charge": {
    url: "https://upload.wikimedia.org/wikipedia/commons/transcoded/7/7a/Charge_-_Blender_Open_Movie-full_movie.webm/Charge_-_Blender_Open_Movie-full_movie.webm.720p.vp9.webm",
    filename: "Charge-720p.webm",
    contentType: "video/webm"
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

    const upstreamHeaders = new Headers({
      "Accept": "video/webm, video/*, */*",
      "User-Agent": "TrendPulse/1.0 (https://adeyemilukman495-netizen.github.io/Trendplus-/; authorised media download)",
      "Referer": "https://commons.wikimedia.org/"
    });
    const range = request.headers.get("Range");
    if (range) upstreamHeaders.set("Range", range);

    let upstream;
    try {
      upstream = await fetch(file.url, {
        method: request.method,
        headers: upstreamHeaders,
        redirect: "follow"
      });
    } catch {
      return errorResponse("The publisher file is temporarily unavailable.", 502, origin);
    }

    if (![200, 206, 416].includes(upstream.status)) {
      console.warn("Authorised media upstream returned HTTP", upstream.status);
      return errorResponse("The publisher could not provide the authorised file right now (upstream HTTP " + upstream.status + ").", 502, origin);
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