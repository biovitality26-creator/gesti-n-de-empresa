import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { resolveCrewByAddress } from '../data/initialData';
import { formatCurrentTime } from '../hooks/useClimaFlowStore';
import { ChatMessage, ChatThread, DayKey, KnowledgeBase, ScheduleSlot, ServiceOrder } from '../types';
import { formatLocalTime, getClientClockPayload, getDayTabLabel } from '../utils/dates';
import { MaterialIcon } from './MaterialIcon';

interface AgentViewProps {
  chats: ChatThread[];
  slots: ScheduleSlot[];
  orders: ServiceOrder[];
  knowledgeBase: KnowledgeBase;
  initialChatId?: string;
  onCreateChat: () => ChatThread;
  onAppendMessages: (chatId: string, messages: ChatMessage[], detectedService?: string) => void;
  onBookAppointment: (params: {
    chatId: string;
    day: DayKey;
    slotId: string;
    detectedServiceOverride?: string;
    skipConfirmMessage?: boolean;
    clientNameOverride?: string;
    phoneOverride?: string;
    address?: string;
  }) => ServiceOrder | null;
  onBookCustomAppointment: (params: {
    chatId: string;
    day: DayKey;
    time: string;
    tech?: string;
    crew?: string;
    detectedServiceOverride?: string;
    clientNameOverride?: string;
    phoneOverride?: string;
    address?: string;
    isoDate?: string;
    dateLabelOverride?: string;
  }) => ServiceOrder | null;
  onOpenSchedule: (day?: DayKey) => void;
  onOpenKnowledgeBase: () => void;
}

const QUICK_PROMPTS = [
  { label: 'Gotea agua', text: 'Mi aire gotea agua por dentro' },
  { label: 'Frecuencia mantenimiento', text: '¿Cada cuánto se hace mantenimiento?' },
  { label: 'Cálculo BTU', text: '¿Qué capacidad BTU necesito para una sala?' },
];

interface CapturedContact {
  name?: string;
  phone?: string;
  address?: string;
}

function extractContactFromText(text: string): CapturedContact {
  const result: CapturedContact = {};
  const nameMatch = text.match(
    /(?:me llamo|mi nombre es|soy)\s+([A-ZÁÉÍÓÚÑ][a-záéíóúñ]+(?:\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+){0,2})/i
  );
  if (nameMatch?.[1]) {
    const cleaned = nameMatch[1]
      .replace(/\s+(?:y|de|del|en|mi|con|para|tel[eé]fono|whatsapp|vivo|estoy|ubicado).*$/i, '')
      .trim();
    if (cleaned.length >= 2) {
      result.name = cleaned;
    }
  }
  const phoneMatch = text.match(/(\+?\d[\d\s-]{7,15}\d)/);
  if (phoneMatch?.[1]) {
    result.phone = phoneMatch[1].trim();
  }
  const addrMatch = text.match(
    /(?:direcci[oó]n(?:\s*es)?[:\s]+|vivo en\s+|ubicado en\s+|estoy en\s+)([^.,;\n]{5,90})/i
  );
  if (addrMatch?.[1]) {
    result.address = addrMatch[1].trim();
  }
  return result;
}

