# Decisions

What was decided, why, and what it replaced. Anything that reverses an earlier decision says so here
first, with the evidence. A change that flips a decision without an entry here should not merge.

## 2026-12-17 · No more data-alert issues (they emailed the owner)

- **Decided:** the data alert (scripts/alert.cjs) no longer opens, reopens or comments on a GitHub
  issue, and no longer mentions the owner, unless `ALERT_ISSUES` is set to `on` in pages.yml. It still
  counts each problem's streak and logs the lasting ones in the build's "Data alert" step; the site's
  data health report is unchanged. Issue #130 is closed.
- **Why:** the owner asked to stop GitHub's emails. Every issue, comment and mention was one: issue
  #130 gathered 30 comments in nine days.
- **Replaces:** 2026-10 "one GitHub issue mentioning the owner for problems that last 3 builds".

## 2026-12-08 · Props judged against Pinnacle; a props test list beside the frozen model

- **Decided:**
  - Every DraftKings prop (ESPN's feed) gets Pinnacle's price on the same player, stat and line as its
    fair odds (js/pinnacle.js, scripts/sources/pinnacle.mjs): Pinnacle's public guest feed, the one its
    own website reads, no key; two requests per league with props in the next 36 hours, at most every
    30 minutes. A different line at Pinnacle is shown as Pinnacle's own line, never converted.
  - The props page shows that fair price on each prop ("Pinnacle fair 2.14"), says when the price
    clears it, and sorts by it ("vs Pinnacle"). At Stake, take a prop only at its fair odds or better.
  - Props at or above Pinnacle's fair odds (odds 1.40-3.00, fair chance 30%+, edge 0-12%, Pinnacle
    read under 3 hours old, one per player, ten a build at most) are recorded as their own test list
    (type `pprop`, model 2026.12.9) at DraftKings' price, with Pinnacle's line and prices kept. They
    take no match's place on the board and the board takes none of theirs. Judged on the closing line
    against both DraftKings' close and Pinnacle's closing fair odds.
- **Why:** props were judged against DraftKings' own price, margin removed, until 25 Oct 2026 and lost:
  942 settled singles won 68.9% where their prices implied 75.9% (-9% of the stake; basketball -14.6%).
  On 8 Dec 2026, 356 of 519 DraftKings props had a same-line Pinnacle price; DraftKings' median was
  7.7% under Pinnacle's fair odds (90% of them 3%+ under). Ten were at or above it, mostly NHL shots
  on goal: those are the only props worth taking.
- **The frozen model:** the board, the multipliers and the parlay of the day are unchanged; the version
  moves to 2026.12.9 only to mark the new list. The 28 Dec review covers 2026.12.7 on.
- **Not done:** Stake's own prop lines (OddsPapi carries only Stake's first-point and goalie props, 7 Dec
  probes); Kambi (Unibet) as a second price: it is a soft book like DraftKings, so it cannot make the
  fair price, and it is not where the bets are placed; ATLAS's own prop chance still starts from
  DraftKings' price (shown beside Pinnacle's fair odds, not replaced by it).

## 2026-12-07 (later) · Slip legs wait too; long shots off the record; the model is frozen to 28 Dec

- **Decided:**
  - No slip leg (multipliers and the parlay of the day) whose price is longer than the first one seen
    (picks.js boardLeg, model 2026.12.8). Legs never carried their first price, so the drift check
    the singles had never applied to them. Board slip legs from 5 Nov to 7 Dec with a first price in
    the saved price history: lengthened ones CLV -1.28% (n 76), the rest +1.2% (n 97). Unchanged legs
    stay in: unlike the singles, they did not lose to the close (small sample, n 44).
  - Slips of 10x and more are built on the pages, labelled long shots with their expected loss, but
    no longer recorded as picks. By their own market chances the recorded ones (33 per target, 5 Nov to
    7 Dec) expected to lose 11% of the stake at 10x, 14% at 20x, 21% at 100x and 30% at 1000x, against
    about 8% at 2x to 5x; they landed 3 of 132. Their records stay on Results.
  - The model is frozen until 28 Dec 2026: no change to how picks are chosen, priced or recorded,
    bug fixes aside. Eighteen versions in two months left no version with enough results to judge.
    It is judged on the closing line (beat the close more often than not, CLV above zero) before
    results, which take months to separate skill from luck.
