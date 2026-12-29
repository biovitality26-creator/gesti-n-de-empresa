import { useMemo } from 'react';
import { JobCostItem } from '../types';
import { MaterialIcon } from './MaterialIcon';

interface CostingViewProps {
  costings: JobCostItem[];
  onUpdateCosting: (id: string, patch: Partial<JobCostItem>) => void;
}

export function CostingView({ costings, onUpdateCosting }: CostingViewProps) {
  const summary = useMemo(() => {
    return costings.reduce(
      (acc, item) => {
        const labor = item.laborHours * item.hourlyRate;
        const cost = item.materialsCost + labor + item.transportCost;
        acc.billed += item.billedAmount;
        acc.cost += cost;
        return acc;
      },
      { billed: 0, cost: 0 }
    );
  }, [costings]);

  const profit = summary.billed - summary.cost;
  const avgMargin = summary.billed > 0 ? (profit / summary.billed) * 100 : 0;

  return (
    <main className="flex-1 min-w-0 flex flex-col p-page-margin gap-gutter-lg">
      <header className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Costeo por Trabajo
          </h1>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Cálculo de materiales, mano de obra y traslado para medir el margen real de cada orden de servicio.
          </p>
        </div>
      </header>

      {/* KPIs */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-md">
        <div className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Facturación estimada
          </span>
          <span className="font-headline text-headline-lg text-light-on-surface tabular-nums">
            $ {summary.billed.toFixed(2)}
          </span>
        </div>
        <div className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Costo directo total
          </span>
          <span className="font-headline text-headline-lg text-light-on-surface tabular-nums">
            $ {summary.cost.toFixed(2)}
          </span>
        </div>
        <div className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Utilidad bruta
          </span>
          <span
            className={`font-headline text-headline-lg tabular-nums ${
              profit >= 0 ? 'text-light-secondary' : 'text-light-error'
            }`}
          >
            $ {profit.toFixed(2)}
          </span>
        </div>
        <div className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Margen promedio
          </span>
          <span className="font-headline text-headline-lg text-light-primary tabular-nums">
            {avgMargin.toFixed(1)}%
          </span>
        </div>
      </section>

      {/* Tabla editable */}
      <section className="rounded bg-light-surface-container-lowest border border-light-outline-variant overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[920px]">
          <thead>
            <tr className="bg-light-surface-container-low border-b border-light-outline-variant font-label text-label-sm text-light-on-surface-variant">
              <th className="py-gutter-md px-gutter-lg font-medium">Orden / Cliente</th>
              <th className="py-gutter-md px-gutter-md font-medium text-right">Materiales ($)</th>
              <th className="py-gutter-md px-gutter-md font-medium text-right">Horas MO</th>
              <th className="py-gutter-md px-gutter-md font-medium text-right">Traslado ($)</th>
              <th className="py-gutter-md px-gutter-md font-medium text-right">Costo total</th>
              <th className="py-gutter-md px-gutter-md font-medium text-right">Facturado ($)</th>
              <th className="py-gutter-md px-gutter-md font-medium text-right">Margen</th>
              <th className="py-gutter-md px-gutter-lg font-medium text-right">Estado</th>
            </tr>
          </thead>
          <tbody>
            {costings.map((item) => {
              const laborCost = item.laborHours * item.hourlyRate;
              const totalCost = item.materialsCost + laborCost + item.transportCost;
              const itemProfit = item.billedAmount - totalCost;
              const margin = item.billedAmount > 0 ? (itemProfit / item.billedAmount) * 100 : 0;

              return (
                <tr
                  key={item.id}
                  className="border-b last:border-b-0 border-light-outline-variant hover:bg-light-surface-container-low/50 transition-colors"
                >
                  <td className="py-gutter-md px-gutter-lg align-middle">
                    <div className="flex flex-col gap-0.5">
                      <span className="font-mono text-mono-sm text-light-primary tabular-nums">
                        {item.orderId} · {item.tech}
                      </span>
                      <span className="font-title text-title-md text-light-on-surface">
                        {item.client}
                      </span>
                      <span className="font-body text-body-sm text-light-on-surface-variant">
                        {item.service}
                      </span>
                    </div>
                  </td>
                  <td className="py-gutter-md px-gutter-md align-middle text-right">
                    <input
                      type="number"
                      min="0"
                      step="1"
                      aria-label={`Materiales para ${item.orderId}`}
                      value={item.materialsCost}
                      onChange={(e) =>
                        onUpdateCosting(item.id, {
                          materialsCost: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="w-24 text-right rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-gutter-xs font-mono text-mono-md text-light-on-surface tabular-nums focus:outline-none focus:border-light-primary"
                    />
                  </td>
                  <td className="py-gutter-md px-gutter-md align-middle text-right">
                    <div className="inline-flex flex-col items-end gap-0.5">
                      <input
                        type="number"
                        min="0"
                        step="0.5"
                        aria-label={`Horas mano de obra para ${item.orderId}`}
                        value={item.laborHours}
                        onChange={(e) =>
                          onUpdateCosting(item.id, {
                            laborHours: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-20 text-right rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-gutter-xs font-mono text-mono-md text-light-on-surface tabular-nums focus:outline-none focus:border-light-primary"
                      />
                      <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                        $ {item.hourlyRate}/h
                      </span>
                    </div>
                  </td>
                  <td className="py-gutter-md px-gutter-md align-middle text-right">
                    <input
                      type="number"
                      min="0"
                      step="1"
                      aria-label={`Traslado para ${item.orderId}`}
                      value={item.transportCost}
                      onChange={(e) =>
                        onUpdateCosting(item.id, {
                          transportCost: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="w-20 text-right rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-gutter-xs font-mono text-mono-md text-light-on-surface tabular-nums focus:outline-none focus:border-light-primary"
                    />
                  </td>
                  <td className="py-gutter-md px-gutter-md align-middle text-right font-mono text-mono-md text-light-on-surface tabular-nums whitespace-nowrap">
                    $ {totalCost.toFixed(2)}
                  </td>
                  <td className="py-gutter-md px-gutter-md align-middle text-right">
                    <input
                      type="number"
                      min="0"
                      step="5"
                      aria-label={`Monto facturado para ${item.orderId}`}
                      value={item.billedAmount}
                      onChange={(e) =>
                        onUpdateCosting(item.id, {
                          billedAmount: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="w-24 text-right rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-gutter-xs font-mono text-mono-md text-light-on-surface tabular-nums focus:outline-none focus:border-light-primary"
                    />
                  </td>
                  <td className="py-gutter-md px-gutter-md align-middle text-right">
                    <div className="flex flex-col items-end">
                      <span
                        className={`font-mono text-mono-md tabular-nums ${
                          margin >= 25
                            ? 'text-light-secondary'
                            : margin >= 0
                              ? 'text-light-primary'
                              : 'text-light-error'
                        }`}
                      >
                        {margin.toFixed(1)}%
                      </span>
                      <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                        $ {itemProfit.toFixed(2)}
                      </span>
                    </div>
                  </td>
                  <td className="py-gutter-md px-gutter-lg align-middle text-right">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateCosting(item.id, {
                          status: item.status === 'Aprobado' ? 'Borrador' : 'Aprobado',
                        })
                      }
                      className={`inline-flex items-center gap-1 px-gutter-md py-gutter-xs rounded-full font-label text-label-sm border border-light-outline-variant transition-colors whitespace-nowrap cursor-pointer ${
                        item.status === 'Aprobado'
                          ? 'bg-status-done-bg text-status-done-fg'
                          : 'bg-status-pending-bg text-status-pending-fg hover:border-light-primary'
                      }`}
                    >
                      <MaterialIcon
                        name={item.status === 'Aprobado' ? 'check_circle' : 'edit_note'}
                        className="text-body-md"
                      />
                      {item.status}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </main>
  );
}
