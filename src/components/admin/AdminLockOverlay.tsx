import { Delete, Fingerprint, Lock, LogOut } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  hasBiometricConfigured,
  hasPinConfigured,
  verifyBiometric,
  verifyPin,
} from './appLockService';

const MAX_PIN_ATTEMPTS = 5;
const KEYPAD_DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

export function AdminLockOverlay() {
  const { user, unlockApp, signOut } = useAuth();
  const navigate = useNavigate();

  const [pinDigits, setPinDigits] = useState('');
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [pinVerifying, setPinVerifying] = useState(false);
  const [biometricPending, setBiometricPending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const pinEnabled = hasPinConfigured();
  const biometricEnabled = hasBiometricConfigured();
  const autoBiometricTriggeredRef = useRef(false);
  const biometricAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    return () => {
      biometricAbortRef.current?.abort();
    };
  }, []);

  const handleBiometricUnlock = useCallback(async () => {
    if (!biometricEnabled || biometricPending || pinVerifying) return;
    biometricAbortRef.current?.abort();
    const controller = new AbortController();
    biometricAbortRef.current = controller;

    setBiometricPending(true);
    setErrorMsg(null);
    try {
      const result = await verifyBiometric(controller.signal);
      if (result.aborted) return;
      if (result.ok) {
        unlockApp();
      } else {
        setErrorMsg('No se pudo verificar tu huella. Intenta con tu PIN.');
      }
    } finally {
      if (biometricAbortRef.current === controller) {
        biometricAbortRef.current = null;
      }
      setBiometricPending(false);
    }
  }, [biometricEnabled, biometricPending, pinVerifying, unlockApp]);

  // Dispara automáticamente el prompt biométrico una sola vez al abrir sin bloquear el teclado PIN
  useEffect(() => {
    if (biometricEnabled && !autoBiometricTriggeredRef.current) {
      autoBiometricTriggeredRef.current = true;
      void handleBiometricUnlock();
    }
  }, [biometricEnabled, handleBiometricUnlock]);

  const submitPin = useCallback(
    async (candidate: string) => {
      if (pinVerifying) return;
      biometricAbortRef.current?.abort();
      setPinVerifying(true);
      setErrorMsg(null);
      try {
        const ok = await verifyPin(candidate);
        if (ok) {
          setPinDigits('');
          setFailedAttempts(0);
          unlockApp();
        } else {
          setPinDigits('');
          setFailedAttempts((prev) => prev + 1);
          setErrorMsg('PIN incorrecto. Intenta nuevamente.');
        }
      } finally {
        setPinVerifying(false);
      }
    },
    [pinVerifying, unlockApp]
  );

  const handleDigitPress = useCallback(
    (digit: string) => {
      if (!pinEnabled || pinVerifying) return;
      if (biometricAbortRef.current) {
        biometricAbortRef.current.abort();
      }
      setErrorMsg(null);
      setPinDigits((prev) => {
        if (prev.length >= 4) return prev;
        const next = `${prev}${digit}`;
        if (next.length === 4) {
          void submitPin(next);
        }
        return next;
      });
    },
    [pinEnabled, pinVerifying, submitPin]
  );

  const handleBackspace = useCallback(() => {
    if (pinVerifying) return;
    setErrorMsg(null);
    setPinDigits((prev) => prev.slice(0, -1));
  }, [pinVerifying]);

  // Soporte de teclado físico en desktop
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        handleDigitPress(e.key);
      } else if (e.key === 'Backspace') {
        handleBackspace();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDigitPress, handleBackspace]);

  const handleFallbackSignOut = async () => {
    if (!isOnline) {
      setErrorMsg(
        'Sin conexión a internet. Reconecta para iniciar con correo y contraseña.'
      );
      return;
    }
    await signOut();
    navigate('/admin/login', { replace: true });
  };

  return (
    <div className="fixed inset-0 z-[80] bg-[#0A0A0A] text-text-primary flex flex-col items-center justify-center px-5 py-6 select-none">
      <div className="w-full max-w-xs space-y-6">
        {/* Cabecera de marca */}
        <div className="text-center space-y-2">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-[#141414] border border-[#262626] flex items-center justify-center text-accent-sand">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <p className="font-display font-extrabold text-sm tracking-[0.2em] uppercase text-accent-sand">
              OVERLOCK ADMIN
            </p>
            <h1 className="font-display font-bold text-lg text-text-primary mt-0.5">
              Acceso Rápido
            </h1>
            {user?.email && (
              <p className="text-[11px] text-text-secondary truncate mt-0.5">
                {user.email}
              </p>
            )}
          </div>
        </div>

        {/* 4 indicadores circulares del PIN */}
        {pinEnabled && (
          <div className="space-y-3">
            <div
              className="flex items-center justify-center gap-4"
              aria-label={`PIN ingresado: ${pinDigits.length} de 4 dígitos`}
            >
              {[0, 1, 2, 3].map((idx) => {
                const filled = idx < pinDigits.length;
                return (
                  <span
                    key={idx}
                    className={`w-4 h-4 rounded-full border-2 transition-transform ${
                      filled
                        ? 'bg-accent-sand border-accent-sand scale-110'
                        : errorMsg
                          ? 'border-status-agotado bg-transparent'
                          : 'border-[#333333] bg-[#141414]'
                    }`}
                  />
                );
              })}
            </div>

            <div className="min-h-[20px] text-center">
              {errorMsg ? (
                <p className="text-xs font-medium text-status-agotado-text">
                  {errorMsg}
                </p>
              ) : (
                <p className="text-[11px] text-text-secondary">
                  Ingresa tu PIN de 4 dígitos
                </p>
              )}
            </div>
          </div>
        )}

        {/* Teclado numérico táctil (botones >= 56px) */}
        {pinEnabled && (
          <div className="grid grid-cols-3 gap-3">
            {KEYPAD_DIGITS.map((digit) => (
              <button
                key={digit}
                type="button"
                disabled={pinVerifying}
                onClick={() => handleDigitPress(digit)}
                className="min-h-[58px] h-14 sm:h-16 rounded-2xl bg-[#141414] border border-[#262626] font-display font-extrabold text-xl text-text-primary active:scale-95 active:bg-[#1C1C1C] transition-transform tabular-nums-data disabled:opacity-50"
              >
                {digit}
              </button>
            ))}

            {biometricEnabled ? (
              <button
                type="button"
                disabled={biometricPending || pinVerifying}
                onClick={() => void handleBiometricUnlock()}
                aria-label="Desbloquear con Huella"
                className="min-h-[58px] h-14 sm:h-16 rounded-2xl bg-[#141414] border border-accent-sand/40 flex items-center justify-center text-accent-sand active:scale-95 transition-transform disabled:opacity-50"
              >
                <Fingerprint className="w-6 h-6" />
              </button>
            ) : (
              <div aria-hidden="true" />
            )}

            <button
              type="button"
              disabled={pinVerifying}
              onClick={() => handleDigitPress('0')}
              className="min-h-[58px] h-14 sm:h-16 rounded-2xl bg-[#141414] border border-[#262626] font-display font-extrabold text-xl text-text-primary active:scale-95 active:bg-[#1C1C1C] transition-transform tabular-nums-data disabled:opacity-50"
            >
              0
            </button>

            <button
              type="button"
              disabled={pinVerifying || pinDigits.length === 0}
              onClick={handleBackspace}
              aria-label="Borrar dígito"
              className="min-h-[58px] h-14 sm:h-16 rounded-2xl bg-[#141414] border border-[#262626] flex items-center justify-center text-text-secondary hover:text-text-primary active:scale-95 transition-transform disabled:opacity-35"
            >
              <Delete className="w-5 h-5" />
            </button>
          </div>
        )}

        {/* Botón destacado de Huella */}
        {biometricEnabled && (
          <button
            type="button"
            disabled={biometricPending || pinVerifying}
            onClick={() => void handleBiometricUnlock()}
            className="w-full min-h-[48px] px-4 py-3 rounded-2xl bg-accent-sand text-accent-ink font-display font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 active:scale-[0.98] transition-transform disabled:opacity-50"
          >
            <Fingerprint className="w-4 h-4" />
            <span>
              {biometricPending
                ? 'Esperando huella...'
                : 'Desbloquear con Huella'}
            </span>
          </button>
        )}

        {/* Fallback tras 5 intentos fallidos (o si solo había biometría) */}
        {(failedAttempts >= MAX_PIN_ATTEMPTS || !pinEnabled) && (
          <div className="pt-2 border-t border-[#262626] text-center space-y-2">
            {failedAttempts >= MAX_PIN_ATTEMPTS && (
              <p className="text-[11px] text-status-agotado-text">
                Has superado {MAX_PIN_ATTEMPTS} intentos fallidos.
              </p>
            )}
            <button
              type="button"
              onClick={() => void handleFallbackSignOut()}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl border border-[#262626] text-[11px] font-display font-bold uppercase tracking-wider text-text-secondary hover:text-text-primary transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Usar correo y contraseña</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
