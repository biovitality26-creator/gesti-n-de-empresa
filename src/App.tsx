import { useEffect, useMemo, useState } from 'react';
import { AccessGate } from './components/AccessGate';
import { AccessLinksView } from './components/AccessLinksView';
import { AgentView } from './components/AgentView';
import { CashFlowView } from './components/CashFlowView';
import { CostingView } from './components/CostingView';
import { CrmView } from './components/CrmView';
import { InvoicesView } from './components/InvoicesView';
import { KnowledgeBaseView } from './components/KnowledgeBaseView';
import { PublicAgentView } from './components/PublicAgentView';
import { ScheduleView } from './components/ScheduleView';
import { Sidebar } from './components/Sidebar';
import { useClimaFlowStore } from './hooks/useClimaFlowStore';
import { AppViewMode, DayKey, ModuleId, UserRole } from './types';

const SESSION_TOKEN_KEY = 'climaflow_auth_token';

function normalizeToken(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/^\/+|\/+$/g, '');
}

function matchViewToken(raw: string): AppViewMode | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  if (
    token === 'admin' ||
    token === 'administrador' ||
    token === 'administracion' ||
    token === 'vista=admin'
  ) {
    return 'admin';
  }
  if (
    token === 'cuadrillas' ||
    token === 'cuadrilla' ||
    token === 'tecnicos' ||
    token === 'tecnico' ||
    token === 'agenda' ||
    token === 'despacho' ||
    token === 'vista=cuadrillas' ||
    token === 'vista=tecnicos' ||
    token === 'vista=tecnico'
  ) {
    return 'cuadrillas';
  }
  if (token === 'cliente' || token === 'clientes' || token === 'vista=cliente') {
    return 'cliente';
  }
  return null;
}

