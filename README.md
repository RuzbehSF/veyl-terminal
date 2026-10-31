# Veyl Terminal

**Your terminal. Your rules.**

**Veyl Terminal** (`Veyl.exe`) is a modern, fast, local-first desktop terminal emulator for Windows 10/11 built with Electron, React, TypeScript, Tailwind CSS, `@xterm/xterm`, and Windows ConPTY (`node-pty`).

> **Design Philosophy:** *Beautiful by default. Powerful when needed. Invisible when working.*

---

## 1. Implemented Features

- **Real Windows ConPTY Terminal Engine**:
  - Hosts genuine interactive Windows shells via `node-pty` and Windows ConPTY (`src/main/terminal/PtySession.ts`, `src/main/terminal/PtyManager.ts`).
  - Automatic detection of **PowerShell 7 (`pwsh.exe`)**, **Windows PowerShell (`powershell.exe`)**, **Command Prompt (`cmd.exe`)**, **WSL (`wsl.exe`)** (when a launchable distro is installed), **Git Bash**, and user-configured custom shell profiles (`src/main/terminal/ShellProfiles.ts`).
  - Direct IPC streaming from PTY to `xterm.js` with micro-batched flow control and WebGL hardware acceleration (`@xterm/addon-webgl` with automatic canvas fallback) — zero React state buffering for terminal output.
- **Multi-Tab & Recursive Split-Pane Architecture**:
  - Create, close, duplicate, inline-rename (double-click or context menu), and drag-reorder tabs (`src/renderer/src/features/tabs/TabBar.tsx`).
  - Recursive vertical and horizontal split panes (`src/renderer/src/features/splits/SplitContainer.tsx`, `src/renderer/src/utils/splitTree.ts`) where every pane runs its own independent PTY process and `xterm.js` instance.
  - Inactive tabs remain alive in the background without killing running processes.
- **5 Built-in Themes & Personalization**:
  - **Veyl Dark** (Default graphite `#090B10` & soft violet `#8B7CF6`), **Midnight**, **Aurora**, **Tokyo**, and **Minimal Light** (`src/shared/themes/themes.ts`).
  - Live customization of accent colors, bundled `JetBrains Mono Variable` and `Inter Variable` fonts, font size (`10px–32px`), line height, font weight, cursor style (`block`, `bar`, `underline`), cursor blink, padding, scrollback, UI density, and status bar visibility.
- **Productivity Suite**:
  - **Command Palette (`Ctrl+Shift+P`)**: Fuzzy-searchable Raycast/VS Code style launcher with recent command memory (`src/renderer/src/features/command-palette/CommandPalette.tsx`).
  - **Terminal Search (`Ctrl+Shift+F`)**: Inline floating search bar with case-sensitivity and regex toggles (`@xterm/addon-search`).
  - **Saved Snippets (`Ctrl+Shift+S`)**: Create, edit, tag, search, copy, and safely insert commands into the active terminal for review without auto-execution (`src/renderer/src/features/snippets/SnippetsModal.tsx`).
  - **Developer Context Status Bar**: Displays live shell status, current working directory, Git branch and dirty indicator (`src/main/services/GitContextService.ts`), and terminal geometry (`cols × rows`).
  - **Focus Mode (`Ctrl+Shift+M`)** & **Session Layout Restoration**: Optionally restores previous tab and split-pane layout structure on startup.
- **Optional Local-First AI Assistant (`Ctrl+Shift+I`)**:
  - Disabled by default; Veyl works 100% offline without any AI account or API key.
  - Supports OpenAI-compatible, Google Gemini, and Anthropic APIs (`src/main/services/AiService.ts`).
  - Encrypts API keys via Windows DPAPI (`electron.safeStorage`) in `veyl-ai-secret.bin` — never stored in plain-text JSON settings.
  - Never auto-executes commands; provides explicit **Insert Command** and **Copy** actions.
