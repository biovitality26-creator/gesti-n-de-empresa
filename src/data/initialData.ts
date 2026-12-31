import { ClimaFlowState, KnowledgeBase } from '../types';

export interface CrewInfo {
  id: string;
  tech: string;
  crew: string;
  zones: string;
}

export const CREWS: CrewInfo[] = [
  {
    id: 'cuadrilla-1',
    tech: 'Henry Marchan',
    crew: '1° Cuadrilla',
    zones: 'Maiquetía, Carlos Soublette, Urimare y Catia La Mar',
  },
  {
    id: 'cuadrilla-2',
    tech: 'Jonnathan Marchan',
    crew: '2° Cuadrilla',
    zones: 'La Guaira, Macuto y Caraballeda',
  },
  {
    id: 'cuadrilla-3',
    tech: 'Andrea Vega',
    crew: '3° Cuadrilla',
    zones: 'Urgencias e Inspecciones',
  },
];

export function normalizeCrew(
  crew?: string,
  tech?: string
): { tech: string; crew: string } {
  const c = (crew ?? '').toLowerCase();
  const t = (tech ?? '').toLowerCase();
  if (c.includes('1°') || c.includes('sur') || t.includes('henry')) {
    return { tech: CREWS[0].tech, crew: CREWS[0].crew };
  }
  if (c.includes('2°') || c.includes('norte') || t.includes('jonnathan')) {
    return { tech: CREWS[1].tech, crew: CREWS[1].crew };
  }
  if (
    c.includes('3°') ||
    c.includes('centro') ||
    c.includes('vrf') ||
    c.includes('urgenc') ||
    c.includes('inspec') ||
    t.includes('andrea') ||
    t.includes('carlos')
  ) {
    return { tech: CREWS[2].tech, crew: CREWS[2].crew };
  }
  return { tech: tech || CREWS[0].tech, crew: crew || CREWS[0].crew };
}

export function resolveCrewByAddress(text?: string): { tech: string; crew: string } | null {
  const value = (text ?? '').toLowerCase();
  if (!value) return null;
  if (
    value.includes('caraballeda') ||
    value.includes('macuto') ||
    value.includes('la guaira') && !value.includes('edo. la guaira') && !value.includes('estado la guaira')
  ) {
    return { tech: CREWS[1].tech, crew: CREWS[1].crew };
  }
  if (
    value.includes('catia la mar') ||
    value.includes('maiquetía') ||
    value.includes('maiquetia') ||
    value.includes('carlos soublette') ||
    value.includes('soublette') ||
    value.includes('urimare')
  ) {
    return { tech: CREWS[0].tech, crew: CREWS[0].crew };
  }
  if (value.includes('urgencia') || value.includes('urgente') || value.includes('inspección') || value.includes('inspeccion')) {
    return { tech: CREWS[2].tech, crew: CREWS[2].crew };
  }
  return null;
}

