// Record page: every official ATLAS pick (locked before kick-off) and how it turned out.
import { esc, sportOf, ist } from './views.js';
import { recordText, closeLineText } from './honest.js';
import { summarize, calibration, marketChance, potdDay, walkForward, oldBest, closingLine, MULTI_TARGETS, pausedSegments, longShot } from './track.js';
import { serviceStats } from './compare.js';
import { FINAL, independentlyConfirmed } from './settle.js';
import { localDay } from './engine.js';
import { fmtDate, fmt as fmtClockAt } from './tz.js';

const pct = (x, d = 1) => (x == null ? '—' : `${(x * 100).toFixed(d)}%`);
const units = (x) => `${x > 0 ? '+' : ''}${x.toFixed(2)}u`;
const day = (t) => fmtDate(t);
const fmtClock = (t) => fmtClockAt(t, undefined, 'time');
let cache = null;

async function load() {
  if (!cache || Date.now() - cache.at > 5 * 6e4) {
    const res = await fetch(`data/track.json?t=${Math.floor(Date.now() / 6e4)}`);
    if (!res.ok) throw new Error('no track record yet');
    cache = { at: Date.now(), data: await res.json() };
  }
  return cache.data;
}

// For the rest of the site: summary and per-market calibration once the record has loaded. The record
// is re-fetched in the background every 5 minutes, so a page left open keeps up with new results.
// Both are worked out once per loaded record (each pass over ~4,000 records took 30-50 ms on a
// desktop, and every pick card asked for the calibration: the home page blocked a phone for 3.5 s).
const once = (f) => { let data = null, value = null; return () => { if (!cache) return null; if (cache.data !== data) { data = cache.data; value = f(data.picks || []); } return value; }; };
export const trackStats = once(summarize);
export const trackCalibration = once(calibration);
// The live lists' last 30 days, for the strip at the top of the home page.
const last30 = once((picks) => { const since = Date.now() - 30 * 864e5; return summarize(picks.filter((h) => h.start >= since)).live; });
let reloading = false;
export function ensureTrack(refresh) {
  if (cache && Date.now() - cache.at < 5 * 6e4) return;
  if (reloading) return;
  reloading = true;
  const before = cache?.data.updatedAt;
  load().then((d) => { if (d.updatedAt !== before) refresh?.(); }).catch(() => {}).finally(() => { reloading = false; });
}
// Today's official (tracked) slip for a target, exactly as it was saved: or null if none yet.
export function officialSlip(target) {
  const day = localDay();
  return (cache?.data.picks || []).filter((h) => h.type === 'multi' && h.target === target && h.key.split('|')[1] === day).at(-1) || null;
}
// Today's parlay of the day for a time zone, exactly as the record saved it: or null if none yet.
export function officialParlay(zone) {
  const key = `multi|${potdDay(Date.now(), zone).key}|potd-${zone}`;
  return (cache?.data.picks || []).find((h) => h.key === key) || null;
}
// One line of record for a section: "41–16 · 72% hit rate · +4.9u".
// A multiplier's own slip history: each daily official slip with its legs and result.
export function slipHistory(slips = []) {
  return slips.length ? `<ul class="tr-list">${slips.map(pickRow).join('')}</ul>` : '';
}
// A list's record line (honest.js): below 30 settled picks it says the count is too small to judge.
export const recordLine = recordText;