- **Not done:** cutting 3x (7 of 32 won, -32%: inside the noise for its 30% chance) or requiring
  every leg at a fair price or better (tried 27 Oct to 5 Nov: too few slips were possible).

## 2026-12-07 · Picks wait for the market; sharp reads go where picks are made

- **Decided:**
  - A shortlist single is published only once its price is shorter than the first one ATLAS saw
    (track.js `steamed`, model 2026.12.7). Of 1,166 shortlist picks with a closing price (5 Nov to
    6 Dec), those taken after the price shortened beat the close 40% of the time and lost to it 30%
    (CLV +0.11%). At an unchanged price they did 22% / 43% (-0.59%); at a longer one 35% / 42%
    (-0.80%). The older and newer halves and every major sport agree. When the price was taken (9 h
    to 30 min before the start, from the saved price history) made no difference beyond noise.
  - The Odds API's sharp reads go to the sport keys with the most matches about to be picked
    (oddsapi.js `sharpDue`: next 12 hours, priced by another feed, an outcome in the board's range, no
    sharp line in 3 hours), any league, majors only as the tie-break. Before, they went to 18 fixed
    major leagues with any priced match, soonest first: 7 of 483 shortlist picks in the 14 days to
    7 Dec had a Pinnacle reference, and men's college basketball (65 picks) and the cups never got
    one.
- **Not done:** a fixed time-to-kick-off gate (no window was better than another), or more markets
  per read (totals would double each read's cost).

## 2026-11-15 · The board starts at 52%; each build publishes under its own version

- **Decided:**
  - BOARD.min 0.52 (was 0.50). Of the 203 board picks the market rated under 52% (mostly totals and
    spreads at 1.87-1.91), 26 got a better price than the close and 85 a worse one; the 267 rated 52%+
    were even with the close (113 better, 98 worse). Results alone could not separate them (ROI -3.9%
    against -2.6%, inside the noise), the closing line could.
  - Publishing through scripts/publish.cjs with a build version of commit + run, in place of
    actions/deploy-pages (commit only). The site served one build's data for 1-3 hours while ten or
    more later builds reported a successful publish.
  - Odds-credit state kept on the track-record branch too (scripts/lib.mjs readState).
- **Not done:** cutting totals or any sport. Winners (-0.1%) and totals (-6.0%) differ, but the
  closing-line gap between them is mostly the sub-52% picks the new floor removes.

## 2026-11-08 · After 12 hours of watching: price checks, not pick filters

- **Observed (7 Nov 19:30 to 8 Nov 07:50 UTC, the record and the odds archive):**
  - The board since 5 Nov: 178 settled, 101-77, 56.7% hit against 57.7% the market's own chances
    implied, ROI -6.4% (±12). The claimed return at the price taken was -4.3% a pick: the loss is the
    margin, not bad picks.
  - No filter on odds, market or sport changed the expected loss; their differences are inside the
    noise (e.g. odds up to 1.59: +4.0% ±19 over 51).
  - 190 of 194 picks were judged on DraftKings' own price alone. The sharp line (The Odds API, 500
    credits a month, about 16 reads a day across 18 leagues) is read about every 12-20 h per league:
    past 12 h it was dropped and the board used the looser one-book band (5% under fair, not 3%).
  - Stake is about 7% under fair on favourites (never at or over fair in 286 archived prices);
    DraftKings about 4.5%.
- **Decided:**
  - A sharp line 12-24 h old is kept as a second check: a one-book pick or slip leg must also be
    within 5% of its fair odds, and the card's detail names it.
  - Sharp reads go to leagues with a match in the next 12 hours (was 36): the same credits, nearer
    kick-off.
  - The card's detail shows Stake's price against fair where it is known.
  - The guard that pauses a sport's bet type after 25+ results clearly below their prices (z <= -2)
    is now listed on Results. On 8 Nov it pauses NFL and college winners (63% landed against 71%
    implied, 153 results).
