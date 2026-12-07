// How ATLAS turns probabilities into bets people can actually place.
//  - coherentBets: one to three picks for a match that all tell the same story (one side, one goals
//    direction), never hedges like "home wins" next to "away +1.5" or "over 3.5" next to "under 5.5".
//  - bankerSlips: accumulators built from many high-probability legs (bankers around 1.05-1.6) rather
//    than a few long shots. For a target T it picks the legs that give the most win chance per unit
//    of odds (maximise the product of probabilities for the product of odds), so 1000x might be
//    forty 1.2s, and 2x two or three short favourites.
import { newsHold } from './newsgate.js';
import { devig, allLegs } from './engine.js';
import { propLabel, propMarket } from './props.js';
import { calibrated, blockedSegment, freshAt, FRESH, BOARD, VALUE } from './track.js';
import { gradable } from './settle.js';

const norm = (s) => String(s || '').toLowerCase();

// Which side (if any) a pick backs: 'home' | 'away' | 'draw' | null. Yes/No markets about one team
// ("Lakers wins a set: No") count for the other team.
export function sideOf(e, market, pick) {
  const h = norm(e.home), a = norm(e.away), m = norm(market), p = norm(pick);
  if (p === 'draw') return 'draw';
  const inPick = (t) => p.includes(t), inMarket = (t) => m.includes(t);
  let side = inPick(h) && !inPick(a) ? 'home' : inPick(a) && !inPick(h) ? 'away' : null;
  if (!side && (p === 'yes' || p === 'no')) {
    const s = inMarket(h) && !inMarket(a) ? 'home' : inMarket(a) && !inMarket(h) ? 'away' : null;
    if (s) side = p === 'yes' ? s : s === 'home' ? 'away' : 'home';
  }
  if (side && /or draw/.test(p)) return side === 'home' ? 'home-or-draw' : 'away-or-draw';
  return side;
}

// Goals/points direction of a pick: 'over' | 'under' | null (both-teams-to-score counts as goals).
export function directionOf(market, pick) {
  const m = norm(market), p = norm(pick);
  if (/^over\b/.test(p) || (/total|over/.test(m) && p === 'yes')) return 'over';
  if (/^under\b/.test(p) || (/total|over/.test(m) && p === 'no')) return 'under';
  if (/both teams/.test(m)) return p === 'yes' ? 'over' : p === 'no' ? 'under' : null;
  return null;
}

const isResult = (m) => /winner|match result|result|double chance|handicap|spread|run line|puck line|draw no bet|map handicap|set handicap/i.test(m);

// One coherent view of a match: the side the model leans to, and (separately) the goals direction,
// then at most one result pick, one goals pick and one value pick that agree with both.
export function coherentBets(e, a, { cal = null, max = 3, preferBook = false } = {}) {
  const cands = [];
  for (const m of e.markets || []) {
    const d = devig(m);
    d.outcomes.forEach((o, i) => {
      const p = m.outcomes[i].model ?? o.fair;
      { const q = calibrated(p, m.name, cal, e.sport, o.odds); cands.push({ market: m.name, pick: o.name, p, q, fair: o.fair, odds: o.odds, book: true, ev: q * o.odds - 1 }); }
    });
  }
  for (const g of a.groups || []) for (const m of g.markets) for (const o of m.outcomes) {
    if (o.p > 0 && o.p < 1) cands.push({ market: m.name, pick: o.name, p: o.p, q: o.p, odds: o.fair, book: false, ev: 0 });
  }
  const w = a.win || {};
  const lean = (w.draw || 0) > Math.max(w.home || 0, w.away || 0) ? 'draw' : (w.home || 0) >= (w.away || 0) ? 'home' : 'away';
  const okSide = (c) => {
    const s = sideOf(e, c.market, c.pick);
    if (!s) return true;
    if (s === lean) return true;
    if (s === 'home-or-draw') return lean === 'home' || lean === 'draw';
    if (s === 'away-or-draw') return lean === 'away' || lean === 'draw';
    return false;
  };
  const playable = (c) => c.odds >= 1.2 && c.q >= 0.5 && c.q <= 0.93 && okSide(c);
  const out = [];
  // 1. Result pick for the lean side (the strongest by estimated chance; bookmaker prices first on ties).
  const result = cands.filter((c) => playable(c) && isResult(c.market) && sideOf(e, c.market, c.pick)).sort((x, y) => (preferBook ? y.book - x.book : 0) || y.q - x.q || y.book - x.book)[0];
  if (result) out.push({ label: 'Main pick', ...result, why: result.book ? 'bookmaker price, with its cut taken out' : 'ATLAS model' });
  // 2. One goals/points pick in a single direction (never an over next to an under).
  const goals = cands.filter((c) => playable(c) && directionOf(c.market, c.pick) && !sideOf(e, c.market, c.pick) && c.q >= 0.58).sort((x, y) => y.q - x.q || y.book - x.book)[0];
  if (goals) out.push({ label: e.sport === 'tennis' || e.sport === 'esports' ? 'Sets / maps' : 'Goals / points', ...goals, why: 'from the expected score model' });
  // 3. A value pick only if it agrees with both: same side, same direction, different market.
  const dir = goals ? directionOf(goals.market, goals.pick) : null;
  const value = cands.filter((c) => c.book && c.ev >= 0.03 && c.odds <= 4 && okSide(c) && (!directionOf(c.market, c.pick) || directionOf(c.market, c.pick) === dir) && !out.some((x) => x.market === c.market))
    .sort((x, y) => y.ev - x.ev)[0];
  if (value) out.push({ label: 'Value', ...value, why: `ATLAS ${(value.q * 100).toFixed(0)}% vs break-even ${(100 / value.odds).toFixed(0)}%: +${(value.ev * 100).toFixed(1)}% edge` });
  return { lean, picks: out.slice(0, max) };
}

