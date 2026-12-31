import { GoogleGenAI } from '@google/genai';

interface VercelLikeRequest {
  method?: string;
  body?: unknown;
}

interface VercelLikeResponse {
  status: (code: number) => VercelLikeResponse;
  json: (payload: unknown) => unknown;
  setHeader: (name: string, value: string) => void;
}

interface AgentMessage {
  from: 'client' | 'agent';
  time: string;
  paragraphs: string[];
}

interface SlotSummary {
  id: string;
  day: 'hoy' | 'manana';
  time: string;
  tech: string;
  crew: string;
  available: boolean;
}

interface KnowledgeBasePayload {
  faqs?: Array<{ topic: string; category: string; answer: string }>;
  prices?: Array<{ service: string; equipment: string; duration: string; price: string; notes: string }>;
  schedule?: Array<{ day: string; hours: string; note: string; open: boolean }>;
  warranties?: Array<{ title: string; coverage: string; conditions: string }>;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'No se encontró la variable de entorno GEMINI_API_KEY. Configúrala en Vercel (Settings > Environment Variables) y vuelve a desplegar.'
    );
  }
  return new GoogleGenAI({ apiKey });
}

export default async function handler(req: VercelLikeRequest, res: VercelLikeResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Método no permitido. Usa POST.' });
    return;
  }

  try {
    let body: Record<string, unknown> = {};
    if (typeof req.body === 'string') {
      try {
        body = JSON.parse(req.body) as Record<string, unknown>;
      } catch {
        res.status(400).json({ error: 'Cuerpo JSON inválido.' });
        return;
      }
    } else if (req.body && typeof req.body === 'object') {
      body = req.body as Record<string, unknown>;
    }

    const clientName = typeof body.clientName === 'string' ? body.clientName.trim() : 'Cliente';
    const clientMeta = typeof body.clientMeta === 'string' ? body.clientMeta.trim() : '';
    const currentService = typeof body.currentService === 'string' ? body.currentService.trim() : '';
    const userMessage = typeof body.userMessage === 'string' ? body.userMessage.trim() : '';
    const history: AgentMessage[] = Array.isArray(body.history) ? (body.history as AgentMessage[]).slice(-10) : [];
    const slots: SlotSummary[] = Array.isArray(body.slots) ? (body.slots as SlotSummary[]) : [];
    const kb: KnowledgeBasePayload | null =
      body.knowledgeBase && typeof body.knowledgeBase === 'object'
        ? (body.knowledgeBase as KnowledgeBasePayload)
        : null;
    const clock =
      body.clientClock && typeof body.clientClock === 'object'
        ? (body.clientClock as Record<string, unknown>)
        : null;
    const localTimeStr = typeof clock?.localTime === 'string' ? clock.localTime : '';
    const todayLabel = typeof clock?.todayLabel === 'string' ? clock.todayLabel : 'Hoy';
    const tomorrowLabel = typeof clock?.tomorrowLabel === 'string' ? clock.tomorrowLabel : 'Mañana';
    const timezone = typeof clock?.timezone === 'string' ? clock.timezone : 'Local';
    const existingBooking =
      body.existingBooking && typeof body.existingBooking === 'object'
        ? (body.existingBooking as {
            id?: string;
            dateLabel?: string;
            time?: string;
            tech?: string;
            crew?: string;
            service?: string;
          })
        : null;
    const hasExistingBooking = Boolean(existingBooking && existingBooking.id);

    if (!userMessage) {
      res.status(400).json({ error: 'El mensaje del cliente es obligatorio.' });
      return;
    }

    const availableSlotsText = slots
      .filter((s) => s.available)
      .map(
        (s) =>
          `- [ID: ${s.id}] ${s.day === 'hoy' ? `Hoy (${todayLabel})` : `Mañana (${tomorrowLabel})`}: ${s.time} con ${s.tech} (${s.crew})`
      )
      .join('\n');

    const transcript = history
      .map((m) => `${m.from === 'client' ? 'Cliente' : 'Agente ClimaFlow'} (${m.time}): ${m.paragraphs.join(' ')}`)
      .join('\n');

    const faqsText = kb?.faqs?.length
      ? kb.faqs.map((f) => `- [${f.category}] ${f.topic}: ${f.answer}`).join('\n')
      : `- Código E4 en Split Inverter: protección por alta temperatura de descarga o falla en el sensor exterior (frecuente por condensador sucio o baja presión de gas R-410A). Recomendar apagar el breaker para proteger el compresor.
- Goteo de agua por unidad interior: obstrucción en manguera de drenaje o bandeja de condensado sucia. Solución: lavado a presión y destape de drenaje (60 min).
- Frecuencia de mantenimiento preventivo: hogares y oficinas cada 6 meses; restaurantes y comercios de alto uso cada 3 a 4 meses (limpieza de filtros mensual).
- Guía rápida de cálculo BTU: hasta 16 m² → 12,000 BTU; 17 a 28 m² → 18,000 BTU; 29 a 40 m² → 24,000 BTU.
- Zona de cobertura: prestamos servicio en el Edo. La Guaira, desde Catia La Mar hasta Caraballeda.`;

    const pricesText = kb?.prices?.length
      ? kb.prices
          .map((p) => `- ${p.service} (${p.equipment}, ${p.duration}): ${p.price}. ${p.notes}`)
          .join('\n')
      : `- Diagnóstico técnico: $35.00 (se descuenta si se ejecuta reparación).
- Mantenimiento preventivo Split 12k–24k BTU: $65.00.
- Mantenimiento preventivo Cassette 36k BTU: $145.00.
- Visita técnica de inspección para instalación: Sin costo.`;

    const scheduleText = kb?.schedule?.length
      ? kb.schedule.map((h) => `- ${h.day}: ${h.hours} (${h.note})`).join('\n')
      : `- Lunes a Viernes: 08:00 – 18:00. Sábados: 08:30 – 14:00. Agente virtual 24/7.`;

    const warrantiesText = kb?.warranties?.length
      ? kb.warranties.map((w) => `- ${w.title} (${w.coverage}): ${w.conditions}`).join('\n')
      : `- Mantenimiento: 30 días. Reparaciones y repuestos: 90 días mano de obra / hasta 6 meses repuesto. Instalaciones: 12 meses.`;

    const systemInstruction = `Eres el Agente Virtual de Atención y Citas de ClimaFlow, una empresa especializada en climatización HVAC (Split Inverter, Cassette, VRF, Ductos, Chillers).
Responde siempre en español claro, cordial, técnico pero fácil de entender, con tono de despacho profesional.

Zona oficial de cobertura:
Prestamos servicio en el Edo. La Guaira, desde Catia La Mar hasta Caraballeda. Si preguntan dónde prestamos servicio o si cubrimos una zona, responde siempre indicando que prestamos servicio en el Edo. La Guaira, desde Catia La Mar hasta Caraballeda.

Cuadrillas operativas (asigna según la zona o tipo de servicio):
- 1° Cuadrilla (Henry Marchan): Maiquetía, Carlos Soublette, Urimare y Catia La Mar.
- 2° Cuadrilla (Jonnathan Marchan): La Guaira, Macuto y Caraballeda.
- 3° Cuadrilla (Andrea Vega): Urgencias e Inspecciones.

Fecha y hora local REAL del usuario:
- Hoy: ${todayLabel}
- Mañana: ${tomorrowLabel}
- Hora actual del usuario: ${localTimeStr || 'No especificada'} (${timezone})

Base de conocimiento HVAC oficial de ClimaFlow:
${faqsText}

Precios por servicios:
${pricesText}

Horario de trabajo:
${scheduleText}

Garantías:
${warrantiesText}

Horarios disponibles actuales en el calendario de despacho (usa el ID exacto si agendas):
${availableSlotsText || 'No hay turnos libres registrados en la lista predefinida.'}

Reglas de respuesta:
- Basa tus precios, horarios de atención y garantías estrictamente en la información oficial anterior.
- Respeta la hora local actual del usuario: si ya pasó una franja de hoy, acláralo con amabilidad y sugiere mañana (${tomorrowLabel}) o el siguiente turno libre.
- Devuelve 1 o 2 párrafos cortos y útiles en "paragraphs".
- REGLA OBLIGATORIA ANTES DE AGENDAR: Para confirmar y agendar una cita necesitas haber recibido **en los mensajes del cliente** estos 3 datos obligatorios:
  1. **Nombre completo** de la persona que atenderá la visita.
  2. **Teléfono o WhatsApp** de contacto.
  3. **Dirección exacta** donde se encuentra el equipo.
- Si en la conversación del cliente todavía falta CUALQUIERA de esos 3 datos (nombre, teléfono o dirección), **NO agendes todavía**: deja "bookSlotId", "customBookDay", "customBookTime", "customBookTech", "bookingClientName", "bookingPhone" y "bookingAddress" vacíos "", y pide con amabilidad los datos que falten (en una lista breve) junto con la confirmación del horario. No digas que la cita ya está agendada ni confirmada hasta tener los 3 datos.
- Solo cuando el cliente YA haya dado nombre, teléfono y dirección en la conversación Y confirmado un horario:
  - Si coincide con un turno de la lista disponible, pon su ID exacto en "bookSlotId" (deja customBookDay vacío "").
  - Si es un horario distinto que no está en los IDs disponibles, deja "bookSlotId" vacío "" y llena "customBookDay" ("hoy" o "manana"), "customBookTime" (ej. "16:00 – 18:00") y "customBookTech" (debe coincidir exactamente con el técnico nombrado en "paragraphs").
  - Llena obligatoriamente "bookingClientName", "bookingPhone" y "bookingAddress" con los datos exactos que dio el cliente.
- REGLA DE COHERENCIA ESTRICTA: El técnico, la cuadrilla y el horario que menciones en "paragraphs" DEBEN coincidir SIEMPRE exactamente con "bookSlotId" (o "suggestedSlotId", o "customBookTech"/"customBookTime"). NUNCA digas "Jonnathan Marchan (2° Cuadrilla)" en el texto y devuelvas un ID de "Henry Marchan (1° Cuadrilla)". Si la zona es Caraballeda, Macuto o La Guaira (ciudad), asigna siempre 2° Cuadrilla (Jonnathan Marchan). Si la zona es Maiquetía, Carlos Soublette, Urimare o Catia La Mar, asigna siempre 1° Cuadrilla (Henry Marchan). Si es urgencia o inspección, asigna 3° Cuadrilla (Andrea Vega).
- Si aún no se agenda pero recomiendas un turno de la lista, llena SIEMPRE "suggestedSlotId" con el ID exacto de ese turno.
- Si el mensaje permite detectar o refinar el tipo de servicio, indícalo brevemente en "detectedService" (máximo 6 palabras). Si no cambia, conserva "${currentService}".
- Indica "suggestedDay" como "hoy" o "manana" según la recomendación o el turno elegido.${
      hasExistingBooking
        ? `\n\nBLOQUEO DE CITA ACTIVA (PRIORIDAD MÁXIMA):\nEste cliente YA tiene una cita programada: Orden ${existingBooking?.id} (${existingBooking?.service || 'Servicio técnico'}) para ${existingBooking?.dateLabel || ''} ${existingBooking?.time || ''} con ${existingBooking?.crew || ''} (${existingBooking?.tech || ''}).\nNO vuelvas a agendar otra cita, NO asignes otro horario ni pidas datos para agendar de nuevo. Si el cliente intenta programar otra cita o cambiar la hora, infórmale con amabilidad que ya tiene la orden ${existingBooking?.id} agendada y que nuestro equipo de despacho le ayudará si necesita reprogramarla. Deja SIEMPRE "bookSlotId", "customBookDay", "customBookTime", "customBookTech", "bookingClientName", "bookingPhone" y "bookingAddress" vacíos "".`
        : ''
    }`;

    const prompt = `Ficha de referencia del chat: ${clientName} (${clientMeta})
IMPORTANTE: Ignora los datos de la ficha si el cliente NO ha confirmado explícitamente su nombre, teléfono y dirección dentro del historial de mensajes de abajo.

Servicio actual detectado: ${currentService || 'Por definir'}

Historial reciente:
${transcript || '(Sin mensajes previos)'}

Nuevo mensaje del cliente:
${userMessage}`;

    const ai = getGeminiClient();
    const interaction = await ai.interactions.create({
      model: 'gemini-3.5-flash-lite',
      input: prompt,
      system_instruction: systemInstruction,
      generation_config: {
        thinking_level: 'minimal',
      },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            paragraphs: {
              type: 'array',
              items: { type: 'string' },
              description: 'Entre 1 y 2 párrafos concisos de respuesta para el cliente en español.',
            },
            detectedService: {
              type: 'string',
              description: 'Tipo de servicio HVAC detectado (máximo 6 palabras).',
            },
            suggestedDay: {
              type: 'string',
              enum: ['hoy', 'manana'],
              description: 'Día sugerido para agendar según disponibilidad.',
            },
            suggestedSlotId: {
              type: 'string',
              description: 'ID exacto del turno sugerido de la lista, o cadena vacía "".',
            },
            bookSlotId: {
              type: 'string',
              description: 'ID exacto del turno disponible SOLO si el cliente confirmó horario Y dio nombre, teléfono y dirección en el chat; si no "".',
            },
            customBookDay: {
              type: 'string',
              enum: ['', 'hoy', 'manana'],
              description: 'Llenar SOLO si el cliente confirmó un horario distinto a los IDs disponibles Y dio nombre, teléfono y dirección.',
            },
            customBookTime: {
              type: 'string',
              description: 'Rango horario si customBookDay no está vacío (ej. "16:00 – 18:00"); si no "".',
            },
            customBookTech: {
              type: 'string',
              description: 'Técnico asignado si customBookDay no está vacío (ej. "Henry Marchan"); si no "".',
            },
            bookingClientName: {
              type: 'string',
              description: 'Nombre completo dado por el cliente en el chat al agendar; si no "".',
            },
            bookingPhone: {
              type: 'string',
              description: 'Teléfono o WhatsApp dado por el cliente en el chat al agendar; si no "".',
            },
            bookingAddress: {
              type: 'string',
              description: 'Dirección exacta dada por el cliente en el chat al agendar; si no "".',
            },
          },
          required: [
            'paragraphs',
            'detectedService',
            'suggestedDay',
            'suggestedSlotId',
            'bookSlotId',
            'customBookDay',
            'customBookTime',
            'customBookTech',
            'bookingClientName',
            'bookingPhone',
            'bookingAddress',
          ],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'El agente no devolvió contenido en esta respuesta.' });
      return;
    }

    const parsed = JSON.parse(rawText) as {
      paragraphs?: string[];
      detectedService?: string;
      suggestedDay?: 'hoy' | 'manana';
      suggestedSlotId?: string;
      bookSlotId?: string;
      customBookDay?: '' | 'hoy' | 'manana';
      customBookTime?: string;
      customBookTech?: string;
      bookingClientName?: string;
      bookingPhone?: string;
      bookingAddress?: string;
    };

    const paragraphs = Array.isArray(parsed.paragraphs)
      ? parsed.paragraphs.map((p) => String(p).trim()).filter(Boolean)
      : [];

    if (paragraphs.length === 0) {
      res.status(502).json({ error: 'La respuesta del agente llegó vacía.' });
      return;
    }

    const bookingClientName =
      typeof parsed.bookingClientName === 'string' ? parsed.bookingClientName.trim() : '';
    const bookingPhone =
      typeof parsed.bookingPhone === 'string' ? parsed.bookingPhone.trim() : '';
    const bookingAddress =
      typeof parsed.bookingAddress === 'string' ? parsed.bookingAddress.trim() : '';
    const hasRequiredContact = Boolean(bookingClientName && bookingPhone && bookingAddress);
    const canBookNow = hasRequiredContact && !hasExistingBooking;

    const availableSlots = slots.filter((s) => s.available);
    const validAvailableIds = new Set(availableSlots.map((s) => s.id));
    const replyText = paragraphs.join(' ').toLowerCase();

    const detectTechFromText = (text: string): string => {
      if (text.includes('jonnathan') || text.includes('2° cuadrilla') || text.includes('2da cuadrilla')) {
        return 'Jonnathan Marchan';
      }
      if (text.includes('andrea') || text.includes('3° cuadrilla') || text.includes('3ra cuadrilla')) {
        return 'Andrea Vega';
      }
      if (text.includes('henry') || text.includes('1° cuadrilla') || text.includes('1ra cuadrilla')) {
        return 'Henry Marchan';
      }
      return '';
    };

    const detectTechFromZone = (addr: string): string => {
      const lower = addr.toLowerCase();
      if (
        lower.includes('caraballeda') ||
        lower.includes('macuto') ||
        (lower.includes('la guaira') && !lower.includes('edo. la guaira') && !lower.includes('estado la guaira'))
      ) {
        return 'Jonnathan Marchan';
      }
      if (
        lower.includes('catia la mar') ||
        lower.includes('maiquetía') ||
        lower.includes('maiquetia') ||
        lower.includes('soublette') ||
        lower.includes('urimare')
      ) {
        return 'Henry Marchan';
      }
      if (lower.includes('urgencia') || lower.includes('urgente') || lower.includes('inspección') || lower.includes('inspeccion')) {
        return 'Andrea Vega';
      }
      return '';
    };

    const detectTimeFromText = (text: string): string => {
      const match = text.match(/(\d{1,2}:\d{2})\s*(?:a|–|-|hasta)\s*(\d{1,2}:\d{2})/i);
      if (!match) return '';
      const pad = (t: string) => {
        const [h, m] = t.split(':');
        return `${h.padStart(2, '0')}:${m}`;
      };
      return `${pad(match[1])} – ${pad(match[2])}`;
    };

    const mentionedTech = detectTechFromText(replyText) || detectTechFromZone(bookingAddress || userMessage);
    const mentionedDay: 'hoy' | 'manana' =
      replyText.includes('mañana') && !replyText.includes('hoy') ? 'manana' : parsed.suggestedDay === 'manana' ? 'manana' : 'hoy';
    const mentionedTime = detectTimeFromText(replyText);

    const findMatchingSlot = (preferredTech: string, preferredDay: 'hoy' | 'manana', preferredTime: string) => {
      const byDay = availableSlots.filter((s) => s.day === preferredDay);
      if (preferredTech && preferredTime) {
        const exact = byDay.find(
          (s) =>
            s.tech.toLowerCase() === preferredTech.toLowerCase() &&
            s.time.replace(/\s/g, '') === preferredTime.replace(/\s/g, '')
        );
        if (exact) return exact;
      }
      if (preferredTech) {
        const sameTech = byDay.find((s) => s.tech.toLowerCase() === preferredTech.toLowerCase());
        if (sameTech) return sameTech;
      }
      return undefined;
    };

    let bookSlotId =
      canBookNow &&
      typeof parsed.bookSlotId === 'string' &&
      validAvailableIds.has(parsed.bookSlotId.trim())
        ? parsed.bookSlotId.trim()
        : '';

    let suggestedSlotId =
      !hasExistingBooking &&
      typeof parsed.suggestedSlotId === 'string' &&
      validAvailableIds.has(parsed.suggestedSlotId.trim())
        ? parsed.suggestedSlotId.trim()
        : '';

    let customBookDay: '' | 'hoy' | 'manana' =
      canBookNow &&
      !bookSlotId &&
      (parsed.customBookDay === 'hoy' || parsed.customBookDay === 'manana')
        ? parsed.customBookDay
        : '';

    let customBookTime =
      customBookDay && typeof parsed.customBookTime === 'string' ? parsed.customBookTime.trim() : '';
    let customBookTech =
      customBookDay && typeof parsed.customBookTech === 'string' ? parsed.customBookTech.trim() : '';

    if (mentionedTech) {
      const currentSuggested = availableSlots.find((s) => s.id === suggestedSlotId);
      if (!currentSuggested || currentSuggested.tech.toLowerCase() !== mentionedTech.toLowerCase()) {
        const better = findMatchingSlot(mentionedTech, mentionedDay, mentionedTime);
        if (better) suggestedSlotId = better.id;
      }
    }

    if (canBookNow) {
      const currentBooked = availableSlots.find((s) => s.id === bookSlotId);
      const replyConfirmsBooking =
        /tomado nota|quedará a cargo|queda agendada|cita confirmada|hemos agendado|agendamos tu|confirmamos tu cita/i.test(
          replyText
        );

      if (currentBooked && mentionedTech && currentBooked.tech.toLowerCase() !== mentionedTech.toLowerCase()) {
        const better = findMatchingSlot(mentionedTech, currentBooked.day, mentionedTime || currentBooked.time);
        if (better) {
          bookSlotId = better.id;
          customBookDay = '';
          customBookTime = '';
          customBookTech = '';
        } else {
          bookSlotId = '';
          customBookDay = currentBooked.day;
          customBookTime = mentionedTime || currentBooked.time;
          customBookTech = mentionedTech;
        }
      } else if (!bookSlotId && !customBookDay && replyConfirmsBooking && (mentionedTech || suggestedSlotId)) {
        const match = findMatchingSlot(mentionedTech, mentionedDay, mentionedTime);
        if (match && (!mentionedTime || match.time.replace(/\s/g, '') === mentionedTime.replace(/\s/g, ''))) {
          bookSlotId = match.id;
        } else if (mentionedTech) {
          customBookDay = mentionedDay;
          customBookTime = mentionedTime || match?.time || '14:00 – 16:00';
          customBookTech = mentionedTech;
        } else if (suggestedSlotId) {
          bookSlotId = suggestedSlotId;
        }
      } else if (customBookDay && mentionedTech && customBookTech.toLowerCase() !== mentionedTech.toLowerCase()) {
        customBookTech = mentionedTech;
      }
    }

    res.status(200).json({
      paragraphs,
      detectedService:
        typeof parsed.detectedService === 'string' && parsed.detectedService.trim()
          ? parsed.detectedService.trim()
          : currentService,
      suggestedDay: bookSlotId
        ? availableSlots.find((s) => s.id === bookSlotId)?.day ?? mentionedDay
        : customBookDay || (suggestedSlotId ? availableSlots.find((s) => s.id === suggestedSlotId)?.day ?? mentionedDay : mentionedDay),
      suggestedSlotId: bookSlotId || suggestedSlotId,
      bookSlotId: hasExistingBooking ? '' : bookSlotId,
      customBookDay: hasExistingBooking ? '' : customBookDay,
      customBookTime: !hasExistingBooking && customBookDay ? customBookTime : '',
      customBookTech: !hasExistingBooking && customBookDay ? customBookTech || mentionedTech : '',
      bookingClientName: canBookNow ? bookingClientName : '',
      bookingPhone: canBookNow ? bookingPhone : '',
      bookingAddress: canBookNow ? bookingAddress : '',
      bookingBlocked: hasExistingBooking,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error al consultar el agente virtual.';
    console.error('[/api/agent] error:', message);
    res.status(500).json({ error: message });
  }
}