export const INITIAL_KNOWLEDGE_BASE: KnowledgeBase = {
  faqs: [
    {
      id: 'faq-1',
      topic: 'Código de error E4 en Split Inverter',
      category: 'Diagnóstico',
      answer:
        'Indica protección por alta temperatura de descarga o falla en el sensor de la unidad exterior (frecuente por condensador sucio o baja presión de gas R-410A). Se recomienda apagar el equipo desde el breaker para proteger el compresor hasta la visita técnica.',
    },
    {
      id: 'faq-2',
      topic: 'Mi aire gotea agua por la unidad interior',
      category: 'Fallas comunes',
      answer:
        'Suele deberse a obstrucción en la manguera de drenaje o suciedad acumulada en la bandeja de condensado. Un mantenimiento con lavado a presión y destape de drenaje lo resuelve en aproximadamente 60 minutos.',
    },
    {
      id: 'faq-3',
      topic: '¿Cada cuánto tiempo se hace mantenimiento preventivo?',
      category: 'Mantenimiento',
      answer:
        'Para hogares y oficinas recomendamos mantenimiento preventivo cada 6 meses. En restaurantes o locales comerciales de alto uso y grasa ambiental, cada 3 a 4 meses (y limpieza de filtros mensual).',
    },
    {
      id: 'faq-4',
      topic: '¿Cómo calcular los BTU según el tamaño del ambiente?',
      category: 'Instalación',
      answer:
        'Referencia rápida: hasta 16 m² usar 12,000 BTU; entre 17 y 28 m² usar 18,000 BTU; y de 29 a 40 m² requiere 24,000 BTU. Se ajusta al alza si existen ventanales con sol directo, cocina o equipos médicos.',
    },
    {
      id: 'faq-5',
      topic: '¿En qué zonas prestan servicio?',
      category: 'Cobertura',
      answer:
        'Prestamos servicio en el Edo. La Guaira, desde Catia La Mar hasta Caraballeda.',
    },
  ],
  prices: [
    {
      id: 'prc-1',
      service: 'Diagnóstico y revisión técnica',
      equipment: 'Split / Piso Techo / Cassette',
      duration: '45 min',
      price: '$ 35.00',
      notes: 'Se descuenta del total si se aprueba la reparación.',
    },
    {
      id: 'prc-2',
      service: 'Mantenimiento preventivo Split',
      equipment: '12,000 – 24,000 BTU',
      duration: '60 min',
      price: '$ 65.00',
      notes: 'Incluye lavado de serpentín, limpieza de filtros y revisión eléctrica.',
    },
    {
      id: 'prc-3',
      service: 'Mantenimiento preventivo Cassette',
      equipment: '36,000 BTU',
      duration: '90 min',
      price: '$ 145.00',
      notes: 'Incluye lavado de serpentín, limpieza de bomba de drenaje y presiones.',
    },
    {
      id: 'prc-4',
      service: 'Destape de drenaje y bandeja',
      equipment: 'Unidades interiores',
      duration: '60 min',
      price: '$ 55.00',
      notes: 'Lavado a presión de manguera y verificación de pendiente.',
    },
    {
      id: 'prc-5',
      service: 'Recarga de gas refrigerante R-410A',
      equipment: 'Según lectura de presión',
      duration: '60 – 90 min',
      price: 'Desde $ 120.00',
      notes: 'Incluye prueba previa de estanqueidad con nitrógeno si aplica.',
    },
    {
      id: 'prc-6',
      service: 'Visita técnica de inspección para instalación',
      equipment: 'Nuevo equipo Split / Multi-Split / VRF',
      duration: '45 min',
      price: 'Sin costo',
      notes: 'Define capacidad BTU exacta, punto eléctrico y ruta de drenaje.',
    },
  ],
  schedule: [
    {
      id: 'hrs-1',
      day: 'Lunes a Viernes',
      hours: '08:00 – 18:00',
      note: 'Atención regular en campo y despacho de cuadrillas.',
      open: true,
    },
    {
      id: 'hrs-2',
      day: 'Sábados',
      hours: '08:30 – 14:00',
      note: 'Mantenimientos programados y urgencias residenciales.',
      open: true,
    },
    {
      id: 'hrs-3',
      day: 'Domingos y feriados',
      hours: 'Solo emergencias comerciales',
      note: 'Guardia previa coordinación para hoteles, clínicas y restaurantes.',
      open: false,
    },
    {
      id: 'hrs-4',
      day: 'Agente virtual (chat)',
      hours: '24 horas · 7 días',
      note: 'Recepción automática de consultas y reserva tentativa en agenda.',
      open: true,
    },
  ],
  warranties: [
    {
      id: 'war-1',
      title: 'Mano de obra en mantenimiento preventivo',
      coverage: '30 días calendario',
      conditions: 'Cubre corrección de goteos de drenaje o ajustes derivados del servicio realizado.',
    },
    {
      id: 'war-2',
      title: 'Reparaciones y cambio de repuestos',
      coverage: '90 días (mano de obra) · hasta 6 meses (repuesto)',
      conditions: 'Aplica presentando la orden de servicio (OS) y siempre que el equipo no sea manipulado por terceros.',
    },
    {
      id: 'war-3',
      title: 'Instalación de equipos nuevos',
      coverage: '12 meses sobre la instalación',
      conditions: 'Cubre fugas en uniones flare, drenaje y anclaje. La garantía de fábrica del equipo se mantiene vigente según la marca.',
    },
    {
      id: 'war-4',
      title: 'Exclusiones generales',
      coverage: 'No aplica en casos externos',
      conditions: 'Daños por variaciones eléctricas, tormentas, falta de mantenimiento periódico o uso indebido del equipo.',
    },
  ],
};

