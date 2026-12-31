# Building Killing the King as a Downloadable Game

This project includes a standalone desktop wrapper (`desktop/`) that packages **Killing the King** into offline downloadable apps for **Windows** (`.exe` / `.zip`), **macOS** (`.dmg` / `.zip`), and **Linux** (`.AppImage`).

## Option 1: Build Automatically in the Cloud (Easiest)

No special software needed on your computer.

1. Push this project to a **GitHub** repository.
2. Open the repository on GitHub and click the **Actions** tab.
3. Select **Build Downloadable Desktop Game** and click **Run workflow**.
4. When it finishes (a few minutes), open the completed run and download the **Artifacts**:
   - `Killing-the-King-Windows` (`.exe` portable app + `.zip`)
   - `Killing-the-King-macOS` (`.dmg` + `.zip`)
   - `Killing-the-King-Linux` (`.AppImage`)

## Option 2: Build on Your Computer

Requirements: Node.js 20 or newer.

1. Install root dependencies once:
   ```bash
   npm install
   ```
2. Run the desktop build script for your platform:
   ```bash
   # Build for your current OS
   npm run build:desktop

   # Or pick a specific target
   npm run build:desktop -- win
   npm run build:desktop -- mac
   npm run build:desktop -- linux
   ```
3. Your ready-to-share downloadable files will appear in `desktop/release/`.

## Uploading to itch.io as a Downloadable Game

1. Create or edit your game on itch.io.
2. Set **Kind of project** to **Downloadable**.
3. Upload the files from `desktop/release/` (or GitHub Actions artifacts).
4. Check the platform box for each file (**Windows**, **macOS**, or **Linux**).
   - For `.exe` and `.AppImage` files, check **Executable**.
   - Keep **This file will be played in the browser** unchecked (unless you also want to offer a browser demo alongside the download).
5. Note for Windows/macOS players: because these builds are unsigned by default, Windows SmartScreen or macOS Gatekeeper may show an "Unknown publisher" warning on first launch until you add a code-signing certificate.
