const ORIGIN = "https://thearchiveslol.com";
const TTL = 5 * 60 * 1000;
const cache = new Map();

export function logoUrl(name) {
  return `${ORIGIN}/icons/${name.replace(/[^a-z0-9]+/gi, "_")}.png`;
}

export function proxyUrl(path) {
  return `./api-proxy${path}`;
}

async function request(path, refresh = false) {
  const cached = cache.get(path);
  if (!refresh && cached && cached.expires > Date.now()) return cached.promise;
  const promise = (async () => {
    let lastError;
    for (const url of [proxyUrl(path), ORIGIN + path]) {
      try {
        const response = await fetch(url, { signal: AbortSignal.timeout(10000), cache: refresh ? "no-store" : "default" });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const body = await response.json();
        if (body.ok !== true || body.data == null) throw new Error("Invalid API response");
        return body.data;
      } catch (error) {
        lastError = error;
      }
    }
    throw new Error(`Archives API unavailable (${lastError.message}).`);
  })();
  cache.set(path, { promise, expires: Date.now() + TTL });
  try {
    return await promise;
  } catch (error) {
    if (cache.get(path)?.promise === promise) cache.delete(path);
    throw error;
  }
}

export async function getMatches(tournamentId, refresh = false) {
  const matches = [];
  const limit = 100;
  for (let offset = 0; ; offset += limit) {
    const page = await request(`/api/tournament/${tournamentId}/matches?limit=${limit}&offset=${offset}`, refresh);
    matches.push(...page.matches);
    if (matches.length >= Number(page.total) || page.matches.length < limit) return matches;
  }
}

export function currentDivisions(config, tournaments) {
  const ids = new Set(tournaments.map(tournament => String(tournament.tournament_id)));
  // Season statuses can remain active after a split ends. Use the latest configured
  // regular split containing registered tournaments, including recently ended splits.
  for (const split of ["autumn", "summer", "spring", "winter"]) {
    const divisions = (config.splits?.[split] || []).filter(d => ids.has(String(d.tournament_id)));
    if (divisions.length) return divisions.map(d => ({
      id: d.tournament_id,
      division: d.division_label.replace(/\s+division$/i, ""),
      split: `${split === "autumn" ? "Fall" : split[0].toUpperCase() + split.slice(1)} Split`,
      year: d.year ?? config.year
    }));
  }
  return [];
}

export function seriesDate(series) {
  const dates = (series.games || []).map(game => Date.parse(game.gameDate)).filter(Number.isFinite);
  if (dates.length) return Math.max(...dates);
  const scheduled = series.scheduledTime || "";
  // The API uses month/day and Eastern wall-clock time without a year.
  const match = scheduled.match(/^([A-Za-z]+ \d+) (\d+:\d+ [AP]M) ET$/);
    if (!match) return Date.parse(scheduled) || 0;
  const wallTime = Date.parse(`${match[1]}, ${series.year} ${match[2]} GMT`);
  const offset = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", timeZoneName: "shortOffset" })
    .formatToParts(new Date(wallTime)).find(part => part.type === "timeZoneName").value;
  return wallTime - Number(offset.replace("GMT", "")) * 3600000;
}

export function seriesKey(series) {
  return `${series.tournamentId}:${series.id}`;
}

export function seriesOptions(series, { completed, search = "", division = "", streamed = false }) {
  const query = search.trim().toLowerCase();
  return series.filter(item => Boolean(item.winner) === completed &&
    (completed || (Boolean(item.scheduledTime) && seriesDate(item) >= Date.now())) &&
    (!division || item.division === division) && (!streamed || item.isStreamed) &&
    `${item.team1} ${item.team2} ${item.division} ${item.scheduledTime || ""}`.toLowerCase().includes(query))
    .sort((a, b) => completed ? seriesDate(b) - seriesDate(a) : seriesDate(a) - seriesDate(b));
}

export async function loadSeries(refresh = false) {
  const year = new Date().getFullYear();
  const [tournaments, config] = await Promise.all([
    request("/api/tournaments", refresh), request(`/api/seasons/config?year=${year}`, refresh)
  ]);
  const divisions = currentDivisions(config, tournaments);
  const results = await Promise.allSettled(divisions.map(async division => {
    const [matches, standings] = await Promise.allSettled([
      getMatches(division.id, refresh), request(`/api/tournament/${division.id}/standings`, refresh)
    ]);
    return {
      series: matches.status === "fulfilled" ? matches.value.map(match => ({ ...match, ...division, id: match.id, tournamentId: division.id })) : [],
      teams: standings.status === "fulfilled" ? standings.value.standings.map(row => row.team) : [],
      incomplete: matches.status === "rejected" || standings.status === "rejected"
    };
  }));
  const loaded = results.filter(result => result.status === "fulfilled").map(result => result.value);
  const series = loaded.flatMap(result => result.series);
  const teams = [...new Set([...loaded.flatMap(result => result.teams), ...series.flatMap(item => [item.team1, item.team2])].filter(Boolean))].sort((a, b) => a.localeCompare(b));
  return { series, teams, divisions, incomplete: loaded.length !== results.length || loaded.some(result => result.incomplete) };
}
