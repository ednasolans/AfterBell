// A photo edited in the app (#188) has no file: it is kept in memory as a
// data URI. React Native's fetch cannot read every data URI, so these helpers
// decode it here and only fetch real files.

const DATA_URI = /^data:[^;,]+;base64,/;

export function toDataUri(mimeType: string, base64: string): string {
  return `data:${mimeType};base64,${base64}`;
}

// The base64 of a data URI, or null for any other URI
export function base64FromDataUri(uri: string): string | null {
  const prefix = DATA_URI.exec(uri)?.[0];
  return prefix ? uri.slice(prefix.length) : null;
}

// The bytes of a photo, from a file or from a data URI
export async function readPhotoBytes(uri: string): Promise<ArrayBuffer> {
  const base64 = base64FromDataUri(uri);
  if (base64 === null) {
    return fetch(uri).then((response) => response.arrayBuffer());
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}
