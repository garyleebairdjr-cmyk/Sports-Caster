# Troubleshooting and FAQ

**Jump to:** [Common questions](#common-questions) · [Data and scores](#data-and-scores) · [Exporting](#exporting) · [Windows, macOS and Linux](#windows-macos-and-linux) · [Phones](#phones) · [Reporting a bug](#reporting-a-bug)

## Common questions

**Is Sports Caster free?**
Yes. It's open source under the MIT license, with no ads, accounts or tracking.

**Why isn't it in the Play Store or App Store?**
Store distribution needs paid developer accounts and review, and depends on third‑party data terms. Direct installation keeps it free. See the install guides for [Android](Installing-on-Android) and [iPhone/iPad](Installing-on-iPhone-and-iPad).

**Is installing it this way safe?**
Only install files from this repository's [Releases](https://github.com/garyleebairdjr-cmyk/Sports-Caster/releases) page. The source code is public, so you can also [build it yourself](Building-from-Source).

**Does it work offline?**
No. Scores and stats are fetched live from the [data sources](Data-Sources), so it needs an internet connection.

## Data and scores

**"Couldn't load this data"**
Check your internet connection and click **Retry**. The free data sources occasionally rate‑limit or change. If one section fails every time, please [open an issue](https://github.com/garyleebairdjr-cmyk/Sports-Caster/issues).

**"Request failed (400)" on the NFL, college football or UFL Scores tab**
This was caused by a change at the data source in November 2026 and is fixed in the current code. Update to the latest release (see [Release notes](Release-Notes)).

**"No games scheduled"**
- *A recent date:* it's probably between match days or the off‑season. Use **Next match day**, or the month and year dropdowns.
- *An old date:* the data source's coverage before about 2000 is limited. See [How far back does it go?](Data-Sources#how-far-back-does-it-go)

**A game shows a date but no kick‑off time**
The source has no real time for that game (common before the 2000s), so only the date is shown.

**Some historical rosters are missing or short**
Coverage before about 2000 (US leagues) or 2003 (soccer) is incomplete in the source data. Players traded mid‑season appear with the team they finished the season with.

**A team logo is missing**
Some lower‑division or historical teams have no logo in the data; Sports Caster shows a coloured badge with the abbreviation instead.

## Exporting

**Where did my CSV go?**
Into your **Downloads** folder. The note that appears next to the **CSV** button shows the full path; click it to open the folder. See [Exporting data](Exporting-Data).

**Some stats show as text like `18/31` in my spreadsheet**
That's how the source writes combined stats (completions/attempts, sacks‑yards). Use *Data → Text to Columns* to split them.

**Accented names look wrong in Excel**
Open the file by double‑clicking it rather than through *Data → From Text*, or choose UTF‑8 when importing.

## Windows, macOS and Linux

**Windows: "Windows protected your PC"**
Click **More info → Run anyway**. The installer isn't signed with a paid code‑signing certificate. See [Installing on Windows](Installing-on-Windows).

**macOS: "Sports Caster can't be opened because Apple cannot check it"**
See [Installing on macOS](Installing-on-macOS) for the one‑time *Open Anyway* step.

**Linux: the app closes at once with `Settings schema … does not contain a key named 'antialiasing'`**
This happens when Sports Caster is started from an app installed as a **Snap**, most often the VS Code terminal, because the Snap passes its own GTK settings on. Start Sports Caster from the app menu or an ordinary terminal instead. Developers can clear the Snap's variables first:

```bash
env -u GSETTINGS_SCHEMA_DIR -u GTK_PATH -u GTK_EXE_PREFIX -u GIO_MODULE_DIR -u GTK_IM_MODULE_FILE \
    -u GDK_PIXBUF_MODULE_FILE -u GDK_PIXBUF_MODULEDIR -u LOCPATH sports-caster
```

**Linux: blank window on NVIDIA or Wayland**
Start it with `WEBKIT_DISABLE_DMABUF_RENDERER=1 sports-caster`.

**Linux: "GStreamer element appsink not found" in the terminal**
Harmless. Sports Caster doesn't play video, so this message can be ignored.

**"Could not connect to localhost: Connection refused"**
You're running a *development* build, which loads its screens from a local development server. Use an installer from the Releases page, or build a standalone app as described in [Building from source](Building-from-Source).

## Phones

**The app looks blank on Android**
Update *Android System WebView* and *Chrome* from the Play Store.

**The iPhone app stopped opening after a week**
Apps installed with a free Apple ID stop working after 7 days. Refresh it with Sideloadly or AltStore; see [Installing on iPhone and iPad](Installing-on-iPhone-and-iPad).

## Reporting a bug

[Open an issue](https://github.com/garyleebairdjr-cmyk/Sports-Caster/issues/new) and include:

1. Your device and operating system version.
2. The Sports Caster version (from the Releases page you installed from).
3. The screen, league and date where it happened, and what you expected to see.
4. A screenshot if you can.
