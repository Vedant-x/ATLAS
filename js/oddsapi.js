// Bookmaker odds and fixtures from The Odds API (the-odds-api.com). Nothing here runs unless the
// build has an ODDS_API_KEY (the free plan: 500 credits a month; one credit per market per region per
// odds request; the sports list and fixture lists are free). Matches are tied by team names and start
// time; each market takes the best price on offer and the consensus fair chance. Pure functions here
// so they can be tested; the build (scripts/pages.mjs) does the fetching, caching and budgeting.

export const ODDS_API = 'https://api.the-odds-api.com/v4';

export const normName = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/&/g, ' and ').replace(/[^a-z0-9 ]/g, ' ')
  .replace(/\b(fc|cf|afc|sc|ac|as|ss|ssc|sv|if|bk|sk|hc|hk|cd|ud|rc|club|calcio|basketball|hockey|united|city|the)\b/g, ' ')
  .replace(/\s+/g, ' ').trim();

// The same team or player under two spellings: the same name, every word of the shorter name in the
// longer (at least 4 letters in all: "Valencia" / "Valencia Basket"), or one the start of the other
// ("Kocaeli" / "Kocaelispor").
export function sameSide(x, y) {
  const a = normName(x), b = normName(y);
  if (!a || !b) return false;
  if (a === b) return true;
  const wa = a.split(' '), wb = b.split(' ');
  const [sh, lo] = wa.length <= wb.length ? [wa, new Set(wb)] : [wb, new Set(wa)];
  if (sh.join('').length >= 4 && sh.every((w) => lo.has(w))) return true;
  const [p, q] = a.length <= b.length ? [a, b] : [b, a];
  return p.length >= 5 && q.startsWith(p);
}

// How an API event lines up with one of ours: { orient: 'same' | 'swapped', score } or null. Both
// sides matching scores 2; one side alone (1) only within three hours, as no team or player plays
// twice in that time.
export function lineUp(o, e, { window = 6 * 36e5 } = {}) {
  const dt = Math.abs(Date.parse(o.commence_time) - e.start);
  if (!(dt <= window)) return null;
  const hh = sameSide(o.home_team, e.home), aa = sameSide(o.away_team, e.away), ha = sameSide(o.home_team, e.away), ah = sameSide(o.away_team, e.home);
  if (hh && aa) return { orient: 'same', score: 2, dt };
  if (ha && ah) return { orient: 'swapped', score: 2, dt };
  if (dt <= 3 * 36e5 && (hh || aa) !== (ha || ah)) return { orient: hh || aa ? 'same' : 'swapped', score: 1, dt };
  return null;
}

const median = (xs) => { const a = [...xs].sort((x, y) => x - y); const n = a.length; return n ? (n % 2 ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2) : null; };

// Every bookmaker's price per outcome, per market, for one event: { p, book } lists.
export function consensus(oddsEvent) {
  const h2h = {}, totals = {}, spreads = {};
  let books = 0;
  const updated = [];
  for (const bk of oddsEvent.bookmakers || []) {
    let used = false;
    const t = Date.parse(bk.last_update || '');
    const q = (o) => ({ p: o.price, book: bk.title || bk.key || '?', key: bk.key || '' });
    for (const m of bk.markets || []) {
      if (m.key === 'h2h') { for (const o of m.outcomes || []) if (o.price > 1) { (h2h[o.name] ||= []).push(q(o)); used = true; } }
      else if (m.key === 'totals') { for (const o of m.outcomes || []) if (o.price > 1 && Number.isFinite(o.point)) { const k = `${o.point}`; (totals[k] ||= { point: o.point, over: [], under: [] })[/^over$/i.test(o.name) ? 'over' : 'under'].push(q(o)); used = true; } }
      else if (m.key === 'spreads') { for (const o of m.outcomes || []) if (o.price > 1 && Number.isFinite(o.point)) { const k = `${o.name}|${o.point}`; (spreads[k] ||= { name: o.name, point: o.point, p: [] }).p.push(q(o)); used = true; } }
    }
    if (used) { books++; if (Number.isFinite(t)) updated.push(t); }
  }
  // When the quotes were taken: the median of the books' own update times (null if none say).
  return { h2h, totals, spreads, books, quotedAt: updated.length ? median(updated) : null };
}