- **Security Architecture**:
  - `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, strict Content Security Policy, IPC sender frame verification (`src/main/security/validator.ts`), and runtime Zod v4 schema validation on all IPC channels (`src/shared/schemas/settings.schema.ts`).

---

## SSH Servers

Open **Settings → SSH Servers** or choose **Manage SSH Servers** from the new-tab profile menu. Add a name, host, optional username, port, optional private-key path, color, and icon, then choose **Connect** or launch the saved server from the profile menu or command palette. Veyl uses the Windows OpenSSH client (`ssh.exe`); passwords, key passphrases, and host-key prompts are handled in the terminal by OpenSSH. Veyl stores only the connection details and key path, not the password or private-key contents. SSH tabs in a restored layout start a fresh connection on startup. Editing or deleting a saved server does not terminate an existing connection.

---

## 2. Quick Start & Development Commands

```powershell
# Start Veyl Terminal in development mode
npm run dev

# Run TypeScript strict type checking (Main, Preload, Renderer)
npm run typecheck

# Run ESLint (zero warnings policy)
npm run lint

# Run unit, component, and real Windows ConPTY integration tests
npm run test

# Run Playwright Electron E2E test suite
npm run test:e2e

# Build production bundles (out/main, out/preload, out/renderer)
npm run build

# Package Windows executable (Veyl.exe) and NSIS installer (Veyl-Setup-1.0.0.exe)
npm run dist:win

# Verify / prepare native node-pty ConPTY prebuilds
npm run rebuild
```

---

## 3. Keyboard Shortcuts Reference

| Shortcut | Action |
|---|---|
| `Ctrl+Shift+T` | New Tab |
| `Ctrl+Shift+W` | Close Active Tab |
| `Ctrl+Tab` | Next Tab |
| `Ctrl+Shift+Tab` | Previous Tab |
| `Ctrl+Shift+D` | Split Pane Vertically (Left / Right) |
| `Ctrl+Shift+E` | Split Pane Horizontally (Top / Bottom) |
| `Ctrl+Shift+X` | Close Active Split Pane |
| `Ctrl+Shift+P` | Open Command Palette |
| `Ctrl+Shift+F` | Find in Terminal |
| `Ctrl+,` | Open Settings |
| `Ctrl+Plus` (`Ctrl+=`) | Increase Font Size |
| `Ctrl+Minus` (`Ctrl+-`) | Decrease Font Size |
| `Ctrl+0` | Reset Font Size (14px) |
| `Ctrl+Shift+M` | Toggle Focus Mode |
| `Ctrl+Shift+S` | Open Saved Snippets |
| `Ctrl+Shift+I` | Toggle Optional AI Assistant |
| `Ctrl+Shift+K` | Clear Terminal Display |
| `F11` | Toggle Fullscreen |

All shortcuts can be customized in **Settings → Keyboard** with automatic conflict detection.

---

## 4. Customization & Packaging Guide

- **Settings Storage**: Persisted atomically in `%APPDATA%\Veyl\veyl-settings.v1.json` (with automatic corrupt-file backup and schema migration in `src/main/settings/SettingsStore.ts`).
- **Adding a Theme**: Add a new `ThemeDefinition` entry in `src/shared/themes/themes.ts` and register its ID in `ThemeId` (`src/shared/types/index.ts`).
- **Changing the Logo / Icons**: Edit `resources/icons/icon.svg` and run `npm run icons` to regenerate all PNG sizes (`16px`–`256px`) and `resources/icons/icon.ico`.
- **Adding Shell Profiles**: Open **Settings → Profiles → Add Profile** in the UI, or add a built-in detector in `src/main/terminal/ShellProfiles.ts`.
- **Windows Installer (`npm run dist:win`)**: Uses `electron-builder.yml` to unpack `node-pty` ConPTY binaries (`asarUnpack`) and produce both the portable/unpacked `release/win-unpacked/Veyl.exe` and the per-user NSIS installer `release/Veyl-Setup-1.0.0.exe` (unsigned build for local/personal distribution).
