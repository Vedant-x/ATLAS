# Changelog

The site has no versions: every merge to `main` is live within one build (about 20 minutes). This is
what changed, week by week. Reasons and reversals are in [docs/DECISIONS.md](docs/DECISIONS.md).

## Week of 14 December 2026

- **No more alert emails (17 Dec):** the build no longer opens or comments on a GitHub issue about data
  problems (each one emailed the owner). Lasting problems are still logged in the build and shown in
  the data health report.

## Week of 7 December 2026

- **Picks wait for the market (model 2026.12.7):** a Best-bets single is published only once its
  price has shortened since ATLAS first saw it. Of 1,166 shortlist picks with a closing price, those
  taken after the price came in beat the close 40% of the time and lost to it 30%. Those taken at
  first sight did 22% / 43%, and those taken at a longer price 35% / 42%. Fewer picks (about 15 a day
  instead of 37). The match card says how far the price has come in.
- **Sharp lines where the picks are:** The Odds API's monthly credits now buy the sharp (Pinnacle) line
  for the leagues with the most matches about to be picked in the next 12 hours, any league, not a
  fixed list of majors. In the two weeks before, 7 of 483 picks had one.
- **Slips (model 2026.12.8):** no leg whose price has drifted since first seen (those legs lost to the
  close); slips of 10x and more are still on the pages as labelled long shots but no longer recorded
  as picks: by their own market chances they lose 11% (10x) to 30% (1000x) of the stake.