// The main total / spread line is the one the most books offer (ties: the middle line).
const mainBy = (entries, count) => {
  const ok = entries.filter(count);
  if (!ok.length) return null;
  const max = Math.max(...ok.map(count));
  const top = ok.filter((e) => count(e) === max).sort((a, b) => a.point - b.point);
  return top[Math.floor((top.length - 1) / 2)];
};

// One market from every book's prices for its outcomes (lists of { p, book, key }):
// - odds: the best price on offer, and the bookmaker offering it (line shopping: the same
//   selection at the longest odds);
// - cons: the consensus chance, margin removed: Pinnacle's prices where Pinnacle quotes every
//   outcome (the sharpest book, the market's reference), otherwise the median of all books.
// A selection whose best price is longer than 1 / cons is a price the market as a whole thinks
// is too long: the same odds, a better chance.
const SHARP = /^pinnacle$/i;
function shopped(name, lists, names) {
  const best = lists.map((l) => l.reduce((a, b) => (b.p > a.p ? b : a)));
  const sharp = lists.map((l) => l.find((x) => SHARP.test(x.key) || SHARP.test(x.book)));
  const ref = sharp.every(Boolean) ? sharp.map((x) => x.p) : lists.map((l) => median(l.map((x) => x.p)));
  const inv = ref.map((p) => 1 / p), book = inv.reduce((a, b) => a + b, 0);
  // med: the typical price (the median across books): what most bookmakers, Stake among them, are
  // likely to offer. A value bet that holds at the typical price does not depend on one book.
  return { name, consensusFrom: sharp.every(Boolean) ? 'Pinnacle' : `median of ${Math.min(...lists.map((l) => l.length))}+ books`,
    // pin: Pinnacle's own price, kept so its margin can be taken off another way (engine.js powerDevig).
    outcomes: names.map((n, i) => ({ name: n, odds: +best[i].p.toFixed(2), book: best[i].book, cons: +(inv[i] / book).toFixed(4), med: +median(lists[i].map((x) => x.p)).toFixed(2), books: lists[i].length, ...(sharp.every(Boolean) ? { pin: sharp[i].p } : {}) })) };
}

// Markets in the site's own shape (espn.js marketsFrom), from one matched Odds API event.
// api: the API's names for our home and away sides (default: the same names).
export function marketsFromOdds(oddsEvent, { home, away, api = null }) {
  const apiHome = api?.home ?? home, apiAway = api?.away ?? away;
  const c = consensus(oddsEvent);
  const markets = [];
  const list = (team) => { const hit = Object.keys(c.h2h).find((n) => normName(n) === normName(team)); return hit ? c.h2h[hit] : null; };
  const h = list(apiHome), a = list(apiAway);
  const drawKey = Object.keys(c.h2h).find((n) => /^draw$/i.test(n));
  const d = drawKey ? c.h2h[drawKey] : null;
  if (h && a) {
    // A draw the books price makes it a three-way market (soccer, rugby, handball, Test cricket).
    markets.push(d ? shopped('Match Result', [h, d, a], [home, 'Draw', away]) : shopped('Winner', [h, a], [home, away]));
  }
  const tot = mainBy(Object.values(c.totals), (e) => Math.min(e.over.length, e.under.length));
  if (tot && tot.over.length && tot.under.length) markets.push(shopped(`Total ${tot.point}`, [tot.over, tot.under], [`Over ${tot.point}`, `Under ${tot.point}`]));
  // Spreads keyed by the line from the home side: a home -1.5 pairs only with an away +1.5, so an
  // alternate line (home +1.5 / away -1.5) is a different market, never mixed in.
  const lines = {};
  for (const s of Object.values(c.spreads)) {
    const isH = normName(s.name) === normName(apiHome), isA = normName(s.name) === normName(apiAway);
    if (!isH && !isA) continue;
    const hp = isH ? s.point : -s.point;
    (lines[hp] ||= {})[isH ? 'home' : 'away'] = s;
  }
  const line = mainBy(Object.entries(lines).filter(([, v]) => v.home && v.away).map(([k, v]) => ({ point: +k, ...v })), (e) => Math.min(e.home.p.length, e.away.p.length));
  if (line) {
    const sp = line.point; // signed from the home side; the away side's own point is -sp
    markets.push({ ...shopped('Spread', [line.home.p, line.away.p], [`${home} ${sp > 0 ? '+' : ''}${sp}`, `${away} ${-sp > 0 ? '+' : ''}${-sp}`]), line: sp });
  }
  return { markets, books: c.books, quotedAt: c.quotedAt };
}

