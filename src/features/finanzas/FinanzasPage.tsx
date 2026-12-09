import {
  HandCoins,
  Layers,
  LayoutDashboard,
  RefreshCw,
} from 'lucide-react';
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { ToastStack, type ToastItem } from '../../components/ui/Toast';
import { TRIGGER_SYNC_EVENT } from '../../lib/syncStatusBus';
import { CobranzaView, type CobranzaFilter } from './components/CobranzaView';
import {
  FinanzasDashboardView,
  type CobranzaNavigationOptions,
} from './components/FinanzasDashboardView';
import { LotesStockView } from './components/LotesStockView';
import {
  buildCustomerRiskList,
  calculateExecutiveKpis,
} from './domain/calculations';
import type {
  Batch,
  CreateBatchInput,
  CreateCustomerInput,
  CreateInventoryUnitInput,
  Customer,
  FinanzasSnapshot,
  InventoryUnit,
  PaymentRecord,
  RegisterMultiSaleInput,
  RegisterPaymentInput,
  SalesLedgerRow,
  UpdateCustomerInput,
  UpdateInventoryUnitInput,
  UpdatePaymentInput,
  UpdateSaleInput,
} from './domain/types';
import {
  finanzasRepository,
  getSavedDailyBcvRate,
  saveDailyBcvRate,
} from './repositories/finanzasRepository';

const CustomerDetailDrawer = lazy(() =>
  import('./components/CustomerDetailDrawer').then((m) => ({
    default: m.CustomerDetailDrawer,
  }))
);
const EditCustomerModal = lazy(() =>
  import('./components/EditCustomerModal').then((m) => ({
    default: m.EditCustomerModal,
  }))
);
const EditPaymentModal = lazy(() =>
  import('./components/EditPaymentModal').then((m) => ({
    default: m.EditPaymentModal,
  }))
);
const EditSaleModal = lazy(() =>
  import('./components/EditSaleModal').then((m) => ({
    default: m.EditSaleModal,
  }))
);
const EditUnitModal = lazy(() =>
  import('./components/EditUnitModal').then((m) => ({
    default: m.EditUnitModal,
  }))
);
const NewBatchModal = lazy(() =>
  import('./components/NewBatchModal').then((m) => ({
    default: m.NewBatchModal,
  }))
);
const NewUnitModal = lazy(() =>
  import('./components/NewUnitModal').then((m) => ({
    default: m.NewUnitModal,
  }))
);
const RegisterPaymentModal = lazy(() =>
  import('./components/RegisterPaymentModal').then((m) => ({
    default: m.RegisterPaymentModal,
  }))
);
const RegisterSaleModal = lazy(() =>
  import('./components/RegisterSaleModal').then((m) => ({
    default: m.RegisterSaleModal,
  }))
);

type FinanzasMainTab = 'resumen' | 'cobranza' | 'inventario';

const MAIN_TABS: Array<{
  id: FinanzasMainTab;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'resumen', label: 'Resumen', icon: LayoutDashboard },
  { id: 'cobranza', label: 'Cobranza', icon: HandCoins },
  { id: 'inventario', label: 'Inventario', icon: Layers },
];