// ---------- accumulators from bankers ----------
// Most win chance per unit of odds: r = -ln p / ln odds (smaller is better). A fair 1.25 leg (p 0.8)
// scores 1.0; legs the model rates above their price score below 1.
const ratio = (l) => -Math.log(Math.max(1e-9, l.p)) / Math.log(l.odds);

// Player props as slip legs (one-way prices; chance net of the margin).
const propLegs = (events) => events.filter((e) => !e.live).flatMap((e) => (e.props || []).map((pr) => ({
  eventId: e.id, sport: e.sport, start: e.start, match: `${e.home} vs ${e.away}`, market: propMarket(pr), pick: propLabel(pr),
  odds: pr.odds, p: pr.p, margin: 0.05, ev: pr.p * pr.odds - 1, prop: { id: String(pr.id), league: e.leaguePath?.split('/')[1], type: pr.type, target: pr.target },
})));
// A leg at the market's price rule (the same as a Best bet): a market reference read recently, the
// leg's price read close to it, and a price (Stake's where its read is comparable and it is better)
// at or over the fair odds. Returns the leg at that price with its reference chance, or null.
export function referenceLeg(l, now = Date.now()) {
  if (!l.consensus || !freshAt(l.refAt, FRESH.reference, now)) return null;
  const refP = Math.min(l.fair, Number.isFinite(l.fairPow) ? l.fairPow : 1);
  const ok = (odds, at, maxAge) => freshAt(at, maxAge, now) && Math.abs(at - l.refAt) <= FRESH.apart && odds * refP >= 1;
  if (l.stake > l.odds && ok(l.stake, l.stakeAt, FRESH.stake)) return { ...l, odds: l.stake, book: 'Stake', atStake: true, quoteAt: l.stakeAt, referenceProbability: refP };
  return ok(l.odds, l.quoteAt, FRESH.board) ? { ...l, referenceProbability: refP } : null;
}
// A board leg (track.js BOARD): the market's chance, the sharp reference's where the match has one,
// else the one bookmaker's own price with its margin removed; at a price no more than BOARD.gap
// under the fair odds (BOARD.gapOneBook with one bookmaker), read recently. Stake's price whenever it
// is within BOARD.stakeWithin of the best. Player props have no market reference: never board legs.
export function boardLeg(l, now = Date.now()) {
  if (l.prop || l.derived) return null;
  // A leg whose price is longer than the first one seen (the market moving against it) waits (model
  // 2026.12.8). Board slip legs from 5 Nov to 7 Dec 2026 with a saved first price: lengthened ones got
  // a worse price than the close (CLV -1.28%, n 76), the rest a better one (+1.2%, n 97).
  if (l.open > 1 && l.odds > l.open) return null;
  if (l.consensus) {
    if (!freshAt(l.refAt, FRESH.reference, now)) return null;
    const refP = Math.min(l.fair, Number.isFinite(l.fairPow) ? l.fairPow : 1);
    const ok = (odds, at, maxAge) => freshAt(at, maxAge, now) && Math.abs(at - l.refAt) <= FRESH.apart && odds * refP - 1 >= BOARD.gap && odds * refP - 1 <= VALUE.maxEdge;
    if (l.stake >= l.odds * BOARD.stakeWithin && ok(l.stake, l.stakeAt, FRESH.stake)) return { ...l, odds: l.stake, book: 'Stake', atStake: true, quoteAt: l.stakeAt, referenceProbability: refP, marketP: refP };
    return ok(l.odds, l.quoteAt, FRESH.board) ? { ...l, referenceProbability: refP, marketP: refP } : null;
  }
  if (!freshAt(l.quoteAt, FRESH.board, now) || !(l.margin >= 0)) return null;
  const mp = 1 / (l.odds * (1 + l.margin));
  // An old sharp line (12-24 h) must agree too: within the one-book band of its fair odds.
  if (Number.isFinite(l.oldCons) && l.odds * l.oldCons - 1 < BOARD.gapOneBook) return null;
  return mp * l.odds - 1 >= BOARD.gapOneBook ? { ...l, referenceProbability: mp, marketP: mp } : null;
}
// The legs slips are built from, by rule:
//  - 'board' (the default, what the pages and the record use since 2026.11.5): boardLeg, ranked on
//    the market's chance.
//  - 'fair': every leg at or over the market's fair odds (referenceLeg); no qualifying legs, no slip.
//  - 'research': legs whose ATLAS chance is within 7% of their price, never recommended.
// reference: true / false (the older switch) still selects 'fair' / 'research'.
export function legPool(events, { minP = 0.55, minOdds = 1.04, maxOdds = 1.6, cal = null, positiveOnly = false, reference, rule = reference === true ? 'fair' : reference === false ? 'research' : 'board', now = Date.now() } = {}) {
  const best = new Map();
  const board = rule === 'board';
  // Only legs the record can grade (settle.js gradable): a slip with an ungradable leg never settles.
  for (const l of [...allLegs(events.filter((e) => e.markets?.length && !e.live && !newsHold(e) && gradable(e))), ...(board ? [] : propLegs(events.filter((e) => !newsHold(e) && gradable(e))))]) {
    const r = rule === 'fair' ? referenceLeg(l, now) : board ? boardLeg(l, now) : l;
    if (!r) continue;
    // The board ranks on the market's chance: ATLAS's own estimate added nothing over it.
    const p = board ? r.marketP : calibrated(l.p, l.market, cal, l.sport, l.derived ? null : r.odds);
    // A banker is a clear favourite at a fair price or better (fair), near it (board) or, in research
    // mode, an estimate close to the price.
    if (r.cushion || r.odds < minOdds || r.odds > maxOdds || p < minP || (positiveOnly && p * r.odds < 1.000001) || (rule === 'research' && p * r.odds < 0.93) || blockedSegment(cal, l.sport, l.market)) continue;
    const leg = { ...r, pRaw: l.p, p, modelProbability: board ? l.p : p };
    const cur = best.get(l.eventId);
    if (!cur || ratio(leg) < ratio(cur)) best.set(l.eventId, leg);
  }
  return [...best.values()].sort((x, y) => ratio(x) - ratio(y));
}

