import 'dotenv/config';
import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

const app = express();
app.use(express.json({ limit: '1mb' }));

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
      'No se encontró la variable de entorno GEMINI_API_KEY. Configúrala en las variables de entorno del servidor (Render/Railway) o en Configuración > Secretos.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

app.post('/api/agent', async (req, res) => {
  try {
    const body = req.body ?? {};
    const clientName = typeof body.clientName === 'string' ? body.clientName.trim() : 'Cliente';
    const clientMeta = typeof body.clientMeta === 'string' ? body.clientMeta.trim() : '';
    const currentService = typeof body.currentService === 'string' ? body.currentService.trim() : '';
    const userMessage = typeof body.userMessage === 'string' ? body.userMessage.trim() : '';
    const history: AgentMessage[] = Array.isArray(body.history) ? body.history.slice(-10) : [];
    const slots: SlotSummary[] = Array.isArray(body.slots) ? body.slots : [];
    const kb: KnowledgeBasePayload | null =
      body.knowledgeBase && typeof body.knowledgeBase === 'object' ? body.knowledgeBase : null;
    const clock = body.clientClock && typeof body.clientClock === 'object' ? body.clientClock : null;
    const localTimeStr = typeof clock?.localTime === 'string' ? clock.localTime : '';
    const todayLabel = typeof clock?.todayLabel === 'string' ? clock.todayLabel : 'Hoy';
    const tomorrowLabel = typeof clock?.tomorrowLabel === 'string' ? clock.tomorrowLabel : 'Mañana';
    const todayIso = typeof clock?.todayIso === 'string' ? clock.todayIso : new Date().toISOString().slice(0, 10);
    const tomorrowIso = typeof clock?.tomorrowIso === 'string' ? clock.tomorrowIso : '';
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
      .map((m) => `${m.from === 'client' ? 'Cliente' : 'Agente Multiservicio y Soluciones JM'} (${m.time}): ${m.paragraphs.join(' ')}`)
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

    const systemInstruction = `Eres el Agente Virtual de Atención y Citas de Multiservicio y Soluciones JM, una empresa especializada en climatización HVAC (Split Inverter, Cassette, VRF, Ductos, Chillers).
Responde siempre en español claro, cordial, técnico pero fácil de entender, con tono de despacho profesional.

Zona oficial de cobertura:
Prestamos servicio en el Edo. La Guaira, desde Catia La Mar hasta Caraballeda. Si preguntan dónde prestamos servicio o si cubrimos una zona, responde siempre indicando que prestamos servicio en el Edo. La Guaira, desde Catia La Mar hasta Caraballeda.

Cuadrillas operativas (asigna según la zona o tipo de servicio):
- 1° Cuadrilla (Henry Marchan): Maiquetía, Carlos Soublette, Urimare y Catia La Mar.
- 2° Cuadrilla (Jonnathan Marchan): La Guaira, Macuto y Caraballeda.
- 3° Cuadrilla (Andrea Vega): Urgencias e Inspecciones.

Fecha y hora local REAL del usuario:
- Hoy: ${todayLabel} (${todayIso})
- Mañana: ${tomorrowLabel}${tomorrowIso ? ` (${tomorrowIso})` : ''}
- Hora actual del usuario: ${localTimeStr || 'No especificada'} (${timezone})

Base de conocimiento HVAC oficial de Multiservicio y Soluciones JM:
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
  - Si coincide con un turno de hoy o mañana de la lista disponible (SOLO si la fecha acordada es exactamente ${todayLabel} o ${tomorrowLabel}), pon su ID exacto en "bookSlotId" (deja customBookDay y customBookDate vacíos "").
  - Si es una FECHA FUTURA específica distinta a hoy y mañana (por ejemplo "4 de enero", "lunes 4", "5 de enero", etc.) o un horario que no está en los IDs disponibles: deja "bookSlotId" vacío "", pon "customBookDay" en "manana", llena "customBookDate" con la fecha exacta en formato "YYYY-MM-DD" (ej. "2027-01-04"), "customBookDateLabel" con etiqueta corta (ej. "Lun 4 Ene"), "customBookTime" (ej. "09:00 – 11:00") y "customBookTech" (debe coincidir exactamente con el técnico nombrado en "paragraphs"). NUNCA cambies una fecha acordada (como el 4 de enero) por hoy o mañana (1 de enero).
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
            customBookDate: {
              type: 'string',
              description: 'Fecha exacta en formato YYYY-MM-DD cuando el cliente acuerda una fecha específica distinta a hoy o mañana (ej. "2027-01-04"); si no "".',
            },
            customBookDateLabel: {
              type: 'string',
              description: 'Etiqueta corta de la fecha exacta (ej. "Lun 4 Ene"); si no "".',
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
            'customBookDate',
            'customBookDateLabel',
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
      customBookDate?: string;
      customBookDateLabel?: string;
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

    // Align suggested slot with the technician/time explicitly named in the reply.
    if (mentionedTech) {
      const currentSuggested = availableSlots.find((s) => s.id === suggestedSlotId);
      if (!currentSuggested || currentSuggested.tech.toLowerCase() !== mentionedTech.toLowerCase()) {
        const better = findMatchingSlot(mentionedTech, mentionedDay, mentionedTime);
        if (better) suggestedSlotId = better.id;
      }
    }

    // Align booked slot (or custom booking) with the technician/time explicitly named in the reply.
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

    const SPANISH_MONTHS: Record<string, number> = {
      enero: 1, ene: 1, febrero: 2, feb: 2, marzo: 3, mar: 3, abril: 4, abr: 4,
      mayo: 5, may: 5, junio: 6, jun: 6, julio: 7, jul: 7, agosto: 8, ago: 8,
      septiembre: 9, setiembre: 9, sep: 9, octubre: 10, oct: 10,
      noviembre: 11, nov: 11, diciembre: 12, dic: 12,
    };
    const SHORT_DOW = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    const SHORT_MON = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

    const formatIsoShort = (iso: string): string => {
      const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
      if (!m) return '';
      const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
      return `${SHORT_DOW[d.getDay()]} ${d.getDate()} ${SHORT_MON[d.getMonth()]}`;
    };

    const detectSpanishDateIso = (text: string): string => {
      const baseMatch = todayIso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
      const baseYear = baseMatch ? Number(baseMatch[1]) : new Date().getFullYear();
      const baseMonth = baseMatch ? Number(baseMatch[2]) : new Date().getMonth() + 1;
      const baseDay = baseMatch ? Number(baseMatch[3]) : new Date().getDate();

      const named = text.match(
        /\b(\d{1,2})\s+de\s+(enero|ene|febrero|feb|marzo|mar|abril|abr|mayo|may|junio|jun|julio|jul|agosto|ago|septiembre|setiembre|sep|octubre|oct|noviembre|nov|diciembre|dic)(?:\s+(?:de|del)\s+(\d{4}))?\b/i
      );
      if (named) {
        const day = Number(named[1]);
        const month = SPANISH_MONTHS[named[2].toLowerCase()];
        if (day >= 1 && day <= 31 && month >= 1 && month <= 12) {
          let year = named[3] ? Number(named[3]) : baseYear;
          if (!named[3] && (month < baseMonth || (month === baseMonth && day < baseDay))) {
            year += 1;
          }
          return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        }
      }
      return '';
    };

    const rawCustomDate =
      typeof parsed.customBookDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.customBookDate.trim())
        ? parsed.customBookDate.trim()
        : '';
    const detectedDateIso = rawCustomDate || detectSpanishDateIso(`${replyText} ${userMessage}`);
    const isFutureSpecificDate =
      Boolean(detectedDateIso) && detectedDateIso !== todayIso && detectedDateIso !== tomorrowIso;

    let finalCustomBookDate = '';
    let finalCustomBookDateLabel = '';

    if (canBookNow && isFutureSpecificDate) {
      bookSlotId = '';
      customBookDay = 'manana';
      finalCustomBookDate = detectedDateIso;
      finalCustomBookDateLabel =
        (typeof parsed.customBookDateLabel === 'string' && parsed.customBookDateLabel.trim()) ||
        formatIsoShort(detectedDateIso);
      if (!customBookTime) {
        customBookTime = mentionedTime || '09:00 – 11:00';
      }
      if (!customBookTech) {
        customBookTech = mentionedTech || 'Henry Marchan';
      }
    } else if (canBookNow && detectedDateIso && detectedDateIso === tomorrowIso && !bookSlotId) {
      finalCustomBookDate = detectedDateIso;
      finalCustomBookDateLabel = formatIsoShort(detectedDateIso);
    }

    res.json({
      paragraphs,
      detectedService: typeof parsed.detectedService === 'string' && parsed.detectedService.trim()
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
      customBookDate: !hasExistingBooking && customBookDay ? finalCustomBookDate : '',
      customBookDateLabel: !hasExistingBooking && customBookDay ? finalCustomBookDateLabel : '',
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
});

const AUTH_TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

function safeEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function getAuthSecret(adminCode: string, techCode: string): string {
  if (process.env.AUTH_SESSION_SECRET?.trim()) {
    return process.env.AUTH_SESSION_SECRET.trim();
  }
  return crypto
    .createHash('sha256')
    .update(`climaflow-session:${adminCode}:${techCode}`)
    .digest('hex');
}

function signAuthToken(role: 'admin' | 'tech', secret: string): string {
  const payload = Buffer.from(
    JSON.stringify({ role, exp: Date.now() + AUTH_TOKEN_TTL_MS })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyAuthToken(token: string, secret: string): 'admin' | 'tech' | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  if (!safeEqual(sig, expected)) return null;
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      role?: string;
      exp?: number;
    };
    if (!decoded || typeof decoded.exp !== 'number' || decoded.exp < Date.now()) return null;
    return decoded.role === 'admin' || decoded.role === 'tech' ? decoded.role : null;
  } catch {
    return null;
  }
}

app.post('/api/auth', (req, res) => {
  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const adminCode = process.env.ADMIN_ACCESS_CODE?.trim() ?? '';
  const techCode = process.env.TECH_ACCESS_CODE?.trim() ?? '';

  if (!adminCode && !techCode) {
    res.status(503).json({
      error:
        'Aún no se han configurado los códigos de acceso en el servidor. Agrega ADMIN_ACCESS_CODE y TECH_ACCESS_CODE en las variables de entorno (Vercel o Secretos) y vuelve a desplegar.',
    });
    return;
  }

  const secret = getAuthSecret(adminCode, techCode);
  const action = typeof body.action === 'string' ? body.action : 'login';

  if (action === 'verify') {
    const token = typeof body.token === 'string' ? body.token.trim() : '';
    const role = token ? verifyAuthToken(token, secret) : null;
    if (!role) {
      res.status(401).json({ valid: false });
      return;
    }
    res.json({ valid: true, role });
    return;
  }

  const requestedRole = body.role === 'admin' ? 'admin' : 'tech';
  const code = typeof body.code === 'string' ? body.code.trim() : '';

  if (!code) {
    res.status(400).json({ error: 'Ingresa tu código de acceso.' });
    return;
  }

  if (requestedRole === 'admin') {
    if (!adminCode) {
      res.status(503).json({
        error: 'Falta configurar ADMIN_ACCESS_CODE en las variables de entorno del servidor.',
      });
      return;
    }
    if (!safeEqual(code, adminCode)) {
      res.status(401).json({ error: 'Código de administrador incorrecto.' });
      return;
    }
    res.json({ role: 'admin', token: signAuthToken('admin', secret) });
    return;
  }

  if (adminCode && safeEqual(code, adminCode)) {
    res.json({ role: 'admin', token: signAuthToken('admin', secret) });
    return;
  }

  if (!techCode) {
    res.status(503).json({
      error: 'Falta configurar TECH_ACCESS_CODE en las variables de entorno del servidor.',
    });
    return;
  }

  if (!safeEqual(code, techCode)) {
    res.status(401).json({ error: 'Código de cuadrilla incorrecto.' });
    return;
  }

  res.json({ role: 'tech', token: signAuthToken('tech', secret) });
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    } else {
      console.error(`No se encontró la carpeta de compilación en ${distPath}. Ejecuta "npm run build" primero.`);
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Multiservicio y Soluciones JM server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Multiservicio y Soluciones JM server:', err);
  process.exit(1);
});
