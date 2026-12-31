import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CREWS,
  INITIAL_CLIMAFLOW_STATE,
  INITIAL_KNOWLEDGE_BASE,
  normalizeCrew,
  resolveCrewByAddress,
} from '../data/initialData';
import {
  ChatMessage,
  ChatThread,
  ClimaFlowState,
  CrmLead,
  DayKey,
  InvoiceRecord,
  InvoiceStatus,
  JobCostItem,
  KnowledgeBase,
  LeadStatus,
  OrderStatus,
  ServiceOrder,
} from '../types';
import { getDayLabel } from '../utils/dates';

const STORAGE_KEY = 'climaflow_fsm_state_v1';

function loadInitialState(): ClimaFlowState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_CLIMAFLOW_STATE;
    const parsed = JSON.parse(raw) as Partial<ClimaFlowState>;
    if (!parsed || !Array.isArray(parsed.chats) || !Array.isArray(parsed.slots)) {
      return INITIAL_CLIMAFLOW_STATE;
    }
    const baseKb = parsed.knowledgeBase ?? INITIAL_KNOWLEDGE_BASE;
    const hasCoverageFaq = baseKb.faqs?.some(
      (f) => f.id === 'faq-5' || f.category?.toLowerCase() === 'cobertura'
    );
    const defaultCoverageFaq = INITIAL_KNOWLEDGE_BASE.faqs.find((f) => f.id === 'faq-5');
    const mergedKb =
      !hasCoverageFaq && defaultCoverageFaq
        ? { ...baseKb, faqs: [...(baseKb.faqs ?? []), defaultCoverageFaq] }
        : baseKb;

    const existingSlots = Array.isArray(parsed.slots) ? parsed.slots : INITIAL_CLIMAFLOW_STATE.slots;
    const migratedSlots = existingSlots.map((slot) => {
      const mapped = normalizeCrew(slot.crew, slot.tech);
      return { ...slot, tech: mapped.tech, crew: mapped.crew };
    });

    const existingOrders = Array.isArray(parsed.orders)
      ? parsed.orders
      : INITIAL_CLIMAFLOW_STATE.orders;
    const migratedOrders = existingOrders.map((order) => {
      const mapped = normalizeCrew(order.crew, order.tech);
      return { ...order, tech: mapped.tech, crew: mapped.crew };
    });

    const existingCostings = Array.isArray(parsed.costings)
      ? parsed.costings
      : INITIAL_CLIMAFLOW_STATE.costings;
    const migratedCostings = existingCostings.map((item) => {
      const mapped = normalizeCrew(undefined, item.tech);
      return { ...item, tech: mapped.tech };
    });

    const existingLeads = Array.isArray(parsed.leads) ? parsed.leads : INITIAL_CLIMAFLOW_STATE.leads;
    const missingFromCrm: CrmLead[] = [];
    for (const order of migratedOrders) {
      if (order.source === 'Agente IA' && order.address && !existingLeads.some((l) => l.orderId === order.id)) {
        missingFromCrm.push({
          id: `CRM-${105 + existingLeads.length + missingFromCrm.length}`,
          client: order.client,
          contact: order.client,
          phone: order.phone,
          address: order.address,
          channel: 'WhatsApp',
          equipment: order.equipment,
          issue: order.service,
          priority: 'Alta',
          status: 'Agendada',
          receivedAt: order.dateLabel,
          orderId: order.id,
          estimatedValue: order.estimatedPrice > 0 ? order.estimatedPrice : 45,
        });
      }
    }

    return {
      ...INITIAL_CLIMAFLOW_STATE,
      ...parsed,
      slots: migratedSlots,
      orders: migratedOrders,
      costings: migratedCostings,
      leads: missingFromCrm.length ? [...missingFromCrm, ...existingLeads] : existingLeads,
      knowledgeBase: mergedKb,
    };
  } catch {
    return INITIAL_CLIMAFLOW_STATE;
  }
}

