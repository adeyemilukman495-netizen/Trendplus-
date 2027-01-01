(function (root, factory) {
  const adapter = factory();
  if (typeof module === "object" && module.exports) module.exports = adapter;
  root.TrendPulseSportScore = adapter;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const BASE_URL = "https://sportscore.com";
  const SOURCE = "trendpulse";

  function asScore(value) {
    if (value === null || value === undefined || value === "") return null;
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
  }

  function matchId(raw) {
    if (raw && raw.id !== undefined && raw.id !== null) return String(raw.id);
    const url = String(raw && raw.url || "");
    const match = url.match(/\/([a-z0-9]{8,})\/?$/i);
    return match ? match[1] : "";
  }

  function statusCode(status) {
    const value = String(status || "").toLowerCase();
    return ({
      live: "LIVE",
      upcoming: "NS",
      finished: "FT",
      postponed: "PST",
      interrupted: "INT",
      abandoned: "ABD",
      cancelled: "CANC"
    })[value] || value.toUpperCase() || "NS";
  }

  function normalizeFixture(raw) {
    if (!raw || typeof raw !== "object") return null;
    const id = matchId(raw);
    if (!id) return null;
    const status = String(raw.status || "upcoming").toLowerCase();
    const minute = asScore(raw.live_minute);
    return {
      fixture: {
        id,
        date: raw.time || null,
        status: {
          short: statusCode(status),
          long: raw.status_text || status,
          elapsed: minute,
          extra: null
        }
      },
      league: {
        id: raw.competition_slug || raw.competition || "",
        name: raw.competition || "Unknown competition",
        country: raw.country || ""
      },
      teams: {
        home: {
          id: raw.home_slug || raw.home || "",
          name: raw.home || "Home",
          logo: raw.home_logo || ""
        },
        away: {
          id: raw.away_slug || raw.away || "",
          name: raw.away || "Away",
          logo: raw.away_logo || ""
        }
      },
      goals: {
        home: asScore(raw.home_score),
        away: asScore(raw.away_score)
      },
      _provider: "sportscore"
    };
  }

  function playerName(player) {
    if (typeof player === "string") return player;
    if (player && typeof player === "object") return player.name || "";
    return "";
  }

  function normalizeIncident(incident, match) {
    const side = String(incident && incident.side || "").toLowerCase();
    const eventType = String(incident && incident.type || "Match event");
    const isGoal = Boolean(incident && incident.is_goal) || /goal/i.test(eventType);
    const isCard = Boolean(incident && incident.is_card) || /card/i.test(eventType);
    const category = isGoal ? "Goal" : isCard ? "Card" : /substitut/i.test(eventType) ? "Substitution" : eventType;
    let detail = eventType;
    if (isGoal) {
      detail = incident.is_penalty ? "Penalty" : incident.is_own_goal ? "Own Goal" : "Normal Goal";
    }
    const elapsed = asScore(incident && incident.time);
    const extra = asScore(incident && (incident.extra_time ?? incident.added_time));
    const teamName = side === "home" ? (match.home || "") : side === "away" ? (match.away || "") : "";
    return {
      time: { elapsed, extra },
      type: category,
      detail,
      team: { name: teamName },
      player: { name: playerName(incident && incident.player) },
      assist: { name: playerName(incident && incident.assist) },
      _provider: "sportscore"
    };
  }

  function normalizeMatch(raw) {
    if (!raw || typeof raw !== "object") throw new Error("SportScore returned an invalid match.");
    const incidents = Array.isArray(raw.incidents) ? raw.incidents : [];
    return {
      fixture: {
        id: matchId(raw) || String(raw.id || ""),
        date: raw.time || null,
        status: {
          short: statusCode(raw.status),
          long: raw.status_text || raw.status || "",
          elapsed: asScore(raw.live_minute),
          extra: null
        }
      },
      teams: {
        home: { name: raw.home || "Home", logo: raw.home_logo || "" },
        away: { name: raw.away || "Away", logo: raw.away_logo || "" }
      },
      goals: { home: asScore(raw.home_score), away: asScore(raw.away_score) },
      events: incidents.map(event => normalizeIncident(event, raw)),
      lineups: raw.lineups || null,
      statistics: raw.stats || null,
      _provider: "sportscore"
    };
  }

  async function request(path, params, fetchImpl) {
    const search = new URLSearchParams({ ...(params || {}), src: SOURCE });
    const url = BASE_URL + path + (search.toString() ? "?" + search.toString() : "");
    const fetcher = fetchImpl || (typeof fetch === "function" ? fetch.bind(globalThis) : null);
    if (!fetcher) throw new Error("Your browser does not support football data requests.");
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timeout = controller ? setTimeout(() => controller.abort(), 12000) : null;
    let response;
    try {
      response = await fetcher(url, controller ? { signal: controller.signal } : {});
    } catch (error) {
      if (error && error.name === "AbortError") throw new Error("SportScore request timed out. Please try again.");
      throw new Error("Unable to connect to SportScore. Check your connection and try again.");
    } finally {
      if (timeout) clearTimeout(timeout);
    }
    const body = await response.json().catch(() => null);
    if (!response.ok) throw new Error((body && (body.error || body.message)) || "SportScore request failed (" + response.status + ").");
    if (!body || body.error) throw new Error((body && body.error) || "SportScore returned an unexpected response.");
    return body;
  }

  async function getLive(fetchImpl) {
    const body = await request("/api/v1/football/live/", {}, fetchImpl);
    if (!Array.isArray(body.matches)) throw new Error("SportScore returned an unexpected live-fixtures response.");
    return body.matches.map(normalizeFixture).filter(Boolean);
  }

  async function getFixtures(date, filters, fetchImpl) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date || ""))) throw new Error("Choose a valid match date.");
    const params = { sport: "football", date };
    if (filters && filters.status) params.status = filters.status;
    if (filters && filters.competition) params.competition = filters.competition;
    if (filters && filters.team) params.team = filters.team;
    const body = await request("/api/v1/fixtures/", params, fetchImpl);
    if (!Array.isArray(body.matches)) throw new Error("SportScore returned an unexpected fixtures response.");
    return body.matches.map(normalizeFixture).filter(Boolean);
  }

  async function getMatch(id, fetchImpl) {
    if (id === null || id === undefined || String(id).trim() === "") throw new Error("This match does not have a valid SportScore ID.");
    const body = await request("/api/widget/match/", { sport: "football", id: String(id) }, fetchImpl);
    const match = body && (body.match || (body.data && body.data.match) || body.data || body);
    if (!match || typeof match !== "object" || (!match.home && !match.away && !Array.isArray(match.incidents))) throw new Error("SportScore could not find details for this match.");
    return normalizeMatch(match);
  }

  return {
    getLive,
    getFixtures,
    getMatch,
    normalizeFixture,
    normalizeMatch,
    normalizeIncident
  };
});
