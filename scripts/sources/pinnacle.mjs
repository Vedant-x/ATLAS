// Build source (run by scripts/pages.mjs, after the DraftKings props): Pinnacle's player props, the
// sharp reference each prop is judged against (js/pinnacle.js). Pinnacle's public guest feed, no key.
// Two requests per league (its matchups and its prices), only for leagues with props on a match in
// the next 36 hours, and at most every REFRESH minutes: the props and their read time are kept in
// data/pinprops.json, which the next build reads back (lib.mjs readState). PINNACLE_FETCH=0 (CI)
// only reuses the live site's copy.
import { out, log, noteSource, problems, readState } from '../lib.mjs';
import { writeFile } from 'node:fs/promises';
import { PIN, PIN_LEAGUES, parsePinProps, overlayPinProps } from '../../js/pinnacle.js';

const NAME = 'Pinnacle player props', SITE = 'pinnacle.com (guest feed)', WHAT = "Pinnacle's prices on NBA, NHL, NFL and MLB player props: the fair odds each prop is judged against";
const REFRESH = 30 * 6e4, MAX_AGE = 3 * 36e5; // older props are not laid over the board
const UA = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36', Accept: 'application/json' };

// One retry after a short wait: the feed now and then answers a request with a web page instead of
// JSON (seen once in testing, 8 Dec 2026), and the next request is fine.
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const getJson = async (u) => {
  let last = null;
  for (let i = 0; i < 2; i++) {
    if (i) await pause(1500);
    try {
      const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(20000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const t = await r.text();
      try { return JSON.parse(t); } catch { throw new Error('not JSON'); }
    } catch (err) { last = err; }
  }
  throw new Error(`${last.message} for ${u}`);
};

export async function pinnacleProps(events) {
  const now = Date.now();
  let cache = { at: 0, props: [] };
  { const kept = await readState('pinprops.json'); if (kept?.props) cache = kept; }
  const due = PIN_LEAGUES.filter((l) => events.some((e) => e.leaguePath === l.path && e.props?.length && !e.live && e.start > now && e.start < now + 36 * 36e5));
  const fetch_ = process.env.PINNACLE_FETCH !== '0' && due.length && !(cache.at > now - REFRESH);
  let note = '';
  if (fetch_) {
    const props = [], failed = [];
    for (const l of due) {
      try {
        // One request at a time, a moment apart: the feed's own website reads it no faster.
        const mu = await getJson(`${PIN}/leagues/${l.id}/matchups`);
        await pause(400);
        const mk = await getJson(`${PIN}/leagues/${l.id}/markets/straight`);
        await pause(400);
        props.push(...parsePinProps(mu, mk, l.sport).map((q) => ({ path: l.path, ...q })));
      } catch (err) { failed.push(`${l.path}: ${err.message}`); }
    }
    if (failed.length < due.length) cache = { at: now, fetchedAt: now, props };
    note = `read ${due.length - failed.length} of ${due.length} league(s)${failed.length ? ` (failed: ${failed.join('; ')})` : ''}`;
    if (failed.length === due.length) problems.push(`Pinnacle player props failed: ${failed[0]}`);
  } else note = due.length ? `held (${Math.round((now - cache.at) / 6e4)} min old)` : 'no props due';
  const fresh = cache.at > now - MAX_AGE;
  const r = fresh ? overlayPinProps(events, cache.props, { at: cache.at }) : { games: 0, matched: 0, props: 0, same: 0 };
  const priced = events.flatMap((e) => (e.props || []).filter((p) => p.sharp?.same));
  const edges = priced.map((p) => p.odds * p.sharp.fair - 1).sort((a, b) => a - b);
  const mid = edges.length ? edges[Math.floor(edges.length / 2)] : null;
  log(`Pinnacle player props: ${note}; ${cache.props.length} props held${fresh ? '' : ' (too old to use)'}; laid over ${r.props} DraftKings props on ${r.matched} matches (${r.same} at the same line); DraftKings vs Pinnacle's fair odds: median ${mid == null ? '-' : `${(mid * 100).toFixed(1)}%`}, at or above fair ${edges.filter((x) => x >= 0).length}`);
  for (const p of priced.filter((x) => x.odds * x.sharp.fair >= 1).slice(0, 5)) log(`  at or above fair: ${p.player} over ${p.target - 0.5} ${p.label} @${p.odds} (Pinnacle ${p.sharp.over}/${p.sharp.under}, fair ${(1 / p.sharp.fair).toFixed(2)})`);
  noteSource(NAME, SITE, WHAT, fresh ? true : due.length ? false : null, r.same, note);
  await writeFile(`${out}/data/pinprops.json`, JSON.stringify(cache));
}