const ago = (t) => { const m = Math.round((Date.now() - t) / 6e4); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`; };
const statCards = (s, updatedAt) => `<div class="tr-stats"${updatedAt ? ` data-tip="Updated ${ago(updatedAt)}; picks are graded about two hours after each match ends"` : ''}>
  <div><small>Settled picks</small><b>${s.won + s.lost}</b><span>${s.won} won · ${s.lost} lost${s.push ? ` · ${s.push} push` : ''}</span></div>
  <div><small>Hit rate</small><b>${pct(s.hitRate)}</b><span data-tip="ATLAS estimated ${pct(s.expected)}">${s.won} of ${s.won + s.lost}</span></div>
  <div><small>Profit, 1 unit per pick</small><b class="${s.profit >= 0 ? 'pos' : 'neg'}">${units(s.profit)}</b><span>ROI ${pct(s.roi)}</span></div>
  <div><small>Average odds</small><b>${s.avgOdds ? s.avgOdds.toFixed(2) : '—'}</b><span>per pick</span></div>
  <div><small>Price vs final price</small><b class="${s.clvN >= 10 ? (s.clv >= 0 ? 'pos' : 'neg') : ''}">${s.clvN >= 10 ? `${s.clv >= 0 ? '+' : ''}${(s.clv * 100).toFixed(1)}%` : '—'}</b><span data-tip="How far the price taken was above the last price before the start">${s.clvN >= 10 ? `beat it on ${pct(s.beatClose, 0)} of ${s.clvN}` : 'after 10 picks'}</span></div>
</div>`;

// Forecast score per row: Brier (lower is better) and, once 10+ picks have a saved market chance,
// whether ATLAS beat the market's own forecast on those picks.
const vsMarket = (r) => (r.brierN >= 10 ? `<span class="${r.brierModel <= r.brierMarket ? 'pos' : 'neg'}">${r.brierModel <= r.brierMarket ? 'beats' : 'trails'} market</span>` : '<span class="muted">—</span>');
const table = (rows, label) => (rows.length ? `<div class="table-wrap"><table class="tr-table"><thead><tr><th>${label}</th><th>Picks</th><th>Hit rate</th><th>Estimated</th><th>Profit</th><th data-tip="How far the chances shown were from what happened (Brier score). Lower is better; a coin flip scores 0.25.">Forecast error</th><th data-tip="The same score for the bookmaker's chance (its cut taken out) on the same picks">vs bookmakers</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${esc(r.name)}</td><td>${r.won + r.lost}</td><td>${pct(r.hitRate)}</td><td>${pct(r.expected)}</td><td class="${r.profit >= 0 ? 'pos' : 'neg'}">${units(r.profit)}</td><td>${r.brier == null ? '—' : r.brier.toFixed(3)}</td><td>${vsMarket(r)}</td></tr>`).join('')}</tbody></table></div>` : '');

const TYPE_NAME = { best: 'Best bets', edge: 'Value bets', short: 'Best bets', banker: 'shortlist (retired)', safe: 'surest (retired)', two: 'near 2.00 (retired)', model: 'model only (retired)', value: 'value spot (retired)' };
const pickRow = (h) => (h.type === 'multi' ? `<li class="tr-${h.status}"><span class="tr-badge">${h.status === 'pending' ? day(h.start) : h.status.toUpperCase()}</span>
  <div><b>${h.target === 'potd' ? 'Parlay of the day' : `${esc(h.target)}x slip`} · ${h.legs.length} legs</b><details class="tr-legs"><summary>${h.legs.map((l) => `<i class="leg-dot leg-${esc(l.status)}" data-tip="${esc(`${l.pick}: ${l.status}`)}"></i>`).join('')}<span>legs</span><span class="sr-only"> ${esc(h.key)}</span></summary><ul>${h.legs.map((l) => `<li><i class="leg-dot leg-${esc(l.status)}"></i><b>${esc(l.pick)}</b><small>${esc(l.home)} v ${esc(l.away)} · ${esc(ist(l.start))}</small></li>`).join('')}</ul></details></div>
  <em>${Number(h.odds).toFixed(2)}</em><i>${pct(h.p, 0)}</i></li>` : `<li class="tr-${h.status}"><span class="tr-badge">${h.status === 'pending' ? day(h.start) : h.status.toUpperCase()}</span>
  <div><b>${esc(h.pick)}</b><small>${sportOf(h.sport).icon} ${esc(h.home)} v ${esc(h.away)} · ${esc(ist(h.start))} · ${esc(h.market)}${h.score ? ` · final ${esc(h.score)}` : ''} · ${esc(TYPE_NAME[h.type] || h.type)}</small></div>
  <em>${Number(h.odds).toFixed(2)}</em><i>${pct(h.shown ?? h.p, 0)}</i></li>`);

