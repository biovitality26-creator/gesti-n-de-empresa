import { ModuleId, UserRole } from '../types';
import { MaterialIcon } from './MaterialIcon';

interface SidebarProps {
  activeModule: ModuleId;
  onSelectModule: (module: ModuleId) => void;
  newLeadsCount: number;
  todayOrdersCount: number;
  activeTechsCount: number;
  role: UserRole;
  onLogout: () => void;
}

interface NavItem {
  id: ModuleId;
  label: string;
  icon: string;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'crm', label: 'Solicitudes CRM', icon: 'inbox' },
  { id: 'agente', label: 'Agente de Citas', icon: 'smart_toy' },
  { id: 'agenda', label: 'Agenda y Despacho', icon: 'calendar_month' },
  { id: 'costeo', label: 'Costeo por Trabajo', icon: 'calculate' },
  { id: 'facturas', label: 'Facturas y Gastos', icon: 'receipt_long' },
  { id: 'finanzas', label: 'Flujo de Caja', icon: 'monitoring' },
  { id: 'conocimiento', label: 'Base de Conocimiento', icon: 'menu_book' },
  { id: 'accesos', label: 'Enlaces y QR', icon: 'qr_code_2' },
];

const TECH_ALLOWED_MODULES = new Set<ModuleId>(['crm', 'agenda']);

export function Sidebar({
  activeModule,
  onSelectModule,
  newLeadsCount,
  todayOrdersCount,
  activeTechsCount,
  role,
  onLogout,
}: SidebarProps) {
  const visibleItems =
    role === 'admin'
      ? NAV_ITEMS
      : NAV_ITEMS.filter((item) => TECH_ALLOWED_MODULES.has(item.id));
  const homeModule: ModuleId = role === 'admin' ? 'agente' : 'agenda';

  return (
    <aside className="print:hidden w-full lg:w-60 lg:min-h-screen shrink-0 bg-light-surface-container-low border-b lg:border-b-0 lg:border-r border-light-outline-variant flex flex-col justify-between p-gutter-lg gap-gutter-xl">
      <div className="flex flex-col gap-gutter-xl">
        {/* Marca */}
        <button
          type="button"
          onClick={() => onSelectModule(homeModule)}
          className="flex items-center gap-gutter-sm px-gutter-sm text-left cursor-pointer"
        >
          <div className="w-8 h-8 rounded-sm bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
            <MaterialIcon name="ac_unit" className="text-headline-md" />
          </div>
          <div className="flex flex-col min-w-0">
            <span className="font-title text-title-md text-light-on-surface leading-tight">
              Multiservicio y Soluciones JM
            </span>
            <span className="font-mono text-mono-sm text-light-on-surface-variant leading-tight">
              FSM · HVAC
            </span>
          </div>
        </button>

        {/* Navegación principal */}
        <nav
          aria-label="Módulos de la aplicación"
          className="grid grid-cols-2 sm:grid-cols-3 lg:flex lg:flex-col gap-gutter-xs"
        >
          {visibleItems.map((item) => {
            const isActive = activeModule === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onSelectModule(item.id)}
                className={`flex items-center justify-between gap-gutter-sm px-gutter-md py-gutter-sm rounded text-left transition-colors duration-state-change ease-state-change cursor-pointer ${
                  isActive
                    ? 'bg-light-primary text-light-on-primary'
                    : 'text-light-on-surface-variant hover:bg-light-surface-container hover:text-light-on-surface'
                }`}
              >
                <span className="flex items-center gap-gutter-sm min-w-0">
                  <MaterialIcon
                    name={item.icon}
                    filled={isActive && item.id === 'agente'}
                    className="text-headline-md shrink-0"
                  />
                  <span className="font-label text-label-lg whitespace-nowrap truncate">
                    {item.label}
                  </span>
                </span>

                {item.id === 'crm' && newLeadsCount > 0 && (
                  <span
                    role="status"
                    className={`inline-flex items-center justify-center min-w-6 px-gutter-sm py-0.5 rounded-full shrink-0 ${
                      isActive
                        ? 'bg-light-on-primary text-light-primary'
                        : 'bg-light-primary text-light-on-primary'
                    }`}
                  >
                    <span className="font-label text-label-sm tabular-nums">
                      {newLeadsCount}
                    </span>
                  </span>
                )}

                {item.id === 'agente' && isActive && (
                  <span
                    role="status"
                    aria-label="Agente activo"
                    className="inline-block w-2 h-2 rounded-full bg-light-secondary-container shrink-0"
                  />
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Resumen de cuadrillas y sesión */}
      <div className="flex flex-col gap-gutter-sm">
        <div className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-xs">
          <div className="flex items-center justify-between gap-gutter-sm">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              {role === 'admin' ? 'Administrador' : 'Vista Cuadrillas'}
            </span>
            <span
              role="status"
              aria-label="Técnicos activos en campo"
              className="inline-block w-2.5 h-2.5 rounded-full bg-light-secondary"
            />
          </div>
          <span className="font-title text-title-md text-light-on-surface tabular-nums">
            {activeTechsCount} cuadrillas en ruta
          </span>
          <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
            {todayOrdersCount} órdenes programadas hoy
          </span>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="w-full inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:text-light-error hover:border-light-error transition-colors cursor-pointer"
        >
          <MaterialIcon name="logout" className="text-body-md" />
          <span className="font-label text-label-sm">Cerrar sesión</span>
        </button>
      </div>
    </aside>
  );
}
