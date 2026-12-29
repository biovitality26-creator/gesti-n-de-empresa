import { FormEvent, useState } from 'react';
import {
  FaqItem,
  KnowledgeBase,
  ServicePriceItem,
  WarrantyItem,
  WorkingHourItem,
} from '../types';
import { MaterialIcon } from './MaterialIcon';

interface KnowledgeBaseViewProps {
  knowledgeBase: KnowledgeBase;
  onUpdateKnowledgeBase: (kb: KnowledgeBase) => void;
  onResetKnowledgeBase: () => void;
  onOpenAgent: () => void;
}

type KbTab = 'faqs' | 'prices' | 'schedule' | 'warranties';

export function KnowledgeBaseView({
  knowledgeBase,
  onUpdateKnowledgeBase,
  onResetKnowledgeBase,
  onOpenAgent,
}: KnowledgeBaseViewProps) {
  const [activeTab, setActiveTab] = useState<KbTab>('faqs');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);

  // FAQ form state
  const [faqTopic, setFaqTopic] = useState('');
  const [faqCategory, setFaqCategory] = useState('Diagnóstico');
  const [faqAnswer, setFaqAnswer] = useState('');

  // Price form state
  const [prcService, setPrcService] = useState('');
  const [prcEquipment, setPrcEquipment] = useState('');
  const [prcDuration, setPrcDuration] = useState('60 min');
  const [prcPrice, setPrcPrice] = useState('$ 0.00');
  const [prcNotes, setPrcNotes] = useState('');

  // Schedule form state
  const [hrsDay, setHrsDay] = useState('');
  const [hrsHours, setHrsHours] = useState('');
  const [hrsNote, setHrsNote] = useState('');
  const [hrsOpen, setHrsOpen] = useState(true);

  // Warranty form state
  const [warTitle, setWarTitle] = useState('');
  const [warCoverage, setWarCoverage] = useState('');
  const [warConditions, setWarConditions] = useState('');

  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  function notifySaved(msg: string) {
    setSavedNotice(msg);
    window.setTimeout(() => setSavedNotice(null), 2600);
  }

  function resetForms() {
    setEditingId(null);
    setShowAddForm(false);
    setFaqTopic('');
    setFaqCategory('Diagnóstico');
    setFaqAnswer('');
    setPrcService('');
    setPrcEquipment('');
    setPrcDuration('60 min');
    setPrcPrice('$ 0.00');
    setPrcNotes('');
    setHrsDay('');
    setHrsHours('');
    setHrsNote('');
    setHrsOpen(true);
    setWarTitle('');
    setWarCoverage('');
    setWarConditions('');
  }

  function handleTabChange(tab: KbTab) {
    setActiveTab(tab);
    resetForms();
  }

  // --- FAQ CRUD ---
  function startEditFaq(item: FaqItem) {
    setActiveTab('faqs');
    setEditingId(item.id);
    setShowAddForm(true);
    setFaqTopic(item.topic);
    setFaqCategory(item.category);
    setFaqAnswer(item.answer);
  }

  function submitFaq(e: FormEvent) {
    e.preventDefault();
    if (!faqTopic.trim() || !faqAnswer.trim()) return;
    const updated: FaqItem = {
      id: editingId ?? `faq-${Date.now()}`,
      topic: faqTopic.trim(),
      category: faqCategory.trim() || 'General',
      answer: faqAnswer.trim(),
    };
    const nextFaqs = editingId
      ? knowledgeBase.faqs.map((f) => (f.id === editingId ? updated : f))
      : [updated, ...knowledgeBase.faqs];
    onUpdateKnowledgeBase({ ...knowledgeBase, faqs: nextFaqs });
    resetForms();
    notifySaved('Respuesta actualizada y sincronizada con el agente.');
  }

  function deleteFaq(id: string) {
    onUpdateKnowledgeBase({
      ...knowledgeBase,
      faqs: knowledgeBase.faqs.filter((f) => f.id !== id),
    });
    notifySaved('Respuesta eliminada.');
  }

  // --- Price CRUD ---
  function startEditPrice(item: ServicePriceItem) {
    setActiveTab('prices');
    setEditingId(item.id);
    setShowAddForm(true);
    setPrcService(item.service);
    setPrcEquipment(item.equipment);
    setPrcDuration(item.duration);
    setPrcPrice(item.price);
    setPrcNotes(item.notes);
  }

  function submitPrice(e: FormEvent) {
    e.preventDefault();
    if (!prcService.trim() || !prcPrice.trim()) return;
    const updated: ServicePriceItem = {
      id: editingId ?? `prc-${Date.now()}`,
      service: prcService.trim(),
      equipment: prcEquipment.trim() || 'Equipos HVAC',
      duration: prcDuration.trim() || '60 min',
      price: prcPrice.trim(),
      notes: prcNotes.trim(),
    };
    const nextPrices = editingId
      ? knowledgeBase.prices.map((p) => (p.id === editingId ? updated : p))
      : [...knowledgeBase.prices, updated];
    onUpdateKnowledgeBase({ ...knowledgeBase, prices: nextPrices });
    resetForms();
    notifySaved('Tarifa guardada y disponible para el agente.');
  }

  function deletePrice(id: string) {
    onUpdateKnowledgeBase({
      ...knowledgeBase,
      prices: knowledgeBase.prices.filter((p) => p.id !== id),
    });
    notifySaved('Servicio eliminado del tarifario.');
  }

  // --- Schedule CRUD ---
  function startEditSchedule(item: WorkingHourItem) {
    setActiveTab('schedule');
    setEditingId(item.id);
    setShowAddForm(true);
    setHrsDay(item.day);
    setHrsHours(item.hours);
    setHrsNote(item.note);
    setHrsOpen(item.open);
  }

  function submitSchedule(e: FormEvent) {
    e.preventDefault();
    if (!hrsDay.trim() || !hrsHours.trim()) return;
    const updated: WorkingHourItem = {
      id: editingId ?? `hrs-${Date.now()}`,
      day: hrsDay.trim(),
      hours: hrsHours.trim(),
      note: hrsNote.trim(),
      open: hrsOpen,
    };
    const nextSchedule = editingId
      ? knowledgeBase.schedule.map((s) => (s.id === editingId ? updated : s))
      : [...knowledgeBase.schedule, updated];
    onUpdateKnowledgeBase({ ...knowledgeBase, schedule: nextSchedule });
    resetForms();
    notifySaved('Horario actualizado y sincronizado con el agente.');
  }

  function deleteSchedule(id: string) {
    onUpdateKnowledgeBase({
      ...knowledgeBase,
      schedule: knowledgeBase.schedule.filter((s) => s.id !== id),
    });
    notifySaved('Franja horaria eliminada.');
  }

  // --- Warranty CRUD ---
  function startEditWarranty(item: WarrantyItem) {
    setActiveTab('warranties');
    setEditingId(item.id);
    setShowAddForm(true);
    setWarTitle(item.title);
    setWarCoverage(item.coverage);
    setWarConditions(item.conditions);
  }

  function submitWarranty(e: FormEvent) {
    e.preventDefault();
    if (!warTitle.trim() || !warCoverage.trim()) return;
    const updated: WarrantyItem = {
      id: editingId ?? `war-${Date.now()}`,
      title: warTitle.trim(),
      coverage: warCoverage.trim(),
      conditions: warConditions.trim(),
    };
    const nextWarranties = editingId
      ? knowledgeBase.warranties.map((w) => (w.id === editingId ? updated : w))
      : [...knowledgeBase.warranties, updated];
    onUpdateKnowledgeBase({ ...knowledgeBase, warranties: nextWarranties });
    resetForms();
    notifySaved('Garantía guardada y sincronizada con el agente.');
  }

  function deleteWarranty(id: string) {
    onUpdateKnowledgeBase({
      ...knowledgeBase,
      warranties: knowledgeBase.warranties.filter((w) => w.id !== id),
    });
    notifySaved('Cláusula de garantía eliminada.');
  }

  function handlePrint() {
    window.print();
  }

  return (
    <main className="flex-1 min-w-0 flex flex-col p-page-margin gap-gutter-lg">
      {/* Cabecera */}
      <header className="flex flex-wrap items-center justify-between gap-gutter-md print:mb-4">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg text-light-on-surface text-balance">
            Base de Conocimiento
          </h1>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Respuestas técnicas, precios por servicio, horario de trabajo y garantías que el agente usa al responder clientes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm print:hidden">
          <button
            type="button"
            onClick={onOpenAgent}
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-full border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:border-light-primary font-label text-label-sm transition-colors whitespace-nowrap cursor-pointer"
          >
            <MaterialIcon name="smart_toy" className="text-body-md text-light-primary" />
            Probar en el agente
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <MaterialIcon name="print" className="text-title-md" />
            Imprimir / PDF
          </button>
        </div>
      </header>

      {/* Resumen de conexión */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md print:hidden">
        <button
          type="button"
          onClick={() => handleTabChange('faqs')}
          className={`rounded bg-light-surface-container-lowest p-gutter-md flex flex-col gap-gutter-xs text-left transition-colors cursor-pointer ${
            activeTab === 'faqs'
              ? 'border-2 border-light-primary'
              : 'border border-light-outline-variant hover:border-light-primary'
          }`}
        >
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Preguntas frecuentes
          </span>
          <span className="font-headline text-headline-lg text-light-on-surface tabular-nums">
            {knowledgeBase.faqs.length}
          </span>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Guías técnicas cargadas
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleTabChange('prices')}
          className={`rounded bg-light-surface-container-lowest p-gutter-md flex flex-col gap-gutter-xs text-left transition-colors cursor-pointer ${
            activeTab === 'prices'
              ? 'border-2 border-light-primary'
              : 'border border-light-outline-variant hover:border-light-primary'
          }`}
        >
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Precios por servicio
          </span>
          <span className="font-headline text-headline-lg text-light-primary tabular-nums">
            {knowledgeBase.prices.length}
          </span>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Tarifas de referencia
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleTabChange('schedule')}
          className={`rounded bg-light-surface-container-lowest p-gutter-md flex flex-col gap-gutter-xs text-left transition-colors cursor-pointer ${
            activeTab === 'schedule'
              ? 'border-2 border-light-primary'
              : 'border border-light-outline-variant hover:border-light-primary'
          }`}
        >
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Horario de trabajo
          </span>
          <span className="font-headline text-headline-lg text-light-secondary tabular-nums">
            {knowledgeBase.schedule.length}
          </span>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Franjas y guardias
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleTabChange('warranties')}
          className={`rounded bg-light-surface-container-lowest p-gutter-md flex flex-col gap-gutter-xs text-left transition-colors cursor-pointer ${
            activeTab === 'warranties'
              ? 'border-2 border-light-primary'
              : 'border border-light-outline-variant hover:border-light-primary'
          }`}
        >
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Garantías
          </span>
          <span className="font-headline text-headline-lg text-light-on-surface tabular-nums">
            {knowledgeBase.warranties.length}
          </span>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Políticas de cobertura
          </span>
        </button>
      </section>

      {savedNotice && (
        <div
          role="status"
          className="rounded bg-status-done-bg border border-light-outline-variant px-gutter-md py-gutter-sm flex items-center gap-gutter-sm print:hidden"
        >
          <MaterialIcon name="check_circle" className="text-title-md text-status-done-fg shrink-0" />
          <span className="font-body text-body-sm text-status-done-fg">{savedNotice}</span>
        </div>
      )}

      {/* Barra de pestañas y acciones (oculta en impresión) */}
      <section className="flex flex-wrap items-center justify-between gap-gutter-md print:hidden">
        <div
          role="tablist"
          aria-label="Secciones de conocimiento"
          className="inline-flex flex-wrap items-center gap-gutter-xs p-gutter-xs rounded-full bg-light-surface-container border border-light-outline-variant"
        >
          {(
            [
              { id: 'faqs', label: 'Preguntas frecuentes' },
              { id: 'prices', label: 'Precios por servicio' },
              { id: 'schedule', label: 'Horario de trabajo' },
              { id: 'warranties', label: 'Garantías' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => handleTabChange(tab.id)}
              className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-sm transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-light-surface-container-lowest text-light-primary border border-light-outline-variant'
                  : 'text-light-on-surface-variant hover:text-light-on-surface border border-transparent'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-gutter-sm">
          <button
            type="button"
            onClick={() => {
              onResetKnowledgeBase();
              notifySaved('Base de conocimiento restablecida a valores iniciales.');
            }}
            className="inline-flex items-center gap-1 px-gutter-md py-gutter-xs rounded-full border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:text-light-primary hover:border-light-primary font-label text-label-sm transition-colors whitespace-nowrap cursor-pointer"
          >
            <MaterialIcon name="restart_alt" className="text-body-md" />
            Restablecer
          </button>
          <button
            type="button"
            onClick={() => {
              if (showAddForm) {
                resetForms();
              } else {
                setEditingId(null);
                setShowAddForm(true);
              }
            }}
            className="inline-flex items-center gap-1 px-gutter-lg py-gutter-xs rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-sm transition-colors whitespace-nowrap cursor-pointer"
          >
            <MaterialIcon name={showAddForm ? 'close' : 'add'} className="text-body-md" />
            {showAddForm ? 'Cancelar' : 'Agregar registro'}
          </button>
        </div>
      </section>

      {/* Formulario inline de creación / edición */}
      {showAddForm && activeTab === 'faqs' && (
        <form
          onSubmit={submitFaq}
          className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md print:hidden"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
            <div className="md:col-span-2 flex flex-col gap-gutter-xs">
              <label className="font-label text-label-sm text-light-on-surface-variant">
                Pregunta o tema
              </label>
              <input
                required
                value={faqTopic}
                onChange={(e) => setFaqTopic(e.target.value)}
                placeholder="Ej. ¿Qué significa el código E1?"
                className="rounded border border-light-outline-variant bg-light-surface px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
              />
            </div>
            <div className="flex flex-col gap-gutter-xs">
              <label className="font-label text-label-sm text-light-on-surface-variant">
                Categoría
              </label>
              <input
                value={faqCategory}
                onChange={(e) => setFaqCategory(e.target.value)}
                placeholder="Diagnóstico / Mantenimiento"
                className="rounded border border-light-outline-variant bg-light-surface px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
              />
            </div>
          </div>
          <div className="flex flex-col gap-gutter-xs">
            <label className="font-label text-label-sm text-light-on-surface-variant">
              Respuesta oficial para el cliente
            </label>
            <textarea
              required
              rows={3}
              value={faqAnswer}
              onChange={(e) => setFaqAnswer(e.target.value)}
              placeholder="Escribe la explicación clara que dará el agente virtual..."
              className="rounded border border-light-outline-variant bg-light-surface px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="px-gutter-lg py-gutter-sm rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container cursor-pointer"
            >
              {editingId ? 'Guardar cambios' : 'Agregar respuesta'}
            </button>
          </div>
        </form>
      )}

      {showAddForm && activeTab === 'prices' && (
        <form
          onSubmit={submitPrice}
          className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg grid grid-cols-1 md:grid-cols-3 gap-gutter-md print:hidden"
        >
          <input
            required
            value={prcService}
            onChange={(e) => setPrcService(e.target.value)}
            placeholder="Nombre del servicio"
            className="rounded border border-light-outline-variant bg-light-surface px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
          />
          <input
            value={prcEquipment}
            onChange={(e) => setPrcEquipment(e.target.value)}
            placeholder="Equipo o capacidad (ej. Split 24,000 BTU)"
            className="rounded border border-light-outline-variant bg-light-surface px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
          />
          <div className="grid grid-cols-2 gap-gutter-xs">
            <input
              value={prcDuration}
              onChange={(e) => setPrcDuration(e.target.value)}
              placeholder="60 min"
              className="rounded border border-light-outline-variant bg-light-surface px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
            />
            <input
              required
              value={prcPrice}
              onChange={(e) => setPrcPrice(e.target.value)}
              placeholder="$ 65.00"
              className="rounded border border-light-outline-variant bg-light-surface px-gutter-md py-gutter-sm font-mono text-mono-md text-light-on-surface tabular-nums focus:outline-none focus:border-light-primary"
            />
          </div>
          <input
            value={prcNotes}
            onChange={(e) => setPrcNotes(e.target.value)}
            placeholder="¿Qué incluye o condiciones?"
            className="md:col-span-2 rounded border border-light-outline-variant bg-light-surface px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
          />
          <button
            type="submit"
            className="px-gutter-lg py-gutter-sm rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container cursor-pointer"
          >
            {editingId ? 'Guardar cambios' : 'Agregar servicio'}
          </button>
        </form>
      )}

      {showAddForm && activeTab === 'schedule' && (
        <form
          onSubmit={submitSchedule}
          className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg grid grid-cols-1 md:grid-cols-3 gap-gutter-md print:hidden"
        >
          <input
            required
            value={hrsDay}
            onChange={(e) => setHrsDay(e.target.value)}
            placeholder="Día o grupo (ej. Lunes a Viernes)"
            className="rounded border border-light-outline-variant bg-light-surface px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
          />
          <input
            required
            value={hrsHours}
            onChange={(e) => setHrsHours(e.target.value)}
            placeholder="Horario (ej. 08:00 – 18:00)"
            className="rounded border border-light-outline-variant bg-light-surface px-gutter-md py-gutter-sm font-mono text-mono-md text-light-on-surface focus:outline-none focus:border-light-primary"
          />
          <select
            value={hrsOpen ? 'open' : 'guard'}
            onChange={(e) => setHrsOpen(e.target.value === 'open')}
            className="rounded border border-light-outline-variant bg-light-surface px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
          >
            <option value="open">Atención regular</option>
            <option value="guard">Solo emergencias / guardia</option>
          </select>
          <input
            value={hrsNote}
            onChange={(e) => setHrsNote(e.target.value)}
            placeholder="Observaciones (ej. Atención en campo y despacho)"
            className="md:col-span-2 rounded border border-light-outline-variant bg-light-surface px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
          />
          <button
            type="submit"
            className="px-gutter-lg py-gutter-sm rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container cursor-pointer"
          >
            {editingId ? 'Guardar cambios' : 'Agregar horario'}
          </button>
        </form>
      )}

      {showAddForm && activeTab === 'warranties' && (
        <form
          onSubmit={submitWarranty}
          className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md print:hidden"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
            <input
              required
              value={warTitle}
              onChange={(e) => setWarTitle(e.target.value)}
              placeholder="Tipo de servicio cubierto"
              className="rounded border border-light-outline-variant bg-light-surface px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
            />
            <input
              required
              value={warCoverage}
              onChange={(e) => setWarCoverage(e.target.value)}
              placeholder="Tiempo o alcance (ej. 90 días calendario)"
              className="rounded border border-light-outline-variant bg-light-surface px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
            />
          </div>
          <textarea
            rows={2}
            value={warConditions}
            onChange={(e) => setWarConditions(e.target.value)}
            placeholder="Condiciones y exclusiones..."
            className="rounded border border-light-outline-variant bg-light-surface px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
          />
          <div className="flex justify-end">
            <button
              type="submit"
              className="px-gutter-lg py-gutter-sm rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container cursor-pointer"
            >
              {editingId ? 'Guardar cambios' : 'Agregar garantía'}
            </button>
          </div>
        </form>
      )}

      {/* Contenido de cada pestaña (al imprimir se muestran las 4 juntas) */}
      <div className="flex flex-col gap-gutter-lg">
        {/* 1. Preguntas frecuentes */}
        <section
          className={`${activeTab === 'faqs' ? 'flex' : 'hidden print:flex'} flex-col gap-gutter-md`}
        >
          <h2 className="hidden print:block font-headline text-headline-md text-light-on-surface border-b border-light-outline-variant pb-1">
            1. Preguntas frecuentes y guías técnicas
          </h2>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md">
            {knowledgeBase.faqs.map((faq) => (
              <article
                key={faq.id}
                className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col justify-between gap-gutter-md"
              >
                <div className="flex flex-col gap-gutter-xs">
                  <div className="flex items-start justify-between gap-gutter-sm">
                    <span className="font-mono text-mono-sm text-light-primary">
                      {faq.category}
                    </span>
                    <div className="flex items-center gap-gutter-xs print:hidden">
                      <button
                        type="button"
                        onClick={() => startEditFaq(faq)}
                        aria-label={`Editar ${faq.topic}`}
                        className="p-1 text-light-on-surface-variant hover:text-light-primary cursor-pointer"
                      >
                        <MaterialIcon name="edit" className="text-body-md" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteFaq(faq.id)}
                        aria-label={`Eliminar ${faq.topic}`}
                        className="p-1 text-light-on-surface-variant hover:text-light-error cursor-pointer"
                      >
                        <MaterialIcon name="delete" className="text-body-md" />
                      </button>
                    </div>
                  </div>
                  <h3 className="font-title text-title-md text-light-on-surface">{faq.topic}</h3>
                  <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                    {faq.answer}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* 2. Precios por servicio */}
        <section
          className={`${activeTab === 'prices' ? 'flex' : 'hidden print:flex'} flex-col gap-gutter-md`}
        >
          <h2 className="hidden print:block font-headline text-headline-md text-light-on-surface border-b border-light-outline-variant pb-1">
            2. Precios por servicio
          </h2>
          <div className="rounded bg-light-surface-container-lowest border border-light-outline-variant overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[700px]">
              <thead>
                <tr className="bg-light-surface-container-low border-b border-light-outline-variant font-label text-label-sm text-light-on-surface-variant">
                  <th className="py-gutter-md px-gutter-lg font-medium">Servicio</th>
                  <th className="py-gutter-md px-gutter-md font-medium">Equipo / Capacidad</th>
                  <th className="py-gutter-md px-gutter-md font-medium">Duración</th>
                  <th className="py-gutter-md px-gutter-md font-medium text-right">Precio</th>
                  <th className="py-gutter-md px-gutter-lg font-medium text-right print:hidden">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody>
                {knowledgeBase.prices.map((item) => (
                  <tr
                    key={item.id}
                    className="border-b last:border-b-0 border-light-outline-variant hover:bg-light-surface-container-low/60 transition-colors"
                  >
                    <td className="py-gutter-md px-gutter-lg align-top">
                      <div className="flex flex-col gap-0.5">
                        <span className="font-title text-title-md text-light-on-surface">
                          {item.service}
                        </span>
                        {item.notes && (
                          <span className="font-body text-body-sm text-light-on-surface-variant">
                            {item.notes}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-gutter-md px-gutter-md align-top font-body text-body-sm text-light-on-surface">
                      {item.equipment}
                    </td>
                    <td className="py-gutter-md px-gutter-md align-top font-mono text-mono-sm text-light-on-surface-variant tabular-nums whitespace-nowrap">
                      {item.duration}
                    </td>
                    <td className="py-gutter-md px-gutter-md align-top text-right font-mono text-mono-md text-light-primary tabular-nums whitespace-nowrap">
                      {item.price}
                    </td>
                    <td className="py-gutter-md px-gutter-lg align-top text-right print:hidden">
                      <div className="inline-flex items-center gap-gutter-xs">
                        <button
                          type="button"
                          onClick={() => startEditPrice(item)}
                          aria-label={`Editar ${item.service}`}
                          className="p-1 text-light-on-surface-variant hover:text-light-primary cursor-pointer"
                        >
                          <MaterialIcon name="edit" className="text-body-md" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deletePrice(item.id)}
                          aria-label={`Eliminar ${item.service}`}
                          className="p-1 text-light-on-surface-variant hover:text-light-error cursor-pointer"
                        >
                          <MaterialIcon name="delete" className="text-body-md" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 3. Horario de trabajo */}
        <section
          className={`${activeTab === 'schedule' ? 'flex' : 'hidden print:flex'} flex-col gap-gutter-md`}
        >
          <h2 className="hidden print:block font-headline text-headline-md text-light-on-surface border-b border-light-outline-variant pb-1">
            3. Horario de trabajo
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
            {knowledgeBase.schedule.map((slot) => (
              <article
                key={slot.id}
                className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-sm"
              >
                <div className="flex items-start justify-between gap-gutter-sm">
                  <div className="flex flex-col gap-0.5">
                    <span className="font-title text-title-md text-light-on-surface">
                      {slot.day}
                    </span>
                    <span className="font-mono text-mono-md text-light-primary tabular-nums">
                      {slot.hours}
                    </span>
                  </div>
                  <div className="flex items-center gap-gutter-xs">
                    <span
                      className={`px-gutter-sm py-0.5 rounded-full font-label text-label-sm whitespace-nowrap ${
                        slot.open
                          ? 'bg-status-done-bg text-status-done-fg'
                          : 'bg-status-revisit-bg text-status-revisit-fg'
                      }`}
                    >
                      {slot.open ? 'Regular' : 'Guardia'}
                    </span>
                    <button
                      type="button"
                      onClick={() => startEditSchedule(slot)}
                      aria-label={`Editar ${slot.day}`}
                      className="p-1 text-light-on-surface-variant hover:text-light-primary print:hidden cursor-pointer"
                    >
                      <MaterialIcon name="edit" className="text-body-md" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteSchedule(slot.id)}
                      aria-label={`Eliminar ${slot.day}`}
                      className="p-1 text-light-on-surface-variant hover:text-light-error print:hidden cursor-pointer"
                    >
                      <MaterialIcon name="delete" className="text-body-md" />
                    </button>
                  </div>
                </div>
                <p className="font-body text-body-sm text-light-on-surface-variant">{slot.note}</p>
              </article>
            ))}
          </div>
        </section>

        {/* 4. Garantías */}
        <section
          className={`${activeTab === 'warranties' ? 'flex' : 'hidden print:flex'} flex-col gap-gutter-md`}
        >
          <h2 className="hidden print:block font-headline text-headline-md text-light-on-surface border-b border-light-outline-variant pb-1">
            4. Garantías y cobertura
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
            {knowledgeBase.warranties.map((item) => (
              <article
                key={item.id}
                className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-sm"
              >
                <div className="flex items-start justify-between gap-gutter-sm">
                  <div className="flex flex-col gap-0.5">
                    <h3 className="font-title text-title-md text-light-on-surface">
                      {item.title}
                    </h3>
                    <span className="font-mono text-mono-sm text-light-secondary">
                      {item.coverage}
                    </span>
                  </div>
                  <div className="flex items-center gap-gutter-xs print:hidden">
                    <button
                      type="button"
                      onClick={() => startEditWarranty(item)}
                      aria-label={`Editar ${item.title}`}
                      className="p-1 text-light-on-surface-variant hover:text-light-primary cursor-pointer"
                    >
                      <MaterialIcon name="edit" className="text-body-md" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteWarranty(item.id)}
                      aria-label={`Eliminar ${item.title}`}
                      className="p-1 text-light-on-surface-variant hover:text-light-error cursor-pointer"
                    >
                      <MaterialIcon name="delete" className="text-body-md" />
                    </button>
                  </div>
                </div>
                <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                  {item.conditions}
                </p>
              </article>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
