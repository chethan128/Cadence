import JSZip from 'jszip';

export interface ZipEntryInput {
  path: string;
  content: string | Uint8Array;
  executable?: boolean;
}

/**
 * Generates a standard DEFLATE-compressed PKZIP archive via JSZip,
 * universally compatible with Windows Explorer, macOS Archive Utility,
 * 7-Zip, and Linux unzip while preserving Unix executable bits.
 */
export async function createZipArchive(
  entries: ZipEntryInput[],
  now: Date = new Date()
): Promise<Uint8Array> {
  const zip = new JSZip();

  for (const entry of entries) {
    const cleanPath = entry.path.replace(/^\/+/, '');
    zip.file(cleanPath, entry.content, {
      date: now,
      unixPermissions: entry.executable ? '755' : '644',
    });
  }

  return zip.generateAsync({
    type: 'uint8array',
    platform: 'UNIX',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
}

export async function isValidZipBytes(bytes: Uint8Array): Promise<boolean> {
  if (bytes.byteLength < 22) return false;
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b || bytes[2] !== 0x03 || bytes[3] !== 0x04) {
    return false;
  }
  try {
    const parsed = await JSZip.loadAsync(bytes);
    return Object.keys(parsed.files).length > 0;
  } catch {
    return false;
  }
}
