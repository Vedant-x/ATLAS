// Pinnacle's player props: the sharp reference for props (model 2026.12.9).
//
// The props ATLAS shows come from DraftKings (ESPN's core odds feed, props.js). Until now their fair
// chance was DraftKings' own price with its margin taken off, and props judged that way lost: 942
// settled singles won 68.9% where their prices implied 75.9% (-9% of the stake). Pinnacle, the
// sharpest book, prices the same props (NBA points / rebounds / assists / threes, NHL points / shots /
// goals / saves, NFL yards and receptions) on the public guest feed its own website reads, with no
// key: guest.api.arcadia.pinnacle.com/0.1/leagues/{id}/matchups (each prop is a "special" matchup
// under its game) and …/markets/straight (its over/under prices, American odds).
//
// Each Pinnacle prop is matched to the DraftKings prop for the same player, stat and line; its
// margin-free over chance is that prop's fair chance (`sharp`). A DraftKings line that differs from
// Pinnacle's gets no fair chance (a different line is a different bet), only Pinnacle's own line
// and prices for reference.
import { powerDevig } from './engine.js';
import { lineUp } from './oddsapi.js';

export const PIN = 'https://guest.api.arcadia.pinnacle.com/0.1';
export const PIN_LEAGUES = [
  { id: 487, path: 'basketball/nba', sport: 'basketball' },
  { id: 1456, path: 'hockey/nhl', sport: 'hockey' },
  { id: 889, path: 'football/nfl', sport: 'football' },
  { id: 246, path: 'baseball/mlb', sport: 'baseball' },
];

// Pinnacle's stat names (the prop matchup's `units`) as ATLAS's prop types (props.js PROP_STATS).
const UNITS = {
  basketball: { Points: 'Points', Rebounds: 'Rebounds', Assists: 'Assists', 'Threes Made': '3-Point Field Goals', 'Pts & Rebs & Asts': 'Points + Assists + Rebounds', 'Pts & Rebs': 'Points + Rebounds', 'Pts & Asts': 'Points + Assists', 'Rebs & Asts': 'Rebounds + Assists' },
  hockey: { Points: 'Points', 'Shots On Goal': 'Shots on Goal', Saves: 'Goalkeeper Saves', Goals: 'Goals', Assists: 'Assists' },
  football: { 'Passing Yards': 'Passing Yards', 'Rushing Yards': 'Rushing Yards', 'Receiving Yards': 'Receiving Yards', Receptions: 'Receptions' },
  baseball: { Hits: 'Hits', 'Home Runs': 'Home Runs', RBIs: 'RBIs', RBI: 'RBIs' },
};
export const pinType = (sport, units) => UNITS[sport]?.[String(units || '').trim()] || null;

export const americanToDecimal = (a) => (a >= 100 ? 1 + a / 100 : a <= -100 ? 1 + 100 / -a : null);

// A player's name as a key: accents, punctuation and suffixes (Jr., III) dropped.
export const playerKey = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/[^a-z ]/g, ' ').replace(/\b(jr|sr|ii|iii|iv)\b/g, ' ').replace(/\s+/g, ' ').trim();

// Fair chances of a two-way price, the lower of an even split and the power method for each side
// (the same rule as the main markets: a price is never made to look better than it is).
export function fairPair(over, under) {
  if (!(over > 1 && under > 1)) return null;
  const io = 1 / over, iu = 1 / under, s = io + iu;
  if (!(s >= 1 && s < 1.25)) return null; // no margin, or a margin no real two-way book carries
  const pw = powerDevig([over, under]);
  return { over: +Math.min(io / s, pw?.[0] ?? 1).toFixed(4), under: +Math.min(iu / s, pw?.[1] ?? 1).toFixed(4), margin: +(s - 1).toFixed(4) };
}

