import { AlertTriangle, Link2, UserPlus, X } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { useBodyScrollLock } from '../../../hooks/useBodyScrollLock';
import { useModalBackHandler } from '../../../hooks/useModalBackHandler';
import type { SizeKey } from '../../../types';
import {
  formatBs,
  formatUnitSubtitleParts,
  formatUsd,
  getLocalTodayIso,
} from '../domain/calculations';
import {
  buildCatalogProductComboboxOptions,
  buildCustomerComboboxOptions,
} from './comboboxOptions';
import { SearchableCombobox } from './SearchableCombobox';
import type {
  CatalogProductSummary,
  CreateCustomerInput,
  Customer,
  CustomerRiskSummary,
  InventoryUnit,
  PaymentMethod,
  RegisterSaleInput,
  SaleOperationIntent,
} from '../domain/types';

interface RegisterSaleModalProps {
  isOpen: boolean;
  unit: InventoryUnit | null;
  customers: Customer[];
  customerRisks: CustomerRiskSummary[];
  catalogProducts: CatalogProductSummary[];
  dailyBcvRate: number;
  onClose: () => void;
  onCreateCustomer: (input: CreateCustomerInput) => Promise<Customer>;
  onRegisterSale: (input: RegisterSaleInput) => Promise<void>;
}

const OPERATION_OPTIONS: Array<{
  value: SaleOperationIntent;
  label: string;
}> = [
  { value: 'contado', label: 'Contado' },
  { value: 'cuotas', label: 'Cuotas' },
  { value: 'pago_unico', label: 'Pago Único' },
  { value: 'apartada', label: 'Apartada' },
];

const PAYMENT_METHODS: Array<{ value: PaymentMethod; label: string }> = [
  { value: 'pago_movil', label: 'Pago Móvil' },
  { value: 'binance', label: 'Binance USDT' },
  { value: 'efectivo', label: 'Efectivo' },
  { value: 'transferencia', label: 'Transferencia' },
];

