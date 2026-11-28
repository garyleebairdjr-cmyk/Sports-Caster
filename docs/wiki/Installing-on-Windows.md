# Installing on Windows

1. From the **Releases** page download **`Sports.Caster_x.y.z_x64-setup.exe`** (recommended) or the **`.msi`** (for managed/enterprise installs).
2. Run it. If **Microsoft Defender SmartScreen** shows *"Windows protected your PC"*, click **More info → Run anyway**. The warning appears because the installer isn't signed with a paid code‑signing certificate, not because anything is wrong with it.
3. Follow the installer. Sports Caster appears in the Start menu.

**Requirements:** Windows 10 (1803+) or Windows 11, x64. The app uses Microsoft **WebView2**, which is built into Windows 11 and recent Windows 10; if it's missing, the installer downloads it automatically.

**Uninstall:** Settings → Apps → Installed apps → Sports Caster → Uninstall.

**Troubleshooting:** a blank window usually means WebView2 is broken. Reinstall the *Evergreen WebView2 Runtime* from Microsoft.
