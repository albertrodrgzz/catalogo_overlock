import {
  AlertTriangle,
  Link2,
  Plus,
  ShoppingBag,
  UserPlus,
  X,
} from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { AdminModalShell } from '../../../components/ui/AdminModalShell';
import type { SizeKey } from '../../../types';
import {
  distributeInitialPayment,
  formatBs,
  formatUnitSubtitleParts,
  formatUsd,
  getLocalTodayIso,
} from '../domain/calculations';
import type {
  Batch,
  CatalogProductSummary,
  CreateCustomerInput,
  Customer,
  CustomerRiskSummary,
  InventoryUnit,
  PaymentDistributionMode,
  PaymentMethod,
  RegisterMultiSaleInput,
  SaleOperationIntent,
} from '../domain/types';
import {
  buildCatalogProductComboboxOptions,
  buildCustomerComboboxOptions,
  type ComboboxOption,
} from './comboboxOptions';
import { SearchableCombobox } from './SearchableCombobox';

interface RegisterSaleModalProps {
  isOpen: boolean;
  initialUnit: InventoryUnit | null;
  availableUnits: InventoryUnit[];
  batches: Batch[];
  customers: Customer[];
  customerRisks: CustomerRiskSummary[];
  catalogProducts: CatalogProductSummary[];
  dailyBcvRate: number;
  onClose: () => void;
  onCreateCustomer: (input: CreateCustomerInput) => Promise<Customer>;
  onRegisterMultiSale: (input: RegisterMultiSaleInput) => Promise<void>;
}