- **Model frozen to 28 Dec:** no changes to how picks are chosen, so the closing line can judge it.
- **Props against Pinnacle (8 Dec):** every player prop now shows Pinnacle's fair odds for the same
  line (the sharpest bookmaker's price with its margin removed), says when the price clears it, and
  can be sorted by it. At Stake, take a prop only at that price or better. A typical DraftKings prop
  was 7.7% under it, which is why props lost before. The props at or above it are recorded as a
  separate test list (Results, "Props vs Pinnacle"); the frozen board is unchanged.

## Week of 17 November 2026

- **Review follow-ups (16 Nov):**
  - **Stuck-site alarm:** each build checks the live site's data; older than 45 minutes is a data
    problem, which opens the data-alert issue if it lasts three builds.
  - **Long shots labelled:** 10x, 20x, 100x and 1000x slips say "Long shot" on their pages, tabs and
    Results rows (0 of 44 landed since 5 Nov; their own chances were 0.1-8%). Still built and recorded.
  - **Dead sources removed:** ClubElo, Tennis Abstract and Understat had refused the build for two to
    three weeks; the build no longer calls them and the Sources page no longer lists them.

## Week of 10 November 2026

- **Full review (15 Nov):**
  - **The site stopped updating for hours at a time:** every build from the same commit published
    under the same version, and GitHub reported each a success while the site kept an older one
    (08:01 UTC data still served at 10:55 on 14 Nov; 15:37 data at 16:55 on 15 Nov). Each build now
    publishes under a commit of its own (its track-record commit), falling back to the commit as
    before if GitHub refuses it. (A first attempt with a made-up version was refused outright and
    stopped publishing for about 25 minutes on 15 Nov.)
  - **The odds credits:** builds read their credit bookkeeping back from the stuck site, judged the
    lines old and spent again; The Odds API's month ran out by 12 Nov. The bookkeeping is now also kept
    on the track-record branch and the newer copy is used.
  - **Stale data shown as fresh:** a live refresh stamped the page with the browser's clock, so it
    always said "built just now". The page now keeps the build's time and shows the delayed / stale
    notice when the snapshot is old.
  - **Stake's request limit:** the provider's "limit exceeded" answer now marks the month as spent
    (it had counted 250 while ATLAS's own count, reset by the stuck site, said 128), so the build
    stops retrying until the month turns. Stake prices return on 1 Dec.
  - **Picks start at a 52% market chance:** picks rated under 52% (coin-flip totals and spreads) got
    a worse price than the close 85 times and a better one 26 times out of 203.
  - **Glitches:** the parlay no longer says it was "saved under the rule before 27 Oct"; Live now
    shows long cricket scores on their own line, with priced matches first; Results shows ten rows a
    list and folds the rest (it was 29 phone screens); Props shows 30 lines and folds the rest; a
    match with only a baseline chance shows no made-up 35/30/35 bar; records on slip pages say
    "slips"; the 2x page no longer suggests a smaller target.

## Week of 3 November 2026

- **12 hours of watching (8 Nov):** the board's hit rate matched the market's chances (56.7% vs
  57.7% over 178), so the changes target prices, not which favourites are picked:
  - **Old sharp lines count:** a pick priced on one bookmaker must also be within 5% of a sharp line
    up to 24 hours old; before, a line over 12 hours old was ignored.
  - **Sharp reads near kick-off:** the month's odds credits go to leagues with a match in the next
    12 hours.
  - **Stake in the detail:** a pick's tap detail shows Stake's price against fair.
  - **Self-check on Results:** a sport's bet type paused for landing below its prices is listed
    (today: NFL and college winners).

- **The full board is back:**
  - **What's back:** the Shortlist (1.30 to 2.20), every multiplier from 2x to 1000x, and the parlay of
    the day.
  - **How it's built:** board legs ranked on the market's own chance, at most 3% under fair (5% with
    one bookmaker), Stake's price first, one pick per match.
  - **On the site:** the home page leads with them, and each has its own record from 5 Nov.
- **Best current:** live matches' likeliest results from the score and clock, with their fair odds,
  and the shortlist starting within 3 hours.
- **One pick per match** across every list, so both sides of a match, or one pick in two lists, no
  longer happen.
- **Build chain:** each build queues the next when it starts; the setup step stops after 5 minutes.
- **Best bets is never empty:**
  - **Live:** live matches' likeliest results come first, with their fair odds.
  - **Window:** it widens to 12, 24 and 48 hours while the board is thin.
  - **Fill-ins:** if still short, the likeliest results at any price fill it, each showing its distance
    from fair; they are never recorded.
  - **Current bets:** briefly its own page, now folded in.
- **Site sweep (6 Nov):**
  - **Filters:** the Filters panel no longer snaps shut on every tap, and Best bets keeps the window
    you chose (it had widened to 48 hours); fill-ins come from within your window and are marked
    "any price".
  - **Assistant:** "parlay of the day" gets the parlay of the day, not a 3x slip, and a value answer
    no longer shows two different ATLAS chances.
  - **Wording:** the slip pages and Results describe the current rules.
- **Minimal pages (7 Nov):**
  - **Pick cards:** the pick, its chance and the price; how far the price sits from the market's fair
    odds is inside the card (tap it).
  - **Home:** the date, the 30-day record, then Best bets, the parlay, Multipliers and Live; no
    taglines, subtitles, record lines or footnotes.
  - **Picks and slips:** no intro paragraphs; slip cards show the chance and the sports, with
    break-even and return inside the chance.
  - **Results:** the four numbers first, then the lists with results, the closing line and the
    latest results; the rest is under More detail.
  - **Match page:** the chance with fair odds and prices; the case for a pick is folded under "Why".
- **Home in a fixed order (8 Nov):** the parlay of the day, Best bets, Live now, Results, then the
  sources (only those with something today). Multipliers are in the menu only; Customise is gone.
  Live picks now follow the order filter with the rest (soonest first on top, latest first at the
  bottom, best first by chance).
- **Layout:**
  - Best bets now includes the shortlist, with its filters.
  - Value bets is removed from the pages.
  - Multipliers has its own menu entry; Picks holds Best current and Best bets.

## Week of 27 October 2026

- **Football graded on 90 minutes:** a cup tie that goes to extra time or penalties is graded on the
  score after 90 minutes, from its two halves, as the bets are settled; with no half-time split in the
  feed it waits instead. Before, the side that went through counted as the winner.
- **Refused result lookups** count as failed in the build log instead of "no result yet".
- **Build watchdog:** a deploy that waits more than 30 minutes for a GitHub runner is cancelled and
  the build chain restarted (on 30 Oct one such run held the site for 10 hours); a hung build stops
  after 40 minutes.
- **Odds archive:** every build's changed prices (shown price and book, the market's fair chance,
  Pinnacle's and Stake's prices, and when each was read) kept on the track-record branch in
  `odds/YYYY-MM-DD.jsonl`, for backtests.
- **Closing line first:** the record page and the home results card lead with how often the current
  lists' picks beat the last price before kick-off, and the market's closing fair odds, saved with
  every closing price from now on. A price saved more than 3 hours before kick-off is not counted as
  the close; a price taken at Stake is followed at Stake.

## Week of 20 October 2026

- **Picks:** three lists (Best bets, Value bets, 2x/3x slips) and the parlay of the day; the losing
  lists retired with their records kept; claims capped at the price's chance + 3 points; blocked bet
  types keep being measured with hidden probes.
- **Data:** Pinnacle's line and the typical price across books on the main leagues; circuit breakers
  for failing sources; TheSportsDB read a little at a time; Open-Meteo within its limits; unpriced
  college leagues off the board; the official NBA injury report; NBA props confirmed from the NBA's
  own box scores; picks only where results can be graded.
- **Pages:** tap-to-open tips instead of hover tooltips, 12 px text, 44 px tap targets, a slimmer
  header, a live-only ticker, plain words, an India-first help page and a year-of-birth age check;
  share previews and search basics.
- **Engineering:** dependencies from npm, ESLint, one CI run per pull request with time limits, a data
  contract check on the real build, the build split into one module per source, Node 24 actions,
  licence, contributing guide and templates.
- **Fix (24 October):** the NBA injury report reader decoded only the first stream of the league's
  PDF, so the first live build read no rows from it. It now reads every page in the page tree's
  order and each row by what its cells hold, and the build log checks its players against ESPN's lists.
- **Node 24 (24 October):** every action now runs on Node 24, the Pages deploy included
  (configure-pages v6, upload-pages-artifact v5, deploy-pages v5, upload-artifact v6); a test fails
  if a workflow goes back to a Node 20 release.
- **Stake's prices (24 October):** Stake's own price beside each price on the main football leagues
  (OddsPapi; on with the ODDS_PAPI_API_KEY secret), on match pages, picks and the bookmaker table.
  A value bet whose Stake price clears the fair odds is taken and recorded at Stake's price.
- **Search pages (24 October):** a plain page per sport and per league at real addresses
  (sports/<id>/, leagues/<key>/) with the week's fixtures, India times, the market's chances, prices and
  schema.org match data, all in a sitemap written each build: the app's #/ pages are one page to a
  search engine.
- **Referees (24 October):** each coming soccer match's referee (FotMob), with that referee's
  yellow and red cards, fouls and home wins per game over this season and last beside the league's
  (football-data.co.uk results, in the leagues whose files name the referee), on the match page.
- **Player data (24 October):** the NBA's own starting fives (expected, then confirmed), tennis
  serve and return figures (the WTA's own; the men's from the 2025 ATP match data) with a
  point-by-point match chance, cricket XIs and squads with roles and styles (ESPN), and esports
  rosters with each player's six-month rating (bo3.gg), on match pages. Every candidate source was
  tested from GitHub's servers first; the ATP's own site, Sofascore and Cricinfo refuse them.
- **Picks at a fair price (25 October):** Best bets only where the price taken (Stake's, where it
  clears) is at or over the sharp market's fair odds; one bookmaker's own price no longer counts (it
  lost 9.1% over 555 picks). Value at Stake now reaches draws and underdogs, where Stake's margin is
  lightest, with a higher bar for longer prices; edges over 12% are treated as data errors. Match
  pages show how far Stake's price sits from the fair odds, and an empty Value bets panel shows
  Stake's closest prices. The build log measures Stake against the fair odds on every build. The
  old Best bets record (363-192, -50.36 units) is kept on Results as a retired list.
- **Fix (25 October):** the page's live refresh (every 30 seconds for a league with a match on
  or about to start) replaced each match's prices with ESPN's bare DraftKings line, dropping the
  sharp market's fair odds and Stake's prices the build had added: Value bets and the Stake rows
  emptied in the browser while the build had found them. A refresh now updates the price and keeps
  the rest; a match priced from many bookmakers keeps its best price until the next build.