// Match our events to the API's events for one sport key and merge the shopped markets: onto every
// upcoming match (force), replacing a market of the same name and keeping the feed's others, or only
// onto matches with no price. Both orientations are tried (the API's home/away can differ from ours).
// Returns how many events were priced.
// fetchedAt: when these odds were downloaded, the quote time if the books give none. Quotes older than
// maxAge are not applied: an old consensus is no price at all.
export function matchOdds(events, oddsEvents, { now = Date.now(), window = 6 * 36e5, force = false, fetchedAt = null, maxAge = 24 * 36e5 } = {}) {
  const parsed = oddsEvents.map((o) => ({ o, h: normName(o.home_team), a: normName(o.away_team), t: Date.parse(o.commence_time) })).filter((x) => Number.isFinite(x.t));
  let priced = 0;
  for (const e of events) {
    if (e.live || !(e.start > now) || (!force && e.markets?.length)) continue;
    const eh = normName(e.home), ea = normName(e.away);
    // The event the build paired with this one (pairEvents), else the same names either way round.
    const hit = (e.oddsId && parsed.find((x) => x.o.id === e.oddsId)) || parsed.find((x) => Math.abs(x.t - e.start) <= window && ((x.h === eh && x.a === ea) || (x.h === ea && x.a === eh)));
    if (!hit) continue;
    const swapped = hit.h === eh && hit.a === ea ? false : hit.h === ea && hit.a === eh ? true : lineUp(hit.o, e, { window: Infinity })?.orient === 'swapped';
    const api = swapped ? { home: hit.o.away_team, away: hit.o.home_team } : { home: hit.o.home_team, away: hit.o.away_team };
    const { markets: got, books, quotedAt } = marketsFromOdds(hit.o, { home: e.home, away: e.away, api });
    const at = quotedAt ?? fetchedAt;
    if (at != null && now - at > maxAge) continue;
    // A two-way winner for a match that can end in a draw (soccer, or a feed that already prices a
    // draw) is the wrong market: kept out, so the three-way market and its draw stay.
    const drawable = e.sport === 'football' || (e.markets || []).some((m) => m.name === 'Match Result' || m.outcomes?.some((o) => o.name === 'Draw'));
    const markets = got.filter((m) => !(m.name === 'Winner' && drawable));
    if (markets.length) {
      const names = new Set(markets.map((m) => m.name));
      // The feed's winner market may be named either way: the shopped one replaces it.
      const same = (m) => names.has(m.name) || (['Winner', 'Match Result', 'Moneyline'].includes(m.name) && markets.some((x) => ['Winner', 'Match Result'].includes(x.name)));
      e.markets = [...markets, ...(e.markets || []).filter((m) => !same(m))];
      e.bookmaker = `best of ${books} bookmaker${books === 1 ? '' : 's'}; fair chance from ${markets[0].consensusFrom}`; e.oddsSource = 'the-odds-api'; e.quoteType = 'best-available';
      e.priceAt = at; // when the quotes were taken, kept through to readiness and the sources line
      priced++;
    }
  }
  return priced;
}

