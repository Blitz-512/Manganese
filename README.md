# Manganese 1.0.0

**Manganese** is a privacy-oriented Chromium browser shell for OSIRIS Linux and Fedora. It uses Electron to embed Chromium and ships a custom interface, a starter tracker denylist, and deny-by-default website permissions.

The supplied Manganese logo is used unchanged for the app icon, window icon, browser branding, favicon, Flatpak icon, and desktop metadata.

> **Security status:** 1.0.0 is the first packaged project release, not a claim of Vanadium-equivalent hardening. Manganese is an Electron application, not an independently maintained Chromium fork. Its tracker list is limited and it has not had an independent security audit. Do not market it as anonymous, fingerprint-resistant, or fully hardened.

## Features

- Chromium rendering through Electron.
- DuckDuckGo home page and default search.
- Multiple tabs, back/forward, reload, home, address and search.
- Small host-based tracker/ad request denylist.
- Website permission requests denied by default.
- Download save dialog.
- Clear site storage and cache.
- Linux RPM and AppImage build targets.
- Flatpak packaging manifest for Fedora Atomic-style desktops.
- GitHub Actions CI/release workflows for x86_64 and ARM64.

## Requirements

- Fedora Workstation or Fedora Atomic desktop.
- Node.js 22 LTS or newer, npm, and Git.
- For Flatpak packaging: `flatpak`, `flatpak-builder`, and the Freedesktop 24.08 runtime/SDK.
- For local development, the host must provide Electron's required graphics and desktop libraries.

## Run from source

```bash
npm install --no-audit --no-fund
npm start
```

Run syntax checks:

```bash
npm run check
```

## Build RPM and AppImage

Build on the target architecture for best reliability:

```bash
npm install --no-audit --no-fund
npm run dist:rpm
npm run dist:appimage
```

For explicit architecture builds:

```bash
npm run dist:rpm:x64
npm run dist:rpm:arm64
npm run dist:appimage:x64
npm run dist:appimage:arm64
```

Artifacts are written to `dist/`.

## Build Flatpak

The Flatpak manifest packages the Electron-builder `linux-unpacked` output. Build the directory first:

```bash
npm install --no-audit --no-fund
npm run dist:dir
flatpak-builder --force-clean --user build-flatpak packaging/flatpak/org.osirislinux.Manganese.yml
```

Install locally:

```bash
flatpak-builder --user --install --force-clean build-flatpak packaging/flatpak/org.osirislinux.Manganese.yml
flatpak run org.osirislinux.Manganese
```

The manifest targets x86_64 and aarch64 and uses the Freedesktop 24.08 runtime. On Fedora Atomic, Flatpak is the recommended installation route; it avoids layering a browser RPM into the base image.

## GitHub: first push

1. Create an empty public repository named `manganese` on GitHub. Do not initialize it with a README, license, or `.gitignore`.
2. Extract this archive.
3. Open a terminal in the extracted `manganese/` directory.
4. Replace `YOUR-USERNAME` below with your GitHub username or organization.

```bash
git init
git add .
git commit -m "Manganese 1.0.0"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/manganese.git
git push -u origin main
```

GitHub Actions runs the syntax check and builds release artifacts on pushes and version tags. Check the **Actions** tab for build status. Tag a release after the workflow is green:

```bash
git tag -a v1.0.0 -m "Manganese 1.0.0"
git push origin v1.0.0
```

The release workflow attaches generated RPM/AppImage artifacts. Flatpak bundles can be generated from the manifest locally or in a later workflow extension.

## Privacy and security limitations

- The bundled denylist in `src/filters/trackers.json` is a small starter list, not a maintained EasyList/EasyPrivacy replacement.
- Hostname blocking does not provide full cosmetic filtering or comprehensive first-party/third-party classification.
- Electron's Chromium command-line defaults and cookie behavior must be independently verified; do not assume every third-party cookie is blocked solely from this prototype's configuration.
- Permission requests are denied by default, which can break websites that require camera, microphone, location, notifications, or other APIs.
- No anti-fingerprinting protections, private-browsing profile, password manager, sync, extension management, bookmark/history UI, or built-in update service is included.
- Electron and Chromium security updates must be tracked and shipped promptly.
- Before a security-sensitive public release, conduct an IPC, navigation, sandbox, permission, storage, dependency, and network-filter audit; add automated tests and a documented threat model.

## Project structure

```text
manganese/
├── .github/workflows/       # CI and tagged release builds
├── build/icon.png           # Canonical app icon
├── packaging/
│   ├── flatpak/             # Flatpak manifest and launcher
│   └── icons/               # Desktop icon
├── src/
│   ├── assets/              # Exact supplied logo
│   ├── filters/             # Starter request denylist
│   ├── ui/                  # Browser chrome and new-tab UI
│   ├── main.js              # Electron main process
│   └── preload.js           # Narrow IPC bridge
├── package.json
└── README.md
```

## License

GPL-3.0-or-later. Electron and Chromium components remain subject to their respective licenses and notices.
