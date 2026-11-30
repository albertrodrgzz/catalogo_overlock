import { useEffect, useRef } from 'react';

interface ModalStackEntry {
  id: string;
  onClose: () => void;
}

const modalStack: ModalStackEntry[] = [];
const closedByPopstate = new Set<string>();

let nextModalSeq = 0;
let listenerAttached = false;
let pendingProgrammaticBacks = 0;
let deferredBackCount = 0;
let microtaskScheduled = false;

function handleGlobalPopstate(): void {
  if (pendingProgrammaticBacks > 0) {
    pendingProgrammaticBacks -= 1;
    return;
  }

  const currentModalId =
    window.history.state && typeof window.history.state === 'object'
      ? (window.history.state as { __overlockModalId?: string }).__overlockModalId
      : undefined;

  // Si la navegación fue más atrás de los modales o se desincronizó
  const topModal = modalStack.pop();
  if (!topModal) return;

  closedByPopstate.add(topModal.id);
  topModal.onClose();

  // Si aún hay modales en la pila pero el estado actual ya no tiene modalId,
  // significa que un gesto profundo de atrás cerró múltiples niveles.
  if (!currentModalId && modalStack.length > 0) {
    while (modalStack.length > 0) {
      const remaining = modalStack.pop();
      if (remaining) {
        closedByPopstate.add(remaining.id);
        remaining.onClose();
      }
    }
  }
}

function ensurePopstateListener(): void {
  if (typeof window === 'undefined' || listenerAttached) return;
  window.addEventListener('popstate', handleGlobalPopstate);
  listenerAttached = true;
}

function flushDeferredBacks(): void {
  microtaskScheduled = false;
  if (typeof window === 'undefined' || deferredBackCount <= 0) return;

  const steps = deferredBackCount;
  deferredBackCount = 0;

  // Solo hacemos history.go(-steps) si el estado actual corresponde a un modal
  const hasModalInState = Boolean(
    window.history.state &&
      typeof window.history.state === 'object' &&
      (window.history.state as { __overlockModalId?: string }).__overlockModalId
  );

  if (hasModalInState) {
    // window.history.go(-steps) solo dispara UN único evento popstate
    pendingProgrammaticBacks += 1;
    window.history.go(-steps);
  }
}

function scheduleDeferredBack(): void {
  deferredBackCount += 1;
  if (microtaskScheduled) return;
  microtaskScheduled = true;
  queueMicrotask(flushDeferredBacks);
}

/**
 * Conecta un modal/drawer al botón o gesto físico "Atrás" del navegador móvil
 * mediante una pila LIFO global, soportando modales anidados sin dejar pasos
 * fantasma en el historial.
 */
export function useModalBackHandler(
  isOpen: boolean,
  onClose: () => void
): void {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return;

    ensurePopstateListener();

    nextModalSeq += 1;
    const modalId = `overlock-modal-${nextModalSeq}`;
    const modalUrl = `${window.location.pathname}${window.location.search}#modal-${nextModalSeq}`;

    modalStack.push({
      id: modalId,
      onClose: () => onCloseRef.current(),
    });

    const nextState = {
      ...(window.history.state && typeof window.history.state === 'object'
        ? window.history.state
        : {}),
      __overlockModalId: modalId,
    };

    // Si otro modal acaba de cerrarse por UI en este mismo commit (ej. Ficha -> Carrito),
    // reutiliza su entrada de historial en lugar de hacer back() + pushState().
    if (deferredBackCount > 0) {
      deferredBackCount -= 1;
      window.history.replaceState(nextState, '', modalUrl);
    } else {
      window.history.pushState(nextState, '', modalUrl);
    }

    return () => {
      if (closedByPopstate.has(modalId)) {
        closedByPopstate.delete(modalId);
        return;
      }

      const idx = modalStack.findIndex((entry) => entry.id === modalId);
      if (idx !== -1) {
        modalStack.splice(idx, 1);
      }

      scheduleDeferredBack();
    };
  }, [isOpen]);
}