// The sharp market on top of a price the match already has (ESPN's DraftKings line): the price shown
// stays the feed's own (one real bookmaker's), and each outcome gains the consensus fair chance
// (cons, Pinnacle where it quotes), the typical price across books (med) and the best one on offer
// (best, bestBook). Value bets and the fair chance then rest on many books, not one US book.
// Only markets that are the same bet on both sides are touched: the winner (two- or three-way, as the
// feed has it) and a total or spread at the same line. Returns how many events gained a sharp price.
const WINNERS = ['Winner', 'Match Result', 'Moneyline'];
// A line older than maxAge is no sharp price; up to staleAge it is kept beside the feed's price as a
// second opinion (oldCons, oldSharpAt): the board then checks a one-book pick against it too
// (track.js boardPrice). 8 Nov 2026: 9 of 12 winner picks on matches with a sharp line were judged
// on DraftKings alone because the line was 12-21 h old (500 credits a month read each league about
// twice a day).
export function overlayOdds(events, oddsEvents, { now = Date.now(), window = 6 * 36e5, fetchedAt = null, maxAge = 12 * 36e5, staleAge = 24 * 36e5 } = {}) {
  const parsed = oddsEvents.map((o) => ({ o, h: normName(o.home_team), a: normName(o.away_team), t: Date.parse(o.commence_time) })).filter((x) => Number.isFinite(x.t));
  let n = 0;
  for (const e of events) {
    if (e.live || !(e.start > now) || !e.markets?.length || e.oddsSource === 'the-odds-api') continue;
    const eh = normName(e.home), ea = normName(e.away);
    const hit = (e.oddsId && parsed.find((x) => x.o.id === e.oddsId)) || parsed.find((x) => Math.abs(x.t - e.start) <= window && ((x.h === eh && x.a === ea) || (x.h === ea && x.a === eh)));
    if (!hit) continue;
    const swapped = hit.h === eh && hit.a === ea ? false : hit.h === ea && hit.a === eh ? true : lineUp(hit.o, e, { window: Infinity })?.orient === 'swapped';
    const api = swapped ? { home: hit.o.away_team, away: hit.o.home_team } : { home: hit.o.home_team, away: hit.o.away_team };
    const { markets: got, quotedAt } = marketsFromOdds(hit.o, { home: e.home, away: e.away, api });
    const at = quotedAt ?? fetchedAt;
    const stale = at != null && now - at > maxAge;
    if (stale && !(now - at <= staleAge)) continue;
    let touched = false;
    for (const m of e.markets) {
      const src = WINNERS.includes(m.name) ? got.find((x) => WINNERS.includes(x.name) && x.outcomes.length === m.outcomes.length)
        : m.name === 'Spread' ? got.find((x) => x.name === 'Spread' && x.line === m.line) : got.find((x) => x.name === m.name);
      if (!src) continue;
      const pairs = m.outcomes.map((o) => [o, src.outcomes.find((x) => x.name === o.name)]);
      if (!pairs.every(([, x]) => x)) continue;
      if (stale) { for (const [o, x] of pairs) if (Number.isFinite(x.cons)) o.oldCons = x.cons; touched = true; continue; }
      for (const [o, x] of pairs) {
        o.cons = x.cons; o.med = x.med; o.books = x.books;
        if (x.pin > 1) o.pin = x.pin; else delete o.pin;
        if (x.odds > o.odds) { o.best = x.odds; o.bestBook = x.book; } else { delete o.best; delete o.bestBook; }
        o.book ||= e.bookmaker || null;
      }
      m.consensusFrom = src.consensusFrom;
      touched = true;
    }
    if (touched && stale) e.oldSharpAt = at;
    else if (touched) { e.sharpAt = at; e.sharpFrom = 'the-odds-api'; n++; }
  }
  return n;
}

// The leagues most people bet on: where two keys have as many matches about to be picked (sharpDue),
// these get the sharp read first.
export const MAJOR_KEYS = ['basketball_nba', 'soccer_epl', 'soccer_uefa_champs_league', 'soccer_spain_la_liga', 'soccer_italy_serie_a', 'soccer_germany_bundesliga',
  'soccer_france_ligue_one', 'americanfootball_nfl', 'icehockey_nhl', 'soccer_uefa_europa_league', 'basketball_euroleague', 'americanfootball_ncaaf', 'baseball_mlb', 'mma_mixed_martial_arts',
  // Stake's prices are read on these too (oddspapi.js STAKE_LEAGUES): the sharp line to judge them by.
  'soccer_efl_champ', 'soccer_netherlands_eredivisie', 'soccer_portugal_primeira_liga', 'soccer_turkey_super_league'];

