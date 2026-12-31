import { FormEvent, useState } from 'react';
import { UserRole } from '../types';
import { MaterialIcon } from './MaterialIcon';

interface AccessGateProps {
  targetRole: UserRole;
  onAuthenticated: (role: UserRole, token: string) => void;
  onBackToClient: () => void;
}

export function AccessGate({
  targetRole,
  onAuthenticated,
  onBackToClient,
}: AccessGateProps) {
  const [code, setCode] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isAdmin = targetRole === 'admin';

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!code.trim() || isSubmitting) return;

    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const response = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'login',
          role: targetRole,
          code: code.trim(),
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        role?: UserRole;
        token?: string;
        error?: string;
      };

      if (!response.ok || !data.token || !data.role) {
        throw new Error(data.error || 'No se pudo validar el código de acceso.');
      }

      onAuthenticated(data.role, data.token);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Error al validar el código de acceso.'
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-light-surface text-light-on-surface p-page-margin">
      <div className="w-full max-w-md rounded bg-light-surface-container-lowest border border-light-outline-variant p-gutter-xl flex flex-col gap-gutter-lg">
        <div className="flex items-center gap-gutter-sm">
          <div className="w-10 h-10 rounded-sm bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
            <MaterialIcon name={isAdmin ? 'admin_panel_settings' : 'engineering'} className="text-headline-md" />
          </div>
          <div className="flex flex-col">
            <span className="font-mono text-mono-sm text-light-primary">
              MULTISERVICIO Y SOLUCIONES JM · {isAdmin ? 'ADMINISTRACIÓN' : 'CUADRILLAS'}
            </span>
            <h1 className="font-headline text-headline-md text-light-on-surface">
              {isAdmin ? 'Acceso Administrador' : 'Acceso Técnicos de Cuadrilla'}
            </h1>
          </div>
        </div>

        <p className="font-body text-body-sm text-light-on-surface-variant text-pretty">
          {isAdmin
            ? 'Ingresa tu código de administrador para controlar todos los módulos, precios, finanzas y enlaces.'
            : 'Ingresa tu código de cuadrilla para ver Agenda y Despacho y Solicitudes CRM.'}
        </p>

        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-lg text-light-on-surface">
              Código de acceso
            </span>
            <input
              type="password"
              autoFocus
              value={code}
              disabled={isSubmitting}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Escribe tu código privado"
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md text-light-on-surface px-gutter-md py-gutter-sm focus:outline-none focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
            />
          </label>

          {errorMessage && (
            <div
              role="alert"
              className="rounded bg-light-error-container border border-light-outline-variant p-gutter-md flex items-start gap-gutter-sm"
            >
              <MaterialIcon name="error" className="text-title-md text-light-error shrink-0" />
              <p className="font-body text-body-sm text-light-on-error-container text-pretty">
                {errorMessage}
              </p>
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting || !code.trim()}
            className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change disabled:opacity-60 cursor-pointer"
          >
            <MaterialIcon name="lock_open" className="text-title-md" />
            <span className="font-label text-label-lg">
              {isSubmitting ? 'Verificando...' : 'Ingresar'}
            </span>
          </button>
        </form>

        <button
          type="button"
          onClick={onBackToClient}
          className="self-center font-label text-label-sm text-light-on-surface-variant hover:text-light-primary underline cursor-pointer"
        >
          Volver al Agente de Citas para clientes
        </button>
      </div>
    </div>
  );
}