- **More of Stake (25 October):** Stake's prices on the Championship, Eredivisie, Primeira Liga and
  Süper Lig too, with the sharp line to judge them by; they fill the second request's free places.
  The main leagues' sharp line is refreshed every 3 hours instead of 8 (within the month's credits):
  Stake prices over a line 5-7 hours old were being set aside as the market had moved since.
- **Never a blank panel (25 October):** when nothing qualifies, Best bets shows the likeliest winners
  nearest a fair price with what each costs on average, and Value bets shows Stake's prices nearest
  the value bar with how far each falls short. Marked as not picks; never recorded. A drifting price
  is set aside only while the sharp line is 3+ hours old: a fresher line already holds the move.
- **Fix (26 October): the page stopped flooding ESPN.** Opening a sport page fetched every league
  straight from ESPN (7 requests a league, retried; over 700 for football) and the refresh asked for up
  to 25 leagues every 30 seconds: ESPN refused the burst, and phones stalled. The browser now asks only
  for leagues the snapshot lacks (12 at most, two days ahead), at most 4 requests at a time, the wider
  refresh every 5 minutes, and after 6 refusals in a row it stops asking ESPN for 2 minutes. A site
  check in CI opens every page with live data on a phone-speed processor and reports errors, failed
  requests, main-thread time and ESPN requests.
- **Review of 27 October:**
  - **No pick without fresh, comparable prices:** missing, future and stale times fail; the quote and
    the market reference are read within 6 hours of each other.
  - **Named chances and returns:** ATLAS's and the market's, each labelled, on cards, in the assistant
    and in the record.
  - **No negative-value slips:** slips and the parlay of the day only from legs at fair odds or
    better, otherwise none.
  - **Quote time:** the quote taken carries its own time.
  - **No fixture-level chance range** until one is validated.
  - **Small records say "too few to judge".**
  - **Feeds:** a failed feed is never "no fixtures"; a missing live score says so.
  - **Near misses** fold into research.
  - **Versions:** the app's and the data's build are shown; updates are offered, not forced.
  - **Site check:** fails on budgets, sideways scrolling, duplicate ids and missing content.
  - **Cohort report:** docs/cohort-report.md, with the recovery plan in docs/model-recovery.md.
- Earlier this week: one site-wide time zone, colour themes, value bets and the drift guard, finished
  matches kept on the watchlist, props on the real over/under lines.

## Week of 13 October 2026

- Player props research (props page, player page, teammate filters), the Android app, golf and
  motor racing, nine sports from TheSportsDB, EuroLeague/EuroCup/Liiga/Swiss hockey, optional odds
  from The Odds API, the Sources page, ATLAS ratings from a results history, weather, NHL goalies and
  expected goals, settlement from two sources with an audit log, the parlay of the day.

## Week of 6 October 2026

- Separate records for each slip size, the research workspace (readiness, timeline, compare), live
  match alerts, DraftKings player props, the KHL and more NCAA sports, data alerts for lasting problems
  only.