export function RegisterSaleModal({
  isOpen,
  unit,
  customers,
  customerRisks,
  catalogProducts,
  dailyBcvRate,
  onClose,
  onCreateCustomer,
  onRegisterSale,
}: RegisterSaleModalProps) {
  const [customerId, setCustomerId] = useState('');
  const [creatingCustomer, setCreatingCustomer] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState('');
  const [newCustomerPhone, setNewCustomerPhone] = useState('');

  const [linkedProductId, setLinkedProductId] = useState<string>(
    () => unit?.product_id ?? ''
  );
  const [intent, setIntent] = useState<SaleOperationIntent>('cuotas');
  const [totalPriceBcv, setTotalPriceBcv] = useState(() =>
    unit ? unit.list_price_bcv.toFixed(2) : ''
  );
  const [initialPaymentBcv, setInitialPaymentBcv] = useState('0');
  const [installmentAmountBcv, setInstallmentAmountBcv] = useState(() =>
    unit ? (unit.list_price_bcv / 2).toFixed(2) : ''
  );
  const [nextDueDate, setNextDueDate] = useState(() => {
    const defaultDue = new Date();
    defaultDue.setDate(defaultDue.getDate() + 15);
    return getLocalTodayIso(defaultDue);
  });
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>('pago_movil');
  const [bcvRateUsed, setBcvRateUsed] = useState(String(dailyBcvRate));
  const [notes, setNotes] = useState('');

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useBodyScrollLock(isOpen);
  useModalBackHandler(isOpen, onClose);

  const linkedProduct = useMemo(
    () => catalogProducts.find((p) => p.id === linkedProductId) ?? null,
    [catalogProducts, linkedProductId]
  );

  const stockImpact = useMemo(() => {
    if (!unit || !linkedProduct || linkedProduct.modality !== 'inmediata') {
      return null;
    }
    const upper = unit.size.trim().toUpperCase();
    if (upper !== 'S' && upper !== 'M' && upper !== 'L' && upper !== 'XL') {
      return null;
    }
    const sizeKey = upper as SizeKey;
    const current = Number(linkedProduct.stock_by_size?.[sizeKey] ?? 0);
    return {
      sku: linkedProduct.sku,
      sizeKey,
      current,
      next: Math.max(0, current - 1),
    };
  }, [unit, linkedProduct]);

  const selectedCustomerRisk = useMemo(() => {
    if (creatingCustomer || !customerId) return null;
    return customerRisks.find((r) => r.customerId === customerId) ?? null;
  }, [creatingCustomer, customerId, customerRisks]);

  const customerOptions = useMemo(
    () => buildCustomerComboboxOptions(customers, customerRisks),
    [customers, customerRisks]
  );

  const catalogProductOptions = useMemo(
    () =>
      buildCatalogProductComboboxOptions(
        catalogProducts,
        unit?.size,
        unit?.model_name
      ),
    [catalogProducts, unit?.size, unit?.model_name]
  );

  const unitSubtitle = useMemo(() => {
    if (!unit) return '';
    const { subtitleExtra } = formatUnitSubtitleParts(
      unit.model_name,
      unit.size,
      unit.color
    );
    return subtitleExtra
      ? `${unit.model_name} · ${subtitleExtra}`
      : unit.model_name;
  }, [unit]);

  const handleQuickCreateCustomer = async (typedName: string) => {
    setErrorMsg(null);
    try {
      const created = await onCreateCustomer({
        full_name: typedName,
        phone_whatsapp: '',
      });
      setCustomerId(created.id);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'No se pudo crear el cliente.'
      );
    }
  };

  if (!isOpen || !unit) return null;

  const parsedPrice = Number(totalPriceBcv) || 0;
  const parsedPaid =
    intent === 'contado' ? parsedPrice : Number(initialPaymentBcv) || 0;
  const parsedRate = Number(bcvRateUsed) || dailyBcvRate || 1;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (parsedPrice <= 0) {
      setErrorMsg('El precio total de venta debe ser mayor a 0.');
      return;
    }
    if (parsedPaid < 0 || parsedPaid > parsedPrice) {
      setErrorMsg('El abono inicial no puede ser negativo ni mayor al precio total.');
      return;
    }
    if (parsedPaid > 0 && parsedRate <= 0) {
      setErrorMsg('La tasa BCV del abono debe ser mayor a 0.');
      return;
    }
    if (intent !== 'contado' && parsedPaid < parsedPrice && !nextDueDate) {
      setErrorMsg('Selecciona una fecha de próximo cobro para ventas a crédito o apartado.');
      return;
    }

    setSaving(true);
    try {
      let resolvedCustomerId = customerId;
      if (creatingCustomer) {
        const created = await onCreateCustomer({
          full_name: newCustomerName,
          phone_whatsapp: newCustomerPhone,
        });
        resolvedCustomerId = created.id;
      }

      if (!resolvedCustomerId) {
        setErrorMsg('Selecciona o crea un cliente.');
        setSaving(false);
        return;
      }

      const parsedInstallment = Number(installmentAmountBcv);

      await onRegisterSale({
        unit,
        customerId: resolvedCustomerId,
        linkedProductId: linkedProductId || null,
        intent,
        totalPriceBcv: Number(parsedPrice.toFixed(2)),
        initialPaymentBcv: Number(parsedPaid.toFixed(2)),
        bcvRateUsed: Number(parsedRate.toFixed(4)),
        paymentMethod,
        installmentAmountBcv:
          intent === 'cuotas' &&
          Number.isFinite(parsedInstallment) &&
          parsedInstallment > 0
            ? Number(parsedInstallment.toFixed(2))
            : null,
        nextDueDate:
          intent === 'contado' || parsedPaid >= parsedPrice
            ? null
            : nextDueDate || null,
        notes,
      });

      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'No se pudo registrar la venta.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="register-sale-title"
    >
      <div className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-bg-surface border border-border-subtle shadow-2xl">
        <div className="sticky top-0 z-10 px-5 py-4 bg-bg-surface border-b border-border-subtle flex items-center justify-between">
          <div className="min-w-0">
            <h2
              id="register-sale-title"
              className="font-display font-extrabold text-sm uppercase tracking-wider text-text-primary truncate"
            >
              Registrar Venta / Apartado
            </h2>
            <p className="text-[11px] text-text-secondary truncate">
              {unitSubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal"
            className="p-2 rounded-lg text-text-secondary hover:text-text-primary hover:bg-bg-elevated transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-status-agotado-bg border border-status-agotado/40 text-xs text-status-agotado-text">
              {errorMsg}
            </div>
          )}

          {/* Selección o creación rápida de cliente */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-display font-bold uppercase tracking-wider text-text-secondary">
                Cliente
              </span>
              <button
                type="button"
                onClick={() => setCreatingCustomer((prev) => !prev)}
                className="inline-flex items-center gap-1 text-[11px] font-display font-bold uppercase tracking-wider text-accent-sand hover:underline"
              >
                <UserPlus className="w-3.5 h-3.5" />
                {creatingCustomer ? 'Elegir existente' : 'Nuevo cliente'}
              </button>
            </div>

            {creatingCustomer ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3 rounded-xl bg-bg-primary border border-border-subtle">
                <input
                  type="text"
                  required
                  placeholder="Nombre completo *"
                  value={newCustomerName}
                  onChange={(e) => setNewCustomerName(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-bg-surface border border-border-subtle text-sm text-text-primary placeholder:text-text-secondary/50 focus:border-accent-sand/60 focus:outline-none"
                />
                <input
                  type="tel"
                  placeholder="WhatsApp (ej. 58412...)"
                  value={newCustomerPhone}
                  onChange={(e) => setNewCustomerPhone(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-bg-surface border border-border-subtle text-sm text-text-primary placeholder:text-text-secondary/50 focus:border-accent-sand/60 focus:outline-none"
                />
              </div>
            ) : (
              <SearchableCombobox
                ariaLabel="Seleccionar o crear cliente"
                options={customerOptions}
                value={customerId}
                onChange={setCustomerId}
                placeholder="Buscar cliente por nombre o teléfono..."
                onCreateNew={handleQuickCreateCustomer}
                formatCreateNewLabel={(name) => `Crear y asignar a "${name}"`}
                noResultsText="Escribe un nombre para crear cliente"
              />
            )}

            {selectedCustomerRisk?.hasOverdue && intent !== 'contado' && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-status-agotado-bg border border-status-agotado/50 flex items-start gap-2.5 text-xs text-status-agotado-text"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-display font-bold uppercase tracking-wider text-[10px]">
                    Advertencia: Cliente con Mora Activa
                  </p>
                  <p className="mt-0.5">
                    <strong>{selectedCustomerRisk.customerName}</strong> tiene{' '}
                    <strong className="tabular-nums-data">
                      {formatUsd(selectedCustomerRisk.overdueDebtBcv)}
                    </strong>{' '}
                    vencidos en {selectedCustomerRisk.overdueUnitsCount}{' '}
                    {selectedCustomerRisk.overdueUnitsCount === 1
                      ? 'prenda'
                      : 'prendas'}
                    . Considera cobrar al contado.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Modalidad de venta */}
          <div className="space-y-1.5">
            <span className="block text-[11px] font-display font-bold uppercase tracking-wider text-text-secondary">
              Modalidad
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {OPERATION_OPTIONS.map((opt) => {
                const active = intent === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setIntent(opt.value)}
                    className={`px-2.5 py-2 rounded-xl text-[11px] font-display font-bold uppercase tracking-wider border transition-colors ${
                      active
                        ? 'bg-accent-sand text-accent-ink border-accent-sand'
                        : 'bg-bg-primary text-text-secondary border-border-subtle hover:text-text-primary'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Montos */}
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="block text-[11px] font-display font-bold uppercase tracking-wider text-text-secondary">
                Precio Total ($ BCV)
              </span>
              <input
                type="number"
                min="0.01"
                step="0.01"
                required
                value={totalPriceBcv}
                onChange={(e) => setTotalPriceBcv(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-bg-primary border border-border-subtle text-sm text-text-primary tabular-nums-data focus:border-accent-sand/60 focus:outline-none"
              />
            </label>

            {intent !== 'contado' ? (
              <label className="space-y-1">
                <span className="block text-[11px] font-display font-bold uppercase tracking-wider text-text-secondary">
                  Abono Inicial ($ BCV)
                </span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={initialPaymentBcv}
                  onChange={(e) => setInitialPaymentBcv(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-bg-primary border border-border-subtle text-sm text-text-primary tabular-nums-data focus:border-accent-sand/60 focus:outline-none"
                />
              </label>
            ) : (
              <div className="p-2.5 rounded-xl bg-status-inmediata-bg border border-status-inmediata/30 flex flex-col justify-center">
                <span className="text-[10px] font-display font-bold uppercase tracking-wider text-status-inmediata-text">
                  Pago Completo
                </span>
                <span className="text-xs font-semibold text-text-primary tabular-nums-data">
                  {formatUsd(parsedPrice)}
                </span>
              </div>
            )}
          </div>

          {intent === 'cuotas' && (
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="block text-[11px] font-display font-bold uppercase tracking-wider text-text-secondary">
                  Cuota Sugerida ($ BCV)
                </span>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={installmentAmountBcv}
                  onChange={(e) => setInstallmentAmountBcv(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-bg-primary border border-border-subtle text-sm text-text-primary tabular-nums-data focus:border-accent-sand/60 focus:outline-none"
                />
              </label>

              <label className="space-y-1">
                <span className="block text-[11px] font-display font-bold uppercase tracking-wider text-text-secondary">
                  Próximo Cobro
                </span>
                <input
                  type="date"
                  required={parsedPaid < parsedPrice}
                  value={nextDueDate}
                  onChange={(e) => setNextDueDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-bg-primary border border-border-subtle text-sm text-text-primary focus:border-accent-sand/60 focus:outline-none"
                />
              </label>
            </div>
          )}

          {(intent === 'pago_unico' || intent === 'apartada') && (
            <label className="block space-y-1">
              <span className="block text-[11px] font-display font-bold uppercase tracking-wider text-text-secondary">
                Fecha Límite / Próximo Cobro
              </span>
              <input
                type="date"
                required={parsedPaid < parsedPrice}
                value={nextDueDate}
                onChange={(e) => setNextDueDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-bg-primary border border-border-subtle text-sm text-text-primary focus:border-accent-sand/60 focus:outline-none"
              />
            </label>
          )}

          {/* Detalles del abono inicial si hay pago > 0 */}
          {parsedPaid > 0 && (
            <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-bg-primary border border-border-subtle">
              <label className="space-y-1">
                <span className="block text-[10px] font-display font-bold uppercase tracking-wider text-text-secondary">
                  Método de Pago
                </span>
                <select
                  value={paymentMethod}
                  onChange={(e) =>
                    setPaymentMethod(e.target.value as PaymentMethod)
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-bg-surface border border-border-subtle text-xs text-text-primary focus:border-accent-sand/60 focus:outline-none"
                >
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="block text-[10px] font-display font-bold uppercase tracking-wider text-text-secondary">
                  Tasa BCV Abono ({formatBs(parsedPaid * parsedRate)})
                </span>
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  value={bcvRateUsed}
                  onChange={(e) => setBcvRateUsed(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-bg-surface border border-border-subtle text-xs text-text-primary tabular-nums-data focus:border-accent-sand/60 focus:outline-none"
                />
              </label>
            </div>
          )}

          {/* Vínculo con catálogo público para descuento automático de stock */}
          <div className="space-y-2">
            <div className="space-y-1">
              <span className="flex items-center gap-1.5 text-[11px] font-display font-bold uppercase tracking-wider text-text-secondary">
                <Link2 className="w-3.5 h-3.5 text-accent-sand" />
                Producto Público Vinculado (Descuento de Stock)
              </span>
              <SearchableCombobox
                ariaLabel="Producto público vinculado"
                options={catalogProductOptions}
                value={linkedProductId}
                onChange={setLinkedProductId}
                allowEmpty
                emptyOptionLabel="No descontar del catálogo público"
                placeholder="No descontar (buscar por nombre o SKU)..."
                noResultsText="Sin productos coincidentes"
              />
            </div>

            {stockImpact && (
              <p className="text-[11px] px-3 py-2 rounded-xl bg-status-inmediata-bg border border-status-inmediata/30 text-status-inmediata-text tabular-nums-data">
                Al confirmar se descontará 1 unidad en{' '}
                <strong>{stockImpact.sku}</strong> (Talla {stockImpact.sizeKey}
                : {stockImpact.current} → {stockImpact.next}).
              </p>
            )}
          </div>

          <label className="block space-y-1">
            <span className="block text-[11px] font-display font-bold uppercase tracking-wider text-text-secondary">
              Notas (opcional)
            </span>
            <input
              type="text"
              placeholder="Referencia Pago Móvil o nota del apartado..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-bg-primary border border-border-subtle text-sm text-text-primary placeholder:text-text-secondary/50 focus:border-accent-sand/60 focus:outline-none"
            />
          </label>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-border-subtle text-xs font-display font-bold uppercase tracking-wider text-text-secondary hover:text-text-primary transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-accent-sand text-accent-ink text-xs font-display font-extrabold uppercase tracking-wider hover:opacity-90 disabled:opacity-50 transition-opacity"
            >
              {saving ? 'Registrando...' : 'Confirmar Operación'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
