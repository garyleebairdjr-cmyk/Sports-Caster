# Release notes

## Next release (in the source code, not yet in an installer)

Merged in [pull request #4](https://github.com/garyleebairdjr-cmyk/Sports-Caster/pull/4), 28 November 2026.

### Fixed
- **Weekly scoreboards (NFL, college football, UFL)** showed *"Couldn't load this data – Request failed (400)"* when you picked a week. The data source stopped accepting date ranges; Sports Caster now requests each day of the week and combines them.
- Old games that the data source lists twice under different IDs now appear once.

### New
- **Month and year dropdowns** on every Scores tab, from 1970 to next year, so old seasons are two clicks away instead of a long run of clicks on ‹.
- **Game page header:** a small back arrow, the full date with the year, and the kick‑off time where it's known. The league link opens that game's date.
- **CSV export:** a small **CSV** button on game pages and Scores tabs saves the data to your Downloads folder, ready for a spreadsheet. See [Exporting data](Exporting-Data).

## 1.0.0

First release: scores, game centre, standings, teams, players, leaders, news, the Explorer and the Olympics for 22 competitions, on Windows, macOS, Linux, Android and iPhone/iPad.
