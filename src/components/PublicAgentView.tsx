import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { formatCurrentTime } from '../hooks/useClimaFlowStore';
import { ChatMessage, DayKey, KnowledgeBase, ScheduleSlot, ServiceOrder } from '../types';
import { formatLocalTime, getClientClockPayload, getDayLabel, getDayTabLabel } from '../utils/dates';
import { MaterialIcon } from './MaterialIcon';

interface PublicAgentViewProps {
  slots: ScheduleSlot[];
  knowledgeBase: KnowledgeBase;
  onBookPublicAppointment: (params: {
    day: DayKey;
    slotId?: string;
    time?: string;
    tech?: string;
    crew?: string;
    service: string;
    clientName: string;
    phone: string;
    address: string;
    isoDate?: string;
    dateLabelOverride?: string;
  }) => ServiceOrder;
}

const CUSTOMER_PROMPTS = [
  { label: 'Precios de servicio', text: '¿Cuáles son los precios de mantenimiento y diagnóstico?' },
  { label: 'Zona de cobertura', text: '¿En qué zonas prestan servicio?' },
  { label: 'Horarios y garantías', text: '¿Cuál es su horario de trabajo y qué garantía ofrecen?' },
  { label: 'Agendar visita', text: 'Quiero agendar una revisión técnica para mi aire acondicionado' },
];

function createWelcomeMessage(): ChatMessage {
  return {
    id: `m-welcome-${Date.now()}`,
    from: 'agent',
    time: formatCurrentTime(),
    paragraphs: [
      '¡Hola! Soy el Agente Virtual de Multiservicio y Soluciones JM. Atendemos en el Edo. La Guaira, desde Catia La Mar hasta Caraballeda.',
      'Puedo responder dudas sobre precios, horarios, garantías o fallas de tu aire acondicionado, y agendar tu cita técnica. Para confirmar una visita solo necesitaré tu nombre completo, teléfono/WhatsApp y dirección exacta.',
    ],
  };
}

const PUBLIC_BOOKING_STORAGE_KEY = 'climaflow_public_booked_order_v1';

