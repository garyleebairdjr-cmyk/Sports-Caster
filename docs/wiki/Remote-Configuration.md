# Remote configuration (updating the app without a new release)

Sports Caster downloads **all scores and statistics live** every time you open a screen. New games, new seasons, roster moves and any new stat columns ESPN publishes appear automatically, with no app update needed.

The parts of the app that are *configured* rather than downloaded are also updatable over the air. At startup the app fetches:

```
https://raw.githubusercontent.com/garyleebairdjr-cmyk/Sports-Caster/main/remote/config.json
```

It validates the file, caches it on the device (so it also works offline) and merges it over the built‑in defaults. **Edit [`remote/config.json`](../blob/main/remote/config.json) on GitHub and every installed copy picks up the change the next time it starts** (within about 10 minutes). If the file is missing or invalid, the app keeps its built‑in defaults, so a mistake can't break anyone's app.

The file contains data only, never code.

## What you can change

| Field | What it does |
|---|---|
| `schema` | Must be `1`. |
| `leagues` | Add a competition, or override an existing one by `key`. Needs `key`, `name`, `short`, `sport` (`soccer` / `football` / `baseball`), `espnSport`, `espnLeague`, `logo` (https), `region`. Optional `weekly`, `hasLeaders`, `scoreboardParams`. |
| `removeLeagues` | League keys to hide, e.g. `["ufl"]`. |
| `featured` | League keys shown on the Home screen, in order. |
| `leaders` | Leader categories for past seasons, per sport. Replaces that sport's defaults. Each entry: `label`, `stat` (`category.statName` from ESPN's season statistics, or `derived.passerRating`), optional `lowerIsBetter`, `qualifyStat` + `qualifyShare` (0–1) for rate stats. |
| `olympics` | Add or update Olympic Games: `year`, `season` (`summer`/`winter`), `city`, `country`, `iso` (2‑letter flag code). |
| `announcement` | A dismissible banner: `id` (change it to show a new one), `text`, optional `url` (https). |

## Example: add the Turkish Süper Lig and announce it

```json
{
  "schema": 1,
  "leagues": [
    {
      "key": "superlig", "name": "Turkish Süper Lig", "short": "Süper Lig", "sport": "soccer",
      "espnSport": "soccer", "espnLeague": "tur.1", "region": "Turkey",
      "logo": "https://a.espncdn.com/i/leaguelogos/soccer/500/18.png"
    }
  ],
  "featured": ["nfl", "epl", "superlig", "mlb"],
  "announcement": { "id": "superlig-2026", "text": "Now covering the Turkish Süper Lig." }
}
```

## Example: add "Doubles" to the historical MLB leaders

The baseball list replaces the defaults, so copy the defaults from `src/config/leaders.ts` and add the new entry:

```json
"leaders": {
  "baseball": [
    { "label": "Home Runs", "stat": "batting.homeRuns" },
    { "label": "Doubles", "stat": "batting.doubles" },
    { "label": "Batting Average", "stat": "batting.avg", "qualifyStat": "batting.atBats", "qualifyShare": 0.6 }
  ]
}
```

Available stat names are listed by ESPN's season statistics feed, e.g.
`https://site.web.api.espn.com/apis/common/v3/sports/baseball/mlb/statistics/byathlete?season=2016&limit=1` (see `categories[].names`).

## Finding ESPN league slugs
Open `https://site.api.espn.com/apis/site/v2/sports/soccer/<slug>/scoreboard` in a browser. If it returns JSON with games, the slug works. Common ones: `tur.1`, `bel.1`, `sco.1`, `ger.2`, `esp.2`, `ita.2`, `fra.2`, `arg.1`, `jpn.1`, `ksa.1`, `concacaf.champions`, `conmebol.libertadores`.

## Update notifications
The app also checks this repository's latest GitHub Release. When a newer version exists, users see a "Sports Caster x.y.z is available" banner linking to the download page.