// How far the shown chance trusts ATLAS's own estimate against the price, per sport and market, as
// learned from the settled picks (track.js calibration), with each one's accuracy (Brier score:
// lower is better) for ATLAS alone, the price alone and the blend shown.
// Hit rate by price band against what the price itself implies (its chance less a typical margin):
// the yardstick for a hit rate. 70% at 1.30 is above the price's ~74%? Below? This answers it.
function priceBandPanel(picks) {
  const singles = picks.filter((h) => h.type !== 'multi' && h.type !== 'model' && (h.status === 'won' || h.status === 'lost') && h.odds > 1);
  const bands = [[1.01, 1.25], [1.25, 1.35], [1.35, 1.45], [1.45, 1.6], [1.6, 1.8], [1.8, 10]];
  const rows = bands.map(([lo, hi]) => {
    const l = singles.filter((h) => h.odds >= lo && h.odds < hi);
    return { lo, hi, n: l.length, hit: l.length ? l.filter((h) => h.status === 'won').length / l.length : null, implied: l.length ? l.reduce((a, h) => a + marketChance(h.odds), 0) / l.length : null };
  }).filter((r) => r.n >= 5);
  if (!rows.length) return '';
  return `<div class="panel reveal"><h3 class="ph">Hit rate by price <small>against what the price itself implies</small></h3>
    <p class="muted">A price is a chance: 1.30 means the bookmaker expects about 74% (after its margin), 1.10 about 87%. A hit rate is only good or bad against that. Picks where ATLAS claims to beat the price have landed least often; the Surest list leaves them out.</p>
    <table class="tbl tight"><thead><tr><th>Odds</th><th class="num">Picks</th><th class="num">Hit rate</th><th class="num">Price implies</th><th class="num">Difference</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${r.lo.toFixed(2)}–${r.hi >= 10 ? '+' : r.hi.toFixed(2)}</td><td class="num">${r.n}</td><td class="num">${pct(r.hit, 0)}</td><td class="num">${pct(r.implied, 0)}</td><td class="num ${r.hit >= r.implied ? 'pos' : 'neg'}">${r.hit >= r.implied ? '+' : '−'}${Math.abs((r.hit - r.implied) * 100).toFixed(0)} pts</td></tr>`).join('')}</tbody></table></div>`;
}

// The plain answer to "does ATLAS beat the market?": its forecasts against the bookmaker's own
// margin-free chance on the same picks (Brier, lower is better), and profit at the prices taken.
// The fair test: forecasts scored on results the calibration had not seen (track.js walkForward), next
// to the market's own forecast, and the ROI with its 95% interval. Small samples say so.
function outOfSample(picks, all) {
  const w = walkForward(picks);
  const t = w?.total;
  const roi = all?.roiCI ? `ROI ${pct(all.roi)} (95% interval ${pct(all.roiCI[0])} to ${pct(all.roiCI[1])})` : '';
  if (!t) return roi ? `<div class="panel reveal"><h3 class="ph">Fair test</h3><p>${roi}. Not enough history yet for a week-by-week test.</p></div>` : '';
  const f = (x) => x.toFixed(4);
  const better = t.brier.shown < t.brier.market;
  const close = Math.abs(t.brier.shown - t.brier.market) < 0.002;
  return `<div class="panel reveal"><h3 class="ph">Fair test <small>each week judged only with what was known before it · ${w.weeks.length} week${w.weeks.length === 1 ? '' : 's'} · ${t.n} forecasts</small></h3>
    <table class="tbl tight"><thead><tr><th></th><th class="num" data-tip="How far the chances shown were from what happened (Brier score). Lower is better; a coin flip scores 0.25.">Forecast error</th><th class="num" data-tip="Another error score that punishes confident misses harder (log loss). Lower is better.">Confident-miss score</th></tr></thead><tbody>
    <tr><td>ATLAS as shown (adjusted by its record)</td><td class="num">${f(t.brier.shown)}</td><td class="num">${f(t.logLoss.shown)}</td></tr>
    <tr><td>ATLAS model alone</td><td class="num">${f(t.brier.raw)}</td><td class="num">${f(t.logLoss.raw)}</td></tr>
    <tr><td>Bookmaker price (less an assumed ${(w.margin * 100).toFixed(1)}% cut)</td><td class="num">${f(t.brier.market)}</td><td class="num">${f(t.logLoss.market)}</td></tr></tbody></table>
    ${t.published ? `<p class="muted">As originally published (the chance shown at the time, not recalculated): forecast error ${f(t.published.brier)} against the bookmakers'  ${f(t.published.market)} on ${t.published.n} forecasts.</p>` : ''}
    <p>${close ? 'On results it had not seen, ATLAS and the market forecast about equally well: no measurable edge yet.' : better ? 'On results it had not seen, ATLAS forecast slightly better than the market.' : 'On results it had not seen, the market forecast better than ATLAS.'} ${t.n < 1000 ? 'The sample is small: treat this as provisional.' : ''} ${roi}.</p></div>`;
}
function verdict(a) {
  if (!(a.won + a.lost)) return '';
  const beats = a.brierN >= 20 ? a.brierModel <= a.brierMarket : null;
  const head = beats == null ? 'Too few picks with a saved market chance to compare ATLAS with the market yet.'
    : beats ? `On ${a.brierN} picks, ATLAS's chances were closer to the results than the bookmakers' own.`
      : `On ${a.brierN} picks, the bookmakers' own chances were closer to the results than ATLAS's.`;
  const money = a.roi == null ? '' : a.roi >= 0 ? ` One unit on every pick would be ${units(a.profit)} up (ROI ${pct(a.roi)}).` : ` One unit on every pick would be ${units(a.profit)} down (ROI ${pct(a.roi)}): a high hit rate at short odds can still lose.`;
  const take = beats && a.roi >= 0 ? 'Evidence of an edge on this sample, not proof.' : 'Until ATLAS beats the bookmakers and shows a profit, treat the picks as research, not a proven edge.';
  return `<div class="panel verdict reveal ${beats && a.roi >= 0 ? 'v-ok' : 'v-warn'}"><h3 class="ph">Does ATLAS beat the market?</h3><p>${head}${money} ${take}</p></div>`;
}

// ATLAS's own ledger in the format a fair comparison with another service would use (compare.js), and
// the honest state of any comparison: none has been run.
function comparisonPanel(picks) {
  const rows = [['Shortlist', (h) => h.type === 'short'], ['Best bets', (h) => h.type === 'best' && !oldBest(h)], ['Value bets', (h) => h.type === 'edge'], ['Props vs Pinnacle (test list, from 8 Dec)', (h) => h.type === 'pprop'], ['Best bets at one bookmaker\'s price (retired)', oldBest], ['Shortlist bankers (earlier rules, to 23 Oct)', (h) => h.type === 'banker']].map(([label, of]) => [label, serviceStats({ service: 'ATLAS', evidence: 'ledger', selections: picks.filter((h) => of(h) && ['won', 'lost', 'push', 'void'].includes(h.status)).map((h) => ({ date: new Date(h.start).toISOString(), odds: h.odds, status: h.status, p: h.shown ?? h.p, close: h.close })) })]).filter(([, st]) => st.selections);
  if (!rows.length) return '';
  const f = (x, d = 2) => (x == null ? '—' : x.toFixed(d));
  return `<div class="panel reveal"><h3 class="ph">ATLAS in the comparison format <small>reproduced from its complete ledger · no comparison with another service has been run</small></h3>
    <div class="table-wrap"><table class="tbl tight"><thead><tr><th>Record</th><th class="num">Settled</th><th class="num">Odds (avg · middle half)</th><th class="num">ROI (95% interval)</th><th class="num" data-tip="The deepest fall from a high point, in units">Worst run</th><th class="num" data-tip="How far the chances shown were from what happened (Brier score). Lower is better; a coin flip scores 0.25.">Forecast error</th></tr></thead><tbody>
    ${rows.map(([label, st]) => `<tr><td>${label}</td><td class="num">${st.won + st.lost}</td><td class="num">${f(st.avgOdds)} · ${f(st.oddsQuartiles[0])}–${f(st.oddsQuartiles[2])}</td><td class="num">${pct(st.roi)}${st.roiCI ? ` (${pct(st.roiCI[0])} to ${pct(st.roiCI[1])})` : ''}</td><td class="num">${f(st.maxDrawdown)}u</td><td class="num">${f(st.brier, 3)}</td></tr>`).join('')}</tbody></table></div>
    <p class="muted">Any claim against another service needs the same sports, dates, odds band, deadline and prices for both, every selection and abstention kept, and is ranked only when the evidence separates them (protocol in docs/comparison-protocol.md).</p></div>`;
}

// Settlement audit: results under dispute (two reads disagreed; out of every total until they
// agree), copies of one selection that disagree, and every change to a result that was already
// final, with the old and new result, the source and the reason (the log is append-only).
function correctionsPanel(data) {
  const picks = data.picks || [], log = data.corrections || [], conflicts = data.conflicts || [];
  const all = picks.flatMap((h) => [h, ...(h.legs || [])]);
  const disputed = all.filter((x) => x.status === 'disputed');
  const fin = all.filter((x) => x.type !== 'multi' && FINAL.has(x.status));
  const indep = fin.filter(independentlyConfirmed).length, same = fin.filter((x) => x.confirmedAt && !independentlyConfirmed(x)).length;
  if (!log.length && !disputed.length && !conflicts.length && !(indep + same)) return '';
  const when = (t) => `${fmtDate(t)} ${fmtClock(t)}`;
  return `<div class="panel reveal"><h3 class="ph">Settlement audit <small>${disputed.length} disputed · ${conflicts.length} copies disagreeing · ${log.length} correction${log.length === 1 ? '' : 's'} logged</small></h3>
    <p class="muted">A result is read twice before it is trusted: the second read comes from an independent source where one covers the league (NHL, MLB, NBA and WNBA official feeds; FotMob for soccer), otherwise from the same feed again. If the reads disagree it is held out of every total until two reads in a row agree. A changed result is never overwritten silently: the log keeps the old one.</p>
    <p class="muted">Final results: ${indep} confirmed by an independent source · ${same} by a second read of the same source · ${fin.length - indep - same} not yet confirmed.</p>
    ${log.length ? `<table class="tbl tight"><thead><tr><th>When</th><th>Selection</th><th>From</th><th>To</th><th>Why</th></tr></thead><tbody>${log.slice(-20).reverse().map((c) => `<tr><td>${when(c.at)}</td><td>${esc(c.key || c.sel || '')}</td><td>${esc(c.from)}${c.prevScore ? ` <small>${esc(c.prevScore)}</small>` : ''}</td><td>${esc(c.to)}${c.score ? ` <small>${esc(c.score)}</small>` : ''}</td><td>${esc(c.reason || '')} <small>${esc(c.source || '')}</small></td></tr>`).join('')}</tbody></table>` : ''}</div>`;
}

function trustPanel(picks) {
  const cal = calibration(picks);
  const famName = { winner: 'winner', result: '1X2 result', spread: 'handicap', total: 'totals', prop: 'player props' };
  const rows = Object.entries(cal).filter(([k, r]) => k.includes(':') && r.w != null && r.priced >= 20).sort((a, b) => b[1].priced - a[1].priced);
  if (!rows.length) return '';
  return `<div class="panel reveal"><h3 class="ph">How much ATLAS trusts itself <small>learned from settled picks</small></h3>
    <p class="muted">Where the bookmaker's price has predicted results better than ATLAS's own estimate, the chance shown leans toward the price. It leans only as far as the results justify, and it moves as more picks settle. The columns are forecast error (Brier score): lower is better, and a coin flip scores 0.25.</p>
    <table class="tbl tight"><thead><tr><th>Sport · market</th><th class="num">Picks</th><th class="num">Weight on ATLAS</th><th class="num">ATLAS alone</th><th class="num">Price alone</th><th class="num">Shown</th></tr></thead><tbody>${rows.map(([k, r]) => {
      const [sp, fam] = k.split(':');
      return `<tr><td>${sportOf(sp).icon} ${esc(sportOf(sp).name)} · ${esc(famName[fam] || fam)}</td><td class="num">${r.priced}</td><td class="num">${pct(r.w, 0)}</td><td class="num">${r.brier.model.toFixed(3)}</td><td class="num">${r.brier.market.toFixed(3)}</td><td class="num"><b>${r.brier.blend.toFixed(3)}</b></td></tr>`;
    }).join('')}</tbody></table></div>`;
}

// Each list the site shows, with its own record: the first thing on the page.
function listsTable(s) {
  const t = (k) => s.byTarget.find((x) => x.target === k);
  // Best bets always; every other list once it has a settled result (empty rows were most of the table).
  const rows = [['Best bets', s.board, '#/picks'], ['Value bets (retired)', s.edge, '#/track'], ['Parlay of the day', s.potd, '#/'], ...MULTI_TARGETS.map((k) => [`${k}x slips${longShot(k) ? ' (long shot)' : ''}`, t(k), `#/x/${k}`])]
    .filter(([, r], i) => !i || (r && r.won + r.lost));
  return `<div class="panel reveal"><h3 class="ph">By list</h3>
    <div class="table-wrap"><table class="tbl tight tr-lists"><thead><tr><th>List</th><th class="num">Won–lost</th><th class="num">Hit rate</th><th class="num">Profit (1 unit each)</th><th class="num" data-tip="How often the price taken was better than the last price before the start">Beat the final price</th></tr></thead><tbody>
    ${rows.map(([name, r, href]) => `<tr><td><a href="${href}">${name}</a></td><td class="num">${r && r.won + r.lost ? `${r.won}–${r.lost}` : '—'}</td><td class="num">${r && r.won + r.lost ? pct(r.hitRate, 0) : '—'}</td><td class="num ${r && r.won + r.lost ? (r.profit >= 0 ? 'pos' : 'neg') : ''}">${r && r.won + r.lost ? `${units(r.profit)} (${r.roi >= 0 ? '+' : ''}${(r.roi * 100).toFixed(1)}%)` : 'no results yet'}</td><td class="num">${r?.clvN >= 10 ? pct(r.beatClose, 0) : '—'}</td></tr>`).join('')}</tbody></table></div></div>`;
}
// Lists and slips under earlier rules, each with its final record, kept for honesty (the shortlist and
// the multipliers came back on 5 Nov 2026 under new rules, with records of their own).
function retiredTable(s) {
  if (!s.retired?.length) return '';
  return `<div class="panel"><h3 class="ph">Earlier rules <small>retired lists and slips under the old rules · final records</small></h3>
    <div class="table-wrap"><table class="tbl tight"><thead><tr><th>List</th><th class="num">Won–lost</th><th class="num">Hit rate</th><th class="num">Claimed</th><th class="num">Profit</th></tr></thead><tbody>
    ${s.retired.map((r) => `<tr><td>${esc(r.name)}</td><td class="num">${r.won}–${r.lost}</td><td class="num">${pct(r.hitRate, 0)}</td><td class="num">${pct(r.expected, 0)}</td><td class="num ${r.profit >= 0 ? 'pos' : 'neg'}">${units(r.profit)} (${r.roi >= 0 ? '+' : ''}${(r.roi * 100).toFixed(1)}%)</td></tr>`).join('')}</tbody></table></div></div>`;
}