function loadSavedPublicBooking(): ServiceOrder | null {
  try {
    const raw = window.localStorage.getItem(PUBLIC_BOOKING_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ServiceOrder;
    if (!parsed || !parsed.id) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function PublicAgentView({
  slots,
  knowledgeBase,
  onBookPublicAppointment,
}: PublicAgentViewProps) {
  const [messages, setMessages] = useState<ChatMessage[]>(() => [createWelcomeMessage()]);
  const [detectedService, setDetectedService] = useState<string>('Consulta general HVAC');
  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [bookedOrder, setBookedOrder] = useState<ServiceOrder | null>(() => loadSavedPublicBooking());
  const [nowClock, setNowClock] = useState<string>(() => formatLocalTime(new Date()));

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNowClock(formatLocalTime(new Date())), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const todayLabel = useMemo(() => getDayTabLabel('hoy'), [nowClock]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, isSending]);

  async function sendQuestion(text: string) {
    if (isSending) return;
    const trimmed = text.trim();
    if (!trimmed) return;

    setErrorMessage(null);

    const clientMsg: ChatMessage = {
      id: `m-client-${Date.now()}`,
      from: 'client',
      time: formatCurrentTime(),
      paragraphs: [trimmed],
    };

    const historyBefore = messages;
    setMessages((prev) => [...prev, clientMsg]);
    setInputText('');
    setIsSending(true);

    try {
      const response = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientName: 'Visitante web',
          clientMeta: 'Enlace público / QR',
          currentService: detectedService,
          userMessage: trimmed,
          history: historyBefore,
          slots: slots.map((s) => ({
            id: s.id,
            day: s.day,
            time: s.time,
            tech: s.tech,
            crew: s.crew,
            available: s.available,
          })),
          knowledgeBase,
          clientClock: getClientClockPayload(new Date()),
          existingBooking: bookedOrder
            ? {
                id: bookedOrder.id,
                dateLabel: bookedOrder.dateLabel,
                time: bookedOrder.time,
                tech: bookedOrder.tech,
                crew: bookedOrder.crew,
                service: bookedOrder.service,
              }
            : null,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        paragraphs?: string[];
        detectedService?: string;
        bookSlotId?: string;
        customBookDay?: '' | DayKey;
        customBookTime?: string;
        customBookTech?: string;
        customBookDate?: string;
        customBookDateLabel?: string;
        bookingClientName?: string;
        bookingPhone?: string;
        bookingAddress?: string;
        error?: string;
      };

      if (!response.ok) {
        throw new Error(data.error || `Error ${response.status} al consultar el agente virtual.`);
      }

      if (!Array.isArray(data.paragraphs) || data.paragraphs.length === 0) {
        throw new Error('El agente no devolvió una respuesta válida.');
      }

      const nextService =
        typeof data.detectedService === 'string' && data.detectedService.trim()
          ? data.detectedService.trim()
          : detectedService;

      setDetectedService(nextService);
      setMessages((prev) => [
        ...prev,
        {
          id: `m-agent-${Date.now()}`,
          from: 'agent',
          time: formatCurrentTime(),
          paragraphs: data.paragraphs ?? [],
        },
      ]);

      if (bookedOrder) {
        return;
      }

      if (data.bookSlotId && data.bookingClientName && data.bookingPhone && data.bookingAddress) {
        const slot = slots.find((s) => s.id === data.bookSlotId && s.available);
        if (slot) {
          const order = onBookPublicAppointment({
            day: slot.day,
            slotId: slot.id,
            service: nextService,
            clientName: data.bookingClientName,
            phone: data.bookingPhone,
            address: data.bookingAddress,
          });
          setBookedOrder(order);
          try {
            window.localStorage.setItem(PUBLIC_BOOKING_STORAGE_KEY, JSON.stringify(order));
          } catch {
            // ignore
          }
        }
      } else if (
        (data.customBookDay === 'hoy' || data.customBookDay === 'manana') &&
        data.bookingClientName &&
        data.bookingPhone &&
        data.bookingAddress
      ) {
        const order = onBookPublicAppointment({
          day: data.customBookDay,
          time: data.customBookTime || '09:00 – 11:00',
          tech: data.customBookTech || undefined,
          service: nextService,
          clientName: data.bookingClientName,
          phone: data.bookingPhone,
          address: data.bookingAddress,
          isoDate: data.customBookDate || undefined,
          dateLabelOverride: data.customBookDateLabel || undefined,
        });
        setBookedOrder(order);
        try {
          window.localStorage.setItem(PUBLIC_BOOKING_STORAGE_KEY, JSON.stringify(order));
        } catch {
          // ignore
        }
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'No se pudo conectar con el agente virtual. Intenta nuevamente.';
      setErrorMessage(msg);
    } finally {
      setIsSending(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void sendQuestion(inputText);
  }

  function handleNewConversation() {
    if (bookedOrder) return;
    setMessages([createWelcomeMessage()]);
    setDetectedService('Consulta general HVAC');
    setErrorMessage(null);
    setInputText('');
  }

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      {/* Cabecera pública limpia */}
      <header className="w-full bg-light-surface-container-low border-b border-light-outline-variant px-page-margin py-gutter-md">
        <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <div className="w-9 h-9 rounded-sm bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
              <MaterialIcon name="ac_unit" className="text-headline-md" />
            </div>
            <div className="flex flex-col">
              <span className="font-title text-title-md text-light-on-surface leading-tight">
                Multiservicio y Soluciones JM
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant leading-tight">
                Atención y Citas · Edo. La Guaira
              </span>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 px-gutter-md py-gutter-xs rounded-full bg-status-done-bg text-status-done-fg whitespace-nowrap shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-status-done-fg" aria-hidden="true" />
            <span className="font-label text-label-sm">Agente activo · 24/7</span>
          </span>
        </div>
      </header>

      {/* Zona de chat centrada para el cliente */}
      <main className="flex-1 w-full max-w-4xl mx-auto p-page-margin flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-end justify-between gap-gutter-sm">
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-lg text-light-on-surface text-balance">
              Agenda tu servicio técnico
            </h1>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Consulta precios, horarios, cobertura y reserva tu cita de aire acondicionado en minutos.
            </p>
          </div>
          <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
            {todayLabel} · {nowClock}
          </span>
        </div>

        {/* Confirmación de cita agendada */}
        {bookedOrder && (
          <div
            role="status"
            className="rounded bg-status-done-bg border border-light-outline-variant p-gutter-md flex flex-wrap items-center justify-between gap-gutter-md"
          >
            <div className="flex items-start gap-gutter-sm min-w-0">
              <MaterialIcon name="check_circle" className="text-headline-md text-status-done-fg shrink-0" />
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="font-title text-title-md text-status-done-fg">
                  Cita confirmada · {bookedOrder.id}
                </span>
                <p className="font-body text-body-sm text-status-done-fg text-pretty">
                  {bookedOrder.client} ({bookedOrder.phone}) · {bookedOrder.address} —{' '}
                  {bookedOrder.isoDate
                    ? bookedOrder.dateLabel
                    : `${bookedOrder.day === 'hoy' ? 'Hoy' : 'Mañana'} (${getDayLabel(bookedOrder.day)})`},{' '}
                  {bookedOrder.time} con {bookedOrder.crew} ({bookedOrder.tech}). Tu cita ya quedó registrada y no es necesario volver a agendar.
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-lowest border border-light-outline-variant font-label text-label-sm text-status-done-fg whitespace-nowrap shrink-0">
              <MaterialIcon name="lock" className="text-body-sm" />
              Cita ya agendada
            </span>
          </div>
        )}

        {/* Conversación */}
        <section
          aria-label="Chat con el agente de citas"
          className="flex-1 min-h-[460px] rounded bg-light-surface-container-lowest border border-light-outline-variant flex flex-col justify-between overflow-hidden"
        >
          <div className="px-gutter-lg py-gutter-md bg-light-surface-container-low border-b border-light-outline-variant flex items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm min-w-0">
              <MaterialIcon name="smart_toy" className="text-headline-md text-light-primary shrink-0" />
              <div className="flex flex-col min-w-0">
                <span className="font-title text-title-md text-light-on-surface truncate">
                  Agente Virtual Multiservicio y Soluciones JM
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant truncate">
                  Catia La Mar · Maiquetía · La Guaira · Macuto · Caraballeda
                </span>
              </div>
            </div>
            {!bookedOrder && (
              <button
                type="button"
                onClick={handleNewConversation}
                className="font-label text-label-sm text-light-on-surface-variant hover:text-light-primary cursor-pointer whitespace-nowrap shrink-0"
              >
                Reiniciar chat
              </button>
            )}
          </div>

          <div className="p-gutter-lg flex-1 flex flex-col gap-gutter-md overflow-y-auto climaflow-scroll max-h-[58vh]">
            {messages.map((message) => {
              if (message.from === 'client') {
                return (
                  <div
                    key={message.id}
                    className="self-end max-w-prose rounded bg-light-primary text-light-on-primary p-gutter-md flex flex-col gap-gutter-xs"
                  >
                    <span className="font-label text-label-sm opacity-80 tabular-nums">
                      Tú · {message.time}
                    </span>
                    {message.paragraphs.map((p, idx) => (
                      <p key={idx} className="font-body text-body-md text-pretty">
                        {p}
                      </p>
                    ))}
                  </div>
                );
              }

              return (
                <div
                  key={message.id}
                  className="self-start max-w-prose rounded bg-light-surface-container-low border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-xs"
                >
                  <span className="font-label text-label-sm text-light-primary flex items-center gap-1 tabular-nums">
                    <MaterialIcon name="smart_toy" className="text-body-sm" />
                    Agente Multiservicio y Soluciones JM · {message.time}
                  </span>
                  {message.paragraphs.map((p, idx) => (
                    <p
                      key={idx}
                      className="font-body text-body-md text-light-on-surface text-pretty"
                    >
                      {p}
                    </p>
                  ))}
                </div>
              );
            })}

            {isSending && (
              <div className="self-start max-w-prose rounded bg-status-progress-bg border border-light-outline-variant p-gutter-md flex items-center gap-gutter-sm">
                <MaterialIcon name="smart_toy" className="text-body-md text-status-progress-fg" />
                <span className="font-body text-body-sm text-status-progress-fg">
                  Revisando disponibilidad y preparando tu respuesta...
                </span>
              </div>
            )}

            {errorMessage && (
              <div
                role="alert"
                className="self-stretch rounded bg-light-error-container border border-light-outline-variant p-gutter-md flex items-start justify-between gap-gutter-sm"
              >
                <p className="font-body text-body-sm text-light-on-error-container text-pretty">
                  {errorMessage}
                </p>
                <button
                  type="button"
                  onClick={() => setErrorMessage(null)}
                  className="font-label text-label-sm text-light-on-error-container underline shrink-0 cursor-pointer"
                >
                  Cerrar
                </button>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          <div className="p-gutter-md bg-light-surface-container-low border-t border-light-outline-variant flex flex-col gap-gutter-sm">
            <div className="flex flex-wrap items-center gap-gutter-xs">
              {CUSTOMER_PROMPTS.filter((item) => !bookedOrder || item.label !== 'Agendar visita').map((item) => (
                <button
                  key={item.label}
                  type="button"
                  disabled={isSending}
                  onClick={() => void sendQuestion(item.text)}
                  className="px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:border-light-primary transition-colors duration-state-change disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span className="font-label text-label-sm">{item.label}</span>
                </button>
              ))}
            </div>

            <form onSubmit={handleSubmit} className="flex items-center gap-gutter-sm">
              <input
                type="text"
                value={inputText}
                disabled={isSending}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Escribe tu consulta o solicita una cita..."
                className="flex-1 min-w-0 rounded-full border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md text-light-on-surface px-gutter-lg py-gutter-sm focus:outline-none focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={isSending || !inputText.trim()}
                className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change ease-state-change disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
              >
                <MaterialIcon name="send" className="text-title-md" />
                <span className="font-label text-label-lg">
                  {isSending ? 'Enviando' : 'Enviar'}
                </span>
              </button>
            </form>
          </div>
        </section>
      </main>
    </div>
  );
}
