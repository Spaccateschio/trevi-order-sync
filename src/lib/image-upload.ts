export function decodeBase64(value: string) {
  const binary = atob(value);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function byteAt(bytes: Uint8Array, offset: number) {
  const value = bytes[offset];
  if (value === undefined) throw new Error("Immagine WEBP incompleta");
  return value;
}

function readUint24LE(bytes: Uint8Array, offset: number) {
  return byteAt(bytes, offset) + (byteAt(bytes, offset + 1) << 8) + (byteAt(bytes, offset + 2) << 16);
}

export function parseWebp(bytes: Uint8Array): { width: number; height: number } {
  const text = (start: number, length: number) => String.fromCharCode(...bytes.slice(start, start + length));
  if (bytes.length < 30 || text(0, 4) !== "RIFF" || text(8, 4) !== "WEBP") {
    throw new Error("Il file elaborato non è un’immagine WEBP valida");
  }
  const kind = text(12, 4);
  if (kind === "VP8X") {
    return { width: 1 + readUint24LE(bytes, 24), height: 1 + readUint24LE(bytes, 27) };
  }
  if (kind === "VP8 " && bytes.length >= 30 && byteAt(bytes, 23) === 0x9d && byteAt(bytes, 24) === 0x01 && byteAt(bytes, 25) === 0x2a) {
    return {
      width: (byteAt(bytes, 26) | (byteAt(bytes, 27) << 8)) & 0x3fff,
      height: (byteAt(bytes, 28) | (byteAt(bytes, 29) << 8)) & 0x3fff,
    };
  }
  if (kind === "VP8L" && bytes.length >= 25 && byteAt(bytes, 20) === 0x2f) {
    const bits = byteAt(bytes, 21) | (byteAt(bytes, 22) << 8) | (byteAt(bytes, 23) << 16) | (byteAt(bytes, 24) << 24);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  throw new Error("Formato WEBP non riconosciuto");
}

export async function sha256(bytes: Uint8Array) {
  const copy = Uint8Array.from(bytes);
  const digest = await crypto.subtle.digest("SHA-256", copy.buffer);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