export const INITIAL_CLIMAFLOW_STATE: ClimaFlowState = {
  nextOrderNumber: 2488,
  knowledgeBase: INITIAL_KNOWLEDGE_BASE,
  chats: [
    {
      id: 'chat-1',
      shortName: 'Hotel Pacífico',
      client: 'Hotel Pacífico',
      channel: 'WhatsApp',
      cardSummary: 'Consulta: Error E4 en Split 24,000 BTU',
      meta: '+51 991 450 220 · Split Inverter 24,000 BTU',
      bookClient: 'Cliente: Hotel Pacífico · 24,000 BTU',
      service: 'Diagnóstico Error E4 + Mantenimiento',
      equipment: 'Split Inverter 24,000 BTU',
      messages: [
        {
          id: 'm-1',
          from: 'client',
          time: '09:12',
          paragraphs: [
            'Hola, nuestro aire acondicionado Split Inverter de 24,000 BTU de la recepción dejó de enfriar y muestra el código E4 en la pantalla. ¿Qué significa y cuándo pueden revisarlo?',
          ],
        },
        {
          id: 'm-2',
          from: 'agent',
          time: '09:12',
          paragraphs: [
            '¡Hola! El código E4 indica una protección por alta temperatura de descarga o falla en el sensor de la unidad exterior (frecuente por condensador sucio o baja presión de gas R-410A). Recomendamos apagar el equipo del breaker para proteger el compresor.',
            'Tenemos disponibilidad hoy con Henry Marchan (10:00 – 12:00) o Jonnathan Marchan (14:00 – 16:00). ¿Cuál horario prefieres confirmar en el calendario?',
          ],
        },
      ],
    },
    {
      id: 'chat-2',
      shortName: 'Rest. Costa Azul',
      client: 'Restaurante Costa Azul',
      channel: 'WhatsApp',
      cardSummary: 'Consulta: Frecuencia de mantenimiento',
      meta: '+51 984 210 345 · Cassette 36,000 BTU',
      bookClient: 'Cliente: Restaurante Costa Azul · 36,000 BTU',
      service: 'Mantenimiento preventivo Cassette',
      equipment: 'Cassette 36,000 BTU',
      messages: [
        {
          id: 'm-3',
          from: 'client',
          time: '08:50',
          paragraphs: [
            'Buenos días, tenemos un equipo Cassette de 36,000 BTU en el salón principal. ¿Cada cuánto tiempo recomiendan hacer mantenimiento preventivo y cuánto cuesta?',
          ],
        },
        {
          id: 'm-4',
          from: 'agent',
          time: '08:50',
          paragraphs: [
            '¡Buenos días! En restaurantes con alta carga térmica y grasa ambiental, recomendamos mantenimiento preventivo cada 3 a 4 meses (y limpieza de filtros mensual).',
            'El servicio completo para Cassette 36,000 BTU incluye lavado de serpentín, limpieza de bomba de drenaje y medición de presiones por $ 145.00. Podemos agendarlo hoy mismo en el calendario.',
          ],
        },
      ],
    },
    {
      id: 'chat-3',
      shortName: 'Dra. Valeria Torres',
      client: 'Dra. Valeria Torres',
      channel: 'Web',
      cardSummary: 'Cálculo BTU · Consultorio 28 m²',
      meta: '+51 977 310 882 · Consultorio 28 m²',
      bookClient: 'Cliente: Dra. Valeria Torres · Nuevo equipo',
      service: 'Visita técnica de instalación Inverter',
      equipment: 'Split Inverter 18,000 BTU (propuesto)',
      messages: [
        {
          id: 'm-5',
          from: 'client',
          time: '08:30',
          paragraphs: [
            'Hola, necesito instalar un aire acondicionado en un consultorio médico de 28 m². ¿De cuántos BTU debería ser y tienen cita para inspección técnica?',
          ],
        },
        {
          id: 'm-6',
          from: 'agent',
          time: '08:30',
          paragraphs: [
            'Para un consultorio de 28 m² con equipos médicos y 2 a 3 personas, lo ideal es un Split Inverter de 18,000 BTU para mantener temperatura estable y bajo nivel de ruido.',
            'Podemos enviar un técnico sin costo adicional en inspección para definir ubicación de drenaje y punto eléctrico. ¿Te reservo hoy a las 14:00?',
          ],
        },
      ],
    },
  ],
  slots: [
    {
      id: 'slot-hoy-1',
      day: 'hoy',
      time: '10:00 – 12:00',
      tech: 'Henry Marchan',
      crew: '1° Cuadrilla',
      available: true,
    },
    {
      id: 'slot-hoy-2',
      day: 'hoy',
      time: '14:00 – 16:00',
      tech: 'Jonnathan Marchan',
      crew: '2° Cuadrilla',
      available: true,
    },
    {
      id: 'slot-hoy-3',
      day: 'hoy',
      time: '14:00 – 16:00',
      tech: 'Andrea Vega',
      crew: '3° Cuadrilla',
      available: true,
    },
    {
      id: 'slot-manana-1',
      day: 'manana',
      time: '09:00 – 11:00',
      tech: 'Henry Marchan',
      crew: '1° Cuadrilla',
      available: true,
    },
    {
      id: 'slot-manana-2',
      day: 'manana',
      time: '11:30 – 13:30',
      tech: 'Jonnathan Marchan',
      crew: '2° Cuadrilla',
      available: true,
    },
    {
      id: 'slot-manana-3',
      day: 'manana',
      time: '15:00 – 17:00',
      tech: 'Andrea Vega',
      crew: '3° Cuadrilla',
      available: true,
    },
  ],
  orders: [
    {
      id: 'OS-2480',
      client: 'Clínica San Isidro',
      phone: '+51 992 104 881',
      equipment: 'VRF Daikin 12 HP',
      service: 'Balanceo térmico y revisión de presión',
      day: 'hoy',
      dateLabel: 'Lun 27 Dic',
      time: '08:00 – 10:00',
      tech: 'Andrea Vega',
      crew: '3° Cuadrilla',
      status: 'Completada',
      source: 'CRM',
      estimatedPrice: 320,
    },
    {
      id: 'OS-2481',
      client: 'Estudio Jurídico Prado',
      phone: '+51 998 441 009',
      equipment: 'Split Inverter 18,000 BTU',
      service: 'Mantenimiento preventivo semestral',
      day: 'hoy',
      dateLabel: 'Lun 27 Dic',
      time: '08:00 – 09:45',
      tech: 'Henry Marchan',
      crew: '1° Cuadrilla',
      status: 'Completada',
      source: 'CRM',
      estimatedPrice: 75,
    },
    {
      id: 'OS-2482',
      client: 'Panadería El Sol',
      phone: '+51 945 771 210',
      equipment: 'Cortina de aire + Split 24,000 BTU',
      service: 'Limpieza de serpentín y drenaje',
      day: 'hoy',
      dateLabel: 'Lun 27 Dic',
      time: '09:00 – 11:00',
      tech: 'Andrea Vega',
      crew: '3° Cuadrilla',
      status: 'En curso',
      source: 'Manual',
      estimatedPrice: 110,
    },
    {
      id: 'OS-2483',
      client: 'Oficinas Miraflores 402',
      phone: '+51 971 334 908',
      equipment: 'Ductos 48,000 BTU',
      service: 'Cambio de filtros y correa de turbina',
      day: 'hoy',
      dateLabel: 'Lun 27 Dic',
      time: '10:30 – 12:30',
      tech: 'Jonnathan Marchan',
      crew: '2° Cuadrilla',
      status: 'En curso',
      source: 'CRM',
      estimatedPrice: 185,
    },
    {
      id: 'OS-2484',
      client: 'Boutique Luma',
      phone: '+51 954 112 630',
      equipment: 'Cassette 24,000 BTU',
      service: 'Fuga de agua en bandeja de condensado',
      day: 'hoy',
      dateLabel: 'Lun 27 Dic',
      time: '12:00 – 13:30',
      tech: 'Andrea Vega',
      crew: '3° Cuadrilla',
      status: 'Pendiente',
      source: 'Agente IA',
      estimatedPrice: 95,
    },
    {
      id: 'OS-2485',
      client: 'Farmacia Central Sur',
      phone: '+51 981 229 440',
      equipment: 'Split Piso Techo 36,000 BTU',
      service: 'Recarga R-410A y prueba de estanqueidad',
      day: 'hoy',
      dateLabel: 'Lun 27 Dic',
      time: '14:30 – 16:30',
      tech: 'Henry Marchan',
      crew: '1° Cuadrilla',
      status: 'Pendiente',
      source: 'CRM',
      estimatedPrice: 210,
    },
    {
      id: 'OS-2486',
      client: 'Laboratorio Biolab',
      phone: '+51 966 501 774',
      equipment: 'Precision Cooling 5 TR',
      service: 'Revisión de alarma de humedad',
      day: 'hoy',
      dateLabel: 'Lun 27 Dic',
      time: '16:00 – 17:30',
      tech: 'Andrea Vega',
      crew: '3° Cuadrilla',
      status: 'Pendiente',
      source: 'CRM',
      estimatedPrice: 260,
    },
    {
      id: 'OS-2487',
      client: 'Café Barranco',
      phone: '+51 988 302 119',
      equipment: 'Split Inverter 12,000 BTU',
      service: 'Diagnóstico de ruido en evaporador',
      day: 'hoy',
      dateLabel: 'Lun 27 Dic',
      time: '16:30 – 18:00',
      tech: 'Jonnathan Marchan',
      crew: '2° Cuadrilla',
      status: 'Reprogramar',
      source: 'Agente IA',
      estimatedPrice: 65,
      notes: 'Cliente pidió mover visita por cierre temprano de local.',
    },
    {
      id: 'OS-2479',
      client: 'Residencia Alcanfores',
      phone: '+51 993 662 405',
      equipment: 'Multi-Split 3×1 Inverter',
      service: 'Mantenimiento preventivo anual',
      day: 'manana',
      dateLabel: 'Mar 28 Dic',
      time: '13:30 – 15:30',
      tech: 'Henry Marchan',
      crew: '1° Cuadrilla',
      status: 'Pendiente',
      source: 'Manual',
      estimatedPrice: 195,
    },
  ],
  leads: [
    {
      id: 'CRM-104',
      client: 'Hotel Pacífico',
      contact: 'José Ramírez',
      phone: '+51 991 450 220',
      channel: 'WhatsApp',
      equipment: 'Split Inverter 24,000 BTU',
      issue: 'Código E4 en recepción, sin enfriamiento',
      priority: 'Alta',
      status: 'Nueva',
      receivedAt: 'Hoy · 09:12',
      linkedChatId: 'chat-1',
      estimatedValue: 165,
    },
    {
      id: 'CRM-103',
      client: 'Restaurante Costa Azul',
      contact: 'Lucía Fernández',
      phone: '+51 984 210 345',
      channel: 'WhatsApp',
      equipment: 'Cassette 36,000 BTU',
      issue: 'Cotización de mantenimiento trimestral',
      priority: 'Media',
      status: 'Nueva',
      receivedAt: 'Hoy · 08:50',
      linkedChatId: 'chat-2',
      estimatedValue: 145,
    },
    {
      id: 'CRM-102',
      client: 'Dra. Valeria Torres',
      contact: 'Valeria Torres',
      phone: '+51 977 310 882',
      channel: 'Web',
      equipment: 'Nuevo Split 18,000 BTU',
      issue: 'Cálculo BTU e inspección en consultorio 28 m²',
      priority: 'Media',
      status: 'Nueva',
      receivedAt: 'Hoy · 08:30',
      linkedChatId: 'chat-3',
      estimatedValue: 840,
    },
    {
      id: 'CRM-101',
      client: 'Hotel Mar Azul',
      contact: 'Marcos Delgado',
      phone: '+51 942 880 112',
      channel: 'Teléfono',
      equipment: 'Chiller 15 TR',
      issue: 'Revisión urgente de bomba secundaria en piso 4',
      priority: 'Alta',
      status: 'Nueva',
      receivedAt: 'Hoy · 08:05',
      estimatedValue: 480,
    },
    {
      id: 'CRM-100',
      client: 'Boutique Luma',
      contact: 'Camila Rojas',
      phone: '+51 954 112 630',
      channel: 'WhatsApp',
      equipment: 'Cassette 24,000 BTU',
      issue: 'Goteo de agua por unidad interior',
      priority: 'Alta',
      status: 'Agendada',
      receivedAt: 'Ayer · 17:40',
      estimatedValue: 95,
    },
  ],
  costings: [
    {
      id: 'CST-01',
      orderId: 'OS-2480',
      client: 'Clínica San Isidro',
      service: 'Balanceo térmico VRF',
      tech: 'Andrea Vega',
      billedAmount: 320,
      materialsCost: 42,
      laborHours: 2.5,
      hourlyRate: 38,
      transportCost: 18,
      status: 'Aprobado',
    },
    {
      id: 'CST-02',
      orderId: 'OS-2481',
      client: 'Estudio Jurídico Prado',
      service: 'Mantenimiento preventivo Split',
      tech: 'Henry Marchan',
      billedAmount: 75,
      materialsCost: 11,
      laborHours: 1.5,
      hourlyRate: 24,
      transportCost: 8,
      status: 'Aprobado',
    },
    {
      id: 'CST-03',
      orderId: 'OS-2482',
      client: 'Panadería El Sol',
      service: 'Limpieza serpentín y drenaje',
      tech: 'Andrea Vega',
      billedAmount: 110,
      materialsCost: 18,
      laborHours: 2,
      hourlyRate: 24,
      transportCost: 10,
      status: 'Borrador',
    },
    {
      id: 'CST-04',
      orderId: 'OS-2483',
      client: 'Oficinas Miraflores 402',
      service: 'Cambio filtros y correa turbina',
      tech: 'Jonnathan Marchan',
      billedAmount: 185,
      materialsCost: 54,
      laborHours: 2,
      hourlyRate: 26,
      transportCost: 12,
      status: 'Borrador',
    },
    {
      id: 'CST-05',
      orderId: 'OS-2485',
      client: 'Farmacia Central Sur',
      service: 'Recarga R-410A y prueba',
      tech: 'Henry Marchan',
      billedAmount: 210,
      materialsCost: 68,
      laborHours: 2,
      hourlyRate: 26,
      transportCost: 10,
      status: 'Borrador',
    },
  ],
  invoices: [
    {
      id: 'INV-01',
      type: 'Factura',
      number: 'F001-00412',
      party: 'Clínica San Isidro',
      concept: 'Balanceo térmico VRF Daikin 12 HP',
      orderId: 'OS-2480',
      date: '27 Dic 2026',
      amount: 320,
      status: 'Pagada',
    },
    {
      id: 'INV-02',
      type: 'Factura',
      number: 'F001-00411',
      party: 'Estudio Jurídico Prado',
      concept: 'Mantenimiento preventivo Split 18,000 BTU',
      orderId: 'OS-2481',
      date: '27 Dic 2026',
      amount: 75,
      status: 'Pendiente',
    },
    {
      id: 'INV-03',
      type: 'Factura',
      number: 'F001-00409',
      party: 'Inmobiliaria del Parque',
      concept: 'Contrato mensual torres A y B',
      date: '22 Dic 2026',
      amount: 1450,
      status: 'Pagada',
    },
    {
      id: 'INV-04',
      type: 'Factura',
      number: 'F001-00404',
      party: 'Restaurante Marea Alta',
      concept: 'Reparación compresor Cassette 36k',
      date: '14 Dic 2026',
      amount: 640,
      status: 'Vencida',
    },
    {
      id: 'EXP-01',
      type: 'Gasto',
      number: 'G-0891',
      party: 'RefriSupply S.A.',
      concept: 'Cilindro gas refrigerante R-410A (11.3 kg)',
      date: '26 Dic 2026',
      amount: 185,
      status: 'Pagada',
    },
    {
      id: 'EXP-02',
      type: 'Gasto',
      number: 'G-0890',
      party: 'Estación Primax Sur',
      concept: 'Combustible camionetas cuadrillas (semana 52)',
      date: '24 Dic 2026',
      amount: 240,
      status: 'Pagada',
    },
    {
      id: 'EXP-03',
      type: 'Gasto',
      number: 'G-0889',
      party: 'ElectroParts Perú',
      concept: 'Sensores NTC y capacitores 45 µF',
      date: '20 Dic 2026',
      amount: 138,
      status: 'Pendiente',
    },
  ],
};

export const WEEKLY_CASHFLOW_HISTORY = [
  { label: 'Sem 47', income: 2180, expense: 1120 },
  { label: 'Sem 48', income: 2640, expense: 1340 },
  { label: 'Sem 49', income: 1980, expense: 990 },
  { label: 'Sem 50', income: 3120, expense: 1480 },
  { label: 'Sem 51', income: 2890, expense: 1210 },
];
