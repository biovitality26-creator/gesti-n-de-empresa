import { useMemo, useState } from 'react';
import { AgentView } from './components/AgentView';
import { CashFlowView } from './components/CashFlowView';
import { CostingView } from './components/CostingView';
import { CrmView } from './components/CrmView';
import { InvoicesView } from './components/InvoicesView';
import { KnowledgeBaseView } from './components/KnowledgeBaseView';
import { ScheduleView } from './components/ScheduleView';
import { Sidebar } from './components/Sidebar';
import { useClimaFlowStore } from './hooks/useClimaFlowStore';
import { DayKey, ModuleId } from './types';

export default function App() {
  const {
    state,
    appendMessages,
    bookAppointmentFromChat,
    bookCustomAppointmentFromChat,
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

  const [activeModule, setActiveModule] = useState<ModuleId>('agente');
  const [focusedChatId, setFocusedChatId] = useState<string | undefined>(undefined);
  const [scheduleDayFilter, setScheduleDayFilter] = useState<'todas' | DayKey>('todas');

  const newLeadsCount = useMemo(
    () => state.leads.filter((l) => l.status === 'Nueva').length,
    [state.leads]
  );

  const todayOrdersCount = useMemo(
    () => state.orders.filter((o) => o.day === 'hoy').length,
    [state.orders]
  );

  function handleOpenChat(chatId: string) {
    setFocusedChatId(chatId);
    setActiveModule('agente');
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-light-surface text-light-on-surface">
      <Sidebar
        activeModule={activeModule}
        onSelectModule={setActiveModule}
        newLeadsCount={newLeadsCount}
        todayOrdersCount={todayOrdersCount}
        activeTechsCount={3}
      />

      {activeModule === 'agente' && (
        <AgentView
          chats={state.chats}
          slots={state.slots}
          knowledgeBase={state.knowledgeBase}
          initialChatId={focusedChatId}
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
    </div>
  );
}
