import {
  HandCoins,
  History,
  Layers,
  LayoutDashboard,
  RefreshCw,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { TRIGGER_SYNC_EVENT } from '../../lib/syncStatusBus';
import { ClientesRiesgoView } from './components/ClientesRiesgoView';
import { CobrosMorososView } from './components/CobrosMorososView';
import { FinanzasDashboardView } from './components/FinanzasDashboardView';
import { HistorialMovimientosView } from './components/HistorialMovimientosView';
import { LotesStockView } from './components/LotesStockView';
import { NewBatchModal } from './components/NewBatchModal';
import { NewUnitModal } from './components/NewUnitModal';
import { RegisterPaymentModal } from './components/RegisterPaymentModal';
import { RegisterSaleModal } from './components/RegisterSaleModal';
import {
  buildCustomerRiskList,
  calculateExecutiveKpis,
} from './domain/calculations';
import type {
  Batch,
  CreateBatchInput,
  CreateCustomerInput,
  CreateInventoryUnitInput,
  FinanzasSnapshot,
  InventoryUnit,
  RegisterPaymentInput,
  RegisterSaleInput,
  SalesLedgerRow,
} from './domain/types';
import {
  finanzasRepository,
  getSavedDailyBcvRate,
  saveDailyBcvRate,
} from './repositories/finanzasRepository';

type FinanzasSubTab =
  | 'dashboard'
  | 'cobros'
  | 'clientes'
  | 'lotes'
  | 'historial';

const SUB_TABS: Array<{
  id: FinanzasSubTab;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'dashboard', label: 'Ejecutivo', icon: LayoutDashboard },
  { id: 'cobros', label: 'Cobros', icon: HandCoins },
  { id: 'clientes', label: 'Clientes', icon: Users },
  { id: 'lotes', label: 'Lotes y Stock', icon: Layers },
  { id: 'historial', label: 'Historial', icon: History },
];

export function FinanzasPage() {
  const [activeTab, setActiveTab] = useState<FinanzasSubTab>('dashboard');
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
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [newBatchOpen, setNewBatchOpen] = useState(false);
  const [unitModalBatch, setUnitModalBatch] = useState<Batch | null>(null);
  const [saleModalUnit, setSaleModalUnit] = useState<InventoryUnit | null>(
    null
  );
  const [paymentModalSale, setPaymentModalSale] =
    useState<SalesLedgerRow | null>(null);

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

  useEffect(() => {
    if (!toastMsg) return;
    const timer = window.setTimeout(() => setToastMsg(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toastMsg]);

  const handleDailyBcvRateChange = (nextRate: number) => {
    setDailyBcvRate(nextRate);
    saveDailyBcvRate(nextRate);
  };

  const kpis = useMemo(
    () =>
      calculateExecutiveKpis(snapshot.ledger, snapshot.units, dailyBcvRate),
    [snapshot.ledger, snapshot.units, dailyBcvRate]
  );

  const customerRisks = useMemo(
    () => buildCustomerRiskList(snapshot.customers, snapshot.ledger),
    [snapshot.customers, snapshot.ledger]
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

  const handleRegisterSale = async (input: RegisterSaleInput) => {
    const { catalogStockDecremented } =
      await finanzasRepository.registerUnitSale(input);
    await loadSnapshot();
    setToastMsg(
      catalogStockDecremented
        ? 'Operación registrada y stock público descontado automáticamente.'
        : 'Operación registrada correctamente en el libro mayor.'
    );
  };

  const handleRegisterPayment = async (input: RegisterPaymentInput) => {
    const { isSettled } = await finanzasRepository.registerPayment(input);
    await loadSnapshot();
    setToastMsg(
      isSettled
        ? 'Abono registrado. ¡Prenda liquidada al 100%!'
        : 'Abono registrado correctamente en el libro mayor.'
    );
  };

  return (
    <div className="space-y-6">
      {/* Header + Sub-navegación */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-display font-extrabold text-xl uppercase tracking-tight text-text-primary">
              Finanzas / ERP
            </h1>
            <p className="text-xs text-text-secondary">
              Lotes, inventario físico, cobranzas, riesgo de crédito e historial
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadSnapshot()}
            disabled={refreshing}
            aria-label="Actualizar datos financieros"
            className="p-2.5 rounded-full bg-[#141414]/92 border border-[#262626]/90 text-text-secondary hover:text-text-primary transition-colors disabled:opacity-50 shrink-0"
          >
            <RefreshCw
              className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`}
            />
          </button>
        </div>

        {/* Sub-tabs horizontales aptos para móvil 360px+ */}
        <div
          role="tablist"
          aria-label="Módulos de Finanzas"
          className="flex items-center gap-1 p-1 rounded-2xl sm:rounded-full bg-[#141414]/92 backdrop-blur-sm border border-[#262626]/90 overflow-x-auto no-scrollbar self-stretch sm:self-start"
        >
          {SUB_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 sm:py-1.5 rounded-xl sm:rounded-full text-[11px] font-display font-bold uppercase tracking-wider whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-accent-sand text-accent-ink'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
                {tab.id === 'cobros' && !loading && kpis.overdueUnitsCount > 0 && (
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[9px] font-extrabold tabular-nums-data ${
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
        </div>
      </div>

      {toastMsg && (
        <div
          role="status"
          className="p-3.5 rounded-2xl bg-status-inmediata-bg border border-status-inmediata/35 text-xs font-medium text-status-inmediata-text"
        >
          {toastMsg}
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-status-agotado-bg border border-status-agotado/40 text-xs text-status-agotado-text"
        >
          {errorMsg}
        </div>
      )}

      {activeTab === 'dashboard' && (
        <FinanzasDashboardView
          kpis={kpis}
          dailyBcvRate={dailyBcvRate}
          onDailyBcvRateChange={handleDailyBcvRateChange}
          loading={loading}
        />
      )}

      {activeTab === 'cobros' && (
        <CobrosMorososView
          ledger={snapshot.ledger}
          dailyBcvRate={dailyBcvRate}
          loading={loading}
          onOpenRegisterPayment={(sale) => setPaymentModalSale(sale)}
        />
      )}

      {activeTab === 'clientes' && (
        <ClientesRiesgoView
          customers={snapshot.customers}
          ledger={snapshot.ledger}
          dailyBcvRate={dailyBcvRate}
          loading={loading}
        />
      )}

      {activeTab === 'lotes' && (
        <LotesStockView
          batches={snapshot.batches}
          units={snapshot.units}
          ledger={snapshot.ledger}
          catalogProducts={snapshot.catalogProducts}
          loading={loading}
          onOpenNewBatch={() => setNewBatchOpen(true)}
          onOpenNewUnit={(batch) => setUnitModalBatch(batch)}
          onOpenRegisterSale={(unit) => setSaleModalUnit(unit)}
        />
      )}

      {activeTab === 'historial' && (
        <HistorialMovimientosView
          units={snapshot.units}
          ledger={snapshot.ledger}
          payments={snapshot.payments}
          loading={loading}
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

      {saleModalUnit && (
        <RegisterSaleModal
          isOpen
          unit={saleModalUnit}
          customers={snapshot.customers}
          customerRisks={customerRisks}
          catalogProducts={snapshot.catalogProducts}
          dailyBcvRate={dailyBcvRate}
          onClose={() => setSaleModalUnit(null)}
          onCreateCustomer={handleCreateCustomer}
          onRegisterSale={handleRegisterSale}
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
    </div>
  );
}
