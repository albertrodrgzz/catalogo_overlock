import { Check, Fingerprint, KeyRound, ShieldCheck, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import {
  clearAppLock,
  disableBiometric,
  hasBiometricConfigured,
  hasPinConfigured,
  isBiometricSupported,
  registerBiometric,
  savePin,
} from './appLockService';

export function AdminQuickSecurityCard() {
  const { user, unlockApp } = useAuth();

  const [pinConfigured, setPinConfigured] = useState(() => hasPinConfigured());
  const [biometricConfigured, setBiometricConfigured] = useState(() =>
    hasBiometricConfigured()
  );
  const [biometricSupported, setBiometricSupported] = useState(false);

  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  useEffect(() => {
    let mounted = true;
    isBiometricSupported().then((supported) => {
      if (mounted) setBiometricSupported(supported);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const handleSavePin = async () => {
    setFeedback(null);
    if (!/^\d{4}$/.test(newPin)) {
      setFeedback({
        type: 'err',
        text: 'El PIN debe tener exactamente 4 dígitos numéricos.',
      });
      return;
    }
    if (newPin !== confirmPin) {
      setFeedback({ type: 'err', text: 'Los dos PIN no coinciden.' });
      return;
    }

    setBusy(true);
    try {
      await savePin(newPin);
      unlockApp();
      setPinConfigured(true);
      setNewPin('');
      setConfirmPin('');
      setFeedback({
        type: 'ok',
        text: 'PIN de 4 dígitos guardado de forma segura (SHA-256).',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'No se pudo guardar el PIN.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleToggleBiometric = async () => {
    setFeedback(null);
    if (biometricConfigured) {
      disableBiometric();
      setBiometricConfigured(false);
      setFeedback({
        type: 'ok',
        text: 'Desbloqueo por Huella desactivado.',
      });
      return;
    }

    setBusy(true);
    try {
      await registerBiometric(user?.email ?? 'admin@overlock');
      unlockApp();
      setBiometricConfigured(true);
      setFeedback({
        type: 'ok',
        text: 'Huella / Biometría local activada correctamente.',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text:
          err instanceof Error
            ? err.message
            : 'No se pudo activar la biometría.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleClearLock = () => {
    clearAppLock();
    setPinConfigured(false);
    setBiometricConfigured(false);
    setNewPin('');
    setConfirmPin('');
    setFeedback({
      type: 'ok',
      text: 'Bloqueo rápido desactivado en este dispositivo.',
    });
  };

  return (
    <section
      id="seguridad"
      className="rounded-2xl bg-[#141414]/92 backdrop-blur-sm border border-[#262626]/90 p-4 sm:p-6 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-accent-sand" />
          <div>
            <h2 className="font-display font-extrabold text-sm uppercase tracking-wider text-text-primary">
              Seguridad y Acceso Rápido (Offline)
            </h2>
            <p className="text-[11px] text-text-secondary">
              Bloquea la pantalla por inactividad sin perder tu sesión offline.
            </p>
          </div>
        </div>

        {(pinConfigured || biometricConfigured) && (
          <button
            type="button"
            onClick={handleClearLock}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-border-subtle text-[10px] font-display font-bold uppercase tracking-wider text-text-secondary hover:text-status-agotado-text transition-colors"
          >
            <Trash2 className="w-3 h-3" />
            <span>Desactivar bloqueo</span>
          </button>
        )}
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-xl border text-xs ${
            feedback.type === 'ok'
              ? 'bg-status-inmediata-bg border-status-inmediata/35 text-status-inmediata-text'
              : 'bg-status-agotado-bg border-status-agotado/40 text-status-agotado-text'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* PIN de 4 dígitos */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 font-display font-bold text-xs uppercase tracking-wider text-text-primary">
            <KeyRound className="w-3.5 h-3.5 text-accent-sand" />
            <span>{pinConfigured ? 'Cambiar PIN de 4 dígitos' : 'Crear PIN de 4 dígitos'}</span>
          </span>
          {pinConfigured && (
            <span className="px-2 py-0.5 rounded-md bg-status-inmediata-bg border border-status-inmediata/35 text-[10px] font-display font-bold uppercase text-status-inmediata-text">
              PIN Activo
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <input
            type="password"
            inputMode="numeric"
            maxLength={4}
            placeholder="Nuevo PIN (4 dígitos)"
            value={newPin}
            onChange={(e) =>
              setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))
            }
            className="min-h-[40px] px-3 py-2 rounded-xl bg-bg-primary border border-border-subtle text-sm text-text-primary tracking-widest tabular-nums-data focus:outline-none focus:border-accent-sand/60"
          />
          <input
            type="password"
            inputMode="numeric"
            maxLength={4}
            placeholder="Confirmar PIN"
            value={confirmPin}
            onChange={(e) =>
              setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 4))
            }
            className="min-h-[40px] px-3 py-2 rounded-xl bg-bg-primary border border-border-subtle text-sm text-text-primary tracking-widest tabular-nums-data focus:outline-none focus:border-accent-sand/60"
          />
          <button
            type="button"
            disabled={busy || newPin.length !== 4 || confirmPin.length !== 4}
            onClick={() => void handleSavePin()}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-accent-sand text-accent-ink font-display font-extrabold text-xs uppercase tracking-wider disabled:opacity-40 transition-opacity"
          >
            {pinConfigured ? 'Actualizar PIN' : 'Guardar PIN'}
          </button>
        </div>
      </div>

      {/* Huella Digital / WebAuthn */}
      {biometricSupported && (
        <div className="pt-3 border-t border-border-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="p-2 rounded-xl bg-bg-primary border border-border-subtle text-accent-sand shrink-0">
              <Fingerprint className="w-4 h-4" />
            </div>
            <div>
              <p className="font-display font-bold text-xs uppercase tracking-wider text-text-primary">
                Desbloqueo con Huella Digital
              </p>
              <p className="text-[11px] text-text-secondary">
                Usa la biometría del dispositivo (100% offline en Chrome Android).
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={biometricConfigured}
            disabled={busy}
            onClick={() => void handleToggleBiometric()}
            className={`inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-xl border text-xs font-display font-bold uppercase tracking-wider transition-colors shrink-0 ${
              biometricConfigured
                ? 'bg-status-inmediata-bg border-status-inmediata/40 text-status-inmediata-text'
                : 'bg-bg-primary border-border-subtle text-text-primary hover:border-accent-sand/50'
            }`}
          >
            {biometricConfigured && <Check className="w-3.5 h-3.5" />}
            <span>
              {biometricConfigured ? 'Huella Activa' : 'Activar Huella'}
            </span>
          </button>
        </div>
      )}
    </section>
  );
}
