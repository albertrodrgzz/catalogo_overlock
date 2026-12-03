const PIN_STORAGE_KEY = 'overlock_admin_pin_v1';
const BIOMETRIC_STORAGE_KEY = 'overlock_admin_biometric_v1';
export const LOCK_BANNER_DISMISSED_KEY =
  'overlock_admin_lock_banner_dismissed_v1';

interface StoredPinRecord {
  salt: string;
  hash: string;
}

interface StoredBiometricRecord {
  credentialId: string;
  email: string;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(base64Url: string): Uint8Array {
  const padded = base64Url
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .padEnd(Math.ceil(base64Url.length / 4) * 4, '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function hashPinWithSalt(pin: string, salt: string): Promise<string> {
  const encoded = new TextEncoder().encode(`${salt}:${pin}`);
  const digest = await window.crypto.subtle.digest('SHA-256', encoded);
  return toBase64Url(new Uint8Array(digest));
}

export function hasPinConfigured(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return Boolean(window.localStorage.getItem(PIN_STORAGE_KEY));
  } catch {
    return false;
  }
}

export async function savePin(pin: string): Promise<void> {
  if (!/^\d{4}$/.test(pin)) {
    throw new Error('El PIN debe contener exactamente 4 dígitos numéricos.');
  }

  const saltBytes = new Uint8Array(16);
  window.crypto.getRandomValues(saltBytes);
  const salt = toBase64Url(saltBytes);
  const hash = await hashPinWithSalt(pin, salt);

  const record: StoredPinRecord = { salt, hash };
  window.localStorage.setItem(PIN_STORAGE_KEY, JSON.stringify(record));
}

export async function verifyPin(pin: string): Promise<boolean> {
  if (!/^\d{4}$/.test(pin)) return false;
  try {
    const raw = window.localStorage.getItem(PIN_STORAGE_KEY);
    if (!raw) return false;
    const record = JSON.parse(raw) as StoredPinRecord;
    if (!record?.salt || !record?.hash) return false;

    const candidateHash = await hashPinWithSalt(pin, record.salt);
    return candidateHash === record.hash;
  } catch {
    return false;
  }
}

export function hasBiometricConfigured(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return Boolean(window.localStorage.getItem(BIOMETRIC_STORAGE_KEY));
  } catch {
    return false;
  }
}

export function hasAppLockConfigured(): boolean {
  return hasPinConfigured() || hasBiometricConfigured();
}

export async function isBiometricSupported(): Promise<boolean> {
  if (
    typeof window === 'undefined' ||
    typeof window.PublicKeyCredential === 'undefined' ||
    typeof window.PublicKeyCredential
      .isUserVerifyingPlatformAuthenticatorAvailable !== 'function'
  ) {
    return false;
  }
  try {
    return await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

export async function registerBiometric(userEmail: string): Promise<void> {
  const supported = await isBiometricSupported();
  if (!supported) {
    throw new Error(
      'Este dispositivo o navegador no soporta biometría local (WebAuthn).'
    );
  }

  const challenge = new Uint8Array(32);
  const userId = new Uint8Array(16);
  window.crypto.getRandomValues(challenge);
  window.crypto.getRandomValues(userId);

  const credential = (await navigator.credentials.create({
    publicKey: {
      challenge,
      rp: {
        name: 'OVERLOCK Admin',
        id: window.location.hostname,
      },
      user: {
        id: userId,
        name: userEmail || 'admin@overlock',
        displayName: 'OVERLOCK Admin',
      },
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 },
        { type: 'public-key', alg: -257 },
      ],
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        userVerification: 'required',
        residentKey: 'preferred',
      },
      timeout: 60000,
    },
  })) as PublicKeyCredential | null;

  if (!credential) {
    throw new Error('No se completó el registro biométrico.');
  }

  const record: StoredBiometricRecord = {
    credentialId: toBase64Url(new Uint8Array(credential.rawId)),
    email: userEmail,
  };
  window.localStorage.setItem(BIOMETRIC_STORAGE_KEY, JSON.stringify(record));
}

export interface BiometricVerifyResult {
  ok: boolean;
  aborted?: boolean;
}

export async function verifyBiometric(
  signal?: AbortSignal
): Promise<BiometricVerifyResult> {
  try {
    const raw = window.localStorage.getItem(BIOMETRIC_STORAGE_KEY);
    if (!raw) return { ok: false };
    const record = JSON.parse(raw) as StoredBiometricRecord;
    if (!record?.credentialId) return { ok: false };

    const challenge = new Uint8Array(32);
    window.crypto.getRandomValues(challenge);
    const credentialIdBytes = fromBase64Url(record.credentialId);

    const assertion = await navigator.credentials.get({
      signal,
      publicKey: {
        challenge,
        rpId: window.location.hostname,
        allowCredentials: [
          {
            id: credentialIdBytes.buffer as ArrayBuffer,
            type: 'public-key',
            transports: ['internal'],
          },
        ],
        userVerification: 'required',
        timeout: 60000,
      },
    });

    return { ok: Boolean(assertion) };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return { ok: false, aborted: true };
    }
    return { ok: false };
  }
}

export function disableBiometric(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(BIOMETRIC_STORAGE_KEY);
  } catch {
    // Silencioso
  }
}

export function clearAppLock(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(PIN_STORAGE_KEY);
    window.localStorage.removeItem(BIOMETRIC_STORAGE_KEY);
  } catch {
    // Silencioso
  }
}