// The self-check (track.js calibrationFrom's guard): a sport's bet type whose 25+ priced results
// landed clearly less often than their prices implied (z <= -2) is paused from the board and the
// slips until it recovers; unseen probes keep measuring it. Shown so a pause is never silent.
const FAMILY = { winner: 'winners', result: '1X2 results', spread: 'spreads', total: 'totals', prop: 'player props' };
const selfCheckLine = (cal) => { const p = pausedSegments(cal).map((x) => ({ ...x, label: `${sportOf(x.sport).name} ${FAMILY[x.family] || x.family}` })); return p.length ? `<p class="note reveal self-check" data-tip="A sport's bet type is paused when its 25+ priced results land clearly below what their prices implied (2 standard errors), and comes back when its record recovers">Paused by the self-check: ${p.map((x) => `${esc(x.label)} (${pct(x.hit, 0)} landed vs ${pct(x.implied, 0)} implied, ${x.n} results)`).join(' · ')}</p>` : ''; };

// Long lists show their first rows; the rest is one tap away (the Results page was 29 phone screens).
const SHOWN = 10;
const more = (rows, what) => (rows.length ? `<details class="tr-rest"><summary>${rows.length} ${what}</summary><ul class="tr-list">${rows.map(pickRow).join('')}</ul></details>` : '');

