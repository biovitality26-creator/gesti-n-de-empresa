import { useMemo } from 'react';
import { WEEKLY_CASHFLOW_HISTORY } from '../data/initialData';
import { InvoiceRecord } from '../types';
import { MaterialIcon } from './MaterialIcon';

interface CashFlowViewProps {
  invoices: InvoiceRecord[];
  onResetDemoData: () => void;
}

export function CashFlowView({ invoices, onResetDemoData }: CashFlowViewProps) {
  const currentWeek = useMemo(() => {
    let collected = 0;
    let paidExpenses = 0;
    let receivable = 0;
    let payable = 0;

    for (const r of invoices) {
      if (r.type === 'Factura') {
        if (r.status === 'Pagada') collected += r.amount;
        else receivable += r.amount;
      } else {
        if (r.status === 'Pagada') paidExpenses += r.amount;
        else payable += r.amount;
      }
    }

    return {
      collected,
      paidExpenses,
      receivable,
      payable,
      net: collected - paidExpenses,
      projected: collected + receivable - (paidExpenses + payable),
    };
  }, [invoices]);

  const series = useMemo(
    () => [
      ...WEEKLY_CASHFLOW_HISTORY,
      { label: 'Sem 52', income: currentWeek.collected, expense: currentWeek.paidExpenses },
    ],
    [currentWeek]
  );

  const maxValue = useMemo(() => {
    return Math.max(...series.flatMap((p) => [p.income, p.expense]), 1000);
  }, [series]);

  return (
    <main className="flex-1 min-w-0 flex flex-col p-page-margin gap-gutter-lg">
      <header className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Flujo de Caja
          </h1>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Balance semanal de ingresos cobrados, gastos ejecutados y liquidez proyectada.
          </p>
        </div>

        <button
          type="button"
          onClick={onResetDemoData}
          className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:border-light-primary hover:text-light-primary font-label text-label-sm transition-colors whitespace-nowrap cursor-pointer"
        >
          <MaterialIcon name="restart_alt" className="text-body-md" />
          Restablecer datos
        </button>
      </header>

      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-md">
        <div className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Ingresos cobrados (Sem 52)
          </span>
          <span className="font-headline text-headline-lg text-light-secondary tabular-nums">
            $ {currentWeek.collected.toFixed(2)}
          </span>
        </div>
        <div className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Egresos pagados (Sem 52)
          </span>
          <span className="font-headline text-headline-lg text-status-revisit-fg tabular-nums">
            $ {currentWeek.paidExpenses.toFixed(2)}
          </span>
        </div>
        <div className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Flujo neto actual
          </span>
          <span
            className={`font-headline text-headline-lg tabular-nums ${
              currentWeek.net >= 0 ? 'text-light-primary' : 'text-light-error'
            }`}
          >
            $ {currentWeek.net.toFixed(2)}
          </span>
        </div>
        <div className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Liquidez proyectada
          </span>
          <span className="font-headline text-headline-lg text-light-on-surface tabular-nums">
            $ {currentWeek.projected.toFixed(2)}
          </span>
        </div>
      </section>

      {/* Gráfico de barras SVG */}
      <section className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-gutter-xl flex flex-col gap-gutter-lg">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Comparativa semanal: ingresos vs egresos
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Semana 52 se actualiza en tiempo real desde Facturas y Gastos.
            </p>
          </div>
          <div className="flex items-center gap-gutter-lg font-label text-label-sm text-light-on-surface-variant">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-light-primary inline-block" />
              Ingresos
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-status-revisit-fg inline-block" />
              Egresos
            </span>
          </div>
        </div>

        <div className="grid grid-cols-6 gap-gutter-md items-end h-64 pt-gutter-md border-b border-light-outline-variant">
          {series.map((pt) => {
            const incomePct = Math.round((pt.income / maxValue) * 100);
            const expensePct = Math.round((pt.expense / maxValue) * 100);
            return (
              <div key={pt.label} className="flex flex-col items-center justify-end h-full gap-gutter-sm">
                <div className="flex items-end justify-center gap-1.5 w-full h-48">
                  <div
                    title={`${pt.label} · Ingresos: $${pt.income.toFixed(2)}`}
                    style={{ height: `${Math.max(incomePct, 4)}%` }}
                    className="w-5 sm:w-8 rounded-t bg-light-primary transition-all duration-surface-enter"
                  />
                  <div
                    title={`${pt.label} · Egresos: $${pt.expense.toFixed(2)}`}
                    style={{ height: `${Math.max(expensePct, 4)}%` }}
                    className="w-5 sm:w-8 rounded-t bg-status-revisit-fg transition-all duration-surface-enter"
                  />
                </div>
                <span className="font-mono text-mono-sm text-light-on-surface-variant pb-gutter-xs tabular-nums">
                  {pt.label}
                </span>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
          <div className="rounded bg-light-surface-container-low border border-light-outline-variant p-gutter-md flex items-center justify-between">
            <div>
              <span className="font-label text-label-sm text-light-on-surface-variant block">
                Cuentas por cobrar pendientes
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant">
                Facturas emitidas aún no pagadas
              </span>
            </div>
            <span className="font-mono text-mono-md text-light-primary tabular-nums">
              $ {currentWeek.receivable.toFixed(2)}
            </span>
          </div>

          <div className="rounded bg-light-surface-container-low border border-light-outline-variant p-gutter-md flex items-center justify-between">
            <div>
              <span className="font-label text-label-sm text-light-on-surface-variant block">
                Cuentas por pagar pendientes
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant">
                Gastos operativos registrados sin liquidar
              </span>
            </div>
            <span className="font-mono text-mono-md text-status-revisit-fg tabular-nums">
              $ {currentWeek.payable.toFixed(2)}
            </span>
          </div>
        </div>
      </section>
    </main>
  );
}