// Up to `count` slips near `target` built from the pool, each using its own legs where possible.
// minOdds / maxOdds (per leg) and positiveOnly are the viewer's or the question's hard rules: the
// fallbacks below widen the search but never past them.
export function bankerSlips(events, target, { count = 5, tolerance = 0.1, cal = null, minOdds = 1.2, maxOdds = null, positiveOnly = false, reference, rule = reference === true ? 'fair' : reference === false ? 'research' : 'board', now = Date.now() } = {}) {
  // Fewer, longer legs: every leg pays the bookmaker's margin again, so for the same total odds two
  // legs at 1.73 keep more of the true chance than four at 1.32. The longest leg allowed grows with
  // the target (about its square root, so a slip has two legs or more), and legs are ranked by
  // chance per unit of odds, which with the price-blended chance favours legs that carry little
  // margin. The chance floor follows the price (a 2.2 leg can't be a 70% leg). If the board is thin,
  // a slightly wider band.
  const cap = Math.min(2.6, Math.max(1.5, Math.sqrt(target) * 1.1));
  // Three searches, the strict one first. A slip from a wider search says so (slip.search), with the
  // band it used, so the page can show it: the rules are widened in the open, never quietly.
  const passes = [[0.4, cap, tolerance], [0.4, cap, Math.max(tolerance, 0.15)], [0.35, Math.max(cap, 2.2), 0.2]];
  for (const [pass, [minP, bandMax, tol]] of passes.entries()) {
    // The user's minimum odds per leg is a hard rule: never relaxed by the fallbacks.
    const lo = Math.max(1.04, minOdds);
    const hi = Math.min(Math.max(bandMax, lo + 0.15), maxOdds ?? Infinity);
    if (hi < lo) return [];
    // The best 150 legs by chance per unit of odds are plenty for any target (1000x takes about 30),
    // and keep a 7-day board quick on a phone.
    const pool = legPool(events, { minP, maxOdds: hi, cal, minOdds: lo, positiveOnly, rule, now }).slice(0, 150);
    // Mixed bet types first (no market family over half the legs); one type only if that is all
    // the board allows.
    const search = { pass, wider: pass > 0, minP, maxLegOdds: +hi.toFixed(2), tolerance: tol };
    const out = buildFrom(pool, target, count, tol, true);
    if (out.length) return out.map((x) => ({ ...x, search }));
    const any = buildFrom(pool, target, count, tol, false);
    if (any.length) return any.map((x) => ({ ...x, search: { ...search, oneType: true } }));
  }
  return [];
}