// The headline for the current rules: the price taken against the closing line (closeLineText).
const closeLinePanel = (c) => { const t = closeLineText(c); return `<div class="panel reveal close-line"><h3 class="ph" data-tip="Known at kick-off for every pick, long before profit means anything: a price that keeps beating the market's final price is the clearest early sign of a real edge">Price vs the closing line</h3>
  <p class="cl-head"><b>${esc(t.head)}</b></p>${t.lines.map((l) => `<p class="muted">${esc(l)}</p>`).join('')}</div>`; };

function body(data) {
  const s = trackStats() || summarize(data.picks || []);
  const cl = closeLinePanel(closingLine(data.picks || []));
  if (!s.live.won && !s.live.lost && !s.retired.length) {
    return `${cl}<div class="panel reveal"><p class="muted">No results yet: they appear as matches finish.</p></div>
      ${s.pending.length ? `<div class="panel reveal"><h3 class="ph">Waiting on results <small>${s.pending.length}</small></h3><ul class="tr-list">${s.pending.slice(0, 30).map(pickRow).join('')}</ul></div>` : ''}`;
  }
  const famName = { winner: 'Winner / moneyline', result: '1X2 result', spread: 'Spread / handicap', total: 'Totals (over/under)', prop: 'Player props' };
  // The lists the site shows, their records, then the latest results; everything else one tap away.
  return `${statCards(s.live, data.updatedAt)}${listsTable(s)}${selfCheckLine(trackCalibration(data.picks || []))}${cl}${s.unresolved ? `<p class="note reveal">${s.unresolved} pick${s.unresolved > 1 ? 's' : ''} could not be graded (no final result found) and ${s.unresolved > 1 ? 'are' : 'is'} left out rather than counted as void.</p>` : ''}
    ${s.recent.length ? `<div class="panel reveal"><h3 class="ph">Latest results</h3><ul class="tr-list">${s.recent.slice(0, SHOWN).map(pickRow).join('')}</ul>${more(s.recent.slice(SHOWN), 'earlier results')}</div>` : ''}
    ${s.pending.length ? `<div class="panel reveal"><h3 class="ph">Waiting on results <small>${s.pending.length}</small></h3><ul class="tr-list">${s.pending.slice(0, SHOWN).map(pickRow).join('')}</ul>${more(s.pending.slice(SHOWN), 'more waiting')}</div>` : ''}
    <details class="fold reveal tr-more"><summary><h2 class="ph">More detail</h2></summary>
    ${verdict(s.live)}
    <div class="grid two">
      <div class="panel"><h3 class="ph">By sport</h3>${table(s.bySport.map((r) => ({ ...r, name: `${sportOf(r.key).icon} ${sportOf(r.key).name}` })), 'Sport')}</div>
      <div class="panel"><h3 class="ph">By market</h3>${table(s.byFamily.map((r) => ({ ...r, name: famName[r.key] || r.key })), 'Market')}</div>
    </div>
    ${s.byModel.length > 1 ? `<div class="panel"><h3 class="ph">By model version</h3>${table(s.byModel.map((r) => ({ ...r, name: r.key })), 'Model')}</div>` : ''}
    <div class="panel"><h3 class="ph">Are the chances honest? <small>when ATLAS says 65%, it should land about 65% of the time</small></h3>
      <div class="tr-cal">${s.buckets.map((b) => `<div><small>Estimated ${b.label}</small>${b.n ? `<div class="tr-bars"><i style="--w:${((b.predicted || 0) * 100).toFixed(0)}%"></i><i class="act" style="--w:${((b.actual || 0) * 100).toFixed(0)}%"></i></div>` : ''}<span>${b.n ? `${pct(b.predicted, 0)} estimated · ${pct(b.actual, 0)} actual · ${b.n} picks` : 'no picks yet'}</span></div>`).join('')}</div></div>
    ${retiredTable(s)}
    ${priceBandPanel(data.picks || [])}
    ${outOfSample(data.picks || [], s.live)}
    ${trustPanel(data.picks || [])}
    ${comparisonPanel(data.picks || [])}
    ${correctionsPanel(data)}
    </details>`;
}