export function formatCurrentTime(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function upsertLeadFromBooking(
  leads: CrmLead[],
  params: {
    chatId: string;
    channel: CrmLead['channel'];
    client: string;
    contact: string;
    phone: string;
    address?: string;
    equipment: string;
    service: string;
    orderId: string;
    estimatedValue: number;
    hasCustomIdentity: boolean;
  }
): CrmLead[] {
  const receivedAt = `Hoy · ${formatCurrentTime()}`;
  const linkedIndex = leads.findIndex((l) => l.linkedChatId === params.chatId);

  if (linkedIndex >= 0 && !params.hasCustomIdentity) {
    return leads.map((l, idx) =>
      idx === linkedIndex
        ? {
            ...l,
            contact: params.contact,
            phone: params.phone,
            address: params.address ?? l.address,
            issue: params.service,
            orderId: params.orderId,
            status: 'Agendada',
            receivedAt,
          }
        : l
    );
  }

  // If the customer supplied a specific name/phone/address in chat, check if that
  // exact lead already matches the linked lead; if so update it, otherwise add a new row at the top.
  if (linkedIndex >= 0) {
    const existing = leads[linkedIndex];
    const sameContact =
      existing.contact.toLowerCase() === params.contact.toLowerCase() ||
      existing.client.toLowerCase() === params.client.toLowerCase();
    if (sameContact) {
      return leads.map((l, idx) =>
        idx === linkedIndex
          ? {
              ...l,
              contact: params.contact,
              phone: params.phone,
              address: params.address ?? l.address,
              issue: params.service,
              orderId: params.orderId,
              status: 'Agendada',
              receivedAt,
            }
          : l
      );
    }
  }

  const nextNum = 105 + leads.length;
  const newLead: CrmLead = {
    id: `CRM-${nextNum}`,
    client: params.client,
    contact: params.contact,
    phone: params.phone,
    address: params.address,
    channel: params.channel,
    equipment: params.equipment,
    issue: params.service,
    priority: 'Alta',
    status: 'Agendada',
    receivedAt,
    linkedChatId: params.chatId,
    orderId: params.orderId,
    estimatedValue: params.estimatedValue,
  };

  return [newLead, ...leads];
}

export function useClimaFlowStore() {
  const [state, setState] = useState<ClimaFlowState>(loadInitialState);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state]);

  const appendMessages = useCallback(
    (chatId: string, messages: ChatMessage[], detectedService?: string) => {
      setState((prev) => ({
        ...prev,
        chats: prev.chats.map((c) => {
          if (c.id !== chatId) return c;
          return {
            ...c,
            service: detectedService && detectedService.trim() ? detectedService.trim() : c.service,
            messages: [...c.messages, ...messages],
          };
        }),
      }));
    },
    []
  );

  const bookAppointmentFromChat = useCallback(
    (params: {
      chatId: string;
      day: DayKey;
      slotId: string;
      detectedServiceOverride?: string;
      skipConfirmMessage?: boolean;
      clientNameOverride?: string;
      phoneOverride?: string;
      address?: string;
    }): ServiceOrder | null => {
      const current = stateRef.current;
      const chat = current.chats.find((c) => c.id === params.chatId);
      const slot = current.slots.find((s) => s.id === params.slotId);
      if (!chat || !slot || !slot.available) return null;

      const serviceLabel =
        params.detectedServiceOverride && params.detectedServiceOverride.trim()
          ? params.detectedServiceOverride.trim()
          : chat.service;

      const orderId = `OS-${current.nextOrderNumber}`;
      const defaultPhone = chat.meta.split('·')[0]?.trim() || '+51 990 000 000';
      const finalClient =
        params.clientNameOverride && params.clientNameOverride.trim()
          ? params.clientNameOverride.trim()
          : chat.client;
      const finalPhone =
        params.phoneOverride && params.phoneOverride.trim()
          ? params.phoneOverride.trim()
          : defaultPhone;
      const finalAddress = params.address?.trim() || undefined;
      const estimatedPrice = serviceLabel.toLowerCase().includes('cassette')
        ? 145
        : serviceLabel.toLowerCase().includes('instalación')
          ? 0
          : 120;

      const dayNameLabel = `${params.day === 'hoy' ? 'Hoy' : 'Mañana'} · ${getDayLabel(params.day)}`;

      const createdOrder: ServiceOrder = {
        id: orderId,
        client: finalClient,
        phone: finalPhone,
        address: finalAddress,
        equipment: chat.equipment,
        service: serviceLabel,
        day: params.day,
        dateLabel: getDayLabel(params.day),
        time: slot.time,
        tech: slot.tech,
        crew: slot.crew,
        status: 'Pendiente',
        source: 'Agente IA',
        estimatedPrice,
        notes: 'Agendado directamente desde conversación del Agente Multiservicio y Soluciones JM.',
        chatId: params.chatId,
      };

      const confirmMessage: ChatMessage = {
        id: `m-book-${Date.now()}`,
        from: 'agent',
        time: formatCurrentTime(),
        paragraphs: [
          `Confirmado: agendamos la orden ${orderId} (${serviceLabel}) para ${dayNameLabel} de ${slot.time} con ${slot.crew} (${slot.tech})${finalAddress ? ` en ${finalAddress}` : ''}.`,
        ],
      };

      const nextCosting: JobCostItem = {
        id: `CST-${Date.now()}`,
        orderId,
        client: finalClient,
        service: serviceLabel,
        tech: slot.tech,
        billedAmount: estimatedPrice > 0 ? estimatedPrice : 45,
        materialsCost: 15,
        laborHours: 1.5,
        hourlyRate: 26,
        transportCost: 10,
        status: 'Borrador',
      };

      setState((prev) => {
        const targetSlot = prev.slots.find((s) => s.id === params.slotId);
        if (!targetSlot || !targetSlot.available) return prev;
        return {
          ...prev,
          nextOrderNumber: prev.nextOrderNumber + 1,
          slots: prev.slots.map((s) =>
            s.id === params.slotId ? { ...s, available: false, bookedOrderId: orderId } : s
          ),
          orders: [createdOrder, ...prev.orders],
          leads: upsertLeadFromBooking(prev.leads, {
            chatId: params.chatId,
            channel: chat.channel,
            client: finalClient,
            contact: finalClient,
            phone: finalPhone,
            address: finalAddress,
            equipment: chat.equipment,
            service: serviceLabel,
            orderId,
            estimatedValue: estimatedPrice > 0 ? estimatedPrice : 45,
            hasCustomIdentity: Boolean(
              params.clientNameOverride?.trim() ||
                params.phoneOverride?.trim() ||
                params.address?.trim()
            ),
          }),
          chats: params.skipConfirmMessage
            ? prev.chats
            : prev.chats.map((c) =>
                c.id === params.chatId ? { ...c, messages: [...c.messages, confirmMessage] } : c
              ),
          costings: [nextCosting, ...prev.costings],
        };
      });

      return createdOrder;
    },
    []
  );

  const updateOrderStatus = useCallback((orderId: string, status: OrderStatus) => {
    setState((prev) => ({
      ...prev,
      orders: prev.orders.map((o) => (o.id === orderId ? { ...o, status } : o)),
    }));
  }, []);

  const bookCustomAppointmentFromChat = useCallback(
    (params: {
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
    }): ServiceOrder | null => {
      const current = stateRef.current;
      const chat = current.chats.find((c) => c.id === params.chatId);
      if (!chat) return null;

      const serviceLabel =
        params.detectedServiceOverride && params.detectedServiceOverride.trim()
          ? params.detectedServiceOverride.trim()
          : chat.service;
      const orderId = `OS-${current.nextOrderNumber}`;
      const defaultPhone = chat.meta.split('·')[0]?.trim() || '+51 990 000 000';
      const finalClient =
        params.clientNameOverride && params.clientNameOverride.trim()
          ? params.clientNameOverride.trim()
          : chat.client;
      const finalPhone =
        params.phoneOverride && params.phoneOverride.trim()
          ? params.phoneOverride.trim()
          : defaultPhone;
      const finalAddress = params.address?.trim() || undefined;
      const estimatedPrice = serviceLabel.toLowerCase().includes('cassette')
        ? 145
        : serviceLabel.toLowerCase().includes('instalación')
          ? 0
          : 120;
      const zoneCrew = resolveCrewByAddress(params.address);
      const mappedCrew = params.crew || params.tech
        ? normalizeCrew(params.crew, params.tech ?? zoneCrew?.tech ?? CREWS[0].tech)
        : zoneCrew ?? { tech: CREWS[0].tech, crew: CREWS[0].crew };
      const tech = mappedCrew.tech;
      const crew = mappedCrew.crew;

      const finalDateLabel = params.dateLabelOverride?.trim() || getDayLabel(params.day);
      const createdOrder: ServiceOrder = {
        id: orderId,
        client: finalClient,
        phone: finalPhone,
        address: finalAddress,
        equipment: chat.equipment,
        service: serviceLabel,
        day: params.day,
        dateLabel: finalDateLabel,
        time: params.time.trim() || '16:00 – 18:00',
        tech,
        crew,
        status: 'Pendiente',
        source: 'Agente IA',
        estimatedPrice,
        notes: params.isoDate
          ? `Agendado desde el Agente Multiservicio y Soluciones JM para ${finalDateLabel}.`
          : 'Agendado directamente desde conversación del Agente Multiservicio y Soluciones JM (horario personalizado).',
        chatId: params.chatId,
        isoDate: params.isoDate?.trim() || undefined,
      };

      const nextCosting: JobCostItem = {
        id: `CST-${Date.now()}`,
        orderId,
        client: finalClient,
        service: serviceLabel,
        tech,
        billedAmount: estimatedPrice > 0 ? estimatedPrice : 45,
        materialsCost: 15,
        laborHours: 1.5,
        hourlyRate: 26,
        transportCost: 10,
        status: 'Borrador',
      };

      setState((prev) => ({
        ...prev,
        nextOrderNumber: prev.nextOrderNumber + 1,
        orders: [createdOrder, ...prev.orders],
        leads: upsertLeadFromBooking(prev.leads, {
          chatId: params.chatId,
          channel: chat.channel,
          client: finalClient,
          contact: finalClient,
          phone: finalPhone,
          address: finalAddress,
          equipment: chat.equipment,
          service: serviceLabel,
          orderId,
          estimatedValue: estimatedPrice > 0 ? estimatedPrice : 45,
          hasCustomIdentity: Boolean(
            params.clientNameOverride?.trim() ||
              params.phoneOverride?.trim() ||
              params.address?.trim()
          ),
        }),
        costings: [nextCosting, ...prev.costings],
      }));

      return createdOrder;
    },
    []
  );

  const addManualOrder = useCallback(
    (input: {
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
    }): ServiceOrder => {
      const current = stateRef.current;
      const orderId = `OS-${current.nextOrderNumber}`;
      const order: ServiceOrder = {
        id: orderId,
        client: input.client,
        phone: input.phone,
        address: input.address?.trim() || undefined,
        equipment: input.equipment,
        service: input.service,
        day: input.day,
        dateLabel: getDayLabel(input.day),
        time: input.time,
        tech: input.tech,
        crew: input.crew,
        status: 'Pendiente',
        source: 'Manual',
        estimatedPrice: input.estimatedPrice,
      };
      setState((prev) => ({
        ...prev,
        nextOrderNumber: prev.nextOrderNumber + 1,
        orders: [order, ...prev.orders],
      }));
      return order;
    },
    []
  );

  const updateLeadStatus = useCallback((leadId: string, status: LeadStatus) => {
    setState((prev) => ({
      ...prev,
      leads: prev.leads.map((l) => (l.id === leadId ? { ...l, status } : l)),
    }));
  }, []);

  const addLead = useCallback((input: Omit<CrmLead, 'id' | 'receivedAt' | 'status'>) => {
    setState((prev) => {
      const nextNum = 105 + prev.leads.length;
      const newLead: CrmLead = {
        ...input,
        id: `CRM-${nextNum}`,
        receivedAt: `Hoy · ${formatCurrentTime()}`,
        status: 'Nueva',
      };
      return {
        ...prev,
        leads: [newLead, ...prev.leads],
      };
    });
  }, []);

  const updateCosting = useCallback((id: string, patch: Partial<JobCostItem>) => {
    setState((prev) => ({
      ...prev,
      costings: prev.costings.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));
  }, []);

  const toggleInvoiceStatus = useCallback((id: string, status: InvoiceStatus) => {
    setState((prev) => ({
      ...prev,
      invoices: prev.invoices.map((inv) => (inv.id === id ? { ...inv, status } : inv)),
    }));
  }, []);

  const addInvoiceRecord = useCallback((input: Omit<InvoiceRecord, 'id' | 'date'>) => {
    setState((prev) => ({
      ...prev,
      invoices: [
        {
          ...input,
          id: `${input.type === 'Factura' ? 'INV' : 'EXP'}-${Date.now()}`,
          date: '27 Dic 2026',
        },
        ...prev.invoices,
      ],
    }));
  }, []);

  const updateKnowledgeBase = useCallback((knowledgeBase: KnowledgeBase) => {
    setState((prev) => ({
      ...prev,
      knowledgeBase,
    }));
  }, []);

  const resetKnowledgeBase = useCallback(() => {
    setState((prev) => ({
      ...prev,
      knowledgeBase: INITIAL_KNOWLEDGE_BASE,
    }));
  }, []);

  const bookPublicAppointment = useCallback(
    (params: {
      day: DayKey;
      slotId?: string;
      time?: string;
      tech?: string;
      crew?: string;
      service: string;
      clientName: string;
      phone: string;
      address: string;
      equipment?: string;
      isoDate?: string;
      dateLabelOverride?: string;
    }): ServiceOrder => {
      const current = stateRef.current;
      const orderId = `OS-${current.nextOrderNumber}`;
      const slot = params.slotId
        ? current.slots.find((s) => s.id === params.slotId && s.available)
        : undefined;
      const zoneCrew = resolveCrewByAddress(params.address);
      const mappedCrew = slot
        ? { tech: slot.tech, crew: slot.crew }
        : params.crew || params.tech
          ? normalizeCrew(params.crew, params.tech ?? zoneCrew?.tech ?? CREWS[0].tech)
          : zoneCrew ?? { tech: CREWS[0].tech, crew: CREWS[0].crew };
      const serviceLabel = params.service.trim() || 'Diagnóstico y revisión HVAC';
      const estimatedPrice = serviceLabel.toLowerCase().includes('cassette')
        ? 145
        : serviceLabel.toLowerCase().includes('instalación')
          ? 0
          : 65;

      const finalDay = slot ? slot.day : params.day;
      const finalDateLabel = !slot && params.dateLabelOverride?.trim()
        ? params.dateLabelOverride.trim()
        : getDayLabel(finalDay);
      const createdOrder: ServiceOrder = {
        id: orderId,
        client: params.clientName.trim(),
        phone: params.phone.trim(),
        address: params.address.trim(),
        equipment: params.equipment?.trim() || 'Por confirmar en visita',
        service: serviceLabel,
        day: finalDay,
        dateLabel: finalDateLabel,
        time: slot ? slot.time : params.time?.trim() || '09:00 – 11:00',
        tech: mappedCrew.tech,
        crew: mappedCrew.crew,
        status: 'Pendiente',
        source: 'Agente IA',
        estimatedPrice,
        notes: !slot && params.isoDate
          ? `Agendado por el cliente para ${finalDateLabel}.`
          : 'Agendado por el cliente desde el enlace público / código QR.',
        isoDate: !slot ? params.isoDate?.trim() || undefined : undefined,
      };

      const nextLead: CrmLead = {
        id: `CRM-${105 + current.leads.length}`,
        client: createdOrder.client,
        contact: createdOrder.client,
        phone: createdOrder.phone,
        address: createdOrder.address,
        channel: 'Web',
        equipment: createdOrder.equipment,
        issue: serviceLabel,
        priority: 'Alta',
        status: 'Agendada',
        receivedAt: `Hoy · ${formatCurrentTime()}`,
        orderId,
        estimatedValue: estimatedPrice > 0 ? estimatedPrice : 45,
      };

      const nextCosting: JobCostItem = {
        id: `CST-${Date.now()}`,
        orderId,
        client: createdOrder.client,
        service: serviceLabel,
        tech: createdOrder.tech,
        billedAmount: estimatedPrice > 0 ? estimatedPrice : 45,
        materialsCost: 15,
        laborHours: 1.5,
        hourlyRate: 26,
        transportCost: 10,
        status: 'Borrador',
      };

      setState((prev) => ({
        ...prev,
        nextOrderNumber: prev.nextOrderNumber + 1,
        slots: slot
          ? prev.slots.map((s) =>
              s.id === slot.id ? { ...s, available: false, bookedOrderId: orderId } : s
            )
          : prev.slots,
        orders: [createdOrder, ...prev.orders],
        leads: [nextLead, ...prev.leads],
        costings: [nextCosting, ...prev.costings],
      }));

      return createdOrder;
    },
    []
  );

  const createNewChatThread = useCallback((): ChatThread => {
    const id = `chat-${Date.now()}`;
    const newChat: ChatThread = {
      id,
      shortName: 'Nuevo cliente',
      client: 'Cliente por identificar',
      channel: 'WhatsApp',
      cardSummary: 'Conversación nueva · Esperando datos del cliente',
      meta: 'Por confirmar · En línea',
      bookClient: 'Cliente nuevo · Datos por confirmar',
      service: 'Por definir',
      equipment: 'Por confirmar en visita',
      messages: [
        {
          id: `m-welcome-${Date.now()}`,
          from: 'agent',
          time: formatCurrentTime(),
          paragraphs: [
            '¡Hola! Soy el Agente Virtual de Multiservicio y Soluciones JM. Atendemos en el Edo. La Guaira, desde Catia La Mar hasta Caraballeda.',
            'Cuéntame qué equipo deseas revisar y para agendar tu visita indícame tu nombre completo, teléfono/WhatsApp y dirección exacta.',
          ],
        },
      ],
    };
    setState((prev) => ({
      ...prev,
      chats: [newChat, ...prev.chats],
    }));
    return newChat;
  }, []);

  const resetDemoData = useCallback(() => {
    setState(INITIAL_CLIMAFLOW_STATE);
    window.localStorage.removeItem(STORAGE_KEY);
  }, []);

  return {
    state,
    appendMessages,
    createNewChatThread,
    bookAppointmentFromChat,
    bookCustomAppointmentFromChat,
    bookPublicAppointment,
    updateOrderStatus,
    addManualOrder,
    updateLeadStatus,
    addLead,
    updateCosting,
    toggleInvoiceStatus,
    addInvoiceRecord,
    updateKnowledgeBase,
    resetKnowledgeBase,
    resetDemoData,
  };
}