// One league's matchups and straight markets → Pinnacle's priced player props:
// [{ home, away, start, player, type, line, over, under, fo, fu }] (decimal prices; fo / fu: the
// fair chances of the over and the under). Live games, and props without both prices, are left out.
export function parsePinProps(matchups, markets, sport) {
  if (!Array.isArray(matchups) || !Array.isArray(markets)) return [];
  const byMatchup = new Map();
  for (const k of markets) if (k?.period === 0 && k.type === 'total' && Array.isArray(k.prices)) byMatchup.set(k.matchupId, k);
  const out = [];
  for (const m of matchups) {
    if (!/player props/i.test(m?.special?.category || '') || m.isLive || m.parent?.isLive) continue;
    const type = pinType(sport, m.units || /\bTotal (.+)$/.exec(m.special.description || '')?.[1]);
    const player = String(m.special.description || '').replace(/\s*\(.*\)\s*$/, '').replace(/\s+Total\s+.+$/i, '').trim();
    const k = byMatchup.get(m.id);
    const side = (re) => m.participants?.find((p) => re.test(p.name || ''))?.id;
    const po = k?.prices?.find((p) => p.participantId === side(/^over$/i)), pu = k?.prices?.find((p) => p.participantId === side(/^under$/i));
    if (!type || !player || !po || !pu || po.points !== pu.points || !(po.points > 0)) continue;
    const over = americanToDecimal(po.price), under = americanToDecimal(pu.price), f = fairPair(over, under);
    const home = m.parent?.participants?.find((p) => p.alignment === 'home')?.name, away = m.parent?.participants?.find((p) => p.alignment === 'away')?.name;
    const start = Date.parse(m.parent?.startTime || m.startTime || '');
    if (!f || !home || !away || !Number.isFinite(start)) continue;
    out.push({ home, away, start, player, type, line: po.points, over: +over.toFixed(3), under: +under.toFixed(3), fo: f.over, fu: f.under });
  }
  return out;
}

// The DraftKings prop's line as Pinnacle writes it: an N+ milestone is "over N-0.5". Hockey's anytime
// scorer is Pinnacle's goals over 0.5.
const sameBet = (pr, q) => (pr.type === 'Anytime Goalscorer' ? q.type === 'Goals' && q.line === 0.5 : q.type === pr.type && q.line === pr.target - 0.5);

// Lays Pinnacle's props over the events' DraftKings props (`e.props`, from props.js). For each prop
// with a Pinnacle line for the same player and stat:
//   sharp = { line, over, under, fo, fu, at, same }: Pinnacle's line, prices and fair chances;
//   same: true when it is the same bet (the same line), and then fair = fo, the prop's fair chance.
// `pin`: [{ path, ...parsePinProps row }]. Returns { games, matched, props, same }.
export function overlayPinProps(events, pin, { at = null } = {}) {
  const byPath = new Map();
  for (const q of pin || []) (byPath.get(q.path) || byPath.set(q.path, []).get(q.path)).push(q);
  let games = 0, props = 0, same = 0;
  const seen = new Set();
  for (const e of events) {
    if (!e.props?.length || e.live) continue;
    const list = byPath.get(e.leaguePath);
    if (!list?.length) continue;
    // Pinnacle's game for this match: both teams, kick-off within six hours.
    const mine = list.filter((q) => lineUp({ commence_time: new Date(q.start).toISOString(), home_team: q.home, away_team: q.away }, e)?.score === 2);
    if (!mine.length) continue;
    games++;
    const byPlayer = new Map();
    for (const q of mine) (byPlayer.get(playerKey(q.player)) || byPlayer.set(playerKey(q.player), []).get(playerKey(q.player))).push(q);
    for (const pr of e.props) {
      delete pr.sharp;
      const qs = byPlayer.get(playerKey(pr.player));
      if (!qs) continue;
      const q = qs.find((x) => sameBet(pr, x)) || qs.find((x) => x.type === pr.type);
      if (!q) continue;
      const isSame = sameBet(pr, q);
      pr.sharp = { line: q.line, over: q.over, under: q.under, fo: q.fo, fu: q.fu, at, same: isSame, ...(isSame ? { fair: q.fo } : {}) };
      props++; if (isSame) same++;
      seen.add(e.id);
    }
  }
  return { games, matched: seen.size, props, same };
}

// What a prop's price is worth against Pinnacle's fair chance (price x fair - 1), or null when
// there is no same-line Pinnacle price.
export const sharpEdge = (pr) => (pr?.sharp?.same && pr.sharp.fair > 0 && pr.odds > 1 ? pr.odds * pr.sharp.fair - 1 : null);
