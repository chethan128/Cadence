import test from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import { createZipArchive, isValidZipBytes } from './zipArchive';
import {
  buildDesktopArchiveEntries,
  detectDesktopPlatform,
  sanitizeAppOrigin,
} from './desktopPackage';

test('detectDesktopPlatform maps Windows, macOS, and Linux user agents accurately', () => {
  assert.equal(
    detectDesktopPlatform('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0.0.0'),
    'windows'
  );
  assert.equal(
    detectDesktopPlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) Safari/605.1.15'),
    'macos'
  );
  assert.equal(
    detectDesktopPlatform('Mozilla/5.0 (X11; Linux x86_64) Chrome/130.0.0.0'),
    'linux'
  );
});

test('sanitizeAppOrigin rejects non-http protocols and strips path suffixes', () => {
  assert.equal(
    sanitizeAppOrigin('https://cadence.example.com/tasks?foo=1'),
    'https://cadence.example.com'
  );
  assert.throws(() => sanitizeAppOrigin('javascript:alert(1)'));
});

test('createZipArchive generates valid DEFLATE PKZIP archive readable by JSZip', async () => {
  const zipBytes = await createZipArchive([
    { path: 'dir/run.sh', content: '#!/bin/sh\necho ok\n', executable: true },
    { path: 'dir/README.txt', content: 'Hello Cadence' },
  ]);

  assert.equal(zipBytes[0], 0x50);
  assert.equal(zipBytes[1], 0x4b);
  assert.equal(zipBytes[2], 0x03);
  assert.equal(zipBytes[3], 0x04);
  assert.equal(await isValidZipBytes(zipBytes), true);
  assert.equal(await isValidZipBytes(new TextEncoder().encode('<!doctype html>')), false);

  const parsed = await JSZip.loadAsync(zipBytes);
  assert.equal(await parsed.file('dir/README.txt')?.async('string'), 'Hello Cadence');
  assert.equal(await parsed.file('dir/run.sh')?.async('string'), '#!/bin/sh\necho ok\n');
});

test('buildDesktopArchiveEntries generates expected files and nests bundled dist entries cleanly', () => {
  const bundled = [{ path: 'index.html', content: '<html></html>' }];

  const winEntries = buildDesktopArchiveEntries('windows', 'https://app.cadence.test', bundled);
  assert.equal(winEntries.some((e) => e.path.endsWith('.bat')), true);
  assert.equal(winEntries.some((e) => e.path.endsWith('serve-and-launch.ps1')), true);
  assert.equal(winEntries.some((e) => e.path === 'Cadence-Windows/app/index.html'), true);

  const macEntries = buildDesktopArchiveEntries('macos', 'https://app.cadence.test', bundled);
  const macBin = macEntries.find((e) => e.path.endsWith('Contents/MacOS/Cadence'));
  assert.equal(Boolean(macBin), true);
  assert.equal(macBin?.executable, true);
  assert.equal(
    macEntries.some(
      (e) => e.path === 'Cadence-macOS/Cadence Daily Tracker.app/Contents/Resources/app/index.html'
    ),
    true
  );

  const linuxEntries = buildDesktopArchiveEntries('linux', 'https://app.cadence.test', bundled);
  const linuxSh = linuxEntries.find((e) => e.path.endsWith('launch-cadence.sh'));
  assert.equal(Boolean(linuxSh), true);
  assert.equal(linuxSh?.executable, true);
  assert.equal(linuxEntries.some((e) => e.path === 'Cadence-Linux/app/index.html'), true);
});
