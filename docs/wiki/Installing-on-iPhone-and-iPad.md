# Installing on iPhone and iPad (without the App Store)

Apple requires every app to be **signed** before it will run. Because Sports Caster isn't in the App Store, you sign it yourself with your own (free) Apple ID using a helper tool on a Windows PC or Mac. You only need the computer for installing and refreshing; the app itself runs on the phone.

**You need:** an iPhone or iPad on iOS 14 or newer, a USB cable, a Windows PC or Mac, and a free Apple ID.

> **The 7‑day rule:** apps signed with a *free* Apple ID expire after **7 days** and must be refreshed (one click, or automatic with AltStore). A free Apple ID can have at most **3** sideloaded apps at once. A paid Apple Developer account ($99/year) extends signatures to one year.

---

## Option A (recommended): Sideloadly

1. On your computer, download **`sports-caster-…-ios-unsigned.ipa`** from the repository's **Releases** page.
2. Install **Sideloadly** from <https://sideloadly.io>.
   - **Windows:** also install **iTunes** and **iCloud** *from Apple's website* (the web installers, not the Microsoft Store versions); Sideloadly needs their drivers.
3. Connect the iPhone/iPad by cable, unlock it and tap **Trust This Computer** (enter your passcode).
4. Open Sideloadly. Your device should appear at the top.
5. Drag the `.ipa` file onto the Sideloadly window (or click the IPA icon to browse to it).
6. Enter your **Apple ID** email and click **Start**. Enter your Apple ID password and, if asked, the two‑factor code sent to your devices. (Sideloadly sends your credentials only to Apple to create a free signing certificate.)
7. Wait for **Done**.
8. On the device, open **Settings → General → VPN & Device Management**, tap your Apple ID under *Developer App*, then **Trust "…"** → **Trust**.
9. **iOS 16 or newer:** open **Settings → Privacy & Security → Developer Mode**, turn it **On**, let the phone restart, and tap **Turn On** when asked.
10. Open **Sports Caster** from your home screen.

**Refreshing after 7 days:** connect the device and repeat steps 5–7 (your data is kept). Sideloadly also has an *automatic refresh* option when the computer and phone share Wi‑Fi.

## Option B: AltStore (auto‑refresh over Wi‑Fi)

1. Install **AltServer** on your computer from <https://altstore.io> (Windows: also iTunes + iCloud from Apple's website).
2. Connect your device, then click the AltServer icon (menu bar / system tray) → **Install AltStore** → choose your device → sign in with your Apple ID.
3. Trust the developer profile (Settings → General → VPN & Device Management) and enable **Developer Mode** (iOS 16+), as in Option A steps 8–9.
4. Copy the `.ipa` to your device (AirDrop, iCloud Drive, or the Files app).
5. Open **AltStore → My Apps → +** and choose the `.ipa`.
6. AltStore refreshes the app automatically whenever your phone and computer (running AltServer) are on the same Wi‑Fi.

## Option C: Build with Xcode on a Mac

For developers or anyone with a Mac who prefers to build from source:
1. Install **Xcode** (Mac App Store), **Node.js 20+** and **Rust** (`curl https://sh.rustup.rs -sSf | sh`).
2. In Terminal:
   ```bash
   git clone https://github.com/garyleebairdjr-cmyk/Sports-Caster.git && cd Sports-Caster
   npm ci
   rustup target add aarch64-apple-ios aarch64-apple-ios-sim
   npx tauri ios init
   npx tauri ios dev --open
   ```
3. In Xcode select the **…_iOS** target → **Signing & Capabilities** → **Team**: add/select your Apple ID.
4. Choose your connected iPhone as the destination and press **▶ Run**.
5. Trust the profile and enable Developer Mode as above.

## Option D: EU alternative app marketplaces
In the European Union, iOS 17.4+ supports alternative marketplaces such as AltStore PAL. If Sports Caster is published there, install it like a normal app with no 7‑day limit. Otherwise use Option A or B.

## Troubleshooting
- **"Unable to Verify App" / app won't open:** you skipped *Trust* (step 8) or the 7 days have passed; refresh with Sideloadly/AltStore.
- **"Developer Mode required":** see step 9 (iOS 16+).
- **Sideloadly: "Your maximum App ID limit has been reached":** a free Apple ID can create 10 App IDs per 7 days and run 3 apps; wait a few days or remove other sideloaded apps.
- **Windows doesn't see the iPhone:** reinstall iTunes from apple.com (not the Microsoft Store), unlock the phone and tap *Trust*.
- **Revoked overnight:** using a free Apple ID on several computers can revoke certificates; refresh from one computer only.
