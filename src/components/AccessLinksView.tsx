import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { AppViewMode } from '../types';
import { MaterialIcon } from './MaterialIcon';

interface AccessLinksViewProps {
  onNavigateView: (mode: AppViewMode) => void;
}

export function AccessLinksView({ onNavigateView }: AccessLinksViewProps) {
  const origin = useMemo(() => window.location.origin, []);
  const clientUrl = `${origin}/?vista=cliente`;
  const crewUrl = `${origin}/?vista=cuadrillas`;
  const adminUrl = `${origin}/?vista=admin`;

  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(clientUrl, {
      width: 320,
      margin: 2,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [clientUrl]);

  async function handleCopy(key: string, url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2200);
    } catch {
      setCopiedKey(null);
    }
  }

  function handleDownloadQr() {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = 'multiservicio-jm-qr-clientes.png';
    link.click();
  }

  const cards = [
    {
      key: 'cliente',
      title: 'Enlace y QR para Clientes',
      badge: 'Público',
      badgeClass: 'bg-status-done-bg text-status-done-fg',
      description:
        'Al abrir este enlace o escanear el QR, el cliente solo ve el Agente Virtual para consultar precios, cobertura y agendar citas. No ve finanzas, CRM ni otras conversaciones.',
      url: clientUrl,
      mode: 'cliente' as AppViewMode,
      actionLabel: 'Ver vista cliente',
    },
    {
      key: 'cuadrillas',
      title: 'Enlace para Técnicos de Cuadrilla',
      badge: 'Con código',
      badgeClass: 'bg-status-progress-bg text-status-progress-fg',
      description:
        'Protegido con TECH_ACCESS_CODE. Una vez dentro, los técnicos ven únicamente Agenda y Despacho y Solicitudes CRM.',
      url: crewUrl,
      mode: 'cuadrillas' as AppViewMode,
      actionLabel: 'Abrir vista cuadrillas',
    },
    {
      key: 'admin',
      title: 'Enlace para Administrador',
      badge: 'Privado',
      badgeClass: 'bg-status-pending-bg text-status-pending-fg',
      description:
        'Protegido con ADMIN_ACCESS_CODE. Da acceso completo a todos los módulos: Agente interno, CRM, Agenda, Costeo, Facturas, Flujo de Caja, Base de Conocimiento y Enlaces/QR.',
      url: adminUrl,
      mode: 'admin' as AppViewMode,
      actionLabel: 'Ya estás aquí',
    },
  ];

  return (
    <main className="flex-1 min-w-0 p-page-margin flex flex-col gap-gutter-lg">
      <header className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <span className="font-mono text-mono-sm text-light-primary">CONTROL DE ACCESO</span>
          <h1 className="font-headline text-headline-lg text-light-on-surface text-balance">
            Enlaces y Código QR
          </h1>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Comparte el enlace o QR correcto con tus clientes y técnicos sin exponer las áreas privadas.
          </p>
        </div>
      </header>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-gutter-lg items-start">
        {/* Lista de enlaces */}
        <section className="xl:col-span-2 flex flex-col gap-gutter-md">
          {cards.map((card) => (
            <article
              key={card.key}
              className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
            >
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <h2 className="font-title text-title-md text-light-on-surface">{card.title}</h2>
                <span className={`px-gutter-md py-0.5 rounded-full font-label text-label-sm whitespace-nowrap ${card.badgeClass}`}>
                  {card.badge}
                </span>
              </div>

              <p className="font-body text-body-sm text-light-on-surface-variant text-pretty">
                {card.description}
              </p>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-gutter-sm">
                <input
                  type="text"
                  readOnly
                  value={card.url}
                  aria-label={`URL de ${card.title}`}
                  className="flex-1 min-w-0 rounded border border-light-outline-variant bg-light-surface-container-low font-mono text-mono-sm text-light-on-surface px-gutter-md py-gutter-sm"
                />
                <div className="flex items-center gap-gutter-xs shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleCopy(card.key, card.url)}
                    className="inline-flex items-center justify-center gap-1.5 px-gutter-md py-gutter-sm rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-sm cursor-pointer whitespace-nowrap"
                  >
                    <MaterialIcon name={copiedKey === card.key ? 'check' : 'content_copy'} className="text-body-md" />
                    {copiedKey === card.key ? 'Copiado' : 'Copiar'}
                  </button>
                  {card.key !== 'admin' && (
                    <button
                      type="button"
                      onClick={() => onNavigateView(card.mode)}
                      className="inline-flex items-center justify-center gap-1.5 px-gutter-md py-gutter-sm rounded-full border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:border-light-primary font-label text-label-sm cursor-pointer whitespace-nowrap"
                    >
                      <MaterialIcon name="open_in_new" className="text-body-md" />
                      Probar
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </section>

        {/* Tarjeta del Código QR para clientes */}
        <aside className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col items-center text-center gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-mono text-mono-sm text-light-primary">QR DE CLIENTES</span>
            <h2 className="font-title text-title-md text-light-on-surface">
              Escanea para agendar
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Imprímelo en tus facturas, volantes o compártelo por WhatsApp.
            </p>
          </div>

          <div className="p-gutter-md rounded border border-light-outline-variant bg-white">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt="Código QR para abrir el Agente de Citas de Multiservicio y Soluciones JM"
                className="w-56 h-56 block"
              />
            ) : (
              <div className="w-56 h-56 flex items-center justify-center font-body text-body-sm text-light-on-surface-variant">
                Generando QR...
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={!qrDataUrl}
            onClick={handleDownloadQr}
            className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-50 font-label text-label-lg cursor-pointer"
          >
            <MaterialIcon name="download" className="text-title-md" />
            Descargar QR (PNG)
          </button>
        </aside>
      </div>

      {/* Nota informativa sobre variables del servidor y sincronización */}
      <section className="rounded bg-light-surface-container-low border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-xs">
        <div className="flex items-center gap-gutter-xs text-light-on-surface">
          <MaterialIcon name="security" className="text-title-md text-light-primary" />
          <h2 className="font-title text-title-md">Configuración de códigos en el servidor</h2>
        </div>
        <p className="font-body text-body-sm text-light-on-surface-variant text-pretty">
          Los códigos privados se validan en el servidor mediante las variables{' '}
          <span className="font-mono text-mono-sm text-light-on-surface">ADMIN_ACCESS_CODE</span> y{' '}
          <span className="font-mono text-mono-sm text-light-on-surface">TECH_ACCESS_CODE</span> en
          Vercel (<strong>Settings → Environment Variables</strong>). Nunca se guardan ni se muestran en el código público.
        </p>
      </section>
    </main>
  );
}
