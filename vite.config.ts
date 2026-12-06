import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';
import {buildDesktopArchiveEntries, type DesktopPlatform} from './src/utils/desktopPackage';
import {createZipArchive, type ZipEntryInput} from './src/utils/zipArchive';

function collectDirEntries(dirPath: string, archivePrefix: string, ignoreRelDirs: string[] = []): ZipEntryInput[] {
  if (!fs.existsSync(dirPath)) return [];
  const entries: ZipEntryInput[] = [];
  const walk = (currentDir: string, relBase: string) => {
    const items = fs.readdirSync(currentDir, {withFileTypes: true});
    for (const item of items) {
      const nextRel = relBase ? `${relBase}/${item.name}` : item.name;
      if (ignoreRelDirs.some((ignored) => nextRel === ignored || nextRel.startsWith(`${ignored}/`))) {
        continue;
      }
      const fullPath = path.join(currentDir, item.name);
      if (item.isDirectory()) {
        walk(fullPath, nextRel);
      } else if (item.isFile()) {
        entries.push({
          path: archivePrefix ? `${archivePrefix}/${nextRel}` : nextRel,
          content: new Uint8Array(fs.readFileSync(fullPath)),
        });
      }
    }
  };
  walk(dirPath, '');
  return entries;
}

function buildElectronKitZip(rootDir: string): Promise<Uint8Array> {
  const prefix = 'Cadence-Electron-Desktop';
  const entries: ZipEntryInput[] = [];

  const includeFile = (relPath: string, targetPath: string = relPath, executable = false) => {
    const full = path.join(rootDir, relPath);
    if (fs.existsSync(full)) {
      entries.push({
        path: `${prefix}/${targetPath}`,
        content: new Uint8Array(fs.readFileSync(full)),
        executable,
      });
    }
  };

  includeFile('electron/main.cjs');
  includeFile('electron/preload.cjs');
  includeFile('electron-builder.json');
  includeFile('public/pwa-512x512.png');

  // Include built production bundle from dist/ (excluding downloads/ to prevent recursion)
  const distDir = path.join(rootDir, 'dist');
  entries.push(...collectDirEntries(distDir, `${prefix}/dist`, ['downloads']));

  const desktopPackageJson = JSON.stringify(
    {
      name: 'cadence-daily-tracker-desktop',
      version: '1.0.0',
      private: true,
      description: 'Standalone Electron desktop shell for Cadence Daily Tracker',
      main: 'electron/main.cjs',
      scripts: {
        start: 'electron .',
        package: 'electron-builder --config electron-builder.json',
      },
      devDependencies: {
        electron: '^35.0.0',
        'electron-builder': '^25.1.8',
      },
    },
    null,
    2
  );
  entries.push({path: `${prefix}/package.json`, content: desktopPackageJson});

  const winRun = [
    '@echo off',
    'cd /d "%~dp0"',
    'if not exist "node_modules\\electron" (',
    '  echo Installing desktop shell dependencies...',
    '  call npm install',
    ')',
    'call npm start',
    '',
  ].join('\r\n');
  entries.push({path: `${prefix}/Start-Cadence-Windows.bat`, content: winRun});

  const macRun = [
    '#!/bin/bash',
    'set -euo pipefail',
    'cd "$(dirname "$0")"',
    'if [ ! -d "node_modules/electron" ]; then',
    '  npm install',
    'fi',
    'npm start',
    '',
  ].join('\n');
  entries.push({path: `${prefix}/Start-Cadence-macOS.command`, content: macRun, executable: true});

  const linuxRun = [
    '#!/usr/bin/env bash',
    'set -euo pipefail',
    'cd "$(dirname "$0")"',
    'if [ ! -d "node_modules/electron" ]; then',
    '  npm install',
    'fi',
    'npm start',
    '',
  ].join('\n');
  entries.push({path: `${prefix}/Start-Cadence-Linux.sh`, content: linuxRun, executable: true});

  const readme = [
    'Cadence Daily Tracker - Offline Electron Desktop Bundle',
    '=======================================================',
    '',
    'Requirements: Node.js 18+ installed locally.',
    '',
    'Run Immediately:',
    '- Windows: Double-click Start-Cadence-Windows.bat (or run: npm install && npm start)',
    '- macOS: Double-click Start-Cadence-macOS.command (or run: npm install && npm start)',
    '- Linux: Run ./Start-Cadence-Linux.sh (or run: npm install && npm start)',
    '',
    'Build Native Installers (.exe / .dmg / .AppImage):',
    '  npm install && npm run package',
    '  Output installers will be created inside ./release/',
    '',
  ].join('\n');
  entries.push({path: `${prefix}/README.txt`, content: readme});

  return createZipArchive(entries);
}