export function AgentView({
  chats,
  slots,
  orders,
  knowledgeBase,
  initialChatId,
  onCreateChat,
  onAppendMessages,
  onBookAppointment,
  onBookCustomAppointment,
  onOpenSchedule,
  onOpenKnowledgeBase,
}: AgentViewProps) {
  const [nowClock, setNowClock] = useState<string>(() => formatLocalTime(new Date()));

  useEffect(() => {
    const timer = window.setInterval(() => setNowClock(formatLocalTime(new Date())), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const todayTabLabel = useMemo(() => getDayTabLabel('hoy'), [nowClock]);
  const tomorrowTabLabel = useMemo(() => getDayTabLabel('manana'), [nowClock]);
  const [selectedChatId, setSelectedChatId] = useState<string>(
    initialChatId && chats.some((c) => c.id === initialChatId) ? initialChatId : chats[0]?.id ?? 'chat-1'
  );
  const [selectedDay, setSelectedDay] = useState<DayKey>('hoy');
  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastBookedOrder, setLastBookedOrder] = useState<ServiceOrder | null>(null);
  const [unlockedChatIds, setUnlockedChatIds] = useState<Record<string, boolean>>({});
  const [capturedByChat, setCapturedByChat] = useState<Record<string, CapturedContact>>({});

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (initialChatId && chats.some((c) => c.id === initialChatId)) {
      setSelectedChatId(initialChatId);
      setLastBookedOrder(null);
      setErrorMessage(null);
    }
  }, [initialChatId, chats]);

  const activeChat = useMemo(
    () => chats.find((c) => c.id === selectedChatId) ?? chats[0],
    [chats, selectedChatId]
  );

  const activeChatBooking = useMemo(() => {
    if (!activeChat || unlockedChatIds[activeChat.id]) return null;
    if (lastBookedOrder && (!lastBookedOrder.chatId || lastBookedOrder.chatId === activeChat.id)) {
      return lastBookedOrder;
    }
    return (
      orders.find(
        (o) =>
          o.chatId === activeChat.id &&
          o.status !== 'Completada' &&
          o.source === 'Agente IA'
      ) ?? null
    );
  }, [activeChat, orders, lastBookedOrder, unlockedChatIds]);

  const isBookingLocked = Boolean(activeChatBooking);

  const daySlots = useMemo(
    () => slots.filter((s) => s.day === selectedDay),
    [slots, selectedDay]
  );

  const [selectedSlotId, setSelectedSlotId] = useState<string>(() => {
    const first = slots.find((s) => s.day === 'hoy' && s.available) ?? slots.find((s) => s.day === 'hoy');
    return first?.id ?? '';
  });

  useEffect(() => {
    const currentInDay = daySlots.find((s) => s.id === selectedSlotId);
    if (!currentInDay || !currentInDay.available) {
      const nextAvailable = daySlots.find((s) => s.available) ?? daySlots[0];
      setSelectedSlotId(nextAvailable?.id ?? '');
    }
  }, [daySlots, selectedSlotId]);

  const activeSlot = useMemo(
    () => daySlots.find((s) => s.id === selectedSlotId) ?? daySlots[0] ?? null,
    [daySlots, selectedSlotId]
  );

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [activeChat?.messages.length, isSending]);

  async function sendQuestion(questionText: string) {
    if (!activeChat || isSending) return;
    const trimmed = questionText.trim();
    if (!trimmed) return;

    setErrorMessage(null);
    setLastBookedOrder(null);

    const clientMsg: ChatMessage = {
      id: `m-client-${Date.now()}`,
      from: 'client',
      time: formatCurrentTime(),
      paragraphs: [trimmed],
    };

    const historyBefore = activeChat.messages;
    const inlineContact = extractContactFromText(trimmed);
    if (inlineContact.name || inlineContact.phone || inlineContact.address) {
      setCapturedByChat((prev) => ({
        ...prev,
        [activeChat.id]: {
          ...prev[activeChat.id],
          ...(inlineContact.name ? { name: inlineContact.name } : {}),
          ...(inlineContact.phone ? { phone: inlineContact.phone } : {}),
          ...(inlineContact.address ? { address: inlineContact.address } : {}),
        },
      }));
    }
    onAppendMessages(activeChat.id, [clientMsg]);
    setInputText('');
    setIsSending(true);

    try {
      const response = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientName: activeChat.client,
          clientMeta: activeChat.meta,
          currentService: activeChat.service,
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
          existingBooking: activeChatBooking
            ? {
                id: activeChatBooking.id,
                dateLabel: activeChatBooking.dateLabel,
                time: activeChatBooking.time,
                tech: activeChatBooking.tech,
                crew: activeChatBooking.crew,
                service: activeChatBooking.service,
              }
            : null,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        paragraphs?: string[];
        detectedService?: string;
        suggestedDay?: DayKey;
        suggestedSlotId?: string;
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

      const agentMsg: ChatMessage = {
        id: `m-agent-${Date.now()}`,
        from: 'agent',
        time: formatCurrentTime(),
        paragraphs: data.paragraphs,
      };

      onAppendMessages(activeChat.id, [agentMsg], data.detectedService);

      if (data.bookingClientName || data.bookingPhone || data.bookingAddress) {
        setCapturedByChat((prev) => ({
          ...prev,
          [activeChat.id]: {
            ...prev[activeChat.id],
            ...(data.bookingClientName ? { name: data.bookingClientName } : {}),
            ...(data.bookingPhone ? { phone: data.bookingPhone } : {}),
            ...(data.bookingAddress ? { address: data.bookingAddress } : {}),
          },
        }));
      }

      if (isBookingLocked) {
        return;
      }

      if (data.bookSlotId) {
        const bookedSlot = slots.find((s) => s.id === data.bookSlotId && s.available);
        if (bookedSlot) {
          setSelectedDay(bookedSlot.day);
          setSelectedSlotId(bookedSlot.id);
          const created = onBookAppointment({
            chatId: activeChat.id,
            day: bookedSlot.day,
            slotId: bookedSlot.id,
            detectedServiceOverride: data.detectedService,
            skipConfirmMessage: true,
            clientNameOverride: data.bookingClientName,
            phoneOverride: data.bookingPhone,
            address: data.bookingAddress,
          });
          if (created) {
            setUnlockedChatIds((prev) => ({ ...prev, [activeChat.id]: false }));
            setLastBookedOrder(created);
          }
          return;
        }
      }

      if (data.customBookDay === 'hoy' || data.customBookDay === 'manana') {
        const zoneCrew = resolveCrewByAddress(data.bookingAddress);
        const created = onBookCustomAppointment({
          chatId: activeChat.id,
          day: data.customBookDay,
          time: data.customBookTime || '14:00 – 16:00',
          tech: data.customBookTech || zoneCrew?.tech,
          crew: zoneCrew?.crew && !data.customBookTech ? zoneCrew.crew : undefined,
          detectedServiceOverride: data.detectedService,
          clientNameOverride: data.bookingClientName,
          phoneOverride: data.bookingPhone,
          address: data.bookingAddress,
          isoDate: data.customBookDate || undefined,
          dateLabelOverride: data.customBookDateLabel || undefined,
        });
        if (created) {
          setUnlockedChatIds((prev) => ({ ...prev, [activeChat.id]: false }));
          setSelectedDay(created.day);
          setLastBookedOrder(created);
        }
        return;
      }

      if (data.suggestedSlotId) {
        const suggestedSlot = slots.find((s) => s.id === data.suggestedSlotId && s.available);
        if (suggestedSlot) {
          setSelectedDay(suggestedSlot.day);
          setSelectedSlotId(suggestedSlot.id);
          return;
        }
      }

      if (data.suggestedDay === 'hoy' || data.suggestedDay === 'manana') {
        const hasAvail = slots.some((s) => s.day === data.suggestedDay && s.available);
        if (hasAvail) {
          setSelectedDay(data.suggestedDay);
        }
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'No se pudo conectar con el servicio del agente. Intenta de nuevo.';
      setErrorMessage(msg);
    } finally {
      setIsSending(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void sendQuestion(inputText);
  }

  function handleSelectChat(chatId: string) {
    setSelectedChatId(chatId);
    setLastBookedOrder(null);
    setErrorMessage(null);
  }

  function handleConfirmBooking() {
    if (!activeChat || !activeSlot || !activeSlot.available || isBookingLocked) return;
    const captured = capturedByChat[activeChat.id];
    const order = onBookAppointment({
      chatId: activeChat.id,
      day: selectedDay,
      slotId: activeSlot.id,
      clientNameOverride: captured?.name,
      phoneOverride: captured?.phone,
      address: captured?.address,
    });
    if (order) {
      setUnlockedChatIds((prev) => ({ ...prev, [activeChat.id]: false }));
      setLastBookedOrder(order);
    }
  }

  function handleStartNewClient() {
    const created = onCreateChat();
    setSelectedChatId(created.id);
    setLastBookedOrder(null);
    setErrorMessage(null);
    setInputText('');
  }

  const activeCaptured = activeChat ? capturedByChat[activeChat.id] : undefined;

  const dayLabel = selectedDay === 'hoy' ? 'Hoy' : 'Mañana';

  return (
    <div className="flex-1 min-w-0 flex flex-col xl:flex-row">
      {/* Zona central: Conversaciones del Agente Virtual HVAC */}
      <main className="flex-1 min-w-0 flex flex-col p-page-margin gap-gutter-lg">
        {/* Cabecera */}
        <header className="flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-lg text-light-on-surface text-balance">
              Agente de Atención y Citas
            </h1>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Respuestas automáticas sobre equipos de aire acondicionado y reserva directa en el calendario de despacho.
            </p>
          </div>

          <div className="flex flex-col items-end gap-0.5">
            <span
              role="status"
              className="inline-flex items-center gap-1.5 px-gutter-md py-gutter-xs rounded-full bg-status-done-bg text-status-done-fg whitespace-nowrap shrink-0"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-status-done-fg" aria-hidden="true" />
              <span className="font-label text-label-sm">Agente activo · 24/7</span>
            </span>
            <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
              {todayTabLabel} · {nowClock}
            </span>
          </div>
        </header>

        {/* Selector de clientes atendidos por el agente */}
        <div className="flex items-center justify-between gap-gutter-sm">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Conversaciones ({chats.length})
          </span>
          <button
            type="button"
            onClick={handleStartNewClient}
            className="inline-flex items-center gap-1 px-gutter-md py-gutter-xs rounded-full border border-light-primary text-light-primary hover:bg-status-progress-bg font-label text-label-sm cursor-pointer whitespace-nowrap shrink-0"
          >
            <MaterialIcon name="person_add" className="text-body-md" />
            Nuevo cliente
          </button>
        </div>

        <section
          aria-label="Conversaciones activas"
          className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md items-stretch"
        >
          {chats.map((chat) => {
            const isSelected = activeChat?.id === chat.id;
            return (
              <button
                key={chat.id}
                type="button"
                onClick={() => handleSelectChat(chat.id)}
                className={`h-full rounded bg-light-surface-container-lowest p-gutter-md flex flex-col justify-between gap-gutter-xs text-left transition-colors duration-state-change cursor-pointer ${
                  isSelected
                    ? 'border-2 border-light-primary'
                    : 'border border-light-outline-variant hover:border-light-primary'
                }`}
              >
                <div className="w-full flex items-center justify-between gap-gutter-xs">
                  <span className="font-title text-title-md text-light-on-surface truncate">
                    {chat.shortName}
                  </span>
                  <span
                    className={`shrink-0 px-gutter-sm py-0.5 rounded-full font-label text-label-sm whitespace-nowrap ${
                      chat.channel === 'WhatsApp'
                        ? 'bg-status-done-bg text-status-done-fg'
                        : 'bg-status-progress-bg text-status-progress-fg'
                    }`}
                  >
                    {chat.channel}
                  </span>
                </div>
                <p className="font-body text-body-sm text-light-on-surface-variant text-balance">
                  {chat.cardSummary}
                </p>
              </button>
            );
          })}
        </section>

        {/* Hilo de conversación en vivo con el Agente IA */}
        <section
          aria-label="Hilo de conversación con el agente"
          className="flex-1 rounded bg-light-surface-container-lowest border border-light-outline-variant flex flex-col justify-between overflow-hidden min-h-[480px]"
        >
          {/* Cabecera del chat activo */}
          <div className="px-gutter-lg py-gutter-md bg-light-surface-container-low border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm min-w-0">
              <MaterialIcon name="chat" className="text-headline-md text-light-primary shrink-0" />
              <div className="flex flex-col min-w-0">
                <span className="font-title text-title-md text-light-on-surface truncate">
                  {activeChat?.client}
                </span>
                <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums truncate">
                  {activeChat?.meta}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenKnowledgeBase}
              className="font-label text-label-sm text-light-secondary hover:underline flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <MaterialIcon name="verified" className="text-body-md" />
              Base de conocimiento HVAC conectada
            </button>
          </div>

          {/* Mensajes */}
          <div className="p-gutter-lg flex-1 flex flex-col gap-gutter-md overflow-y-auto climaflow-scroll min-h-[340px] max-h-[540px]">
            {activeChat?.messages.map((message) => {
              if (message.from === 'client') {
                return (
                  <div
                    key={message.id}
                    className="self-start max-w-prose rounded bg-light-surface-container-low border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-xs"
                  >
                    <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
                      Cliente · {message.time}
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
              }

              return (
                <div
                  key={message.id}
                  className="self-end max-w-prose rounded bg-status-progress-bg border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-xs"
                >
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <span className="font-label text-label-sm text-status-progress-fg flex items-center gap-1 tabular-nums">
                      <MaterialIcon name="smart_toy" className="text-body-sm" />
                      Agente Multiservicio y Soluciones JM · {message.time}
                    </span>
                  </div>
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
              <div className="self-end max-w-prose rounded bg-status-progress-bg border border-light-outline-variant p-gutter-md flex items-center gap-gutter-sm">
                <MaterialIcon name="smart_toy" className="text-body-md text-status-progress-fg" />
                <span className="font-body text-body-sm text-status-progress-fg">
                  Consultando base técnica y disponibilidad en cuadrilla...
                </span>
              </div>
            )}

            {errorMessage && (
              <div
                role="alert"
                className="self-stretch rounded bg-light-error-container border border-light-outline-variant p-gutter-md flex items-start justify-between gap-gutter-sm"
              >
                <div className="flex items-start gap-gutter-sm">
                  <MaterialIcon name="error" className="text-title-md text-light-error shrink-0" />
                  <p className="font-body text-body-sm text-light-on-error-container text-pretty">
                    {errorMessage}
                  </p>
                </div>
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

          {/* Preguntas rápidas de prueba + Caja de texto */}
          <div className="p-gutter-md bg-light-surface-container-low border-t border-light-outline-variant flex flex-col gap-gutter-sm">
            <div className="flex flex-wrap items-center gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant mr-1">
                Simular pregunta:
              </span>
              {QUICK_PROMPTS.map((item) => (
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
                placeholder="buenas noche soy jose  del hotel mar azul el aire dejo de funcionar"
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

      {/* Panel Derecho: Agendamiento directo en Calendario de Despacho */}
      <aside
        aria-label="Agenda de citas en calendario"
        className="w-full xl:w-96 xl:min-h-screen shrink-0 bg-light-surface-container-lowest border-t xl:border-t-0 xl:border-l border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-lg"
      >
        <div className="flex items-start justify-between gap-gutter-sm pb-gutter-md border-b border-light-outline-variant">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-mono text-mono-sm text-light-primary">CALENDARIO EN VIVO</span>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Agendar cita desde el chat
            </h2>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              {activeCaptured?.name
                ? `Cliente detectado: ${activeCaptured.name}${activeCaptured.phone ? ` · ${activeCaptured.phone}` : ''}`
                : activeChat?.bookClient}
            </span>
          </div>
          <MaterialIcon name="event_available" className="text-headline-md text-light-primary shrink-0" />
        </div>

        {/* Selector de fecha en calendario */}
        <div className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-lg text-light-on-surface">
            Día del calendario
          </span>
          <div
            role="tablist"
            aria-label="Día disponible"
            className="grid grid-cols-2 p-gutter-xs rounded-full bg-light-surface-container border border-light-outline-variant gap-gutter-xs"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedDay === 'hoy'}
              onClick={() => setSelectedDay('hoy')}
              className={`px-gutter-md py-gutter-xs rounded-full transition-colors duration-state-change whitespace-nowrap cursor-pointer ${
                selectedDay === 'hoy'
                  ? 'bg-light-surface-container-lowest text-light-primary border border-light-outline-variant'
                  : 'text-light-on-surface-variant hover:text-light-on-surface border border-transparent'
              }`}
            >
              <span className="font-label text-label-sm tabular-nums">{todayTabLabel}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={selectedDay === 'manana'}
              onClick={() => setSelectedDay('manana')}
              className={`px-gutter-md py-gutter-xs rounded-full transition-colors duration-state-change whitespace-nowrap cursor-pointer ${
                selectedDay === 'manana'
                  ? 'bg-light-surface-container-lowest text-light-primary border border-light-outline-variant'
                  : 'text-light-on-surface-variant hover:text-light-on-surface border border-transparent'
              }`}
            >
              <span className="font-label text-label-sm tabular-nums">{tomorrowTabLabel}</span>
            </button>
          </div>
        </div>

        {/* Horarios disponibles por técnico */}
        <div className="flex flex-col gap-gutter-sm">
          <span className="font-label text-label-lg text-light-on-surface">
            Horarios disponibles en cuadrilla
          </span>

          <div className="flex flex-col gap-gutter-sm">
            {daySlots.map((slot) => {
              const isSelected = activeSlot?.id === slot.id && slot.available;
              return (
                <button
                  key={slot.id}
                  type="button"
                  disabled={!slot.available || isBookingLocked}
                  onClick={() => setSelectedSlotId(slot.id)}
                  className={`rounded p-gutter-md flex items-center justify-between gap-gutter-sm text-left transition-colors duration-state-change ${
                    !slot.available || isBookingLocked
                      ? 'bg-status-pending-bg border border-light-outline-variant opacity-75 cursor-not-allowed'
                      : isSelected
                        ? 'bg-light-surface-container-low border-2 border-light-primary cursor-pointer'
                        : 'bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary cursor-pointer'
                  }`}
                >
                  <div className="flex flex-col gap-gutter-xs">
                    <span
                      className={`font-mono text-mono-md tabular-nums ${
                        isSelected ? 'text-light-primary' : 'text-light-on-surface'
                      }`}
                    >
                      {slot.time}
                    </span>
                    <span className="font-title text-title-md text-light-on-surface">
                      {slot.tech}
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface-variant">
                      {slot.crew} · {slot.available ? 'Disponible' : `Reservado ${slot.bookedOrderId ?? ''}`}
                    </span>
                  </div>
                  <MaterialIcon
                    name={slot.available ? 'schedule' : 'event_busy'}
                    className={`text-title-md shrink-0 ${
                      isSelected ? 'text-light-primary' : 'text-light-on-surface-variant'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* Resumen de servicio a agendar */}
        <article className="rounded bg-light-surface-container-low border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Tipo de servicio detectado
          </span>
          <span className="font-title text-title-md text-light-on-surface">
            {activeChat?.service}
          </span>
          <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
            {activeSlot && activeSlot.available
              ? `${dayLabel} · ${activeSlot.time} · ${activeSlot.tech}`
              : 'Sin horario libre seleccionado para este día'}
          </span>
        </article>

        {/* Acción de reserva */}
        <div className="mt-auto pt-gutter-md border-t border-light-outline-variant flex flex-col gap-gutter-sm">
          <button
            type="button"
            disabled={isBookingLocked || !activeSlot || !activeSlot.available}
            onClick={handleConfirmBooking}
            className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change ease-state-change disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <MaterialIcon name={isBookingLocked ? 'lock' : 'event_available'} className="text-title-md" />
            <span className="font-label text-label-lg">
              {isBookingLocked && activeChatBooking
                ? `Cita bloqueada · ${activeChatBooking.id}`
                : 'Confirmar y agendar en calendario'}
            </span>
          </button>

          {activeChatBooking && (
            <div
              role="status"
              className="rounded bg-status-done-bg border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-xs"
            >
              <div className="flex items-start gap-gutter-sm">
                <MaterialIcon
                  name="check_circle"
                  className="text-title-md text-status-done-fg shrink-0"
                />
                <p className="font-body text-body-sm text-status-done-fg text-pretty">
                  Cita {activeChatBooking.id} ya agendada para {activeChatBooking.client} ({activeChatBooking.phone})
                  {activeChatBooking.address ? ` · ${activeChatBooking.address}` : ''} —{' '}
                  {activeChatBooking.isoDate
                    ? activeChatBooking.dateLabel
                    : activeChatBooking.day === 'hoy'
                      ? 'Hoy'
                      : 'Mañana'}{' '}
                  {activeChatBooking.time} con{' '}
                  {activeChatBooking.crew} ({activeChatBooking.tech}). No se pueden programar citas duplicadas.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-gutter-md pl-7">
                <button
                  type="button"
                  onClick={() => onOpenSchedule(activeChatBooking.day)}
                  className="font-label text-label-sm text-status-done-fg underline cursor-pointer"
                >
                  Ver en Agenda y Despacho
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!activeChat) return;
                    setLastBookedOrder(null);
                    setUnlockedChatIds((prev) => ({ ...prev, [activeChat.id]: true }));
                  }}
                  className="font-label text-label-sm text-light-on-surface-variant hover:text-light-primary underline cursor-pointer"
                >
                  Permitir nueva cita
                </button>
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