export function FinanzasPage() {
  const [activeTab, setActiveTab] = useState<FinanzasMainTab>('resumen');
  const [cobranzaFilter, setCobranzaFilter] = useState<CobranzaFilter>('all');
  const [cobranzaSearchQuery, setCobranzaSearchQuery] = useState('');
  const [cobranzaOnlyActiveDebt, setCobranzaOnlyActiveDebt] = useState(false);
  const [snapshot, setSnapshot] = useState<FinanzasSnapshot>({
    batches: [],
    units: [],
    customers: [],
    ledger: [],
    payments: [],
    catalogProducts: [],
  });
  const [dailyBcvRate, setDailyBcvRate] = useState<number>(() =>
    getSavedDailyBcvRate()
  );
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const setToastMsg = useCallback((message: string) => {
    setToasts((prev) => [
      ...prev.slice(-2),
      { id: crypto.randomUUID(), message, variant: 'success' },
    ]);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(
    null
  );
  const [newBatchOpen, setNewBatchOpen] = useState(false);
  const [unitModalBatch, setUnitModalBatch] = useState<Batch | null>(null);
  const [editingUnit, setEditingUnit] = useState<InventoryUnit | null>(null);
  const [saleModalState, setSaleModalState] = useState<{
    isOpen: boolean;
    initialUnit: InventoryUnit | null;
  } | null>(null);
  const [paymentModalSale, setPaymentModalSale] =
    useState<SalesLedgerRow | null>(null);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [editingSale, setEditingSale] = useState<SalesLedgerRow | null>(null);
  const [editingPaymentCtx, setEditingPaymentCtx] = useState<{
    payment: PaymentRecord;
    sale: SalesLedgerRow;
  } | null>(null);

  const loadSnapshot = useCallback(async () => {
    setRefreshing(true);
    setErrorMsg(null);

    try {
      const data = await finanzasRepository.getSnapshot();
      setSnapshot(data);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Error cargando los datos de Finanzas / ERP.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    // Carga inmediata desde caché local IndexedDB para apertura instantánea offline-first
    finanzasRepository
      .getLocalSnapshot()
      .then((localData) => {
        if (cancelled) return;
        const hasCachedData =
          localData.batches.length > 0 ||
          localData.units.length > 0 ||
          localData.customers.length > 0;
        if (hasCachedData) {
          setSnapshot(localData);
          setLoading(false);
        }
      })
      .catch(() => undefined);

    finanzasRepository
      .getSnapshot()
      .then((data) => {
        if (!cancelled) setSnapshot(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(
            err instanceof Error
              ? err.message
              : 'Error cargando los datos de Finanzas / ERP.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const handleSyncTrigger = () => {
      void loadSnapshot();
    };
    window.addEventListener(TRIGGER_SYNC_EVENT, handleSyncTrigger);
    return () => {
      window.removeEventListener(TRIGGER_SYNC_EVENT, handleSyncTrigger);
    };
  }, [loadSnapshot]);

  const handleDailyBcvRateChange = (nextRate: number) => {
    setDailyBcvRate(nextRate);
    saveDailyBcvRate(nextRate);
  };

  const handleNavigateToCobranza = useCallback(
    (options: CobranzaNavigationOptions) => {
      setCobranzaFilter(options.filter ?? 'all');
      setCobranzaSearchQuery(options.searchQuery ?? '');
      setCobranzaOnlyActiveDebt(Boolean(options.onlyActiveDebt));
      setActiveTab('cobranza');
    },
    []
  );

  const kpis = useMemo(
    () =>
      calculateExecutiveKpis(snapshot.ledger, snapshot.units, dailyBcvRate),
    [snapshot.ledger, snapshot.units, dailyBcvRate]
  );

  const customerRisks = useMemo(
    () => buildCustomerRiskList(snapshot.customers, snapshot.ledger),
    [snapshot.customers, snapshot.ledger]
  );

  const selectedCustomer = useMemo(
    () =>
      selectedCustomerId
        ? snapshot.customers.find((c) => c.id === selectedCustomerId) ?? null
        : null,
    [snapshot.customers, selectedCustomerId]
  );

  const suggestedBatchNumber = useMemo(() => {
    if (snapshot.batches.length === 0) return 1;
    return (
      Math.max(...snapshot.batches.map((b) => Number(b.batch_number) || 0)) + 1
    );
  }, [snapshot.batches]);

  const handleCreateBatch = async (input: CreateBatchInput) => {
    await finanzasRepository.createBatch(input);
    await loadSnapshot();
    setToastMsg(`Lote #${input.batch_number} creado correctamente.`);
  };

  const handleCreateUnit = async (input: CreateInventoryUnitInput) => {
    await finanzasRepository.createInventoryUnit(input);
    await loadSnapshot();
    setToastMsg(`Prenda "${input.model_name}" agregada al lote.`);
  };

  const handleUpdateUnit = async (
    unitId: string,
    updates: UpdateInventoryUnitInput
  ) => {
    await finanzasRepository.updateInventoryUnit(unitId, updates);
    await loadSnapshot();
    setToastMsg('Prenda actualizada correctamente.');
  };

  const handleDeleteUnit = async (unitId: string) => {
    try {
      await finanzasRepository.deleteInventoryUnit(unitId);
      await loadSnapshot();
      setToastMsg('Prenda eliminada del inventario.');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'No se pudo eliminar la prenda.'
      );
    }
  };

  const handleCreateCustomer = async (input: CreateCustomerInput) => {
    const created = await finanzasRepository.createCustomer(input);
    setSnapshot((prev) => ({
      ...prev,
      customers: [...prev.customers, created].sort((a, b) =>
        a.full_name.localeCompare(b.full_name)
      ),
    }));
    return created;
  };

  const handleUpdateCustomer = async (
    customerId: string,
    updates: UpdateCustomerInput
  ) => {
    await finanzasRepository.updateCustomer(customerId, updates);
    await loadSnapshot();
    setToastMsg('Datos del cliente actualizados.');
  };

  const handleRegisterMultiSale = async (input: RegisterMultiSaleInput) => {
    const result = await finanzasRepository.registerMultiSale(input);
    await loadSnapshot();
    const label =
      result.itemsCount === 1
        ? `Venta registrada ($${result.totalUsd.toFixed(2)} BCV)`
        : `${result.itemsCount} prendas registradas ($${result.totalUsd.toFixed(2)} BCV)`;
    const stockNote =
      result.catalogStockDecrementedCount > 0
        ? ` · Stock descontado`
        : '';

    setToasts((prev) => [
      ...prev.slice(-2),
      {
        id: crypto.randomUUID(),
        message: `${label}${stockNote}`,
        variant: 'success',
        action: {
          label: 'Ver cliente',
          onClick: () => setSelectedCustomerId(input.customerId),
        },
      },
    ]);
  };

  const handleUpdateSale = async (
    saleId: string,
    updates: UpdateSaleInput,
    unitId: string
  ) => {
    await finanzasRepository.updateSale(saleId, updates, unitId);
    await loadSnapshot();
    setToastMsg('Venta actualizada y estatus recalculado.');
  };

  const handleCancelSale = async (saleId: string, unitId: string) => {
    await finanzasRepository.cancelSale(saleId, unitId);
    await loadSnapshot();
    setToastMsg('Venta anulada. La prenda volvió a Disponible.');
  };

  const handleRegisterPayment = async (input: RegisterPaymentInput) => {
    const { isSettled } = await finanzasRepository.registerPayment(input);
    await loadSnapshot();
    setToastMsg(
      isSettled
        ? 'Abono registrado. ¡Prenda liquidada al 100%!'
        : 'Abono registrado correctamente.'
    );
  };

  const handleUpdatePayment = async (
    paymentId: string,
    updates: UpdatePaymentInput,
    saleId: string,
    unitId: string
  ) => {
    await finanzasRepository.updatePayment(paymentId, updates, saleId, unitId);
    await loadSnapshot();
    setToastMsg('Abono actualizado y saldo recalculado.');
  };

  const handleDeletePayment = async (
    payment: PaymentRecord,
    sale: SalesLedgerRow
  ) => {
    await finanzasRepository.deletePayment(
      payment.id,
      sale.sale_id,
      sale.unit_id
    );
    await loadSnapshot();
    setToastMsg('Abono eliminado y saldo actualizado.');
  };

  return (
    <div className="space-y-5">
      {/* Cabecera y barra segmentada fija de 3 pestañas (0 scroll horizontal) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-display font-extrabold text-xl uppercase tracking-tight text-text-primary">
              Finanzas / ERP
            </h1>
            <p className="text-xs text-text-secondary">
              Control unificado de resumen, cobranza e inventario
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadSnapshot()}
            disabled={refreshing}
            aria-label="Actualizar datos financieros"
            className="p-2.5 rounded-full bg-[#141414] border border-[#262626] text-text-secondary hover:text-text-primary transition-colors disabled:opacity-50 shrink-0"
          >
            <RefreshCw
              className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`}
            />
          </button>
        </div>

        <nav
          role="tablist"
          aria-label="Módulos de Finanzas"
          className="grid grid-cols-3 w-full gap-1 p-1 rounded-2xl bg-[#141414] border border-[#262626]"
        >
          {MAIN_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center justify-center gap-1 sm:gap-1.5 px-1 sm:px-2.5 py-2.5 rounded-xl text-[11px] sm:text-xs font-display font-bold uppercase tracking-normal sm:tracking-wider transition-colors ${
                  active
                    ? 'bg-accent-sand text-accent-ink'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                <Icon className="hidden sm:block w-3.5 h-3.5 shrink-0" />
                <span className="whitespace-nowrap">{tab.label}</span>
                {tab.id === 'cobranza' &&
                  !loading &&
                  kpis.overdueUnitsCount > 0 && (
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[9px] font-extrabold tabular-nums-data shrink-0 ${
                        active
                          ? 'bg-accent-ink/15 text-accent-ink'
                          : 'bg-status-agotado-bg text-status-agotado-text'
                      }`}
                    >
                      {kpis.overdueUnitsCount}
                    </span>
                  )}
              </button>
            );
          })}
        </nav>
      </div>

      <ToastStack items={toasts} onDismiss={dismissToast} position="top" />

      {errorMsg && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-status-agotado-bg border border-status-agotado/40 text-xs text-status-agotado-text"
        >
          {errorMsg}
        </div>
      )}

      {activeTab === 'resumen' && (
        <FinanzasDashboardView
          kpis={kpis}
          ledger={snapshot.ledger}
          payments={snapshot.payments}
          dailyBcvRate={dailyBcvRate}
          onDailyBcvRateChange={handleDailyBcvRateChange}
          onSelectCustomer={(cid) => setSelectedCustomerId(cid)}
          onNavigateToCobranza={handleNavigateToCobranza}
          onEditPayment={(payment, sale) =>
            setEditingPaymentCtx({ payment, sale })
          }
          onDeletePayment={handleDeletePayment}
          loading={loading}
        />
      )}

      {activeTab === 'cobranza' && (
        <CobranzaView
          customers={snapshot.customers}
          customerRisks={customerRisks}
          ledger={snapshot.ledger}
          dailyBcvRate={dailyBcvRate}
          loading={loading}
          filter={cobranzaFilter}
          onFilterChange={setCobranzaFilter}
          searchQuery={cobranzaSearchQuery}
          onSearchQueryChange={setCobranzaSearchQuery}
          onlyActiveDebt={cobranzaOnlyActiveDebt}
          onOnlyActiveDebtChange={setCobranzaOnlyActiveDebt}
          onSelectCustomer={(cid) => setSelectedCustomerId(cid)}
          onQuickPayment={(sale) => setPaymentModalSale(sale)}
        />
      )}

      {activeTab === 'inventario' && (
        <LotesStockView
          batches={snapshot.batches}
          units={snapshot.units}
          ledger={snapshot.ledger}
          catalogProducts={snapshot.catalogProducts}
          loading={loading}
          onOpenNewBatch={() => setNewBatchOpen(true)}
          onOpenQuickSale={() => {
            const hasAvailable = snapshot.units.some(
              (u) => u.status === 'disponible'
            );
            if (hasAvailable) {
              setSaleModalState({ isOpen: true, initialUnit: null });
            } else {
              setToastMsg(
                'No hay prendas disponibles para vender. Agrega una prenda a un lote primero.'
              );
            }
          }}
          onOpenNewUnit={(batch) => setUnitModalBatch(batch)}
          onOpenRegisterSale={(unit) =>
            setSaleModalState({ isOpen: true, initialUnit: unit })
          }
          onEditUnit={(unit) => setEditingUnit(unit)}
          onDeleteUnit={handleDeleteUnit}
          onSelectCustomer={(cid) => setSelectedCustomerId(cid)}
        />
      )}

      {/* Drawers y Modales cargados bajo demanda */}
      <Suspense fallback={null}>
        {selectedCustomer && (
          <CustomerDetailDrawer
            customer={selectedCustomer}
            ledger={snapshot.ledger}
            payments={snapshot.payments}
            dailyBcvRate={dailyBcvRate}
            onClose={() => setSelectedCustomerId(null)}
            onEditCustomer={(cust) => setEditingCustomer(cust)}
            onRegisterPayment={(sale) => setPaymentModalSale(sale)}
            onEditSale={(sale) => setEditingSale(sale)}
            onCancelSale={handleCancelSale}
            onEditPayment={(payment, sale) =>
              setEditingPaymentCtx({ payment, sale })
            }
            onDeletePayment={handleDeletePayment}
          />
        )}

        {newBatchOpen && (
          <NewBatchModal
            isOpen
            suggestedBatchNumber={suggestedBatchNumber}
            onClose={() => setNewBatchOpen(false)}
            onSave={handleCreateBatch}
          />
        )}

        {unitModalBatch && (
          <NewUnitModal
            isOpen
            batch={unitModalBatch}
            catalogProducts={snapshot.catalogProducts}
            onClose={() => setUnitModalBatch(null)}
            onSave={handleCreateUnit}
          />
        )}

        {editingUnit && (
          <EditUnitModal
            unit={editingUnit}
            catalogProducts={snapshot.catalogProducts}
            onClose={() => setEditingUnit(null)}
            onSave={handleUpdateUnit}
          />
        )}

        {saleModalState?.isOpen && (
          <RegisterSaleModal
            isOpen
            initialUnit={saleModalState.initialUnit}
            availableUnits={snapshot.units}
            batches={snapshot.batches}
            customers={snapshot.customers}
            customerRisks={customerRisks}
            catalogProducts={snapshot.catalogProducts}
            dailyBcvRate={dailyBcvRate}
            onClose={() => setSaleModalState(null)}
            onCreateCustomer={handleCreateCustomer}
            onRegisterMultiSale={handleRegisterMultiSale}
          />
        )}

        {paymentModalSale && (
          <RegisterPaymentModal
            isOpen
            sale={paymentModalSale}
            dailyBcvRate={dailyBcvRate}
            onClose={() => setPaymentModalSale(null)}
            onConfirm={handleRegisterPayment}
          />
        )}

        {editingCustomer && (
          <EditCustomerModal
            customer={editingCustomer}
            onClose={() => setEditingCustomer(null)}
            onSave={handleUpdateCustomer}
          />
        )}

        {editingSale && (
          <EditSaleModal
            sale={editingSale}
            customers={snapshot.customers}
            customerRisks={customerRisks}
            onClose={() => setEditingSale(null)}
            onCreateCustomer={handleCreateCustomer}
            onSave={handleUpdateSale}
          />
        )}

        {editingPaymentCtx && (
          <EditPaymentModal
            payment={editingPaymentCtx.payment}
            sale={editingPaymentCtx.sale}
            dailyBcvRate={dailyBcvRate}
            onClose={() => setEditingPaymentCtx(null)}
            onSave={handleUpdatePayment}
          />
        )}
      </Suspense>
    </div>
  );
}