export const trackViews = {
  track() {
    return {
      mode: 'other', accent: '#3dff9a', title: 'Results',
      html: `<section class="hero small"><h1>RESULTS</h1></section>
        <div id="track-body" data-at="${cache?.data.updatedAt ?? ''}">${cache ? body(cache.data) : '<p class="muted">Loading results…</p>'}</div>`,
      after: () => {
        load().then((d) => {
          const el = document.getElementById('track-body');
          // Drawn only when the record changed, so a refresh never folds away what the visitor opened.
          if (el && el.dataset.at !== String(d.updatedAt ?? '')) { el.dataset.at = String(d.updatedAt ?? ''); el.innerHTML = body(d); el.querySelectorAll('.reveal').forEach((x) => x.classList.add('in')); }
        }).catch(() => {
          const el = document.getElementById('track-body');
          if (el) el.innerHTML = '<div class="panel"><p class="muted">The track record starts with the next site update: picks are saved before kick-off and graded after the final whistle.</p></div>';
        });
      },
    };
  },
};

// Home dashboard card: the record so far (loads in the background, then the page redraws).
// One line near the top of Today: the last 30 days of the shortlist record, the reason to trust the
// rest of the page. Left out until 10 picks in that window have settled.
export function trackStrip(refresh) {
  ensureTrack(refresh);
  if (!cache) return '';
  const a = last30();
  if (a.won + a.lost < 10) return '';
  // Minimal: record, hit rate and ROI; the rest (estimate, average odds, closing line) on hover / tap.
  const tip = [`Hit rate estimated ${pct(a.expected, 0)}`, `Average odds ${a.avgOdds.toFixed(2)}`, a.clvN >= 10 ? `Price beat the close on ${pct(a.beatClose, 0)}` : '', 'Every pick saved before kick-off'].filter(Boolean).join(' · ');
  return `<a class="track-strip reveal" href="#/track" aria-label="Results, last 30 days: ${tip}"><small>Last 30 days</small>
    <span><b>${a.won}–${a.lost}</b></span> · <span><b>${pct(a.hitRate, 0)}</b> hit</span> · <span>ROI <b class="${a.profit >= 0 ? 'pos' : 'neg'}">${a.roi >= 0 ? '+' : ''}${(a.roi * 100).toFixed(1)}%</b></span>
    <em>Full record →</em></a>`;
}

