import { FormEvent, useEffect, useMemo, useState } from 'react';
import { CREWS } from '../data/initialData';
import { DayKey, OrderStatus, ServiceOrder } from '../types';
import { getDayLabel, getDayTabLabel } from '../utils/dates';
import { MaterialIcon } from './MaterialIcon';

interface ScheduleViewProps {
  orders: ServiceOrder[];
  initialDayFilter?: 'todas' | DayKey;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => void;
  onAddManualOrder: (input: {
    client: string;
    phone: string;
    address?: string;
    equipment: string;
    service: string;
    day: DayKey;
    time: string;
    tech: string;
    crew: string;
    estimatedPrice: number;
  }) => ServiceOrder;
}

const ORDER_STATUS_STYLE: Record<OrderStatus, string> = {
  Pendiente: 'bg-status-pending-bg text-status-pending-fg',
  'En curso': 'bg-status-progress-bg text-status-progress-fg',
  Completada: 'bg-status-done-bg text-status-done-fg',
  Reprogramar: 'bg-status-revisit-bg text-status-revisit-fg',
};

export function ScheduleView({
  orders,
  initialDayFilter,
  onUpdateOrderStatus,
  onAddManualOrder,
}: ScheduleViewProps) {
  const [dayFilter, setDayFilter] = useState<'todas' | DayKey>(initialDayFilter ?? 'todas');
  const [statusFilter, setStatusFilter] = useState<'Todas' | OrderStatus>('Todas');
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    if (initialDayFilter) {
      setDayFilter(initialDayFilter);
    }
  }, [initialDayFilter]);

  const dayCounts = useMemo(
    () => ({
      hoy: orders.filter((o) => o.day === 'hoy').length,
      manana: orders.filter((o) => o.day === 'manana').length,
      todas: orders.length,
    }),
    [orders]
  );

  const [client, setClient] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [equipment, setEquipment] = useState('');
  const [service, setService] = useState('');
  const [day, setDay] = useState<DayKey>('hoy');
  const [time, setTime] = useState('16:00 – 18:00');
  const [selectedCrewIdx, setSelectedCrewIdx] = useState(0);
  const [estimatedPrice, setEstimatedPrice] = useState('120');
  const [createdNotice, setCreatedNotice] = useState<string | null>(null);

  const todayTabLabel = getDayTabLabel('hoy');
  const tomorrowTabLabel = getDayTabLabel('manana');

  const filtered = useMemo(() => {
    return orders.filter((order) => {
      if (dayFilter !== 'todas' && order.day !== dayFilter) return false;
      if (statusFilter !== 'Todas' && order.status !== statusFilter) return false;
      return true;
    });
  }, [orders, dayFilter, statusFilter]);

  const crewSummary = useMemo(() => {
    return CREWS.map((c) => {
      const assigned = orders.filter((o) => o.tech === c.tech && o.day === 'hoy');
      const completed = assigned.filter((o) => o.status === 'Completada').length;
      const active = assigned.filter((o) => o.status === 'En curso').length;
      return { ...c, total: assigned.length, completed, active };
    });
  }, [orders]);

  function handleCreateOrder(e: FormEvent) {
    e.preventDefault();
    if (!client.trim() || !service.trim()) return;
    const crew = CREWS[selectedCrewIdx] ?? CREWS[0];
    const created = onAddManualOrder({
      client: client.trim(),
      phone: phone.trim() || '+51 990 000 000',
      address: address.trim() || undefined,
      equipment: equipment.trim() || 'Split Inverter 18,000 BTU',
      service: service.trim(),
      day,
      time: time.trim() || '16:00 – 18:00',
      tech: crew.tech,
      crew: crew.crew,
      estimatedPrice: Math.max(0, Number(estimatedPrice) || 0),
    });
    setDayFilter(created.day);
    setStatusFilter('Todas');
    setCreatedNotice(
      `Orden ${created.id} agregada para ${created.day === 'hoy' ? todayTabLabel : tomorrowTabLabel} · ${created.time} (${created.tech}).`
    );
    window.setTimeout(() => setCreatedNotice(null), 5000);
    setClient('');
    setPhone('');
    setAddress('');
    setEquipment('');
    setService('');
    setShowForm(false);
  }

  return (
    <main className="flex-1 min-w-0 flex flex-col p-page-margin gap-gutter-lg">
      <header className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Agenda y Despacho
          </h1>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Control diario de órdenes de servicio HVAC y asignación en tiempo real por cuadrilla.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors whitespace-nowrap cursor-pointer"
        >
          <MaterialIcon name={showForm ? 'close' : 'event_available'} className="text-title-md" />
          <span className="font-label text-label-lg">
            {showForm ? 'Cancelar' : 'Nueva orden'}
          </span>
        </button>
      </header>

      {/* Carga de cuadrillas hoy */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
        {crewSummary.map((c) => (
          <div
            key={c.id}
            className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex flex-col justify-between gap-gutter-xs"
          >
            <div className="flex items-center justify-between gap-gutter-xs">
              <span className="font-title text-title-md text-light-on-surface truncate">
                {c.crew}
              </span>
              <span className="font-mono text-mono-sm text-light-primary tabular-nums shrink-0">
                {c.total} OS
              </span>
            </div>
            <span className="font-body text-body-sm text-light-on-surface text-pretty">
              {c.zones}
            </span>
            <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
              {c.tech} · {c.completed} completadas · {c.active} en curso
            </span>
          </div>
        ))}
      </section>

      {createdNotice && (
        <div
          role="status"
          className="rounded bg-status-done-bg border border-light-outline-variant px-gutter-md py-gutter-sm flex items-center gap-gutter-sm"
        >
          <MaterialIcon name="check_circle" className="text-title-md text-status-done-fg shrink-0" />
          <span className="font-body text-body-sm text-status-done-fg">{createdNotice}</span>
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleCreateOrder}
          className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg grid grid-cols-1 md:grid-cols-3 gap-gutter-md"
        >
          <input
            required
            value={client}
            onChange={(e) => setClient(e.target.value)}
            placeholder="Cliente"
            className="rounded border border-light-outline-variant bg-light-surface px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
          />
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Teléfono (+51 ...)"
            className="rounded border border-light-outline-variant bg-light-surface px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
          />
          <input
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Dirección exacta"
            className="rounded border border-light-outline-variant bg-light-surface px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
          />
          <input
            value={equipment}
            onChange={(e) => setEquipment(e.target.value)}
            placeholder="Equipo (ej. Cassette 36,000 BTU)"
            className="rounded border border-light-outline-variant bg-light-surface px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
          />
          <input
            required
            value={service}
            onChange={(e) => setService(e.target.value)}
            placeholder="Servicio a realizar"
            className="rounded border border-light-outline-variant bg-light-surface px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
          />
          <div className="grid grid-cols-2 gap-gutter-xs">
            <select
              value={day}
              onChange={(e) => setDay(e.target.value as DayKey)}
              className="rounded border border-light-outline-variant bg-light-surface px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
            >
              <option value="hoy">{todayTabLabel}</option>
              <option value="manana">{tomorrowTabLabel}</option>
            </select>
            <input
              value={time}
              onChange={(e) => setTime(e.target.value)}
              placeholder="16:00 – 18:00"
              className="rounded border border-light-outline-variant bg-light-surface px-gutter-md py-gutter-sm font-mono text-mono-md text-light-on-surface tabular-nums focus:outline-none focus:border-light-primary"
            />
          </div>
          <div className="flex items-center gap-gutter-xs">
            <select
              value={selectedCrewIdx}
              onChange={(e) => setSelectedCrewIdx(Number(e.target.value))}
              className="flex-1 rounded border border-light-outline-variant bg-light-surface px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
            >
              {CREWS.map((c, idx) => (
                <option key={c.id} value={idx}>
                  {c.crew} — {c.tech}
                </option>
              ))}
            </select>
            <input
              type="number"
              min="0"
              step="5"
              value={estimatedPrice}
              onChange={(e) => setEstimatedPrice(e.target.value)}
              className="w-24 rounded border border-light-outline-variant bg-light-surface px-gutter-md py-gutter-sm font-mono text-mono-md text-light-on-surface tabular-nums focus:outline-none focus:border-light-primary"
            />
            <button
              type="submit"
              className="px-gutter-lg py-gutter-sm rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container whitespace-nowrap cursor-pointer"
            >
              Crear
            </button>
          </div>
        </form>
      )}

      {/* Filtros de día y estado */}
      <section className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div
          role="tablist"
          aria-label="Filtrar por día"
          className="inline-flex items-center gap-gutter-xs p-gutter-xs rounded-full bg-light-surface-container border border-light-outline-variant"
        >
          {(
            [
              { id: 'hoy', label: `${todayTabLabel} (${dayCounts.hoy})` },
              { id: 'manana', label: `${tomorrowTabLabel} (${dayCounts.manana})` },
              { id: 'todas', label: `Todas (${dayCounts.todas})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={dayFilter === tab.id}
              onClick={() => setDayFilter(tab.id)}
              className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-sm transition-colors whitespace-nowrap cursor-pointer tabular-nums ${
                dayFilter === tab.id
                  ? 'bg-light-surface-container-lowest text-light-primary border border-light-outline-variant'
                  : 'text-light-on-surface-variant hover:text-light-on-surface border border-transparent'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-gutter-xs">
          {(['Todas', 'Pendiente', 'En curso', 'Completada', 'Reprogramar'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-sm border transition-colors whitespace-nowrap cursor-pointer ${
                statusFilter === st
                  ? 'bg-light-primary text-light-on-primary border-light-primary'
                  : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant hover:border-light-primary'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </section>

      {/* Tabla de órdenes */}
      <section className="rounded bg-light-surface-container-lowest border border-light-outline-variant overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[820px]">
          <thead>
            <tr className="bg-light-surface-container-low border-b border-light-outline-variant font-label text-label-sm text-light-on-surface-variant">
              <th className="py-gutter-md px-gutter-lg font-medium">Orden</th>
              <th className="py-gutter-md px-gutter-md font-medium">Horario</th>
              <th className="py-gutter-md px-gutter-md font-medium">Cliente / Servicio</th>
              <th className="py-gutter-md px-gutter-md font-medium">Técnico</th>
              <th className="py-gutter-md px-gutter-md font-medium">Origen</th>
              <th className="py-gutter-md px-gutter-md font-medium text-right">Tarifa</th>
              <th className="py-gutter-md px-gutter-lg font-medium">Estado</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td
                  colSpan={7}
                  className="py-section px-gutter-lg text-center font-body text-body-md text-light-on-surface-variant"
                >
                  No hay órdenes de servicio para los filtros seleccionados.
                </td>
              </tr>
            ) : (
              filtered.map((order) => (
                <tr
                  key={order.id}
                  className="border-b last:border-b-0 border-light-outline-variant hover:bg-light-surface-container-low/60 transition-colors"
                >
                  <td className="py-gutter-md px-gutter-lg align-top">
                    <div className="flex flex-col gap-0.5">
                      <span className="font-mono text-mono-md text-light-primary tabular-nums">
                        {order.id}
                      </span>
                      <span className="font-body text-body-sm text-light-on-surface-variant">
                        {order.isoDate ? order.dateLabel : getDayLabel(order.day)}
                      </span>
                    </div>
                  </td>
                  <td className="py-gutter-md px-gutter-md align-top font-mono text-mono-sm text-light-on-surface tabular-nums whitespace-nowrap">
                    {order.time}
                  </td>
                  <td className="py-gutter-md px-gutter-md align-top">
                    <div className="flex flex-col gap-0.5">
                      <span className="font-title text-title-md text-light-on-surface">
                        {order.client}
                      </span>
                      <span className="font-body text-body-sm text-light-on-surface-variant">
                        {order.equipment} · {order.service}
                      </span>
                      <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                        {order.phone}
                        {order.address ? ` · ${order.address}` : ''}
                      </span>
                    </div>
                  </td>
                  <td className="py-gutter-md px-gutter-md align-top">
                    <div className="flex flex-col gap-0.5">
                      <span className="font-body text-body-md text-light-on-surface whitespace-nowrap">
                        {order.tech}
                      </span>
                      <span className="font-body text-body-sm text-light-on-surface-variant">
                        {order.crew}
                      </span>
                    </div>
                  </td>
                  <td className="py-gutter-md px-gutter-md align-top">
                    <span className="font-label text-label-sm text-light-on-surface-variant whitespace-nowrap">
                      {order.source}
                    </span>
                  </td>
                  <td className="py-gutter-md px-gutter-md align-top text-right font-mono text-mono-md text-light-on-surface tabular-nums whitespace-nowrap">
                    {order.estimatedPrice > 0 ? `$ ${order.estimatedPrice.toFixed(2)}` : 'Inspección'}
                  </td>
                  <td className="py-gutter-md px-gutter-lg align-top">
                    <select
                      value={order.status}
                      aria-label={`Estado de ${order.id}`}
                      onChange={(e) => onUpdateOrderStatus(order.id, e.target.value as OrderStatus)}
                      className={`rounded-full px-gutter-md py-0.5 font-label text-label-sm border border-light-outline-variant focus:outline-none cursor-pointer ${ORDER_STATUS_STYLE[order.status]}`}
                    >
                      <option value="Pendiente">Pendiente</option>
                      <option value="En curso">En curso</option>
                      <option value="Completada">Completada</option>
                      <option value="Reprogramar">Reprogramar</option>
                    </select>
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
