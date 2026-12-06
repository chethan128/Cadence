import { createZipArchive, isValidZipBytes, type ZipEntryInput } from './zipArchive';

export type DesktopPlatform = 'windows' | 'macos' | 'linux';

export interface DesktopPlatformMeta {
  id: DesktopPlatform;
  label: string;
  fileName: string;
  downloadPath: string;
  summary: string;
  instructions: string[];
}

export const DESKTOP_PLATFORMS: Record<DesktopPlatform, DesktopPlatformMeta> = {
  windows: {
    id: 'windows',
    label: 'Windows',
    fileName: 'Cadence-Desktop-Windows.zip',
    downloadPath: '/downloads/cadence-desktop-windows.zip',
    summary: 'Self-contained offline Windows desktop app + Edge/Chrome standalone window & Desktop shortcut installer',
    instructions: [
      'Extract Cadence-Desktop-Windows.zip to any folder (for example Desktop or Documents).',
      'Double-click "Cadence Daily Tracker.bat" to run offline in a dedicated desktop app window (no Node.js required).',
      'Optional: Right-click "Install Desktop Shortcut.ps1" and choose Run with PowerShell to add a Desktop shortcut.',
    ],
  },
  macos: {
    id: 'macos',
    label: 'macOS',
    fileName: 'Cadence-Desktop-macOS.zip',
    downloadPath: '/downloads/cadence-desktop-macos.zip',
    summary: 'Self-contained Cadence Daily Tracker.app bundle with offline app assets included',
    instructions: [
      'Double-click Cadence-Desktop-macOS.zip in Finder to extract it.',
      'Drag "Cadence Daily Tracker.app" to Applications (Control-click → Open on first launch), or run "Launch Cadence.command".',
    ],
  },
  linux: {
    id: 'linux',
    label: 'Linux',
    fileName: 'Cadence-Desktop-Linux.zip',
    downloadPath: '/downloads/cadence-desktop-linux.zip',
    summary: 'Self-contained Linux offline desktop app + XDG .desktop application menu installer',
    instructions: [
      'Extract Cadence-Desktop-Linux.zip.',
      'Run "./launch-cadence.sh" directly, or run "./install-linux-app.sh" to add Cadence to your Applications menu.',
    ],
  },
};

export function detectDesktopPlatform(userAgent: string = ''): DesktopPlatform {
  const ua = userAgent.toLowerCase();
  if (ua.includes('mac os') || ua.includes('macintosh')) {
    return 'macos';
  }
  if (ua.includes('linux') && !ua.includes('android')) {
    return 'linux';
  }
  return 'windows';
}

export function sanitizeAppOrigin(rawOrigin: string): string {
  const parsed = new URL(rawOrigin.trim());
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Desktop launcher origin must use http or https.');
  }
  return parsed.origin;
}