function buildPlatformKitZip(rootDir: string, platform: DesktopPlatform, origin: string): Promise<Uint8Array> {
  const distDir = path.join(rootDir, 'dist');
  const distEntries = collectDirEntries(distDir, '', ['downloads']);
  return createZipArchive(buildDesktopArchiveEntries(platform, origin, distEntries));
}

export default defineConfig(() => {
  const hostedAppUrl =
    process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL'
      ? process.env.APP_URL
      : '';

  return {
    define: {
      'import.meta.env.VITE_HOSTED_APP_URL': JSON.stringify(hostedAppUrl),
    },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['icon.svg', 'apple-touch-icon.png', 'pwa-192x192.png', 'pwa-512x512.png'],
        manifest: {
          id: '/',
          name: 'Cadence Daily Tracker',
          short_name: 'Cadence',
          description:
            'Desktop and web workspace for daily tasks, goals and milestones, scheduled reminders, habit streaks, and journal reflections.',
          theme_color: '#4f46e5',
          background_color: '#f8fafc',
          display: 'standalone',
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          globPatterns: ['**/*.{js,css,html,ico,png,svg,jpg,woff,woff2}'],
          navigateFallbackDenylist: [/^\/downloads\//, /^\/api\//, /^\/__\//],
          runtimeCaching: [
            {
              urlPattern: /\/downloads\/.*\.zip$/i,
              handler: 'NetworkOnly',
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      // Packages self-contained Windows, macOS, Linux, and Electron desktop ZIP bundles
      // into dist/downloads/ during build and serves them cleanly during Vite dev.
      {
        name: 'cadence-electron-download-bundle',
        configureServer(server) {
          const originCache = new Map<string, Buffer>();
          const targets: Array<{route: string; fileName: string; platform?: DesktopPlatform}> = [
            {route: '/downloads/cadence-desktop-electron.zip', fileName: 'Cadence-Electron-Desktop.zip'},
            {route: '/downloads/cadence-desktop-windows.zip', fileName: 'Cadence-Desktop-Windows.zip', platform: 'windows'},
            {route: '/downloads/cadence-desktop-macos.zip', fileName: 'Cadence-Desktop-macOS.zip', platform: 'macos'},
            {route: '/downloads/cadence-desktop-linux.zip', fileName: 'Cadence-Desktop-Linux.zip', platform: 'linux'},
          ];

          const resolveRequestOrigin = (req: {headers: Record<string, string | string[] | undefined>}): string => {
            const proto = String(req.headers['x-forwarded-proto'] || 'http').split(',')[0].trim();
            const host = String(req.headers['x-forwarded-host'] || req.headers.host || 'localhost:3000').split(',')[0].trim();
            return `${proto}://${host}`;
          };

          const attachHandlers = (middlewares: typeof server.middlewares) => {
            for (const target of targets) {
              middlewares.use(target.route, async (req, res) => {
                try {
                  const reqOrigin = resolveRequestOrigin(req);
                  const distZipPath = path.resolve(__dirname, `dist${target.route}`);
                  let payload: Buffer;
                  if (target.platform) {
                    const cacheKey = `${target.platform}:${reqOrigin}`;
                    const cached = originCache.get(cacheKey);
                    if (cached) {
                      payload = cached;
                    } else if (fs.existsSync(distZipPath) && reqOrigin === hostedAppUrl) {
                      payload = fs.readFileSync(distZipPath);
                      originCache.set(cacheKey, payload);
                    } else {
                      payload = Buffer.from(await buildPlatformKitZip(__dirname, target.platform, reqOrigin));
                      originCache.set(cacheKey, payload);
                    }
                  } else if (fs.existsSync(distZipPath)) {
                    payload = fs.readFileSync(distZipPath);
                  } else {
                    payload = Buffer.from(await buildElectronKitZip(__dirname));
                  }
                  res.statusCode = 200;
                  res.setHeader('Content-Type', 'application/zip');
                  res.setHeader('Cache-Control', 'no-store');
                  res.setHeader('Content-Disposition', `attachment; filename="${target.fileName}"`);
                  res.setHeader('Content-Length', String(payload.length));
                  res.end(payload);
                } catch (err) {
                  res.statusCode = 500;
                  res.end(err instanceof Error ? err.message : 'Failed to package desktop archive');
                }
              });
            }
          };

          attachHandlers(server.middlewares);
        },
        configurePreviewServer(server) {
          const originCache = new Map<string, Buffer>();
          const targets: Array<{route: string; fileName: string; platform?: DesktopPlatform}> = [
            {route: '/downloads/cadence-desktop-electron.zip', fileName: 'Cadence-Electron-Desktop.zip'},
            {route: '/downloads/cadence-desktop-windows.zip', fileName: 'Cadence-Desktop-Windows.zip', platform: 'windows'},
            {route: '/downloads/cadence-desktop-macos.zip', fileName: 'Cadence-Desktop-macOS.zip', platform: 'macos'},
            {route: '/downloads/cadence-desktop-linux.zip', fileName: 'Cadence-Desktop-Linux.zip', platform: 'linux'},
          ];

          for (const target of targets) {
            server.middlewares.use(target.route, async (req, res) => {
              try {
                const proto = String(req.headers['x-forwarded-proto'] || 'http').split(',')[0].trim();
                const host = String(req.headers['x-forwarded-host'] || req.headers.host || 'localhost:3000').split(',')[0].trim();
                const reqOrigin = `${proto}://${host}`;
                const distZipPath = path.resolve(__dirname, `dist${target.route}`);
                let payload: Buffer;
                if (target.platform) {
                  const cacheKey = `${target.platform}:${reqOrigin}`;
                  const cached = originCache.get(cacheKey);
                  if (cached) {
                    payload = cached;
                  } else if (fs.existsSync(distZipPath) && reqOrigin === hostedAppUrl) {
                    payload = fs.readFileSync(distZipPath);
                    originCache.set(cacheKey, payload);
                  } else {
                    payload = Buffer.from(await buildPlatformKitZip(__dirname, target.platform, reqOrigin));
                    originCache.set(cacheKey, payload);
                  }
                } else if (fs.existsSync(distZipPath)) {
                  payload = fs.readFileSync(distZipPath);
                } else {
                  payload = Buffer.from(await buildElectronKitZip(__dirname));
                }
                res.statusCode = 200;
                res.setHeader('Content-Type', 'application/zip');
                res.setHeader('Cache-Control', 'no-store');
                res.setHeader('Content-Disposition', `attachment; filename="${target.fileName}"`);
                res.setHeader('Content-Length', String(payload.length));
                res.end(payload);
              } catch (err) {
                res.statusCode = 500;
                res.end(err instanceof Error ? err.message : 'Failed to package desktop archive');
              }
            });
          }
        },
        closeBundle: {
          sequential: true,
          order: 'post',
          async handler(error?: Error): Promise<void> {
            if (error) return;
            const distDir = path.resolve(__dirname, 'dist');
            if (!fs.existsSync(distDir)) return;
            const downloadsDir = path.join(distDir, 'downloads');
            fs.mkdirSync(downloadsDir, {recursive: true});
            const origin = process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL'
              ? process.env.APP_URL
              : 'http://localhost:3000';

            fs.writeFileSync(
              path.join(downloadsDir, 'cadence-desktop-electron.zip'),
              await buildElectronKitZip(__dirname)
            );
            for (const platform of ['windows', 'macos', 'linux'] as DesktopPlatform[]) {
              fs.writeFileSync(
                path.join(downloadsDir, `cadence-desktop-${platform}.zip`),
                await buildPlatformKitZip(__dirname, platform, origin)
              );
            }
          },
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