export function trackCard(refresh) {
  ensureTrack(refresh);
  if (!cache) return '';
  const s = trackStats();
  const a = s.live;
  const c = closingLine(cache.data.picks || []);
  const close = c.n ? `<p class="muted dt-close">Price vs the closing line: ${esc(closeLineText(c).head.replace(' than the last one before kick-off', ''))}</p>` : '';
  if (!a.won && !a.lost) return `<a class="panel dash-track reveal" href="#/track"><h2 class="ph">Results <small>tracking started</small></h2><p class="muted">${s.pending.length} picks locked before kick-off, waiting on results.</p>${close}</a>`;
  const last = s.recent.slice(0, 10).map((h) => `<i class="tr-dot ${h.status}" data-tip="${esc(h.pick)}: ${h.status}"></i>`).join('');
  return `<a class="panel dash-track reveal" href="#/track"><h2 class="ph">Results</h2>
    <div class="dt-row"><div><b>${a.won}–${a.lost}</b><small>won–lost</small></div><div><b>${pct(a.hitRate, 0)}</b><small>hit rate (est. ${pct(a.expected, 0)})</small></div><div><b class="${a.profit >= 0 ? 'pos' : 'neg'}">${a.roi == null ? '—' : `${a.roi >= 0 ? '+' : ''}${(a.roi * 100).toFixed(1)}%`}</b><small>ROI · ${units(a.profit)}</small></div>${a.brierN >= 20 ? `<div><b class="${a.brierModel <= a.brierMarket ? 'pos' : 'neg'}">${a.brierModel <= a.brierMarket ? 'Beats' : 'Trails'}</b><small>the market's own forecast</small></div>` : ''}</div>
    <ul class="dt-types">${s.bySport.map((r) => `<li><span>${sportOf(r.key).icon} ${esc(sportOf(r.key).name)}</span><b>${pct(r.hitRate, 0)}</b><small>${r.won}–${r.lost}</small></li>`).join('')}</ul>
    ${close}<div class="dt-last">${last}<span>latest results →</span></div></a>`;
}
