# Installing on Android (without the Play Store)

Android lets you install apps from outside the Play Store once you give one app (usually your browser or Files app) permission to do so. This takes about two minutes.

**You need:** Android 7.0 or newer, enough free space for the download (the size is shown next to the file on the Releases page), and an internet connection.

## Step 1: Download the APK on your phone
1. On the phone, open the repository's **Releases** page (`…/releases/latest`) in Chrome, Samsung Internet, Firefox or any browser.
2. Under **Assets**, tap the file ending in **`-android.apk`** (for example `sports-caster-1.3.0-android.apk`).
3. If the browser warns *"This type of file can harm your device"*, tap **Download anyway**. Every APK downloaded outside the Play Store triggers this warning.

## Step 2: Allow your browser (or Files app) to install apps
When you open the APK, Android shows *"For your security, your phone is not allowed to install unknown apps from this source"*:
1. Tap **Settings** in that pop‑up.
2. Turn on **Allow from this source**.
3. Press **Back** to return to the installer.

Where this setting lives if you need to find it manually:

| Phone | Path |
|---|---|
| Google Pixel / Android One / Motorola | Settings → Apps → Special app access → **Install unknown apps** → *Chrome* → Allow |
| Samsung Galaxy (One UI) | Settings → Apps → ⋮ (top right) → **Special access** → **Install unknown apps** → *Chrome* or *My Files* → Allow |
| Xiaomi / Redmi / POCO | Settings → Privacy protection (or Additional settings) → Special permissions → **Install unknown apps** |
| OnePlus / OPPO / realme | Settings → Apps → Special app access → **Install unknown apps** |
| Huawei (no Google services) | Settings → Security → More settings → **Install apps from external sources** |
| Android 7.x | Settings → Security → **Unknown sources** → On |

## Step 3: Install
1. Tap **Install**.
2. **Google Play Protect** may show *"App scan recommended"* or *"Unsafe app blocked"*. This happens for any app it hasn't seen in the Play Store. Tap **More details → Install anyway** (or **Scan app**, then install).
3. When it finishes, tap **Open**. Sports Caster now appears in your app drawer.

You can switch **Allow from this source** back off afterwards. It's only needed while installing or updating.

## What you'll see
Screenshots taken on a Samsung Galaxy A16 running Android 16:

<p>
  <img src="https://raw.githubusercontent.com/garyleebairdjr-cmyk/Sports-Caster/main/docs/screenshots/android/home.png" width="23%" alt="Home">
  <img src="https://raw.githubusercontent.com/garyleebairdjr-cmyk/Sports-Caster/main/docs/screenshots/android/nfl-scores.png" width="23%" alt="NFL scores">
  <img src="https://raw.githubusercontent.com/garyleebairdjr-cmyk/Sports-Caster/main/docs/screenshots/android/game.png" width="23%" alt="Game centre">
  <img src="https://raw.githubusercontent.com/garyleebairdjr-cmyk/Sports-Caster/main/docs/screenshots/android/standings.png" width="23%" alt="Premier League table">
</p>
<p>
  <img src="https://raw.githubusercontent.com/garyleebairdjr-cmyk/Sports-Caster/main/docs/screenshots/android/team.png" width="23%" alt="Team page">
  <img src="https://raw.githubusercontent.com/garyleebairdjr-cmyk/Sports-Caster/main/docs/screenshots/android/player.png" width="23%" alt="Player page">
  <img src="https://raw.githubusercontent.com/garyleebairdjr-cmyk/Sports-Caster/main/docs/screenshots/android/olympics.png" width="23%" alt="Olympics">
  <img src="https://raw.githubusercontent.com/garyleebairdjr-cmyk/Sports-Caster/main/docs/screenshots/android/explorer-connect.png" width="23%" alt="Explorer: connecting players">
</p>

The bottom bar switches between Home, Soccer, Football, Baseball and Olympics. The ✨ button at the top right opens the Explorer, and ☰ at the top left lists every league.

## Updating
Download the newer APK from Releases and install it over the existing app. Your followed teams and theme are kept. If Android says *"App not installed: package conflicts with an existing package"*, the new build was signed with a different key: uninstall the old version first (you'll lose your favourites).

## Alternative: install from a computer (ADB)
1. Phone: Settings → About phone → tap **Build number** seven times to unlock Developer options.
2. Settings → System → Developer options → enable **USB debugging**.
3. Computer: install Google's **Android SDK Platform‑Tools**, connect the phone by USB and accept the *Allow USB debugging?* prompt.
4. Run `adb install -r sports-caster-1.3.0-android.apk`.

## Troubleshooting
- **"App not installed"**: free some storage, make sure you downloaded the whole file (re‑download), and check you're on Android 7.0+.
- **"There was a problem parsing the package"**: the download was interrupted. Download again.
- **Pages are blank or never load**: update **Android System WebView** and **Chrome** (Play Store → search *Android System WebView* → Update). Sports Caster uses the system WebView to draw its screens.
- **Work / school phones**: device management policies may block sideloading entirely; ask your administrator.
