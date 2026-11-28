# Installing on Linux

Pick the package for your distribution from the **Releases** page.

### Debian, Ubuntu, Linux Mint, Pop!_OS, elementary, Zorin
```bash
sudo apt install ./sports-caster_x.y.z_amd64.deb
```
(Using `apt` rather than `dpkg -i` pulls in dependencies such as `libwebkit2gtk-4.1-0` automatically.)

### Fedora, RHEL, CentOS Stream, openSUSE
```bash
sudo dnf install ./sports-caster-x.y.z-1.x86_64.rpm     # Fedora / RHEL
sudo zypper install ./sports-caster-x.y.z-1.x86_64.rpm  # openSUSE
```

### Any distribution: AppImage
```bash
chmod +x sports-caster_x.y.z_amd64.AppImage
./sports-caster_x.y.z_amd64.AppImage
```
If you see *"AppImages require FUSE to run"*: install `libfuse2` (Ubuntu 24.04: `sudo apt install libfuse2t64`) or run `./sports-caster_*.AppImage --appimage-extract-and-run`.

### Arch / Manjaro
Use the AppImage, or build from source (see [[Building from source|Building-from-Source]]).

**Troubleshooting:**
- Blank window on NVIDIA/Wayland: start with `WEBKIT_DISABLE_DMABUF_RENDERER=1 sports-caster`.
- Missing emoji icons: install an emoji font (`fonts-noto-color-emoji`).
