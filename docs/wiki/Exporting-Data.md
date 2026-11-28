# Exporting data (CSV)

Any game, and any day's or week's results, can be saved as a **CSV file** that opens in Excel, LibreOffice Calc, Google Sheets, Numbers, or any analysis tool or AI assistant.

## How to export

| What | Where | Button |
|---|---|---|
| **One game**: game info, score by period, team stats, every player's stats, key events, officials | Top right of the game page | **⤓ CSV** |
| **A day's or week's games**: date, time, teams, scores, venue, TV | Top right of a league's **Scores** tab (shown when there are games) | **⤓ CSV** |

<p align="center">
  <img src="images/scores-epl.png" width="90%" alt="Premier League scores for Saturday 1 November 2025 with the CSV button at the top right">
</p>

After you click, a note next to the button says where the file was saved. **Click the note to open the folder.**

## Where files are saved

| Platform | Location |
|---|---|
| Windows, macOS, Linux | Your **Downloads** folder |
| Android, iPhone/iPad | The phone's Downloads folder where the system allows it, otherwise the app's Documents folder. *Export on phones hasn't been tested yet; please report how it works for you.* |
| Browser (development preview) | Your browser's normal download location |

Files are never overwritten: saving the same game twice gives `… (1).csv`, `… (2).csv` and so on.

**File names** say what's inside:

- `NFL 2001-11-25 MIA at BUF.csv` (a game: league, date, away team at home team)
- `NFL scores 2001-11-20 to 2001-11-26.csv` (an American football week)
- `Premier League scores 2025-11-01.csv` (a day)

## What's in a game file

A game file has several tables one after another, each with a title row and a header row, separated by a blank line:

| Section | Columns |
|---|---|
| Game details | League, game, date, time, status, venue, attendance, ESPN game ID |
| Score | Team, each period (quarter, half, inning), total |
| Team stats | Stat, away team, home team |
| Player stats, one table per team and category (for example *Miami Dolphins: Passing*) | Player, position, number, then that category's stats; a *Totals* row where available |
| Key events | Period, clock, type, team, description, score |
| Officials | Names |

Example (shortened):

```csv
Sports Caster export
League,National Football League
Game,Miami Dolphins at Buffalo Bills
Date,2001-11-25
Time,11:00 AM MST
Status,Final
Venue,"Highmark Stadium (Old), Orchard Park, NY"
Attendance,73063

Score
Team,1,2,3,4,Total
Miami Dolphins,7,3,0,24,34
Buffalo Bills,7,7,7,6,27

Miami Dolphins: Passing
Player,Position,Number,C/ATT,YDS,AVG,TD,INT,SACKS,RTG
Jay Fiedler,,,18/31,260,8.4,3,0,2-16,117.7
```

## What's in a scores file

One table, one row per game:

`Date, Time, Status, Away, Away score, Home, Home score, Venue, TV, Note, ESPN game ID`

## Good to know

- **Dates** are written as `YYYY-MM-DD` so they sort correctly in any spreadsheet.
- **Times** are in your computer's time zone. Older games often have no real kick‑off time in the source data; their time is written as *not recorded* (game file) or left empty (scores file).
- **Stat values are kept exactly as shown in the app**, for example `18/31` completions or `2-16` sacks. To calculate with them, split such columns in your spreadsheet (*Data → Text to Columns*).
- Files are UTF‑8 with a byte‑order mark, so accented names (*Müller*, *Brasileirão*) display correctly in Excel.
- For safety, any text that a spreadsheet would treat as a formula (starting with `=`, `+` or `@`) is saved with a leading apostrophe, so it shows as plain text.
- The ESPN game ID lets you match rows across files, or open the game again later.

## Using exports with an AI assistant

A game file is a compact, complete record of the match. Attach it to an AI assistant and ask, for example: *"Summarise this game in five bullet points"* or *"Which player had the biggest impact, judging by these stats?"* Check the terms of any online service before uploading data you don't own.
