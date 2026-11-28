<p align="center">
  <img src="assets/logo.png" width="220" alt="Sports Caster">
</p>

<h1 align="center">Sports Caster</h1>

<p align="center">
  Live scores, box scores, standings, player stats, career histories and Olympic medal tables:
  soccer, American football, baseball, and the Summer &amp; Winter Olympic Games.<br>
  One app for <b>Windows · macOS · Linux · Android · iPhone/iPad</b>.
</p>

<p align="center">
  <a href="../../releases/latest"><b>⬇ Download the latest release</b></a> ·
  <a href="https://garyleebairdjr-cmyk.github.io/Sports-Caster/">Website</a> ·
  <a href="../../wiki">Wiki</a> ·
  <a href="#installing">Install guide</a> ·
  <a href="#building-from-source">Build from source</a>
</p>

<p align="center">
  <a href="https://garyleebairdjr-cmyk.github.io/Sports-Caster/"><img src="site/poster.jpg" width="640" alt="Watch the 72-second introduction to Sports Caster"></a><br>
  <a href="https://garyleebairdjr-cmyk.github.io/Sports-Caster/">Watch the introduction (72 seconds)</a>
</p>

---

<p align="center">
  <img src="docs/screenshots/home.png" width="49%" alt="Home screen">
  <img src="docs/screenshots/game.png" width="49%" alt="Game centre">
  <img src="docs/screenshots/explorer-connect.png" width="49%" alt="Explorer: connecting two players">
  <img src="docs/screenshots/olympics.png" width="49%" alt="Olympic medal table">
  <img src="docs/screenshots/team-dark.png" width="49%" alt="Team page in dark mode">
  <img src="docs/screenshots/mobile-dark.png" width="24%" alt="Mobile home, dark mode">
  <img src="docs/screenshots/mobile-game-dark.png" width="24%" alt="Mobile game centre, dark mode">
</p>

<p align="center"><b>Running on a Samsung Galaxy A16 (Android 16):</b></p>
<p align="center">
  <img src="docs/screenshots/android/home.png" width="19%" alt="Android: home">
  <img src="docs/screenshots/android/game.png" width="19%" alt="Android: game centre">
  <img src="docs/screenshots/android/team.png" width="19%" alt="Android: team page">
  <img src="docs/screenshots/android/player.png" width="19%" alt="Android: player page">
  <img src="docs/screenshots/android/explorer-career.png" width="19%" alt="Android: Explorer career history">
</p>
<p align="center">
  <img src="docs/screenshots/android/leaders-2016.png" width="19%" alt="Android: 2016 MLB leaders">
  <img src="docs/screenshots/android/team-2015.png" width="19%" alt="Android: Chiefs 2015 season">
  <img src="docs/screenshots/android/explorer-connect.png" width="19%" alt="Android: Explorer connecting two players">
  <img src="docs/screenshots/android/olympics.png" width="19%" alt="Android: Olympics">
  <img src="docs/screenshots/android/standings.png" width="19%" alt="Android: league table">
</p>

## What's inside

| Area | What you get |
|---|---|
| **Scores** | Daily (or weekly for American football) scoreboards with team logos, live status, auto‑refresh during games, and a date picker that jumps to the next or previous match day. |
| **Game centre** | Scorebug in team colours, period‑by‑period line score (R/H/E for baseball), side‑by‑side team stats, full player box scores, key events/scoring timeline, win‑probability chart, venue, attendance and officials. |
| **Standings** | League tables and divisions with qualification/relegation colour keys, sortable columns and past seasons. |
| **Any season** | Season dropdowns on standings, leaders, team pages (record, splits, results, roster) and player game logs, back to 2000. |
| **Teams** | Every team with its crest, team colours, record, form guide, schedule, roster and season KPIs. Follow teams to pin them to the sidebar and the home screen. |
| **Players** | Headshot, bio, current‑season summary, game log for any season, and season‑by‑season career statistics. |
| **Leaders** | Statistical leaders for the NFL, college football and MLB, for the current or any past season. |
| **Explorer** | Search any player (active *or* retired) and see every team they played for and when, browse any team's roster for a past season, see "where are they now", and connect two players: direct teammates, shared franchises, or the bridge players who played with both. |
| **Olympics** | Every Summer Games since 1896 and Winter Games since 1924: host facts, emblem, full medal table with flags, all‑time tables, and per‑nation medals by sport and medalist lists. |
| **News** | Latest headlines per league. |

