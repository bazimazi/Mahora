import { validate } from './model.js';

const encoder = new TextEncoder();
const encode = (bytes) => {
  if (typeof bytes.toBase64 === 'function') return bytes.toBase64();
  let raw = '';
  for (let i = 0; i < bytes.length; i += 8192)
    raw += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(raw);
};
const decode = (text) => {
  if (typeof Uint8Array.fromBase64 === 'function') return Uint8Array.fromBase64(text);
  const raw = atob(text);
  const bytes = new Uint8Array(raw.length);
  for (let i=0; i<raw.length; i++) bytes[i]=raw.charCodeAt(i);
  return bytes;
};

export async function makeKey(password, salt = encode(crypto.getRandomValues(new Uint8Array(16)))) {
  const material = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, [
    'deriveKey',
  ]);
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: decode(salt), iterations: 600000 },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
  return { key, salt };
}

export async function seal(data, { key, salt }) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const bytes = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    encoder.encode(JSON.stringify(data)),
  );
  return { format: 'mahora-1', salt, iv: encode(iv), cipher: encode(new Uint8Array(bytes)) };
}

export async function openVault(blob, password) {
  if (
    blob?.format !== 'mahora-1' ||
    typeof blob.salt !== 'string' ||
    blob.salt.length !== 24 ||
    typeof blob.iv !== 'string' ||
    blob.iv.length !== 16 ||
    typeof blob.cipher !== 'string'
  )
    throw Error('Invalid backup');
  const secret = await makeKey(password, blob.salt);
  return { data: await readSession(blob, secret), secret };
}

export async function readSession(blob, secret) {
  if (
    blob?.format !== 'mahora-1' ||
    blob.salt !== secret.salt ||
    typeof blob.iv !== 'string' ||
    blob.iv.length !== 16 ||
    typeof blob.cipher !== 'string'
  )
    throw Error('Invalid backup');
  const bytes = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: decode(blob.iv) },
    secret.key,
    decode(blob.cipher),
  );
  return validate(JSON.parse(new TextDecoder().decode(bytes)));
}