- **Not done:** filters on odds band or market. The record does not support them yet.

## 2026-11-05 (later) · One Best bets list; Value bets off the pages; Multipliers in the menu

- **Decided (the owner's call):**
  - Best bets shows the shortlist folded in: the fair-price picks, then those within 3% of fair
    (odds 1.30 to 2.20), one per match, with the same filters. No separate Shortlist panel or page.
  - Value bets is taken off the home page and the Picks tabs and is no longer recorded. Its record
    to 5 Nov (12-22, -20.6%) stays on Results.
  - Multipliers is its own entry in the main menu, not a tab under Picks. On a phone, Watchlist moves
    under More to keep the bar to six.

## 2026-11-05 · The full board again, built on what the record taught

- **Decided (the owner's call):**
  - The shortlist (odds 1.30 to 2.20), every multiplier from 2x to 1000x and the parlay of the day are
    back on the site and in the record, from board legs, which carry these rules:
    - the market's margin-free chance, ranked and shown, never ATLAS's;
    - no price more than 3% under the fair odds (5% where only one bookmaker prices the match);
    - singles from 1.30;
    - Stake's price whenever it is within 2% of the best;
    - one pick per match across every list and build.
  - **Best current** is new: in-play chances for live matches (inplay.js) with their fair odds, and the
    shortlist's picks starting within 3 hours. Live picks are not recorded: no price was taken.
  - Best bets and Value bets keep the 27 Oct rules unchanged.
  - Each build queues the next one when it starts, not only at its end.
- **Replaces:** the 27 Oct rule that slips and the parlay of the day take only legs at or above fair
  odds, with no fallback. The record for that rule: lists empty most days; 2x/3x slips 0-4.
- **Evidence (3,374 settled singles to 5 Nov):**
  - **Losses were the bookmaker's cut:** -5.4% actual against -5.9% implied by the prices.
  - **ATLAS's chance added nothing:** it said 67.0%; the market said 65.4%; the picks won 65.5%.
  - **Short prices lost most:** -12% under 1.30.
  - **Both sides of one match:** 10 such picks won 2.
  - **What to expect:** the board loses about its distance from fair (about 1-3% a pick for singles,
    more for long slips); the cards show that return.

## 2026-10-31 · Football graded on 90 minutes; the closing line leads the record

- **Decided:**
  - Every football market here is settled on the score after 90 minutes. A match that went to extra
    time or penalties is graded from its first two halves; when the feed does not list them, the pick
    waits and in time becomes unresolved, never graded on the wrong score. Its props wait too (the
    player stats include extra time). Replaces grading on the feed's winner flag, which marks the side
    that went through.
  - The record leads with the price against the closing line for the current lists, as counts until
    30 picks have kicked off. Only closes saved in the last 3 hours before kick-off count (on 30 Oct an
    outage left "closing" prices 5-9 hours old), and a Stake price is followed at Stake. Why: it is known for every pick at kick-off, weeks before a profit figure
    says anything, and it measures the thing the lists claim (a price better than the market's).
  - Every build's prices are archived (track-record branch, `odds/`), changes only, a day's file capped
    at 25 MB. Why: without the prices that were on offer, no model change can be backtested.
- **Evidence:** the two Copa del Rey picks of 28 Oct; the deploy run held for 10 hours on 30 Oct.

## 2026-10-27 · No pick without fresh, comparable prices; no negative-value slips; honest states

- **Decided (review of 27 Oct, P0):**
  - Freshness fails closed: a missing, zero, non-finite, future-dated or too-old time never qualifies a
    pick, and the quote taken must be read within 6 hours of the market reference it is judged against.
  - Every pick carries ATLAS's chance and return and the market's chance and return under their own
    names, with the selection basis. Cards, the assistant and the record use those names.
  - Slips and the parlay of the day are built only from legs at or above their fair odds. The fallback
    to legs up to 7% below (0.93) is now research mode only. No qualifying legs means no slip.
  - A pick's quote time and bookmaker are those of the quote taken (Stake's read for Stake's price).
  - The fixture-level "chance range" is withdrawn: it was a cohort interval.
  - The probability cap (the price's chance plus 3 points) stays as a heuristic safeguard until a
    challenger passes held-out tests.
  - Model 2026.10.16.
- **Decided (P1):**
  - A record under 30 settled picks says so instead of showing a hit rate and ROI.
  - No parlay is a complete answer; singles lead the home page.
  - A failed or paused feed is never "no fixtures".
  - Near misses are folded research with no odds button.
  - An empty list counts why nothing qualified.
  - The footer shows the app's and the data's build; updates are offered, not forced.
- **Why:**
  - The review found three faults: a missing timestamp counted as fresh; slips accepted legs with up
    to −7% estimated return each (two at the floor: −13.5% for the slip); one `ev` field carried two
    meanings.
  - The cohort report (docs/cohort-report.md) shows no list with an ROI interval above zero. 2-leg 2x
    slips went 5–12 against 54% shown.
- **Plan:** docs/model-recovery.md (steps 2 to 7).

## 2026-10-25 · Best bets only at a fair price or better; value at Stake at long prices

- **Decided:** a Best bet needs a sharp fair chance (Pinnacle's with its margin off, or the median of
  many bookmakers) and a price at or over its fair odds: Stake's where it clears them, else the
  board's. One bookmaker's own price no longer counts. Value at Stake runs to long prices (a 12%+
  chance, odds to 10) with a bar that rises one point for every 5 points of chance under 30% (4% at
  20%). Each fair chance is the lower of an even split of the sharp book's margin and the power
  method. An edge over 12% is taken for a data error, never a pick (model 2026.10.15).
- **Why:** Best bets lost 50.36 units over 555 picks (-9.1%). Nearly all were priced at one
  bookmaker's own odds (DraftKings, bo3.gg), which sit under the fair odds by that bookmaker's margin:
  they won 65.4% at average odds 1.41, where 71.0% was needed. Measured on 25 Oct, Stake's 174
  main-league prices sat a median 5.2% under the fair odds (5.9% on 50%+ chances, 3.6% under 30%);
  the 17 over fair were all draws and underdogs, outside Value bets' old 30% / 4.00 range, so the
  list showed none. One of them, a draw at 9.80 against fair odds of 7.01, could only be bad data.
- **Expect:** far fewer Best bets: on the main leagues Stake and DraftKings both charge their margin
  on the favourites, so most days have few or none. Value at Stake comes mostly on draws and
  underdogs. An empty list now means nothing is priced fairly, not that the search failed; the
  Value bets panel then says how far Stake's prices sit from the fair odds.
- **Record:** the old list is a different list, so it is retired with its final record (Results:
  "Best bets at one bookmaker's price", 363-192, -50.36 units), and Best bets' record starts again
  from model 2026.10.15. Its picks still to settle count toward the retired record.
- **Reverses:** "with one bookmaker, ATLAS does not claim more than the price says" (Best bets, 23 Oct).

## 2026-10-24 · Stake's own prices; value bets at Stake are recorded at Stake's price

- **Decided:** Stake's prices come from OddsPapi (the one odds service found that carries Stake;
  The Odds API does not), beside each price on the main football leagues. A value bet whose Stake
  price clears the fair odds is taken and recorded at Stake's price, and listed first (model 2026.10.14).
- **Why:** ATLAS's users bet at Stake from India; a price at another book is one they cannot take,
  and a record kept at it is not one they could have had.
- **Limits:** the free plan allows about 250 requests a month, so one request covers every league,
  spent at an even pace (about one every 3 hours). Other sports join once their market ids are read
  from a live response.

## 2026-10-24 · Engineering: dependencies from npm, a linter, one CI run per pull request

- **Decided:** three.js, GSAP and WebLLM come from pinned npm packages (`scripts/vendor.mjs` builds
  `vendor/` after `npm ci`); ESLint runs on every pull request; CI runs once per pull request (not on
  the push as well), on a pinned Ubuntu 24.04 runner, with time limits on every slow step; the build
  script is split into one module per data source (`scripts/sources/`).
- **Why:** 6.5 MB of other people's code was committed; the bundler was installed with `|| true` so a
  broken install shipped unbundled files; CI ran twice per push and its browser step could hang for
  10 minutes; `scripts/pages.mjs` was 1,600 lines.
- **Replaces:** the vendored copies (their history stays in Git).

## 2026-10-24 · The league's own NBA injury report

- **Decided:** the official report (PDF, official.nba.com) sets the status of every listed player for
  NBA games; ESPN's lists fill in the rest. Probable players keep their props.
- **Why:** ESPN's injury lists follow the league's report, sometimes hours late, and NBA picks wait on
  injury news (`js/newsgate.js`).

## 2026-10-24 · Pages are readable on a phone

- **Decided:** no hover-only information (tips open on tap), text at 12 px or more, controls at 44 px
  on phones, no floating assistant on phones, a header of three controls, a ticker of live scores only.
- **Why:** a review found up to 64 hover-only tooltips per page, invisible on phones, text down to 9 px
  and tap targets under 32 px. The browser tests now check every main page for all four.

## 2026-10-24 · Data: the sharp line on the main leagues, breakers, honest health

- **Decided:** Odds API credits go first to the most-bet leagues, to lay Pinnacle's fair line and the
  typical price across books over ESPN's one-book price; a source failing 3 builds in a row is paused
  and retried every 6 hours; unpriced college leagues are left to their pages; picks are only offered
  where the record can grade them.
- **Why:** Value bets found 2 a day, both at Swedish books; 42% of the board was unpriced; ClubElo
  (502) and Tennis Abstract (403) failed on every build while the log said "DATA HEALTH: ok";
  eSoccer and cricket-feed picks could never settle.

## 2026-10-23 · Three pick lists; the rest retired

- **Decided:** Best bets, Value bets, and 2x/3x slips (plus the parlay of the day). A shown chance never
  sits more than 3 points above the price's own.
- **Retired, with their final records kept on Results:** Shortlist bankers, Surest, Singles near 2.00,
  model-only picks, 4x–20x slips, Mega slips (100x, 1000x), the Every sport page and the edge board.
- **Why:** every list lost money over its record (Surest −10.6%, multipliers −65%); the model's
  forecasts were no better than the price's (Brier 0.221 vs 0.219); props claimed 78.9% and won 67.9%.
- **Reverses:** "Stronger multipliers, a safest tier" (16 Oct), "Surest picks" (16 Oct), "Every sport:
  priced and model-rated picks" (18 Oct), "Singles near 2.00" (18 Oct).

## 2026-10-23 · No NBA page

- **Decided:** NBA picks and props live in the shared lists; there is no NBA-only page.
- **Why:** the owner asked for better NBA research, not a separate page.
- **Reverses:** "NBA page and home panel" (#114, merged and reverted the same day).

## 2026-10-23 · NBA picks wait on injury news, but still come hours ahead

- **Decided:** a game is held only while one of its key players is questionable or doubtful;
  otherwise picks come 6+ hours ahead (visitors in India bet the evening before).
- **Why:** NBA picks made hours early whose price then drifted won 32% against 67% implied.
- **Reverses:** an earlier same-day rule that held every NBA pick until close to tip-off.

## 2026-10-20 · Banker of the day removed

- **Reverses:** "Banker of the day" (#106), added the same day. One extra single on the home page
  duplicated Best bets.

## 2026-10-19 · TheSportsDB is not a second results source

- **Reverses:** "Second results source for the NFL and college football (TheSportsDB)", the same day.
- **Why:** TheSportsDB refuses GitHub's servers (HTTP 403).

## 2026-10-07 · 3D and motion off by default

- **Why:** the 3D page objects (6 Oct) slowed ordinary laptops; they were removed the next day and the
  remaining scene starts off.