**Competitions included:** NFL, NCAA football (FBS), UFL, MLB, NCAA baseball, Premier League, LaLiga, Bundesliga, Serie A, Ligue 1, Eredivisie, Primeira Liga, Scottish Premiership, EFL Championship, UEFA Champions League, UEFA Europa League, MLS, NWSL, Liga MX, Brasileirão, FIFA World Cup and UEFA EURO.

Light, dark and system themes · responsive from phone to ultrawide · no account, no tracking, no ads.

---

## Installing

Pre‑built installers are attached to every [GitHub Release](../../releases/latest). Pick the file for your device:

| Device | File to download |
|---|---|
| Windows 10/11 | `Sports.Caster_x.y.z_x64-setup.exe` (or the `.msi`) |
| macOS (Apple Silicon & Intel) | `Sports.Caster_x.y.z_universal.dmg` |
| Linux: Ubuntu/Debian | `sports-caster_x.y.z_amd64.deb` |
| Linux: Fedora/openSUSE | `sports-caster-x.y.z-1.x86_64.rpm` |
| Linux: any distro | `sports-caster_x.y.z_amd64.AppImage` |
| Android | `sports-caster-x.y.z-android.apk` |
| iPhone / iPad | `sports-caster-x.y.z-ios-unsigned.ipa` (needs signing; see below) |

> Sports Caster isn't distributed through the Google Play Store or the Apple App Store.
> Installing from outside a store is called **sideloading**. It's safe when the file
> comes from this repository's Releases page, and the steps are below.

### 🤖 Android (no Play Store needed)

1. **On your phone**, open this repository's [Releases page](../../releases/latest) in Chrome (or any browser).
2. Tap **`sports-caster-…-android.apk`** to download it. If Chrome warns *"This type of file can harm your device"*, tap **Download anyway**.
3. Open the download (pull down the notification shade, or open the **Files / Downloads** app) and tap the APK.
4. Android will say *"For your security, your phone is not allowed to install unknown apps from this source."* Tap **Settings**, turn on **Allow from this source**, then press **Back**.
   - *Samsung:* Settings → Apps → ⋮ → Special access → **Install unknown apps** → your browser / My Files → Allow.
   - *Pixel / stock Android:* Settings → Apps → Special app access → **Install unknown apps** → Chrome → Allow.
   - *Xiaomi / MIUI / HyperOS:* also turn off **MIUI optimisation** prompts if installation is blocked, and allow the Files app.
