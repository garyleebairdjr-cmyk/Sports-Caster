# Release notes

## 1.3.1

### Fixed
- **Endless loading:** if a server went silent, a screen could load forever. Now the app retries by itself, and if that fails it shows an error with **Retry** after about 75 seconds. Slow downloads that are still moving are never cut off.
- **Failed refreshes:** scores and stats already on screen now stay there, with a *Couldn't refresh* notice and **Retry**, instead of being replaced by an error.
- **Home and sport pages:** leagues that couldn't load now say so. Before, they disappeared, and Home could say *A quiet day*.
- **Missing playoffs, transfers or stats:** a server that goes silent is no longer mistaken for one with no data.

## 1.3.0

### Fixed
- **Slow loading in the installed apps:** data was handed to the app in thousands of tiny pieces. On a test phone, one large statistics page took about 70 seconds instead of under one, and an Explorer lookup that hadn't finished after 10 minutes now takes about 17 seconds.
- **Incomplete past seasons:** if part of a past season failed to load, rosters, leaders and Explorer connections could be missing players without saying so. For example, about 40% of players were missing from NFL 2004 and 2005. Now a season loads in full or shows an error with **Retry**. If the source itself lacks a record, the app says how many players are missing. Soccer careers and *Where are they now?* are stricter in the same way.
- **Phone app icon:** Android and iPhone showed a placeholder icon instead of the Sports Caster microphone. Android now also has a themed (monochrome) icon for Android 13+.
- **Mobile data use:** the apps now download data compressed. A large season‑statistics page that was 14 MB now transfers as about 0.6 MB; savings on other screens vary.

### New
- **Saved past seasons:** finished seasons are kept on your device after the first download. See how much is stored, or clear it, at the bottom of the Explorer.
- **Pull to refresh** on phones and tablets: drag down from the top of any screen.
- **Refresh when you come back:** switching back to the app updates anything more than a minute old.
- **Fonts are built in,** so the app no longer contacts Google for them.

> Version 1.2.0 was never published; its changes are included here. Updating from 1.1.0 keeps your followed teams. Android: if you installed a test build older than 1.1.0, uninstall it first.

## 1.1.0

### New
- **New app icon and branding** (desktop).
- **Any season:** season pickers on Leaders, Team pages (record, home/away, points for/against, playoffs, results, roster) and Player game logs, back to 2000.
- **Month and year dropdowns** on every Scores tab, from 1970 to next year.
- **Game page header:** a small back arrow, the full date with the year, and the kick‑off time where it's known.
- **CSV export:** a **CSV** button on game pages and Scores tabs saves the data to your Downloads folder. See [Exporting data](Exporting-Data).
- **Updates without reinstalling:** leagues, leader categories, Olympic Games and announcements come from an online settings file, and the app shows a banner when a new version is out.
- **Android:** properly signed, 32 MB download (was a 664 MB test build).

### Fixed
- **Weekly scoreboards (NFL, college football, UFL)** showed *"Couldn't load this data – Request failed (400)"* when you picked a week. Sports Caster now requests each day of the week and combines them.
- Old games that the data source lists twice under different IDs now appear once.

## 1.0.0

First release: scores, game centre, standings, teams, players, leaders, news, the Explorer and the Olympics for 22 competitions, on Windows, macOS, Linux, Android and iPhone/iPad.
