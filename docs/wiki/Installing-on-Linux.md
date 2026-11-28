# Installing on Linux

Sports Caster is available as a **`.deb`** (Debian, Ubuntu and relatives), an **`.rpm`** (Fedora, RHEL, openSUSE) and an **AppImage** that runs on almost any 64‑bit distribution.

**Requirements:** a 64‑bit (x86_64) distribution from roughly 2022 or newer with WebKitGTK 4.1 (Ubuntu 22.04+, Debian 12+, Fedora 36+, openSUSE Leap 15.5+).

## 1. Download

Open the [latest release](https://github.com/garyleebairdjr-cmyk/Sports-Caster/releases/latest) and, under **Assets**, download the file for your system (`x.y.z` is the version number):

| Distribution | File |
|---|---|
| Debian, Ubuntu, Linux Mint, Pop!_OS, elementary OS, Zorin OS | `Sports.Caster_x.y.z_amd64.deb` |
| Fedora, RHEL, CentOS Stream, openSUSE | `Sports.Caster-x.y.z-1.x86_64.rpm` |
| Any other distribution (Arch, Manjaro, Void, …) | `Sports.Caster_x.y.z_amd64.AppImage` |

## 2. Install

### Debian, Ubuntu and relatives
```bash
cd ~/Downloads
sudo apt install ./Sports.Caster_*_amd64.deb
```
Using `apt` rather than `dpkg -i` installs the dependencies (`libwebkit2gtk-4.1-0`, `libgtk-3-0`) automatically. Sports Caster then appears in your app menu.

### Fedora, RHEL, openSUSE
```bash
cd ~/Downloads
sudo dnf install ./Sports.Caster-*.x86_64.rpm      # Fedora, RHEL, CentOS Stream
sudo zypper install ./Sports.Caster-*.x86_64.rpm   # openSUSE
```

### AppImage (any distribution)
```bash
cd ~/Downloads
chmod +x Sports.Caster_*_amd64.AppImage
./Sports.Caster_*_amd64.AppImage
```
- If you see *"AppImages require FUSE to run"*, install `libfuse2` (on Ubuntu 24.04: `sudo apt install libfuse2t64`), or run it with `--appimage-extract-and-run`.
- To add it to your app menu, use a tool such as **Gear Lever** or **AppImageLauncher**, or move it to `~/Applications` and create a launcher.

## 3. Start it

Open **Sports Caster** from your app menu, or run `sports-caster` in a terminal (`.deb` and `.rpm`).

## Updating

Download the new version and install it the same way; the package manager replaces the old version. For the AppImage, replace the old file. Your followed teams and theme are kept.

## Uninstalling

```bash
sudo apt remove sports-caster   # Debian, Ubuntu
sudo dnf remove sports-caster   # Fedora, RHEL
sudo zypper remove sports-caster  # openSUSE
```
For the AppImage, delete the file. Saved settings live in `~/.local/share/com.sportscaster.app`; delete that folder too for a clean removal.

## Troubleshooting

| Problem | Fix |
|---|---|
| Closes at once with *Settings schema … 'antialiasing'* | It was started from a Snap app such as the VS Code terminal. Start it from the app menu instead. See [Troubleshooting](Troubleshooting#windows-macos-and-linux). |
| Blank window on NVIDIA or Wayland | Start it with `WEBKIT_DISABLE_DMABUF_RENDERER=1 sports-caster` |
| *GStreamer element appsink not found* in the terminal | Harmless; ignore it |
| Emoji icons missing | Install an emoji font, e.g. `sudo apt install fonts-noto-color-emoji` |