function readViewModeFromUrl(): AppViewMode {
  const params = new URLSearchParams(window.location.search);
  const queryValue =
    params.get('vista') || params.get('modo') || params.get('acceso') || params.get('rol') || '';
  const fromQuery = matchViewToken(queryValue);
  if (fromQuery) return fromQuery;

  const fromPath = matchViewToken(window.location.pathname);
  if (fromPath) return fromPath;

  const hashValue = window.location.hash.replace(/^#/, '');
  const fromHash = matchViewToken(hashValue);
  if (fromHash) return fromHash;

  return 'cliente';
}

function writeViewModeToUrl(mode: AppViewMode) {
  const url = new URL(window.location.href);
  if (mode === 'cliente') {
    url.searchParams.delete('vista');
  } else {
    url.searchParams.set('vista', mode);
  }
  window.history.pushState({}, '', url.toString());
}

export default function App() {
  const {
    state,
    appendMessages,
    createNewChatThread,
    bookAppointmentFromChat,
    bookCustomAppointmentFromChat,
    bookPublicAppointment,
    updateOrderStatus,
    addManualOrder,
    updateLeadStatus,
    addLead,
    updateCosting,
    toggleInvoiceStatus,
    addInvoiceRecord,
    updateKnowledgeBase,
    resetKnowledgeBase,
    resetDemoData,
  } = useClimaFlowStore();

  const [viewMode, setViewMode] = useState<AppViewMode>(() => readViewModeFromUrl());
  const [authRole, setAuthRole] = useState<UserRole | null>(null);
  const [authChecking, setAuthChecking] = useState<boolean>(() => {
    try {
      return Boolean(window.sessionStorage.getItem(SESSION_TOKEN_KEY));
    } catch {
      return false;
    }
  });

  const [activeModule, setActiveModule] = useState<ModuleId>(() =>
    readViewModeFromUrl() === 'cuadrillas' ? 'agenda' : 'agente'
  );
  const [focusedChatId, setFocusedChatId] = useState<string | undefined>(undefined);
  const [scheduleDayFilter, setScheduleDayFilter] = useState<'todas' | DayKey>('todas');

  useEffect(() => {
    const onPopState = () => {
      const nextMode = readViewModeFromUrl();
      setViewMode(nextMode);
      if (nextMode === 'cuadrillas') {
        setActiveModule((prev) => (prev === 'crm' || prev === 'agenda' ? prev : 'agenda'));
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    let cancelled = false;
    let token: string | null = null;
    try {
      token = window.sessionStorage.getItem(SESSION_TOKEN_KEY);
    } catch {
      token = null;
    }

    if (!token) {
      setAuthChecking(false);
      return;
    }

    fetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'verify', token }),
    })
      .then(async (res) => {
        if (!res.ok) {
          throw new Error('invalid');
        }
        const data = (await res.json()) as { valid?: boolean; role?: UserRole };
        if (!cancelled && data.valid && (data.role === 'admin' || data.role === 'tech')) {
          setAuthRole(data.role);
        }
      })
      .catch(() => {
        try {
          window.sessionStorage.removeItem(SESSION_TOKEN_KEY);
        } catch {
          // ignore
        }
        if (!cancelled) setAuthRole(null);
      })
      .finally(() => {
        if (!cancelled) setAuthChecking(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const newLeadsCount = useMemo(
    () => state.leads.filter((l) => l.status === 'Nueva').length,
    [state.leads]
  );

  const todayOrdersCount = useMemo(
    () => state.orders.filter((o) => o.day === 'hoy').length,
    [state.orders]
  );

  function navigateView(mode: AppViewMode) {
    setViewMode(mode);
    writeViewModeToUrl(mode);
    if (mode === 'cuadrillas') {
      setActiveModule('agenda');
    } else if (mode === 'admin') {
      setActiveModule('agente');
    }
  }

  function handleAuthenticated(role: UserRole, token: string) {
    try {
      window.sessionStorage.setItem(SESSION_TOKEN_KEY, token);
    } catch {
      // ignore
    }
    setAuthRole(role);
    if (viewMode === 'cuadrillas' || role === 'tech') {
      setActiveModule('agenda');
    } else {
      setActiveModule('agente');
    }
  }

  function handleLogout() {
    try {
      window.sessionStorage.removeItem(SESSION_TOKEN_KEY);
    } catch {
      // ignore
    }
    setAuthRole(null);
    navigateView('cliente');
  }

  function handleOpenChat(chatId: string) {
    setFocusedChatId(chatId);
    setActiveModule('agente');
  }

  // 1) Vista pública por defecto (enlace general o QR para clientes)
  if (viewMode === 'cliente') {
    return (
      <PublicAgentView
        slots={state.slots}
        knowledgeBase={state.knowledgeBase}
        onBookPublicAppointment={bookPublicAppointment}
      />
    );
  }

  // Espera breve mientras se verifica sesión existente en rutas protegidas
  if (authChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-light-surface text-light-on-surface-variant font-body text-body-md">
        Verificando acceso...
      </div>
    );
  }

  // 2) Vista de Cuadrillas (requiere código de cuadrilla o administrador)
  if (viewMode === 'cuadrillas') {
    if (!authRole) {
      return (
        <AccessGate
          targetRole="tech"
          onAuthenticated={handleAuthenticated}
          onBackToClient={() => navigateView('cliente')}
        />
      );
    }

    const techModule: ModuleId = activeModule === 'crm' ? 'crm' : 'agenda';

    return (
      <div className="min-h-screen flex flex-col lg:flex-row bg-light-surface text-light-on-surface">
        <Sidebar
          activeModule={techModule}
          onSelectModule={(mod) => {
            if (mod === 'crm' || mod === 'agenda') setActiveModule(mod);
          }}
          newLeadsCount={newLeadsCount}
          todayOrdersCount={todayOrdersCount}
          activeTechsCount={3}
          role="tech"
          onLogout={handleLogout}
        />

        {techModule === 'crm' && (
          <CrmView
            leads={state.leads}
            onUpdateLeadStatus={updateLeadStatus}
            onAddLead={addLead}
          />
        )}

        {techModule === 'agenda' && (
          <ScheduleView
            orders={state.orders}
            initialDayFilter={scheduleDayFilter}
            onUpdateOrderStatus={updateOrderStatus}
            onAddManualOrder={addManualOrder}
          />
        )}
      </div>
    );
  }

  // 3) Vista de Administrador (requiere obligatoriamente rol admin)
  if (authRole !== 'admin') {
    return (
      <AccessGate
        targetRole="admin"
        onAuthenticated={handleAuthenticated}
        onBackToClient={() => navigateView('cliente')}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-light-surface text-light-on-surface">
      <Sidebar
        activeModule={activeModule}
        onSelectModule={setActiveModule}
        newLeadsCount={newLeadsCount}
        todayOrdersCount={todayOrdersCount}
        activeTechsCount={3}
        role="admin"
        onLogout={handleLogout}
      />

      {activeModule === 'agente' && (
        <AgentView
          chats={state.chats}
          slots={state.slots}
          orders={state.orders}
          knowledgeBase={state.knowledgeBase}
          initialChatId={focusedChatId}
          onCreateChat={createNewChatThread}
          onAppendMessages={appendMessages}
          onBookAppointment={bookAppointmentFromChat}
          onBookCustomAppointment={bookCustomAppointmentFromChat}
          onOpenSchedule={(day) => {
            setScheduleDayFilter(day ?? 'todas');
            setActiveModule('agenda');
          }}
          onOpenKnowledgeBase={() => setActiveModule('conocimiento')}
        />
      )}

      {activeModule === 'crm' && (
        <CrmView
          leads={state.leads}
          onUpdateLeadStatus={updateLeadStatus}
          onAddLead={addLead}
          onOpenChat={handleOpenChat}
        />
      )}

      {activeModule === 'agenda' && (
        <ScheduleView
          orders={state.orders}
          initialDayFilter={scheduleDayFilter}
          onUpdateOrderStatus={updateOrderStatus}
          onAddManualOrder={addManualOrder}
        />
      )}

      {activeModule === 'costeo' && (
        <CostingView costings={state.costings} onUpdateCosting={updateCosting} />
      )}

      {activeModule === 'facturas' && (
        <InvoicesView
          invoices={state.invoices}
          onToggleInvoiceStatus={toggleInvoiceStatus}
          onAddInvoiceRecord={addInvoiceRecord}
        />
      )}

      {activeModule === 'finanzas' && (
        <CashFlowView invoices={state.invoices} onResetDemoData={resetDemoData} />
      )}

      {activeModule === 'conocimiento' && (
        <KnowledgeBaseView
          knowledgeBase={state.knowledgeBase}
          onUpdateKnowledgeBase={updateKnowledgeBase}
          onResetKnowledgeBase={resetKnowledgeBase}
          onOpenAgent={() => setActiveModule('agente')}
        />
      )}

      {activeModule === 'accesos' && (
        <AccessLinksView onNavigateView={(mode) => navigateView(mode)} />
      )}
    </div>
  );
}