// A match a sharp line could turn into a pick: some outcome in a main market (not a player prop) is
// one the board takes, its price's own margin-free chance at least `min` at odds minOdds to maxOdds.
// The board's own range (track.js BOARD: 52%+, 1.30-2.20) and Best bets' (55%+, 1.20-2.50) both fit.
export function pickable(e, { min = 0.52, minOdds = 1.2, maxOdds = 2.5 } = {}) {
  return (e.markets || []).some((m) => {
    if (/^Player /.test(m.name || '')) return false;
    const os = (m.outcomes || []).filter((o) => o.odds > 1);
    if (os.length < 2) return false;
    const book = os.reduce((a, o) => a + 1 / o.odds, 0);
    return os.some((o) => o.odds >= minOdds && o.odds <= maxOdds && 1 / o.odds / book >= min);
  });
}
// Which sport keys to spend a sharp read on (1 credit each), best first. A picked price is judged
// against the sharp line only while that line is fresh (track.js FRESH), so a read is worth a credit
// where it lands on matches about to be picked: priced by another feed, starting in 30 minutes to 12
// hours, with an outcome the board could take (pickable) and no sharp line read in the last 3 hours
// (football-data's Pinnacle counts). Until 7 Dec 2026 the reads went to the major leagues with any
// priced match soonest first, whatever was on it: 38 of 292 priced matches had a sharp line, and Best
// bets (which needs one) was empty most builds. Keys with the most such matches first, then the major
// leagues, then the soonest kick-off; a key read in the last 3 hours waits.
export function sharpDue(byKey, { now = Date.now(), at = {}, active = Object.keys(byKey) } = {}) {
  return active.map((k) => {
    const list = (byKey[k] || []).filter((e) => !e.live && e.start > now + 30 * 6e4 && e.start < now + 12 * 36e5 && e.markets?.length
      && e.oddsSource !== 'the-odds-api' && !(e.sharpAt > now - 3 * 36e5) && pickable(e));
    return { k, n: list.length, major: MAJOR_KEYS.includes(k), first: list.length ? Math.min(...list.map((e) => e.start)) : Infinity, at: at[k] || 0 };
  }).filter((x) => x.n > 0 && !(x.at > now - 3 * 36e5))
    .sort((x, y) => y.n - x.n || Number(y.major) - Number(x.major) || x.first - y.first);
}

// ---------- Fixtures from the bookmakers' own lists ----------
// The API's event list for a sport key (GET /sports/{key}/events) costs no credits and has no odds:
// it says which matches the bookmakers price. It is used to (1) tie each key to the matches here it
// covers, so paid odds are only fetched for keys with matches no other source prices, and (2) add the
// matches no feed here lists at all, so nothing the bookmakers offer is missing from the board.

// The site's sport for an API key (by its prefix); null for sports the site has no model for.
const KEY_SPORT = [[/^soccer_/, 'football'], [/^basketball_/, 'basketball'], [/^americanfootball_/, 'americanfootball'], [/^icehockey_/, 'hockey'],
  [/^baseball_/, 'baseball'], [/^tennis_/, 'tennis'], [/^mma_/, 'mma'], [/^boxing_/, 'boxing'], [/^rugbyunion_/, 'rugby'], [/^rugbyleague_/, 'rugby'],
  [/^aussierules_/, 'aussierules'], [/^cricket_/, 'cricket'], [/^handball_/, 'handball']];
export const sportOfKey = (key) => KEY_SPORT.find(([re]) => re.test(key))?.[1] || null;
export const LISTED_SPORTS = [...new Set(KEY_SPORT.map(([, s]) => s))];
export const listedPath = (sport) => `atlas/odds-${sport}`;

// Pair the API's events with ours (lineUp: the best-matching of ours, nearest in time on a tie).
// Returns { pairs: [[apiEvent, ourEvent]], extra: [apiEvents with no match here] }.
export function pairEvents(ours, apiEvents, { window = 6 * 36e5 } = {}) {
  const pairs = [], extra = [];
  for (const o of apiEvents) {
    if (!Number.isFinite(Date.parse(o.commence_time)) || !normName(o.home_team) || !normName(o.away_team)) continue;
    let best = null;
    for (const e of ours) { const m = lineUp(o, e, { window }); if (m && (!best || m.score > best.m.score || (m.score === best.m.score && m.dt < best.m.dt))) best = { e, m }; }
    if (best) pairs.push([o, best.e]); else extra.push(o);
  }
  return { pairs, extra };
}

// A match the bookmakers list and no feed here does, in the site's event shape (no odds yet).
export function fixtureFromApi(o, { key, title, sport, at = Date.now() }) {
  return {
    id: `atlas_odds-${o.id}`, sport, league: title || key, leaguePath: listedPath(sport), group: 'Bookmaker listings',
    home: o.home_team, away: o.away_team, start: Date.parse(o.commence_time), live: false, final: false, score: null, clock: '',
    venue: null, neutral: false, markets: [], lineups: null, probables: [], stats: {}, logos: { home: null, away: null },
    note: title || null, source: "The Odds API (the bookmakers' fixture list)", fetchedAt: at, oddsKey: key, oddsId: o.id,
  };
}
