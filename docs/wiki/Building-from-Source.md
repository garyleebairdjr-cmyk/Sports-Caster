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
npx tauri build    # installers → src-tauri/target/release/bundle/
```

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