5. Tap **Install**. If **Google Play Protect** shows *"Unsafe app blocked"* or *"App scan recommended"*, tap **More details → Install anyway** (Play Protect flags every app it hasn't seen in the Play Store).
6. Tap **Open**. You can turn **Install unknown apps** back off afterwards.

**Updating:** download the newer APK and install it over the old one; your favourites are kept.
**Requirements:** Android 7.0 (API 24) or newer, with an up‑to‑date *Android System WebView* (update it in the Play Store or your device's app store if pages look blank).

<details>
<summary><b>Install from a computer with ADB instead</b></summary>

1. On the phone: Settings → About phone → tap **Build number** 7 times → back to Settings → System → **Developer options** → enable **USB debugging**.
2. On the computer, install [Android platform tools](https://developer.android.com/tools/releases/platform-tools), connect the phone by USB and accept the prompt.
3. Run: `adb install -r sports-caster-x.y.z-android.apk`
</details>

### 🍎 iPhone and iPad (no App Store needed)

Apple only allows apps that are **signed**. Without an App Store listing there are three ways to install. Choose one:

<details open>
<summary><b>Option A: Sideloadly or AltStore (free Apple ID, Windows or Mac)</b></summary>

1. Download **`sports-caster-…-ios-unsigned.ipa`** from [Releases](../../releases/latest) onto your computer.
2. Install **[Sideloadly](https://sideloadly.io)** (Windows/macOS) *or* **[AltStore](https://altstore.io)** (AltServer on Windows/macOS). On Windows, also install iTunes and iCloud from Apple's website (not the Microsoft Store), which these tools need.
3. Connect your iPhone/iPad by cable and tap **Trust This Computer**.
4. **Sideloadly:** drag the `.ipa` into the window, enter your Apple ID, click **Start**.
   **AltStore:** install AltStore to the phone via AltServer, then in AltStore → **My Apps → +** pick the `.ipa`.
5. On the device: Settings → General → **VPN & Device Management** → tap your Apple ID → **Trust**.
6. **iOS 16+**: Settings → Privacy & Security → **Developer Mode** → On (the phone restarts; confirm **Turn On**).
7. Launch **Sports Caster**.

With a free Apple ID the signature lasts **7 days**. AltStore refreshes it automatically over Wi‑Fi when your computer is on; with Sideloadly just re‑run step 4. A paid Apple Developer account ($99/yr) extends this to one year.
</details>

<details>
<summary><b>Option B: Build and install with Xcode (Mac)</b></summary>

1. Install **Xcode** from the Mac App Store, plus [Node.js 20+](https://nodejs.org) and [Rust](https://rustup.rs).
2. `git clone` this repo, then run `npm ci` and `rustup target add aarch64-apple-ios`.
3. `npx tauri ios init`, then `npx tauri ios dev --open` (or open `src-tauri/gen/apple/*.xcodeproj`).
4. In Xcode: select the **sports-caster_iOS** target → **Signing & Capabilities** → choose your **Team** (your Apple ID works) → select your phone as the run destination → **▶ Run**.
5. Trust the developer profile and enable Developer Mode as in Option A, steps 5–6.
</details>

<details>
<summary><b>Option C: EU users (alternative app marketplaces)</b></summary>

In the EU, iOS 17.4+ supports alternative marketplaces (such as AltStore PAL). If Sports Caster is listed there, install it like any other app. Otherwise use Option A.
</details>

### 🪟 Windows

1. Download `Sports.Caster_…_x64-setup.exe` and run it.
2. If **Microsoft Defender SmartScreen** says *"Windows protected your PC"*, click **More info → Run anyway**. This appears because the installer isn't code‑signed with a paid certificate.
3. Windows 10 older builds: the installer automatically fetches Microsoft **WebView2** if it's missing.

### 🍏 macOS

1. Open the `.dmg` and drag **Sports Caster** to **Applications**.
2. The first time, **right‑click** (or Control‑click) the app → **Open** → **Open**. On macOS 15+, if it's blocked: System Settings → **Privacy & Security** → scroll down → **Open Anyway**.
3. If macOS says the app *"is damaged and can't be opened"* (a quarantine flag on unsigned downloads), run in Terminal:
   `xattr -dr com.apple.quarantine "/Applications/Sports Caster.app"`

### 🐧 Linux

- **Debian/Ubuntu/Mint/Pop!_OS:** `sudo apt install ./sports-caster_x.y.z_amd64.deb`
- **Fedora/RHEL/openSUSE:** `sudo dnf install ./sports-caster-x.y.z-1.x86_64.rpm`
- **Any distro (AppImage):** `chmod +x sports-caster_*.AppImage && ./sports-caster_*.AppImage`
  If it complains about FUSE: `sudo apt install libfuse2` (Ubuntu 22.04+: `libfuse2t64`) or run with `--appimage-extract-and-run`.

### Always up to date, without reinstalling

All scores and stats are fetched live, so new games, seasons and stat columns appear automatically. Live games refresh every 15–20 seconds, coming back to the app refreshes anything more than a minute old, and on phones you can **pull down to refresh** any screen. Leagues, leader categories, Olympic Games and announcements come from [`remote/config.json`](remote/config.json), which the app downloads at startup. Edit that file on GitHub to add a league or a stat for every user, with no new release needed. See the [Remote configuration](../../wiki/Remote-Configuration) wiki page. When a new version *is* released, the app shows an "update available" banner.

---

## Using the Explorer

The **Explorer** (✨ on the home screen) answers questions the scoreboards can't:

- **Career history:** search a player and see a colour‑coded timeline of every team, seasons per club, transfers and fees (soccer), mid‑season trades, returns to former clubs, and an auto‑generated list of insights. *Analyze teammates* finds who they played with most and who **followed them from team to team**.
- **Team by season:** guided dropdowns (Sport → League → Team → Season) show any past roster. *Where are they now?* traces each player to their current team and summarises the most common destinations.
- **Connect players:** pick any two players in the same sport. Sports Caster reports **1°** (teammates, with the seasons), **2°** (lists the *bridge players* who played with both and when), or shared franchises in different eras.

Try: *Tom Brady ↔ Rob Gronkowski*, *Patrick Mahomes ↔ Aaron Rodgers*, or the *2016 Chicago Cubs* roster.

---

## Building from source

**Prerequisites:** [Node.js 20+](https://nodejs.org), [Rust (stable)](https://rustup.rs), and the [Tauri 2 system dependencies](https://v2.tauri.app/start/prerequisites/) for your OS.

```bash
git clone https://github.com/garyleebairdjr-cmyk/Sports-Caster.git
cd Sports-Caster
npm ci

npm run dev          # browser preview at http://localhost:5173 (uses a dev CORS proxy)
npx tauri dev        # native desktop window with hot reload
npx tauri build      # installers for the current OS → src-tauri/target/release/bundle/
npm test             # unit tests
```

**Android:** install Android Studio (SDK + NDK), set `ANDROID_HOME` and `NDK_HOME`, then:

```bash
rustup target add aarch64-linux-android armv7-linux-androideabi i686-linux-android x86_64-linux-android
npx tauri android init
npx tauri android build --apk          # or: npx tauri android dev
```

**iOS (macOS only):** `rustup target add aarch64-apple-ios aarch64-apple-ios-sim`, `npx tauri ios init`, `npx tauri ios build`.

### Releases (CI)

Pushing a tag like `v1.0.0` runs [`.github/workflows/release.yml`](.github/workflows/release.yml), which builds Windows, macOS, Linux, Android and an unsigned iOS IPA and attaches them to a draft GitHub Release. Optional repository secrets for signed Android builds: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`. Without them a debug‑signed APK is produced, which installs fine for personal use.

### Project layout

```
src/
  api/          espn.ts (scores, box scores, standings, teams, players)
                history.ts (search, careers, past rosters, teammate graph)
                olympics.ts (Wikipedia medal tables & Games facts)
  components/   layout, game cards, sortable tables, UI primitives
  pages/        Home, League (scores/standings/teams/leaders/news), Game, Team,
                Player, Explore (career/roster/connect), Olympics
  config/       leagues.ts, leaders.ts (built-in defaults), remote.tsx (over-the-air config)
remote/         config.json, fetched by every installed app at startup
tests/          unit tests (npm test)
src-tauri/      Rust shell (Tauri 2): window, native HTTP client, opener
```

---

## Data sources & limitations

- Scores, stats, rosters, logos and headshots come from ESPN's public JSON endpoints; Olympic data comes from Wikipedia. Both are unofficial, keyless sources that can change without notice.
- Historical rosters for US leagues are reconstructed from each season's statistics. A player traded mid‑season is listed under the team they finished with.
- Very old seasons (roughly pre‑2000 for US leagues, pre‑2003 for soccer) may be incomplete or time out.
- Sports Caster is an independent project. It is not affiliated with, sponsored by or endorsed by ESPN, any league, team or player, or the International Olympic Committee. All names, logos and images belong to their owners.

## License

[MIT](LICENSE): free to use, modify and share, including commercially.
