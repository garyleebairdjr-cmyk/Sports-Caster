# Installing on macOS

1. From the **Releases** page download **`Sports.Caster_x.y.z_universal.dmg`** (runs natively on Apple Silicon and Intel Macs).
2. Open the `.dmg` and drag **Sports Caster** into **Applications**.
3. First launch: in Applications **right‑click** (or Control‑click) Sports Caster → **Open** → **Open**.
   - **macOS 15 Sequoia and newer:** if you only see *Done* / *Move to Trash*, open **System Settings → Privacy & Security**, scroll to *"Sports Caster" was blocked…*, click **Open Anyway** and authenticate.
4. If macOS says the app **"is damaged and can't be opened"**, which is a quarantine flag added to unsigned downloads, open Terminal and run:
   ```bash
   xattr -dr com.apple.quarantine "/Applications/Sports Caster.app"
   ```
   then open it again.

**Requirements:** macOS 11 Big Sur or newer.