const familyOfMarket = (m = '') => (/^Player /.test(m) ? 'prop' : /^Total/.test(m) ? 'total' : m === 'Spread' ? 'spread' : m === 'Match Result' ? 'result' : 'winner');
function buildFrom(pool, target, count, tolerance, mix = false) {
  // Land on the target, not well short of it: the band below is half as wide as the band above.
  const lo = target * (1 - tolerance / 2), hi = target * (1 + tolerance);
  const slips = [];
  const used = new Set();
  for (let k = 0; k < count; k++) {
    const avail = pool.filter((l) => !used.has(l.eventId));
    const src = avail.length ? avail : pool;
    const legs = [];
    let odds = 1;
    // Legs are treated as independent, so two legs may not involve the same team (e.g. a team playing
    // twice in the window, or a tournament path): their results would be linked.
    const teams = new Set();
    const teamsOf = (l) => String(l.match || '').split(' vs ').map((t) => t.trim().toLowerCase()).filter(Boolean);
    const fam = {};
    // With mix on, a family may hold at most half the legs (two is always allowed).
    const crowded = (l) => mix && (fam[familyOfMarket(l.market)] || 0) >= 2 && (fam[familyOfMarket(l.market)] || 0) + 1 > (legs.length + 1) / 2;
    const clash = (l) => teamsOf(l).some((t) => teams.has(t)) || crowded(l);
    const take = (l) => { legs.push(l); odds *= l.odds; teamsOf(l).forEach((t) => teams.add(t)); fam[familyOfMarket(l.market)] = (fam[familyOfMarket(l.market)] || 0) + 1; };
    for (const l of src) {
      if (odds >= lo) break;
      if (clash(l)) continue;
      // A multiplier has two legs at least: a first leg that alone reaches the target is skipped.
      if (!legs.length && l.odds >= lo) continue;
      const need = target / odds;
      if (l.odds > need * (1 + tolerance)) {
        // This leg overshoots: finish with the best-ratio leg that lands inside the band, if any.
        const fit = legs.length ? src.filter((x) => !legs.includes(x) && !clash(x) && odds * x.odds >= lo && odds * x.odds <= hi).sort((x, y) => ratio(x) - ratio(y))[0] : null;
        if (fit) { take(fit); break; }
        continue;
      }
      take(l);
    }
    if (odds < lo || odds > hi || legs.length < 2) break;
    const p = legs.reduce((s, l) => s * l.p, 1);
    if (slips.some((s) => s.legs.length === legs.length && s.legs.every((l, i) => l.eventId === legs[i].eventId))) break;
    // Joint value by the market reference, treating the legs as independent (they share no team; that
    // is not proof of independence). Null when a leg has no reference (research mode).
    const refP = legs.every((l) => l.referenceProbability > 0) ? legs.reduce((s, l) => s * l.referenceProbability, 1) : null;
    slips.push({ legs, odds, p, ev: p * odds - 1, modelProbability: p, modelEV: p * odds - 1, referenceProbability: refP, referenceEV: refP == null ? null : refP * odds - 1 });
    legs.forEach((l) => used.add(l.eventId));
  }
  return slips;
}
