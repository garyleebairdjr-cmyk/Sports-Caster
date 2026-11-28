# Data sources and limitations

| Data | Source |
|---|---|
| Scores, box scores, standings, teams, rosters, players, leaders, news, logos, headshots | ESPN public JSON endpoints (`site.api.espn.com`, `site.web.api.espn.com`, `sports.core.api.espn.com`) |
| Olympic medal tables, Games facts, national medalists, flags | Wikipedia (`en.wikipedia.org` API) |
| Host‑country flags | flagcdn.com |

- These are free, keyless, **unofficial** sources. They can change, rate‑limit or go offline without notice; Sports Caster retries transient failures and shows clear errors with a Retry button.
- In the desktop and mobile apps, requests are made by the native (Rust) HTTP client. In browser development mode they go through a local dev proxy.
- **Historical rosters (US leagues)** are rebuilt from each season's per‑player statistics, so a player is listed with the team they *finished* the season with. Soccer rosters come from the league's season records.
- Coverage of very old seasons is incomplete.
- All team names, logos and trademarks belong to their owners. Sports Caster is independent and not affiliated with or endorsed by ESPN, any league, team, governing body or the International Olympic Committee.