export function buildDesktopArchiveEntries(
  platform: DesktopPlatform,
  rawOrigin: string,
  bundledDistEntries: ZipEntryInput[] = []
): ZipEntryInput[] {
  const origin = sanitizeAppOrigin(rawOrigin);

  if (platform === 'windows') {
    const batScript = [
      '@echo off',
      'setlocal',
      'set "ROOT=%~dp0"',
      `set "APP_URL=${origin}"`,
      '',
      'if exist "%ROOT%app\\index.html" (',
      '  powershell -NoProfile -ExecutionPolicy Bypass -File "%ROOT%serve-and-launch.ps1"',
      '  exit /b %ERRORLEVEL%',
      ')',
      '',
      'for %%B in (',
      '  "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe"',
      '  "%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe"',
      '  "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe"',
      '  "%ProgramFiles(x86)%\\Google\\Chrome\\Application\\chrome.exe"',
      '  "%LocalAppData%\\Google\\Chrome\\Application\\chrome.exe"',
      '  "%ProgramFiles%\\BraveSoftware\\Brave-Browser\\Application\\brave.exe"',
      ') do (',
      '  if exist %%B (',
      '    start "" %%B --app="%APP_URL%" --new-window',
      '    exit /b 0',
      '  )',
      ')',
      '',
      'start "" "%APP_URL%"',
      'exit /b 0',
      '',
    ].join('\r\n');

    const serveAndLaunchPs1 = [
      '$ErrorActionPreference = "Stop"',
      '$root = Split-Path -Parent $MyInvocation.MyCommand.Path',
      '$appDir = Join-Path $root "app"',
      `$fallbackUrl = "${origin}"`,
      '',
      '$candidates = @(',
      '  "$env:ProgramFiles(x86)\\Microsoft\\Edge\\Application\\msedge.exe",',
      '  "$env:ProgramFiles\\Microsoft\\Edge\\Application\\msedge.exe",',
      '  "$env:ProgramFiles\\Google\\Chrome\\Application\\chrome.exe",',
      '  "$env:ProgramFiles(x86)\\Google\\Chrome\\Application\\chrome.exe",',
      '  "$env:LocalAppData\\Google\\Chrome\\Application\\chrome.exe",',
      '  "$env:ProgramFiles\\BraveSoftware\\Brave-Browser\\Application\\brave.exe"',
      ')',
      '$browser = $candidates | Where-Object { Test-Path $_ } | Select-Object -First 1',
      '',
      '$hostedOnline = $false',
      'if ($fallbackUrl.StartsWith("https://")) {',
      '  try {',
      '    $req = [System.Net.WebRequest]::Create($fallbackUrl)',
      '    $req.Method = "HEAD"',
      '    $req.Timeout = 2500',
      '    $resp = $req.GetResponse()',
      '    $resp.Close()',
      '    $hostedOnline = $true',
      '  } catch {',
      '    $hostedOnline = $false',
      '  }',
      '}',
      '',
      'if ($hostedOnline -or -not (Test-Path (Join-Path $appDir "index.html"))) {',
      '  if ($browser) { Start-Process $browser "--app=$fallbackUrl --new-window" } else { Start-Process $fallbackUrl }',
      '  exit 0',
      '}',
      '',
      '$tcp = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, 0)',
      '$tcp.Start()',
      '$port = $tcp.LocalEndpoint.Port',
      '$tcp.Stop()',
      '',
      '$prefix = "http://localhost:$port/"',
      '$listener = New-Object System.Net.HttpListener',
      '$listener.Prefixes.Add($prefix)',
      '$listener.Start()',
      '',
      '$launchUrl = "http://localhost:$port/?autostart=1"',
      'if ($browser) {',
      '  $proc = Start-Process $browser "--app=$launchUrl --new-window" -PassThru',
      '} else {',
      '  Start-Process $launchUrl',
      '  $proc = $null',
      '}',
      '',
      '$mime = @{',
      '  ".html" = "text/html; charset=utf-8"; ".js" = "application/javascript; charset=utf-8";',
      '  ".mjs" = "application/javascript; charset=utf-8"; ".css" = "text/css; charset=utf-8";',
      '  ".json" = "application/json; charset=utf-8"; ".webmanifest" = "application/manifest+json; charset=utf-8";',
      '  ".svg" = "image/svg+xml"; ".png" = "image/png"; ".jpg" = "image/jpeg"; ".jpeg" = "image/jpeg";',
      '  ".ico" = "image/x-icon"; ".woff" = "font/woff"; ".woff2" = "font/woff2"',
      '}',
      '',
      'try {',
      '  while ($listener.IsListening) {',
      '    if ($proc -and $proc.HasExited) { break }',
      '    $ctxTask = $listener.GetContextAsync()',
      '    while (-not $ctxTask.AsyncWaitHandle.WaitOne(500)) {',
      '      if ($proc -and $proc.HasExited) { break }',
      '    }',
      '    if ($proc -and $proc.HasExited) { break }',
      '    $ctx = $ctxTask.Result',
      '    $rel = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath.TrimStart("/"))',
      '    if ([string]::IsNullOrEmpty($rel)) { $rel = "index.html" }',
      '    $full = [System.IO.Path]::GetFullPath((Join-Path $appDir $rel))',
      '    $appFull = [System.IO.Path]::GetFullPath($appDir)',
      '    if (-not $full.StartsWith($appFull)) { $ctx.Response.StatusCode = 403; $ctx.Response.Close(); continue }',
      '    if (-not (Test-Path $full -PathType Leaf)) { $full = Join-Path $appFull "index.html" }',
      '    $ext = [System.IO.Path]::GetExtension($full).ToLowerInvariant()',
      '    $ctx.Response.ContentType = if ($mime.ContainsKey($ext)) { $mime[$ext] } else { "application/octet-stream" }',
      '    $bytes = [System.IO.File]::ReadAllBytes($full)',
      '    $ctx.Response.ContentLength64 = $bytes.Length',
      '    $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)',
      '    $ctx.Response.Close()',
      '  }',
      '} finally {',
      '  $listener.Stop()',
      '}',
      '',
    ].join('\r\n');

    const ps1Shortcut = [
      '$root = Split-Path -Parent $MyInvocation.MyCommand.Path',
      '$batPath = Join-Path $root "Cadence Daily Tracker.bat"',
      '$desktop = [Environment]::GetFolderPath("Desktop")',
      '$shortcutPath = Join-Path $desktop "Cadence Daily Tracker.lnk"',
      '$shell = New-Object -ComObject WScript.Shell',
      '$shortcut = $shell.CreateShortcut($shortcutPath)',
      '$shortcut.TargetPath = $batPath',
      '$shortcut.WorkingDirectory = $root',
      '$shortcut.WindowStyle = 7',
      '$shortcut.Description = "Cadence Daily Tracker Desktop App"',
      '$shortcut.Save()',
      'Write-Host "Created Desktop shortcut at $shortcutPath"',
      '',
    ].join('\r\n');

    const readme = [
      'Cadence Daily Tracker - Windows Desktop Package',
      '===============================================',
      '',
      'Quick Start (Zero Setup):',
      '1. Extract ALL files from this ZIP archive into a folder.',
      '2. Double-click "Cadence Daily Tracker.bat" to open Cadence in a standalone desktop app window.',
      '3. Optional: Right-click "Install Desktop Shortcut.ps1" -> "Run with PowerShell" to place an icon on your Desktop.',
      '',
      'Works offline using the bundled app/ directory or connects to your cloud account when online.',
      '',
    ].join('\r\n');

    const entries: ZipEntryInput[] = [
      { path: 'Cadence-Windows/Cadence Daily Tracker.bat', content: batScript },
      { path: 'Cadence-Windows/serve-and-launch.ps1', content: serveAndLaunchPs1 },
      { path: 'Cadence-Windows/Install Desktop Shortcut.ps1', content: ps1Shortcut },
      { path: 'Cadence-Windows/README.txt', content: readme },
    ];
    for (const entry of bundledDistEntries) {
      entries.push({ ...entry, path: `Cadence-Windows/app/${entry.path}` });
    }
    return entries;
  }

  if (platform === 'macos') {
    const infoPlist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleDevelopmentRegion</key>
  <string>en</string>
  <key>CFBundleExecutable</key>
  <string>Cadence</string>
  <key>CFBundleIdentifier</key>
  <string>com.cadence.dailytracker.desktop</string>
  <key>CFBundleInfoDictionaryVersion</key>
  <string>6.0</string>
  <key>CFBundleName</key>
  <string>Cadence Daily Tracker</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>CFBundleShortVersionString</key>
  <string>1.0.0</string>
  <key>CFBundleVersion</key>
  <string>1</string>
  <key>LSMinimumSystemVersion</key>
  <string>11.0</string>
  <key>NSHighResolutionCapable</key>
  <true/>
</dict>
</plist>
`;

    const macAppLauncher = `#!/bin/bash
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
APP_RES="$(cd "$SCRIPT_DIR/../Resources" 2>/dev/null && pwd || true)"
LOCAL_APP=""
if [ -n "$APP_RES" ] && [ -f "$APP_RES/app/index.html" ]; then
  LOCAL_APP="$APP_RES/app"
elif [ -f "$SCRIPT_DIR/Cadence Daily Tracker.app/Contents/Resources/app/index.html" ]; then
  LOCAL_APP="$SCRIPT_DIR/Cadence Daily Tracker.app/Contents/Resources/app"
fi

TARGET_URL="${origin}"
SERVER_PID=""
cleanup() {
  if [ -n "$SERVER_PID" ]; then
    kill "$SERVER_PID" >/dev/null 2>&1 || true
  fi
}
trap cleanup EXIT

HOSTED_ONLINE=0
if [[ "$TARGET_URL" == https://* ]] && command -v curl >/dev/null 2>&1; then
  if curl -fsSIL --max-time 2 "$TARGET_URL" >/dev/null 2>&1; then
    HOSTED_ONLINE=1
  fi
fi

if [ "$HOSTED_ONLINE" -eq 0 ] && [ -n "$LOCAL_APP" ] && command -v python3 >/dev/null 2>&1; then
  PORT=$(python3 -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1]); s.close()')
  python3 -m http.server "$PORT" --bind 127.0.0.1 --directory "$LOCAL_APP" >/dev/null 2>&1 &
  SERVER_PID=$!
  sleep 0.5
  TARGET_URL="http://localhost:$PORT/?autostart=1"
fi

for BIN in \\
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \\
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge" \\
  "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser" \\
  "/Applications/Arc.app/Contents/MacOS/Arc"; do
  if [ -x "$BIN" ]; then
    "$BIN" --app="$TARGET_URL" --new-window >/dev/null 2>&1 || true
    exit 0
  fi
done

open "$TARGET_URL"
if [ -n "$SERVER_PID" ]; then
  wait "$SERVER_PID"
fi
`;

    const readme = [
      'Cadence Daily Tracker - macOS Desktop Package',
      '=============================================',
      '',
      'Quick Start:',
      '1. Extract this ZIP archive in Finder.',
      '2. Move "Cadence Daily Tracker.app" to your Applications folder.',
      '3. Control-click (right-click) "Cadence Daily Tracker.app" -> Open on first run,',
      '   or double-click "Launch Cadence.command".',
      '',
      'Includes offline bundled app assets inside Contents/Resources/app/.',
      '',
    ].join('\n');

    const entries: ZipEntryInput[] = [
      {
        path: 'Cadence-macOS/Cadence Daily Tracker.app/Contents/Info.plist',
        content: infoPlist,
      },
      {
        path: 'Cadence-macOS/Cadence Daily Tracker.app/Contents/MacOS/Cadence',
        content: macAppLauncher,
        executable: true,
      },
      {
        path: 'Cadence-macOS/Launch Cadence.command',
        content: macAppLauncher,
        executable: true,
      },
      {
        path: 'Cadence-macOS/README.txt',
        content: readme,
      },
    ];
    for (const entry of bundledDistEntries) {
      entries.push({
        ...entry,
        path: `Cadence-macOS/Cadence Daily Tracker.app/Contents/Resources/app/${entry.path}`,
      });
    }
    return entries;
  }

  // Linux
  const linuxLaunch = `#!/usr/bin/env bash
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
TARGET_URL="${origin}"
SERVER_PID=""

cleanup() {
  if [ -n "$SERVER_PID" ]; then
    kill "$SERVER_PID" >/dev/null 2>&1 || true
  fi
}
trap cleanup EXIT

HOSTED_ONLINE=0
if [[ "$TARGET_URL" == https://* ]] && command -v curl >/dev/null 2>&1; then
  if curl -fsSIL --max-time 2 "$TARGET_URL" >/dev/null 2>&1; then
    HOSTED_ONLINE=1
  fi
fi

if [ "$HOSTED_ONLINE" -eq 0 ] && [ -f "$SCRIPT_DIR/app/index.html" ] && command -v python3 >/dev/null 2>&1; then
  PORT=$(python3 -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1]); s.close()')
  python3 -m http.server "$PORT" --bind 127.0.0.1 --directory "$SCRIPT_DIR/app" >/dev/null 2>&1 &
  SERVER_PID=$!
  sleep 0.4
  TARGET_URL="http://localhost:$PORT/?autostart=1"
fi

for CMD in google-chrome chromium chromium-browser microsoft-edge brave-browser; do
  if command -v "$CMD" >/dev/null 2>&1; then
    "$CMD" --app="$TARGET_URL" --new-window >/dev/null 2>&1 || true
    exit 0
  fi
done

xdg-open "$TARGET_URL"
if [ -n "$SERVER_PID" ]; then
  wait "$SERVER_PID"
fi
`;

  const desktopEntry = `[Desktop Entry]
Version=1.0
Type=Application
Name=Cadence Daily Tracker
Comment=Tasks, Goals, Habits, Reminders & Journal
Exec=bash -lc 'for c in google-chrome chromium chromium-browser microsoft-edge brave-browser; do command -v "$c" >/dev/null 2>&1 && exec "$c" --app="${origin}" --new-window; done; exec xdg-open "${origin}"'
Terminal=false
Categories=Office;ProjectManagement;Utility;
StartupNotify=true
`;

  const installLinux = `#!/usr/bin/env bash
set -euo pipefail
APP_DIR="$HOME/.local/share/applications"
mkdir -p "$APP_DIR"
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cat > "$APP_DIR/cadence-daily-tracker.desktop" <<EOF
[Desktop Entry]
Version=1.0
Type=Application
Name=Cadence Daily Tracker
Comment=Tasks, Goals, Habits, Reminders & Journal
Exec="$SCRIPT_DIR/launch-cadence.sh"
Terminal=false
Categories=Office;ProjectManagement;Utility;
StartupNotify=true
EOF
chmod +x "$APP_DIR/cadence-daily-tracker.desktop"
if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database "$APP_DIR" || true
fi
echo "Installed Cadence Daily Tracker launcher to $APP_DIR/cadence-daily-tracker.desktop"
`;

  const linuxReadme = [
    'Cadence Daily Tracker - Linux Desktop Package',
    '=============================================',
    '',
    'Quick Start:',
    '1. Extract all files from this archive.',
    '2. Run "./launch-cadence.sh" to launch Cadence offline in a standalone window.',
    '3. Run "./install-linux-app.sh" to add Cadence to your system Applications menu.',
    '',
  ].join('\n');

  const entries: ZipEntryInput[] = [
    { path: 'Cadence-Linux/launch-cadence.sh', content: linuxLaunch, executable: true },
    { path: 'Cadence-Linux/cadence-daily-tracker.desktop', content: desktopEntry, executable: true },
    { path: 'Cadence-Linux/install-linux-app.sh', content: installLinux, executable: true },
    { path: 'Cadence-Linux/README.txt', content: linuxReadme },
  ];
  for (const entry of bundledDistEntries) {
    entries.push({ ...entry, path: `Cadence-Linux/app/${entry.path}` });
  }
  return entries;
}

export async function buildDesktopArchiveBlob(
  platform: DesktopPlatform,
  rawOrigin: string
): Promise<{ fileName: string; blob: Blob; byteSize: number }> {
  const entries = buildDesktopArchiveEntries(platform, rawOrigin);
  const bytes = await createZipArchive(entries);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return {
    fileName: DESKTOP_PLATFORMS[platform].fileName,
    blob: new Blob([copy], { type: 'application/zip' }),
    byteSize: copy.byteLength,
  };
}

function saveBlobToDisk(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/**
 * Fetches the pre-built ZIP from the server and validates that it is a real,
 * parseable PKZIP archive (never saving HTML fallback responses as .zip).
 * Falls back to generating a verified client-side JSZip archive if needed.
 */
export async function downloadVerifiedDesktopZip(options: {
  downloadPath: string;
  fileName: string;
  origin: string;
  fallbackPlatform?: DesktopPlatform;
}): Promise<{ fileName: string; byteSize: number; source: 'bundle' | 'client' }> {
  const { downloadPath, fileName, origin, fallbackPlatform } = options;

  try {
    const response = await fetch(`${downloadPath}?t=${Date.now()}`, {
      cache: 'no-store',
    });
    if (response.ok) {
      const buffer = await response.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      if (await isValidZipBytes(bytes)) {
        const verifiedBlob = new Blob([bytes], { type: 'application/zip' });
        saveBlobToDisk(verifiedBlob, fileName);
        return { fileName, byteSize: bytes.byteLength, source: 'bundle' };
      }
    }
  } catch {
    // Fall through to client-side JSZip generation when platform is provided
  }

  if (fallbackPlatform) {
    const { blob, byteSize } = await buildDesktopArchiveBlob(fallbackPlatform, origin);
    saveBlobToDisk(blob, fileName);
    return { fileName, byteSize, source: 'client' };
  }

  throw new Error('Could not verify the Electron ZIP bundle from the server. Please reload and try again.');
}
