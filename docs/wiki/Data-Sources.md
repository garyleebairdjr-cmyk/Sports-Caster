# Data sources and limitations

Sports Caster has no servers of its own. The app on your device fetches everything directly from public data sources.

| Data | Source |
|---|---|
| Scores, box scores, standings, teams, rosters, players, leaders, news, logos, headshots | ESPN public JSON endpoints (`site.api.espn.com`, `site.web.api.espn.com`, `sports.core.api.espn.com`) |
| Olympic medal tables, Games facts, national medalists, flags | Wikipedia (`en.wikipedia.org` API) |
| Host‑country flags | flagcdn.com |
| Optional app settings, new leagues and announcements | `remote/config.json` in this repository, see [Remote configuration](Remote-Configuration) |

## Reliability

- These are free, keyless, **unofficial** sources. They can change, rate‑limit or go offline without notice.
- Sports Caster retries brief failures automatically and otherwise shows **"Couldn't load this data"** with a **Retry** button, rather than wrong or partial results.
- In the desktop and mobile apps, requests are made by the app's built‑in (Rust) HTTP client. In the browser development preview they go through a local proxy.
- When a source changes, the fix usually goes into the next release. For example, in November 2026 ESPN stopped accepting date ranges in scoreboard requests, which broke the weekly American football view; the app now requests each day of the week separately. See [Release notes](Release-Notes).

## How far back does it go?

The date picker goes back to 1970, but the source's game data starts much later. Spot checks of single dates in November 2026 (coverage can also have gaps within these ranges):

| League | Scores and box scores | Notes |
|---|---|---|
| NFL | From about 2001 | Nothing found for 1985–1999; a few isolated games from 1980 |
| College football | From about 2002 | Nothing found for 1995 or 2000 |
| MLB | From about 1995 | Nothing found for 1980–1990 |
| Premier League | From about 2001–02 | Nothing found for 1995–1998; other soccer leagues not yet checked |
| Season views (standings, leaders, team seasons, player game logs) | Back to 2000 (2001–02 for soccer) | Limited to what the source covers reliably |
| Olympics | Every Games since 1896 (Summer) and 1924 (Winter) | From Wikipedia |

If an old date shows **"No games scheduled"**, the data most likely isn't available, rather than nothing having been played.

## Accuracy notes

- **Kick‑off times of old games:** the source often stores only a date, with a placeholder time of midnight US Eastern. Sports Caster shows the date only for these, and exports the time as *not recorded*.
- **Duplicate games:** the source occasionally lists one old game twice under different IDs. Sports Caster shows it once.
- **Historical rosters (US leagues)** are rebuilt from each season's per‑player statistics, so a player appears with the team they *finished* the season with. Soccer rosters come from the league's season records.
- **Missing logos:** some lower‑division or historical teams have none; a coloured badge with the abbreviation is shown instead.

## Privacy

Sports Caster has no account, analytics, advertising or tracking. Followed teams and your theme are stored only on your device. Requests to the data sources above come from your device, so they see your IP address as with any website. Exports are saved only where you can see them (see [Exporting data](Exporting-Data)).

## Trademarks

All team names, logos and trademarks belong to their owners. Sports Caster is independent and not affiliated with or endorsed by ESPN, any league, team or governing body, or the International Olympic Committee.
