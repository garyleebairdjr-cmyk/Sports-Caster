# Building from source

Sports Caster is a [Tauri 2](https://v2.tauri.app) app: a React + TypeScript interface (Vite) inside a small Rust shell, which provides the native window and HTTP client.

## Prerequisites
- **Node.js 20+** and npm
- **Rust** stable: `curl https://sh.rustup.rs -sSf | sh`
- OS build dependencies: see <https://v2.tauri.app/start/prerequisites/>
  - Debian/Ubuntu: `sudo apt install libwebkit2gtk-4.1-dev build-essential curl wget file libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev`
  - Windows: Microsoft C++ Build Tools + WebView2
  - macOS: Xcode Command Line Tools

## Desktop
```bash
npm ci
npm run dev        # web preview at http://localhost:5173
npx tauri dev      # native window with hot reload
npx tauri build    # standalone app and installers → src-tauri/target/release/bundle/
```

> **Development builds need the dev server.** A plain `cargo build` (or `tauri dev`) produces an app that loads its screens from `http://localhost:5173`. Run it without `npm run dev` and it shows *"Could not connect to localhost"*. For an app that runs on its own, use `npx tauri build`, or the manual steps below.

### Checks before a pull request
```bash
npm run typecheck   # TypeScript
npm run lint        # oxlint
npm test            # vitest
cd src-tauri && cargo check
```

### If `tauri build` fails with "OS file watch limit reached" (Linux)
Editors and other tools can use up Linux's file‑watcher limit. Either raise it once:
```bash
echo fs.inotify.max_user_watches=524288 | sudo tee /etc/sysctl.d/60-inotify.conf
sudo sysctl --system
```
or build in separate steps, which avoids the watcher:
```bash
npm run build
cd src-tauri
cargo build --release --features tauri/custom-protocol   # standalone: screens built in
cp target/release/sportscaster target/release/sports-caster
cd .. && npx tauri bundle --bundles deb,rpm,appimage
```

### Project layout
| Path | What it holds |
|---|---|
| `src/api/` | ESPN, Wikipedia and history clients; responses are normalised here |
| `src/pages/` | One file per screen (league, game, team, player, Explorer, Olympics) |
| `src/components/` | Shared UI: layout, game cards, tables, buttons |
| `src/lib/` | Formatting, seasons, CSV export, preferences |
| `src/config/` | Leagues, leader categories, remote configuration |
| `src-tauri/` | Rust shell: window, HTTP client, file saving for exports |
| `remote/config.json` | Live configuration, see [Remote configuration](Remote-Configuration) |
| `tests/` | Unit tests (vitest) |

## Android
1. Install Android Studio → SDK Manager: Android SDK Platform 34, Build‑Tools, **NDK (Side by side)**, Command‑line Tools.
2. Set environment variables, e.g.
   ```bash
   export JAVA_HOME=/path/to/android-studio/jbr
   export ANDROID_HOME=$HOME/Android/Sdk
   export NDK_HOME=$ANDROID_HOME/ndk/<version>
   ```
3. ```bash
   rustup target add aarch64-linux-android armv7-linux-androideabi i686-linux-android x86_64-linux-android
   npx tauri android init
   npx tauri android dev            # run on a connected device / emulator
   npx tauri android build --apk    # release APK (sign it, see below)
   ```
4. Signing: create a keystore with `keytool -genkey -v -keystore release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias sportscaster`, and add `src-tauri/gen/android/keystore.properties` with `storeFile`, `storePassword`, `keyAlias`, `keyPassword`.

## iOS (macOS only)
```bash
rustup target add aarch64-apple-ios aarch64-apple-ios-sim
npx tauri ios init
npx tauri ios dev --open    # pick your Team in Xcode → Signing & Capabilities
npx tauri ios build
```

## Automated releases
Push a tag (`git tag v1.0.1 && git push --tags`). GitHub Actions builds every platform and attaches the files to a draft release; review it and click **Publish**.

## Adding a league
Add one entry to `src/config/leagues.ts` with ESPN's sport and league slugs (e.g. `soccer` / `tur.1`). Scores, standings, teams, players and the Explorer pick it up automatically.