interface SelectedSaleItem {
  unit: InventoryUnit;
  linkedProductId: string;
  salePriceUsd: string;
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
  initialUnit,
  availableUnits,
  batches,
  customers,
  customerRisks,
  catalogProducts,
  dailyBcvRate,
  onClose,
  onCreateCustomer,
  onRegisterMultiSale,
}: RegisterSaleModalProps) {
  const [selectedItems, setSelectedItems] = useState<SelectedSaleItem[]>(() =>
    initialUnit
      ? [
          {
            unit: initialUnit,
            linkedProductId: initialUnit.product_id ?? '',
            salePriceUsd: initialUnit.list_price_bcv.toFixed(2),
          },
        ]
      : []
  );
  const [showAddUnitPicker, setShowAddUnitPicker] = useState(
    () => !initialUnit
  );
  const [pickerValue, setPickerValue] = useState('');

  const [customerId, setCustomerId] = useState('');
  const [creatingCustomer, setCreatingCustomer] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState('');
  const [newCustomerPhone, setNewCustomerPhone] = useState('');

  const [intent, setIntent] = useState<SaleOperationIntent>('cuotas');
  const [initialPaymentBcv, setInitialPaymentBcv] = useState('0');
  const [distributionMode, setDistributionMode] =
    useState<PaymentDistributionMode>('cascade');
  const [installmentAmountBcv, setInstallmentAmountBcv] = useState(() =>
    initialUnit ? (initialUnit.list_price_bcv / 2).toFixed(2) : ''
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

  const batchNumberById = useMemo(() => {
    const map = new Map<string, number>();
    for (const b of batches) {
      map.set(b.id, b.batch_number);
    }
    return map;
  }, [batches]);

  const customerOptions = useMemo(
    () => buildCustomerComboboxOptions(customers, customerRisks),
    [customers, customerRisks]
  );

  const selectedUnitIds = useMemo(
    () => new Set(selectedItems.map((item) => item.unit.id)),
    [selectedItems]
  );

  const addableUnitOptions = useMemo<ComboboxOption<InventoryUnit>[]>(() => {
    return availableUnits
      .filter((u) => u.status === 'disponible' && !selectedUnitIds.has(u.id))
      .map((u) => {
        const batchNum = batchNumberById.get(u.batch_id);
        return {
          id: u.id,
          label: u.model_name,
          secondary: `${batchNum ? `Lote #${batchNum} · ` : ''}Talla ${u.size}${
            u.color ? ` · ${u.color}` : ''
          } · $${u.list_price_bcv.toFixed(2)}`,
          searchText: `${u.model_name} ${u.size} ${u.color} ${
            batchNum ? `lote ${batchNum}` : ''
          }`,
          data: u,
        };
      });
  }, [availableUnits, selectedUnitIds, batchNumberById]);

  const singleItem = selectedItems.length === 1 ? selectedItems[0] : null;

  const catalogProductOptions = useMemo(
    () =>
      buildCatalogProductComboboxOptions(
        catalogProducts,
        singleItem?.unit.size,
        singleItem?.unit.model_name
      ),
    [catalogProducts, singleItem?.unit.size, singleItem?.unit.model_name]
  );

  const singleLinkedProduct = useMemo(() => {
    if (!singleItem?.linkedProductId) return null;
    return (
      catalogProducts.find((p) => p.id === singleItem.linkedProductId) ?? null
    );
  }, [catalogProducts, singleItem]);

  const stockImpact = useMemo(() => {
    if (
      !singleItem ||
      !singleLinkedProduct ||
      singleLinkedProduct.modality !== 'inmediata'
    ) {
      return null;
    }
    const upper = singleItem.unit.size.trim().toUpperCase();
    if (upper !== 'S' && upper !== 'M' && upper !== 'L' && upper !== 'XL') {
      return null;
    }
    const sizeKey = upper as SizeKey;
    const current = Number(singleLinkedProduct.stock_by_size?.[sizeKey] ?? 0);
    return {
      sku: singleLinkedProduct.sku,
      sizeKey,
      current,
      next: Math.max(0, current - 1),
    };
  }, [singleItem, singleLinkedProduct]);

  const selectedCustomerRisk = useMemo(() => {
    if (creatingCustomer || !customerId) return null;
    return customerRisks.find((r) => r.customerId === customerId) ?? null;
  }, [creatingCustomer, customerId, customerRisks]);

  const totalPriceBcv = useMemo(() => {
    const sum = selectedItems.reduce(
      (acc, item) => acc + (Number(item.salePriceUsd) || 0),
      0
    );
    return Math.round((sum + Number.EPSILON) * 100) / 100;
  }, [selectedItems]);

  const parsedPaid =
    intent === 'contado'
      ? totalPriceBcv
      : Math.max(0, Number(initialPaymentBcv) || 0);
  const parsedRate = Number(bcvRateUsed) || dailyBcvRate || 1;
  const pendingTotalBcv = Math.max(
    0,
    Math.round((totalPriceBcv - parsedPaid + Number.EPSILON) * 100) / 100
  );

  const showDistributionSelector =
    selectedItems.length >= 2 && parsedPaid > 0 && parsedPaid < totalPriceBcv;

  const distributedPreview = useMemo(() => {
    if (!showDistributionSelector) return [];
    return distributeInitialPayment(
      selectedItems.map((item) => ({
        unitId: item.unit.id,
        salePriceUsd: Number(item.salePriceUsd) || 0,
      })),
      parsedPaid,
      distributionMode
    );
  }, [showDistributionSelector, selectedItems, parsedPaid, distributionMode]);

  const modalSubtitle = useMemo(() => {
    if (selectedItems.length === 0) {
      return 'Selecciona una o más prendas disponibles';
    }
    if (selectedItems.length === 1) {
      const u = selectedItems[0].unit;
      const { subtitleExtra } = formatUnitSubtitleParts(
        u.model_name,
        u.size,
        u.color
      );
      return subtitleExtra ? `${u.model_name} · ${subtitleExtra}` : u.model_name;
    }
    return `${selectedItems.length} prendas seleccionadas · ${formatUsd(totalPriceBcv)}`;
  }, [selectedItems, totalPriceBcv]);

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

  const handleAddUnit = (unitId: string) => {
    const unit = availableUnits.find((u) => u.id === unitId);
    if (!unit) return;
    setSelectedItems((prev) => [
      ...prev,
      {
        unit,
        linkedProductId: unit.product_id ?? '',
        salePriceUsd: unit.list_price_bcv.toFixed(2),
      },
    ]);
    setPickerValue('');
    setShowAddUnitPicker(false);
  };

  const handleRemoveUnit = (unitId: string) => {
    setSelectedItems((prev) => {
      const next = prev.filter((item) => item.unit.id !== unitId);
      if (next.length === 0) {
        setShowAddUnitPicker(true);
      }
      return next;
    });
  };

  const handleUpdateItemPrice = (unitId: string, nextPrice: string) => {
    setSelectedItems((prev) =>
      prev.map((item) =>
        item.unit.id === unitId ? { ...item, salePriceUsd: nextPrice } : item
      )
    );
  };

  const handleUpdateSingleLinkedProduct = (nextProductId: string) => {
    if (!singleItem) return;
    setSelectedItems((prev) =>
      prev.map((item) =>
        item.unit.id === singleItem.unit.id
          ? { ...item, linkedProductId: nextProductId }
          : item
      )
    );
  };

  if (!isOpen) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (selectedItems.length === 0) {
      setErrorMsg('Agrega al menos una prenda disponible para continuar.');
      return;
    }

    for (const item of selectedItems) {
      const price = Number(item.salePriceUsd);
      if (!Number.isFinite(price) || price <= 0) {
        setErrorMsg(
          `El precio de "${item.unit.model_name}" debe ser mayor a 0.`
        );
        return;
      }
    }

    if (parsedPaid < 0 || parsedPaid > totalPriceBcv) {
      setErrorMsg(
        'El abono inicial no puede ser negativo ni mayor al total de la operación.'
      );
      return;
    }
    if (parsedPaid > 0 && parsedRate <= 0) {
      setErrorMsg('La tasa BCV del abono debe ser mayor a 0.');
      return;
    }
    if (
      intent !== 'contado' &&
      parsedPaid < totalPriceBcv &&
      !nextDueDate
    ) {
      setErrorMsg(
        'Selecciona una fecha de próximo cobro para ventas a crédito o apartado.'
      );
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

      await onRegisterMultiSale({
        customerId: resolvedCustomerId,
        intent,
        totalInitialPaymentUsd: Number(parsedPaid.toFixed(2)),
        distributionMode,
        bcvRateUsed: Number(parsedRate.toFixed(4)),
        paymentMethod,
        installmentAmountBcv:
          intent === 'cuotas' &&
          Number.isFinite(parsedInstallment) &&
          parsedInstallment > 0
            ? Number(parsedInstallment.toFixed(2))
            : null,
        nextDueDate:
          intent === 'contado' || parsedPaid >= totalPriceBcv
            ? null
            : nextDueDate || null,
        notes,
        items: selectedItems.map((item) => ({
          unit: item.unit,
          linkedProductId: item.linkedProductId || null,
          salePriceUsd: Number((Number(item.salePriceUsd) || 0).toFixed(2)),
        })),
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
    <AdminModalShell
      isOpen={isOpen}
      onClose={onClose}
      title="Registrar Venta / Apartado"
      subtitle={modalSubtitle}
      titleId="register-sale-title"
      maxWidthClassName="md:max-w-lg"
      disableClose={saving}
      asForm
      onSubmit={handleSubmit}
      footer={
        <>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="min-h-[40px] px-4 rounded-xl border border-border-subtle text-xs font-display font-bold uppercase tracking-wider text-text-secondary hover:text-text-primary transition-colors disabled:opacity-40"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving || selectedItems.length === 0}
            className="min-h-[40px] px-4 rounded-xl bg-accent-sand text-accent-ink text-xs font-display font-extrabold uppercase tracking-wider hover:opacity-90 disabled:opacity-50 transition-opacity"
          >
            {saving
              ? 'Registrando...'
              : selectedItems.length > 1
                ? `Confirmar (${selectedItems.length} prendas)`
                : 'Confirmar Operación'}
          </button>
        </>
      }
    >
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
                <strong className="tabular-nums tabular-nums-data">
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

      {/* Lista de prendas seleccionadas (Multi-Prenda) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-display font-bold uppercase tracking-wider text-text-secondary">
            <ShoppingBag className="w-3.5 h-3.5 text-accent-sand" />
            Prendas ({selectedItems.length})
          </span>
        </div>

        {selectedItems.length > 0 && (
          <div className="space-y-2">
            {selectedItems.map((item) => {
              const batchNum = batchNumberById.get(item.unit.batch_id);
              return (
                <div
                  key={item.unit.id}
                  className="p-2.5 rounded-xl bg-bg-primary border border-border-subtle flex items-center justify-between gap-2"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-display font-bold text-xs text-text-primary truncate">
                      {item.unit.model_name}
                    </p>
                    <p className="text-[11px] text-text-secondary tabular-nums truncate">
                      Talla {item.unit.size}
                      {batchNum ? ` · Lote #${batchNum}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <label className="flex items-center gap-1 px-2 py-1 rounded-lg bg-bg-surface border border-border-subtle focus-within:border-accent-sand/60">
                      <span className="text-[10px] font-bold text-text-secondary">
                        $
                      </span>
                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        required
                        aria-label={`Precio de ${item.unit.model_name}`}
                        value={item.salePriceUsd}
                        onChange={(e) =>
                          handleUpdateItemPrice(item.unit.id, e.target.value)
                        }
                        className="w-16 bg-transparent text-right text-xs font-bold text-text-primary tabular-nums focus:outline-none"
                      />
                    </label>

                    <button
                      type="button"
                      onClick={() => handleRemoveUnit(item.unit.id)}
                      aria-label={`Quitar ${item.unit.model_name}`}
                      className="p-1.5 rounded-lg text-text-secondary hover:text-status-agotado-text hover:bg-bg-elevated transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {showAddUnitPicker ? (
          <div className="space-y-1.5 p-2.5 rounded-xl bg-bg-primary/60 border border-dashed border-accent-sand/40">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-display font-bold uppercase tracking-wider text-accent-sand">
                Agregar prenda disponible
              </span>
              {selectedItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowAddUnitPicker(false)}
                  className="text-[10px] text-text-secondary hover:text-text-primary"
                >
                  Ocultar
                </button>
              )}
            </div>
            <SearchableCombobox
              ariaLabel="Buscar prenda disponible para agregar"
              options={addableUnitOptions}
              value={pickerValue}
              onChange={handleAddUnit}
              placeholder="Buscar prenda por nombre, talla o lote..."
              noResultsText="No hay más prendas disponibles"
            />
          </div>
        ) : (
          addableUnitOptions.length > 0 && (
            <button
              type="button"
              onClick={() => setShowAddUnitPicker(true)}
              className="w-full min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-dashed border-border-subtle text-xs font-display font-bold uppercase tracking-wider text-accent-sand hover:border-accent-sand/50 hover:bg-accent-sand/5 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Agregar otra prenda</span>
            </button>
          )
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

      {/* Abono inicial + Resumen Financiero en vivo */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
              className="w-full px-3 py-2 rounded-xl bg-bg-primary border border-border-subtle text-sm text-text-primary tabular-nums focus:border-accent-sand/60 focus:outline-none"
            />
          </label>
        ) : (
          <div className="p-2.5 rounded-xl bg-status-inmediata-bg border border-status-inmediata/30 flex flex-col justify-center">
            <span className="text-[10px] font-display font-bold uppercase tracking-wider text-status-inmediata-text">
              Pago Completo
            </span>
            <span className="text-xs font-semibold text-text-primary tabular-nums">
              {formatUsd(totalPriceBcv)}
            </span>
          </div>
        )}

        <div className="p-3 rounded-xl bg-bg-primary border border-border-subtle space-y-1 text-[11px] tabular-nums">
          <div className="flex items-center justify-between text-text-secondary">
            <span>Total ({selectedItems.length} prendas)</span>
            <strong className="text-text-primary">
              {formatUsd(totalPriceBcv)}
            </strong>
          </div>
          <div className="flex items-center justify-between text-text-secondary">
            <span>Equivalente Bs.</span>
            <span>{formatBs(totalPriceBcv * parsedRate)}</span>
          </div>
          <div className="flex items-center justify-between text-text-secondary pt-1 border-t border-border-subtle/70">
            <span>Saldo pendiente</span>
            <strong
              className={
                pendingTotalBcv > 0
                  ? 'text-accent-sand'
                  : 'text-status-inmediata-text'
              }
            >
              {formatUsd(pendingTotalBcv)}
            </strong>
          </div>
        </div>
      </div>

      {/* Distribución del abono cuando hay >= 2 prendas y abono parcial */}
      {showDistributionSelector && (
        <div className="p-3 rounded-xl bg-bg-primary border border-accent-sand/30 space-y-2">
          <span className="block text-[10px] font-display font-bold uppercase tracking-wider text-accent-sand">
            ¿Cómo distribuir el abono inicial?
          </span>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setDistributionMode('cascade')}
              className={`px-2.5 py-2 rounded-lg text-[11px] font-display font-bold border text-left transition-colors ${
                distributionMode === 'cascade'
                  ? 'bg-accent-sand text-accent-ink border-accent-sand'
                  : 'bg-bg-surface text-text-secondary border-border-subtle hover:text-text-primary'
              }`}
            >
              Cubrir prenda por prenda
            </button>
            <button
              type="button"
              onClick={() => setDistributionMode('proportional')}
              className={`px-2.5 py-2 rounded-lg text-[11px] font-display font-bold border text-left transition-colors ${
                distributionMode === 'proportional'
                  ? 'bg-accent-sand text-accent-ink border-accent-sand'
                  : 'bg-bg-surface text-text-secondary border-border-subtle hover:text-text-primary'
              }`}
            >
              Repartir entre todas (Apartado)
            </button>
          </div>
          <div className="space-y-1 pt-1 border-t border-border-subtle/70">
            {distributedPreview.map((dist, idx) => {
              const item = selectedItems[idx];
              if (!item) return null;
              return (
                <div
                  key={dist.unitId}
                  className="flex items-center justify-between text-[11px] text-text-secondary tabular-nums"
                >
                  <span className="truncate pr-2">{item.unit.model_name}</span>
                  <span className="shrink-0 text-text-primary font-medium">
                    Abono ${dist.initialPaymentUsd.toFixed(2)} · Pend. $
                    {dist.pendingUsd.toFixed(2)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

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
              className="w-full px-3 py-2 rounded-xl bg-bg-primary border border-border-subtle text-sm text-text-primary tabular-nums focus:border-accent-sand/60 focus:outline-none"
            />
          </label>

          <label className="space-y-1">
            <span className="block text-[11px] font-display font-bold uppercase tracking-wider text-text-secondary">
              Próximo Cobro
            </span>
            <input
              type="date"
              required={parsedPaid < totalPriceBcv}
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
            required={parsedPaid < totalPriceBcv}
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
              className="w-full px-2.5 py-1.5 rounded-lg bg-bg-surface border border-border-subtle text-xs text-text-primary tabular-nums focus:border-accent-sand/60 focus:outline-none"
            />
          </label>
        </div>
      )}

      {/* Vínculo con catálogo público cuando hay 1 prenda seleccionada */}
      {singleItem && (
        <div className="space-y-2">
          <div className="space-y-1">
            <span className="flex items-center gap-1.5 text-[11px] font-display font-bold uppercase tracking-wider text-text-secondary">
              <Link2 className="w-3.5 h-3.5 text-accent-sand" />
              Producto Público Vinculado (Descuento de Stock)
            </span>
            <SearchableCombobox
              ariaLabel="Producto público vinculado"
              options={catalogProductOptions}
              value={singleItem.linkedProductId}
              onChange={handleUpdateSingleLinkedProduct}
              allowEmpty
              emptyOptionLabel="No descontar del catálogo público"
              placeholder="No descontar (buscar por nombre o SKU)..."
              noResultsText="Sin productos coincidentes"
            />
          </div>

          {stockImpact && (
            <p className="text-[11px] px-3 py-2 rounded-xl bg-status-inmediata-bg border border-status-inmediata/30 text-status-inmediata-text tabular-nums">
              Al confirmar se descontará 1 unidad en{' '}
              <strong>{stockImpact.sku}</strong> (Talla {stockImpact.sizeKey}:{' '}
              {stockImpact.current} → {stockImpact.next}).
            </p>
          )}
        </div>
      )}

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
    </AdminModalShell>
  );
}
