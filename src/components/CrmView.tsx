import { FormEvent, useMemo, useState } from 'react';
import { ChatChannel, CrmLead, LeadStatus } from '../types';
import { MaterialIcon } from './MaterialIcon';

interface CrmViewProps {
  leads: CrmLead[];
  onUpdateLeadStatus: (leadId: string, status: LeadStatus) => void;
  onAddLead: (lead: Omit<CrmLead, 'id' | 'receivedAt' | 'status'>) => void;
  onOpenChat?: (chatId: string) => void;
}

const LEAD_STATUS_BADGE: Record<LeadStatus, string> = {
  Nueva: 'bg-status-progress-bg text-status-progress-fg',
  'En contacto': 'bg-status-pending-bg text-status-pending-fg',
  Agendada: 'bg-status-done-bg text-status-done-fg',
  Descartada: 'bg-status-revisit-bg text-status-revisit-fg',
};

const PRIORITY_CLASS: Record<CrmLead['priority'], string> = {
  Alta: 'text-status-revisit-fg',
  Media: 'text-status-progress-fg',
  Baja: 'text-light-on-surface-variant',
};

export function CrmView({
  leads,
  onUpdateLeadStatus,
  onAddLead,
  onOpenChat,
}: CrmViewProps) {
  const [filterStatus, setFilterStatus] = useState<'Todas' | LeadStatus>('Todas');
  const [query, setQuery] = useState('');
  const [showNewForm, setShowNewForm] = useState(false);

  const [client, setClient] = useState('');
  const [contact, setContact] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [channel, setChannel] = useState<ChatChannel | 'Teléfono'>('WhatsApp');
  const [equipment, setEquipment] = useState('');
  const [issue, setIssue] = useState('');
  const [priority, setPriority] = useState<CrmLead['priority']>('Media');
  const [estimatedValue, setEstimatedValue] = useState('140');

  const filteredLeads = useMemo(() => {
    const q = query.trim().toLowerCase();
    return leads.filter((lead) => {
      if (filterStatus !== 'Todas' && lead.status !== filterStatus) return false;
      if (!q) return true;
      return (
        lead.client.toLowerCase().includes(q) ||
        lead.contact.toLowerCase().includes(q) ||
        lead.phone.toLowerCase().includes(q) ||
        (lead.address?.toLowerCase().includes(q) ?? false) ||
        lead.equipment.toLowerCase().includes(q) ||
        lead.issue.toLowerCase().includes(q)
      );
    });
  }, [leads, filterStatus, query]);

  const totals = useMemo(() => {
    const nuevas = leads.filter((l) => l.status === 'Nueva').length;
    const agendadas = leads.filter((l) => l.status === 'Agendada').length;
    const pipeline = leads
      .filter((l) => l.status !== 'Descartada')
      .reduce((sum, l) => sum + l.estimatedValue, 0);
    return { nuevas, agendadas, pipeline };
  }, [leads]);

  function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!client.trim() || !issue.trim()) return;
    onAddLead({
      client: client.trim(),
      contact: contact.trim() || client.trim(),
      phone: phone.trim() || '+58 412 000 0000',
      address: address.trim() || undefined,
      channel,
      equipment: equipment.trim() || 'Por identificar',
      issue: issue.trim(),
      priority,
      estimatedValue: Math.max(0, Number(estimatedValue) || 0),
    });
    setClient('');
    setContact('');
    setPhone('');
    setAddress('');
    setEquipment('');
    setIssue('');
    setEstimatedValue('140');
    setShowNewForm(false);
  }

  return (
    <main className="flex-1 min-w-0 flex flex-col p-page-margin gap-gutter-lg">
      <header className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Solicitudes CRM
          </h1>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Seguimiento de prospectos HVAC entrantes desde WhatsApp, web y teléfono.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowNewForm((v) => !v)}
          className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change cursor-pointer whitespace-nowrap shrink-0"
        >
          <MaterialIcon name={showNewForm ? 'close' : 'add'} className="text-title-md" />
          <span className="font-label text-label-lg">
            {showNewForm ? 'Cancelar' : 'Nueva solicitud'}
          </span>
        </button>
      </header>

      {/* KPIs */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
        <div className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Pendientes de respuesta
          </span>
          <span className="font-headline text-headline-lg text-light-on-surface tabular-nums">
            {totals.nuevas}
          </span>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Solicitudes en estado Nueva
          </span>
        </div>

        <div className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Convertidas a cita
          </span>
          <span className="font-headline text-headline-lg text-light-secondary tabular-nums">
            {totals.agendadas}
          </span>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Agendadas en cuadrilla
          </span>
        </div>

        <div className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Valor estimado en cartera
          </span>
          <span className="font-headline text-headline-lg text-light-primary tabular-nums">
            $ {totals.pipeline.toLocaleString('en-US', { minimumFractionDigits: 2 })}
          </span>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Diagnósticos, mantenimientos e instalaciones
          </span>
        </div>
      </section>

      {showNewForm && (
        <form
          onSubmit={handleCreate}
          className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg grid grid-cols-1 md:grid-cols-3 gap-gutter-md"
        >
          <div className="flex flex-col gap-gutter-xs">
            <label className="font-label text-label-sm text-light-on-surface-variant">
              Cliente o empresa
            </label>
            <input
              required
              value={client}
              onChange={(e) => setClient(e.target.value)}
              placeholder="Ej. Clínica Miraflores"
              className="rounded border border-light-outline-variant bg-light-surface px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
            />
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <label className="font-label text-label-sm text-light-on-surface-variant">
              Contacto y teléfono
            </label>
            <div className="grid grid-cols-2 gap-gutter-xs">
              <input
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="Nombre"
                className="rounded border border-light-outline-variant bg-light-surface px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
              />
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+51 ..."
                className="rounded border border-light-outline-variant bg-light-surface px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
              />
            </div>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <label className="font-label text-label-sm text-light-on-surface-variant">
              Canal / Prioridad
            </label>
            <div className="grid grid-cols-2 gap-gutter-xs">
              <select
                value={channel}
                onChange={(e) => setChannel(e.target.value as ChatChannel | 'Teléfono')}
                className="rounded border border-light-outline-variant bg-light-surface px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
              >
                <option value="WhatsApp">WhatsApp</option>
                <option value="Web">Web</option>
                <option value="Teléfono">Teléfono</option>
              </select>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as CrmLead['priority'])}
                className="rounded border border-light-outline-variant bg-light-surface px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
              >
                <option value="Alta">Alta</option>
                <option value="Media">Media</option>
                <option value="Baja">Baja</option>
              </select>
            </div>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <label className="font-label text-label-sm text-light-on-surface-variant">
              Equipo HVAC
            </label>
            <input
              value={equipment}
              onChange={(e) => setEquipment(e.target.value)}
              placeholder="Ej. Split Inverter 24,000 BTU"
              className="rounded border border-light-outline-variant bg-light-surface px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
            />
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <label className="font-label text-label-sm text-light-on-surface-variant">
              Dirección exacta
            </label>
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Ej. Catia La Mar, Edo. La Guaira"
              className="rounded border border-light-outline-variant bg-light-surface px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
            />
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <label className="font-label text-label-sm text-light-on-surface-variant">
              Detalle de la solicitud
            </label>
            <input
              required
              value={issue}
              onChange={(e) => setIssue(e.target.value)}
              placeholder="Ej. No enfría y gotea agua"
              className="rounded border border-light-outline-variant bg-light-surface px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
            />
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <label className="font-label text-label-sm text-light-on-surface-variant">
              Valor estimado (USD)
            </label>
            <div className="flex items-center gap-gutter-sm">
              <input
                type="number"
                min="0"
                step="5"
                value={estimatedValue}
                onChange={(e) => setEstimatedValue(e.target.value)}
                className="flex-1 rounded border border-light-outline-variant bg-light-surface px-gutter-md py-gutter-sm font-mono text-mono-md text-light-on-surface tabular-nums focus:outline-none focus:border-light-primary"
              />
              <button
                type="submit"
                className="px-gutter-lg py-gutter-sm rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors whitespace-nowrap cursor-pointer"
              >
                Guardar
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Barra de filtros */}
      <section className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div
          role="tablist"
          aria-label="Filtrar solicitudes por estado"
          className="inline-flex flex-wrap items-center gap-gutter-xs p-gutter-xs rounded-full bg-light-surface-container border border-light-outline-variant"
        >
          {(['Todas', 'Nueva', 'En contacto', 'Agendada', 'Descartada'] as const).map((status) => (
            <button
              key={status}
              type="button"
              role="tab"
              aria-selected={filterStatus === status}
              onClick={() => setFilterStatus(status)}
              className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-sm transition-colors whitespace-nowrap cursor-pointer ${
                filterStatus === status
                  ? 'bg-light-surface-container-lowest text-light-primary border border-light-outline-variant'
                  : 'text-light-on-surface-variant hover:text-light-on-surface border border-transparent'
              }`}
            >
              {status}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <MaterialIcon
            name="search"
            className="text-title-md text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar cliente o equipo..."
            className="w-full rounded-full border border-light-outline-variant bg-light-surface-container-lowest pl-9 pr-gutter-md py-gutter-xs font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
          />
        </div>
      </section>

      {/* Tabla de solicitudes */}
      <section className="rounded bg-light-surface-container-lowest border border-light-outline-variant overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[780px]">
          <thead>
            <tr className="bg-light-surface-container-low border-b border-light-outline-variant font-label text-label-sm text-light-on-surface-variant">
              <th className="py-gutter-md px-gutter-lg font-medium">Solicitud</th>
              <th className="py-gutter-md px-gutter-md font-medium">Cliente / Equipo</th>
              <th className="py-gutter-md px-gutter-md font-medium">Canal</th>
              <th className="py-gutter-md px-gutter-md font-medium">Prioridad</th>
              <th className="py-gutter-md px-gutter-md font-medium text-right">Estimado</th>
              <th className="py-gutter-md px-gutter-md font-medium">Estado</th>
              <th className="py-gutter-md px-gutter-lg font-medium text-right">Acción</th>
            </tr>
          </thead>
          <tbody>
            {filteredLeads.length === 0 ? (
              <tr>
                <td
                  colSpan={7}
                  className="py-section px-gutter-lg text-center font-body text-body-md text-light-on-surface-variant"
                >
                  No hay solicitudes que coincidan con el filtro seleccionado.
                </td>
              </tr>
            ) : (
              filteredLeads.map((lead) => (
                <tr
                  key={lead.id}
                  className="border-b last:border-b-0 border-light-outline-variant hover:bg-light-surface-container-low/60 transition-colors"
                >
                  <td className="py-gutter-md px-gutter-lg align-top">
                    <div className="flex flex-col gap-0.5">
                      <span className="font-mono text-mono-sm text-light-primary tabular-nums">
                        {lead.id}
                        {lead.orderId ? ` · ${lead.orderId}` : ''}
                      </span>
                      <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                        {lead.receivedAt}
                      </span>
                    </div>
                  </td>
                  <td className="py-gutter-md px-gutter-md align-top">
                    <div className="flex flex-col gap-0.5">
                      <span className="font-title text-title-md text-light-on-surface">
                        {lead.client}
                      </span>
                      <span className="font-body text-body-sm text-light-on-surface-variant">
                        {lead.equipment} · {lead.issue}
                      </span>
                      <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                        {lead.contact && lead.contact !== lead.client ? `${lead.contact} · ` : ''}
                        {lead.phone}
                        {lead.address ? ` · ${lead.address}` : ''}
                      </span>
                    </div>
                  </td>
                  <td className="py-gutter-md px-gutter-md align-top">
                    <span className="font-body text-body-sm text-light-on-surface whitespace-nowrap">
                      {lead.channel}
                    </span>
                  </td>
                  <td className="py-gutter-md px-gutter-md align-top">
                    <span className={`font-label text-label-sm ${PRIORITY_CLASS[lead.priority]}`}>
                      {lead.priority}
                    </span>
                  </td>
                  <td className="py-gutter-md px-gutter-md align-top text-right font-mono text-mono-md text-light-on-surface tabular-nums whitespace-nowrap">
                    $ {lead.estimatedValue.toFixed(2)}
                  </td>
                  <td className="py-gutter-md px-gutter-md align-top">
                    <select
                      value={lead.status}
                      aria-label={`Estado de ${lead.client}`}
                      onChange={(e) => onUpdateLeadStatus(lead.id, e.target.value as LeadStatus)}
                      className={`rounded-full px-gutter-md py-0.5 font-label text-label-sm border border-light-outline-variant focus:outline-none cursor-pointer ${LEAD_STATUS_BADGE[lead.status]}`}
                    >
                      <option value="Nueva">Nueva</option>
                      <option value="En contacto">En contacto</option>
                      <option value="Agendada">Agendada</option>
                      <option value="Descartada">Descartada</option>
                    </select>
                  </td>
                  <td className="py-gutter-md px-gutter-lg align-top text-right">
                    {lead.linkedChatId && onOpenChat ? (
                      <button
                        type="button"
                        onClick={() => onOpenChat(lead.linkedChatId!)}
                        className="inline-flex items-center gap-1 px-gutter-md py-gutter-xs rounded-full border border-light-primary text-light-primary hover:bg-status-progress-bg font-label text-label-sm transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <MaterialIcon name="chat" className="text-body-md" />
                        Abrir chat
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onUpdateLeadStatus(lead.id, 'En contacto')}
                        className="font-label text-label-sm text-light-on-surface-variant hover:text-light-primary underline whitespace-nowrap cursor-pointer"
                      >
                        Marcar contacto
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>
    </main>
  );
}
