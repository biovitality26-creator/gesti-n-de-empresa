export type ModuleId = 'crm' | 'agente' | 'agenda' | 'costeo' | 'facturas' | 'finanzas' | 'conocimiento' | 'accesos';

export type AppViewMode = 'cliente' | 'cuadrillas' | 'admin';
export type UserRole = 'tech' | 'admin';

export type DayKey = 'hoy' | 'manana';

export type ChatChannel = 'WhatsApp' | 'Web';

export interface ChatMessage {
  id: string;
  from: 'client' | 'agent';
  time: string;
  paragraphs: string[];
}

export interface ChatThread {
  id: string;
  shortName: string;
  client: string;
  channel: ChatChannel;
  cardSummary: string;
  meta: string;
  bookClient: string;
  service: string;
  equipment: string;
  messages: ChatMessage[];
}

export interface ScheduleSlot {
  id: string;
  day: DayKey;
  time: string;
  tech: string;
  crew: string;
  available: boolean;
  bookedOrderId?: string;
}

export type OrderStatus = 'Pendiente' | 'En curso' | 'Completada' | 'Reprogramar';

export interface ServiceOrder {
  id: string;
  client: string;
  phone: string;
  address?: string;
  equipment: string;
  service: string;
  day: DayKey;
  dateLabel: string;
  time: string;
  tech: string;
  crew: string;
  status: OrderStatus;
  source: 'Agente IA' | 'CRM' | 'Manual';
  estimatedPrice: number;
  notes?: string;
  chatId?: string;
  isoDate?: string;
}

export type LeadStatus = 'Nueva' | 'En contacto' | 'Agendada' | 'Descartada';

export interface CrmLead {
  id: string;
  client: string;
  contact: string;
  phone: string;
  address?: string;
  channel: ChatChannel | 'Teléfono';
  equipment: string;
  issue: string;
  priority: 'Alta' | 'Media' | 'Baja';
  status: LeadStatus;
  receivedAt: string;
  linkedChatId?: string;
  orderId?: string;
  estimatedValue: number;
}

export interface JobCostItem {
  id: string;
  orderId: string;
  client: string;
  service: string;
  tech: string;
  billedAmount: number;
  materialsCost: number;
  laborHours: number;
  hourlyRate: number;
  transportCost: number;
  status: 'Borrador' | 'Aprobado';
}

export type InvoiceStatus = 'Pagada' | 'Pendiente' | 'Vencida';
export type RecordType = 'Factura' | 'Gasto';

export interface InvoiceRecord {
  id: string;
  type: RecordType;
  number: string;
  party: string;
  concept: string;
  orderId?: string;
  date: string;
  amount: number;
  status: InvoiceStatus;
}

export interface CashFlowPoint {
  label: string;
  income: number;
  expense: number;
}

export interface FaqItem {
  id: string;
  topic: string;
  category: string;
  answer: string;
}

export interface ServicePriceItem {
  id: string;
  service: string;
  equipment: string;
  duration: string;
  price: string;
  notes: string;
}

export interface WorkingHourItem {
  id: string;
  day: string;
  hours: string;
  note: string;
  open: boolean;
}

export interface WarrantyItem {
  id: string;
  title: string;
  coverage: string;
  conditions: string;
}

export interface KnowledgeBase {
  faqs: FaqItem[];
  prices: ServicePriceItem[];
  schedule: WorkingHourItem[];
  warranties: WarrantyItem[];
}

export interface ClimaFlowState {
  chats: ChatThread[];
  slots: ScheduleSlot[];
  orders: ServiceOrder[];
  leads: CrmLead[];
  costings: JobCostItem[];
  invoices: InvoiceRecord[];
  nextOrderNumber: number;
  knowledgeBase: KnowledgeBase;
}
