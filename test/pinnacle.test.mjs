// Pinnacle's player props (model 2026.12.9): parsed from its guest feed, laid over the DraftKings
// props as each prop's fair odds, and the props at or above those odds recorded as a test list.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePinProps, overlayPinProps, americanToDecimal, fairPair, playerKey, sharpEdge } from '../js/pinnacle.js';
import { sharpProps, selectPicks, updateClosing, summarize, PPROP } from '../js/track.js';

const H = 36e5, now = Date.now();
const start = now + 5 * H;
// One game with two player props, as the guest feed answers (trimmed to the fields read).
const game = { id: 10, isLive: false, participants: [{ alignment: 'home', name: 'Atlanta Hawks' }, { alignment: 'away', name: 'Boston Celtics' }], startTime: new Date(start).toISOString() };
const prop = (id, desc, units) => ({ id, isLive: false, units, parent: { ...game, isLive: false }, special: { category: 'Player Props', description: desc },
  participants: [{ id: id * 10 + 1, name: 'Over' }, { id: id * 10 + 2, name: 'Under' }] });
const matchups = [{ ...game, special: null }, prop(1, 'Onyeka Okongwu Total Rebounds', 'Rebounds'), prop(2, 'Paul George Total Assists', 'Assists'), prop(3, 'Live Guy Total Points', 'Points'), prop(4, 'Odd Stat Total Dunks', 'Dunks')];
matchups[3].isLive = true;
const price = (id, points, o, u) => ({ matchupId: id, period: 0, type: 'total', key: 's;0;ou', prices: [{ participantId: id * 10 + 1, points, price: o }, { participantId: id * 10 + 2, points, price: u }] });
const markets = [price(1, 7.5, 103, -137), price(2, 3.5, 101, -133), price(3, 20.5, -110, -110), price(4, 1.5, -110, -110)];

test('Pinnacle props: American prices, fair chances, player, stat and line; live and unknown stats left out', () => {
  assert.equal(+americanToDecimal(103).toFixed(3), 2.03);
  assert.equal(+americanToDecimal(-137).toFixed(3), 1.73);
  assert.equal(americanToDecimal(50), null);
  const f = fairPair(2.03, 1.73);
  assert.ok(f.over < 0.5 && f.over + f.under <= 1.0001 && f.margin > 0.06);
  assert.equal(fairPair(2.1, 2.1), null, 'no margin: not a real two-way price');
  assert.equal(playerKey('Kelly Oubre Jr.'), playerKey('Kelly Oubre'));
  assert.equal(playerKey('Nikola Jokić'), 'nikola jokic');
  const rows = parsePinProps(matchups, markets, 'basketball');
  assert.equal(rows.length, 2);
  const r = rows[0];
  assert.deepEqual([r.home, r.away, r.player, r.type, r.line, r.over, r.under], ['Atlanta Hawks', 'Boston Celtics', 'Onyeka Okongwu', 'Rebounds', 7.5, 2.03, 1.73]);
  assert.equal(r.start, start);
  assert.equal(parsePinProps(null, markets, 'basketball').length, 0);
});

const dk = (id, player, type, target, odds, extra = {}) => ({ id, player, side: 'home', type, label: type.toLowerCase(), target, yes: false, odds, p: 0.5, ...extra });
const event = () => ({ id: 'basketball_nba-1', compId: '1', sport: 'basketball', leaguePath: 'basketball/nba', league: 'NBA', home: 'Atlanta Hawks', away: 'Boston Celtics', start, live: false, fetchedAt: now - 6e4,
  props: [dk('11', 'Onyeka Okongwu', 'Rebounds', 8, 2.25), dk('12', 'Paul George', 'Assists', 5, 2.4), dk('13', 'Nobody Here', 'Points', 20, 1.9)] });

test('overlay: the same player, stat and line gives the fair chance; another line is reference only', () => {
  const e = event();
  const pin = parsePinProps(matchups, markets, 'basketball').map((q) => ({ path: 'basketball/nba', ...q }));
  const r = overlayPinProps([e], pin, { at: now - 6e4 });
  assert.deepEqual(r, { games: 1, matched: 1, props: 2, same: 1 });
  const [okongwu, george, nobody] = e.props;
  assert.equal(okongwu.sharp.same, true);
  assert.equal(okongwu.sharp.fair, okongwu.sharp.fo);
  assert.ok(sharpEdge(okongwu) > 0, '2.25 against a fair price near 2.17');
  assert.equal(george.sharp.same, false, 'DraftKings over 4.5, Pinnacle over 3.5');
  assert.equal(george.sharp.fair, undefined);
  assert.equal(sharpEdge(george), null);
  assert.equal(nobody.sharp, undefined);
  // Another game (other teams) is never matched.
  const other = { ...event(), home: 'Utah Jazz', away: 'Denver Nuggets' };
  assert.equal(overlayPinProps([other], pin, { at: now }).games, 0);
});

test('props vs Pinnacle: only at or above fair, fresh, within the edge cap; recorded as their own list', () => {
  const e = event();
  overlayPinProps([e], parsePinProps(matchups, markets, 'basketball').map((q) => ({ path: 'basketball/nba', ...q })), { at: now - 6e4 });
  const picks = sharpProps([e], { now });
  assert.equal(picks.length, 1);
  assert.equal(picks[0].prop.id, '11');
  assert.equal(picks[0].book, 'DraftKings');
  // Under fair: out. An edge past the cap (a mismatched line or stale price): out. A stale read: out.
  const at = (odds, sharpAt = now - 6e4) => { const x = event(); overlayPinProps([x], parsePinProps(matchups, markets, 'basketball').map((q) => ({ path: 'basketball/nba', ...q })), { at: sharpAt }); x.props[0].odds = odds; return sharpProps([x], { now }).length; };
  assert.equal(at(1.95), 0, 'under fair');
  assert.equal(at(2.6), 0, `more than ${PPROP.maxEdge * 100}% over fair`);
  assert.equal(at(2.25, now - 4 * H), 0, 'Pinnacle read 4 hours ago');
  // Recorded: type pprop, Pinnacle's line and prices kept, and a pending one does not take the match's place.
  const rows = selectPicks([e], now, 12, []).filter((r) => r.type === 'pprop');
  assert.equal(rows.length, 1);
  assert.equal(rows[0].key, `pprop|${e.id}|Player rebounds|Onyeka Okongwu over 7.5 rebounds`);
  assert.equal(rows[0].pin.line, 7.5);
  assert.equal(rows[0].odds, 2.25);
  assert.ok(Math.abs(rows[0].fair - e.props[0].sharp.fair) < 1e-4);
  // The closing price and Pinnacle's closing fair chance follow the prop.
  const hist = rows.map((r) => ({ ...r }));
  e.props[0].odds = 2.2;
  updateClosing(hist, [e], now);
  assert.equal(hist[0].close, 2.2);
  assert.ok(Math.abs(hist[0].closeFair - e.props[0].sharp.fair) < 1e-4);
  // Its own record, kept out of the headline lists.
  const s = summarize([{ ...hist[0], status: 'won', start: now - H }]);
  assert.equal(s.pprop.won, 1);
  assert.equal(s.pprop.fairN, 1);
  assert.equal(s.live.picks, 0);
});
