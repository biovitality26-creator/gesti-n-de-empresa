import { FormEvent, useMemo, useState } from 'react';
import { InvoiceRecord, InvoiceStatus, RecordType } from '../types';
import { MaterialIcon } from './MaterialIcon';

interface InvoicesViewProps {
  invoices: InvoiceRecord[];
  onToggleInvoiceStatus: (id: string, status: InvoiceStatus) => void;
  onAddInvoiceRecord: (record: Omit<InvoiceRecord, 'id' | 'date'>) => void;
}

const STATUS_BADGE: Record<InvoiceStatus, string> = {
  Pagada: 'bg-status-done-bg text-status-done-fg',
  Pendiente: 'bg-status-progress-bg text-status-progress-fg',
  Vencida: 'bg-status-revisit-bg text-status-revisit-fg',
};

export function InvoicesView({
  invoices,
  onToggleInvoiceStatus,
  onAddInvoiceRecord,
}: InvoicesViewProps) {
  const [typeFilter, setTypeFilter] = useState<'Todos' | RecordType>('Todos');
  const [showForm, setShowForm] = useState(false);

  const [type, setType] = useState<RecordType>('Factura');
  const [number, setNumber] = useState('F001-00413');
  const [party, setParty] = useState('');
  const [concept, setConcept] = useState('');
  const [amount, setAmount] = useState('150');
  const [status, setStatus] = useState<InvoiceStatus>('Pendiente');

  const filtered = useMemo(() => {
    if (typeFilter === 'Todos') return invoices;
    return invoices.filter((r) => r.type === typeFilter);
  }, [invoices, typeFilter]);

  const totals = useMemo(() => {
    let billed = 0;
    let pendingCollect = 0;
    let expenses = 0;
    for (const r of invoices) {
      if (r.type === 'Factura') {
        billed += r.amount;
        if (r.status !== 'Pagada') pendingCollect += r.amount;
      } else {
        expenses += r.amount;
      }
    }
    return { billed, pendingCollect, expenses };
  }, [invoices]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!party.trim() || !concept.trim()) return;
    onAddInvoiceRecord({
      type,
      number: number.trim() || (type === 'Factura' ? `F001-${Date.now().toString().slice(-5)}` : `G-${Date.now().toString().slice(-4)}`),
      party: party.trim(),
      concept: concept.trim(),
      amount: Math.max(0, Number(amount) || 0),
      status,
    });
    setParty('');
    setConcept('');
    setNumber(type === 'Factura' ? 'F001-00414' : 'G-0892');
    setShowForm(false);
  }

  return (
    <main className="flex-1 min-w-0 flex flex-col p-page-margin gap-gutter-lg">
      <header className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Facturas y Gastos
          </h1>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Control de comprobantes emitidos, cobranzas pendientes y egresos de operación HVAC.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors whitespace-nowrap cursor-pointer"
        >
          <MaterialIcon name={showForm ? 'close' : 'receipt_long'} className="text-title-md" />
          <span className="font-label text-label-lg">
            {showForm ? 'Cancelar' : 'Registrar movimiento'}
          </span>
        </button>
      </header>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
        <div className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Total facturado
          </span>
          <span className="font-headline text-headline-lg text-light-on-surface tabular-nums">
            $ {totals.billed.toFixed(2)}
          </span>
        </div>
        <div className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Por cobrar
          </span>
          <span className="font-headline text-headline-lg text-light-primary tabular-nums">
            $ {totals.pendingCollect.toFixed(2)}
          </span>
        </div>
        <div className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Gastos operativos
          </span>
          <span className="font-headline text-headline-lg text-status-revisit-fg tabular-nums">
            $ {totals.expenses.toFixed(2)}
          </span>
        </div>
      </section>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg grid grid-cols-1 md:grid-cols-3 gap-gutter-md"
        >
          <div className="grid grid-cols-2 gap-gutter-xs">
            <select
              value={type}
              onChange={(e) => {
                const next = e.target.value as RecordType;
                setType(next);
                setNumber(next === 'Factura' ? 'F001-00413' : 'G-0892');
              }}
              className="rounded border border-light-outline-variant bg-light-surface px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
            >
              <option value="Factura">Factura</option>
              <option value="Gasto">Gasto</option>
            </select>
            <input
              value={number}
              onChange={(e) => setNumber(e.target.value)}
              placeholder="Serie / Nº"
              className="rounded border border-light-outline-variant bg-light-surface px-gutter-md py-gutter-sm font-mono text-mono-md text-light-on-surface focus:outline-none focus:border-light-primary"
            />
          </div>
          <input
            required
            value={party}
            onChange={(e) => setParty(e.target.value)}
            placeholder={type === 'Factura' ? 'Cliente' : 'Proveedor'}
            className="rounded border border-light-outline-variant bg-light-surface px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
          />
          <input
            required
            value={concept}
            onChange={(e) => setConcept(e.target.value)}
            placeholder="Concepto o servicio"
            className="rounded border border-light-outline-variant bg-light-surface px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
          />
          <input
            type="number"
            min="0"
            step="1"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Monto USD"
            className="rounded border border-light-outline-variant bg-light-surface px-gutter-md py-gutter-sm font-mono text-mono-md text-light-on-surface tabular-nums focus:outline-none focus:border-light-primary"
          />
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as InvoiceStatus)}
            className="rounded border border-light-outline-variant bg-light-surface px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
          >
            <option value="Pendiente">Pendiente</option>
            <option value="Pagada">Pagada</option>
            <option value="Vencida">Vencida</option>
          </select>
          <button
            type="submit"
            className="px-gutter-lg py-gutter-sm rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container whitespace-nowrap cursor-pointer"
          >
            Guardar comprobante
          </button>
        </form>
      )}

      <div
        role="tablist"
        aria-label="Filtrar tipo de comprobante"
        className="self-start inline-flex items-center gap-gutter-xs p-gutter-xs rounded-full bg-light-surface-container border border-light-outline-variant"
      >
        {(['Todos', 'Factura', 'Gasto'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={typeFilter === tab}
            onClick={() => setTypeFilter(tab)}
            className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-sm transition-colors whitespace-nowrap cursor-pointer ${
              typeFilter === tab
                ? 'bg-light-surface-container-lowest text-light-primary border border-light-outline-variant'
                : 'text-light-on-surface-variant hover:text-light-on-surface border border-transparent'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      <section className="rounded bg-light-surface-container-lowest border border-light-outline-variant overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[760px]">
          <thead>
            <tr className="bg-light-surface-container-low border-b border-light-outline-variant font-label text-label-sm text-light-on-surface-variant">
              <th className="py-gutter-md px-gutter-lg font-medium">Comprobante</th>
              <th className="py-gutter-md px-gutter-md font-medium">Tipo</th>
              <th className="py-gutter-md px-gutter-md font-medium">Cliente / Proveedor</th>
              <th className="py-gutter-md px-gutter-md font-medium">Fecha</th>
              <th className="py-gutter-md px-gutter-md font-medium text-right">Monto</th>
              <th className="py-gutter-md px-gutter-lg font-medium">Estado</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((rec) => (
              <tr
                key={rec.id}
                className="border-b last:border-b-0 border-light-outline-variant hover:bg-light-surface-container-low/60 transition-colors"
              >
                <td className="py-gutter-md px-gutter-lg align-top">
                  <div className="flex flex-col gap-0.5">
                    <span className="font-mono text-mono-md text-light-primary tabular-nums">
                      {rec.number}
                    </span>
                    {rec.orderId && (
                      <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                        {rec.orderId}
                      </span>
                    )}
                  </div>
                </td>
                <td className="py-gutter-md px-gutter-md align-top font-body text-body-sm text-light-on-surface">
                  {rec.type}
                </td>
                <td className="py-gutter-md px-gutter-md align-top">
                  <div className="flex flex-col gap-0.5">
                    <span className="font-title text-title-md text-light-on-surface">
                      {rec.party}
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface-variant">
                      {rec.concept}
                    </span>
                  </div>
                </td>
                <td className="py-gutter-md px-gutter-md align-top font-body text-body-sm text-light-on-surface-variant tabular-nums whitespace-nowrap">
                  {rec.date}
                </td>
                <td
                  className={`py-gutter-md px-gutter-md align-top text-right font-mono text-mono-md tabular-nums whitespace-nowrap ${
                    rec.type === 'Factura' ? 'text-light-secondary' : 'text-status-revisit-fg'
                  }`}
                >
                  {rec.type === 'Factura' ? '+' : '-'} $ {rec.amount.toFixed(2)}
                </td>
                <td className="py-gutter-md px-gutter-lg align-top">
                  <select
                    value={rec.status}
                    aria-label={`Estado de ${rec.number}`}
                    onChange={(e) => onToggleInvoiceStatus(rec.id, e.target.value as InvoiceStatus)}
                    className={`rounded-full px-gutter-md py-0.5 font-label text-label-sm border border-light-outline-variant focus:outline-none cursor-pointer ${STATUS_BADGE[rec.status]}`}
                  >
                    <option value="Pagada">Pagada</option>
                    <option value="Pendiente">Pendiente</option>
                    <option value="Vencida">Vencida</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </main>
  );
}
