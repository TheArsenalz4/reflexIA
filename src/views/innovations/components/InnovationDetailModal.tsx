import { BookOpenCheck } from 'lucide-react';

import Button from '../../../components/Button';
import Modal from '../../../components/Modal';
import { CATEGORY_LABELS, type InnovationCase } from '../models/innovation';

interface InnovationDetailModalProps {
  /** Caso abierto; con `null` la ventana no se muestra. */
  innovation: InnovationCase | null;
  onClose: () => void;
}

/** Bloque con título y texto dentro del detalle. */
function Section({ title, text }: { title: string; text: string }) {
  return (
    <section>
      <h3 className="font-heading text-base font-semibold text-texto">{title}</h3>
      <p className="mt-2 text-base leading-relaxed text-texto/75">{text}</p>
    </section>
  );
}

/** Ventana con el detalle completo de un caso. */
export default function InnovationDetailModal({ innovation, onClose }: InnovationDetailModalProps) {
  if (!innovation) return null;

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={innovation.title}
      size="lg"
      footer={<Button type="button" variant="ghost" onClick={onClose}>Cerrar</Button>}
    >
      <div className="space-y-6">
        <div className="flex items-center gap-2 text-sm font-semibold text-secondary">
          <BookOpenCheck size={18} aria-hidden="true" />
          <span>{CATEGORY_LABELS[innovation.category]}</span>
        </div>
        <p className="text-base leading-relaxed text-texto/80">{innovation.summary}</p>
        <Section title="Contexto sugerido" text={innovation.context} />
        <Section title="Desafío pedagógico" text={innovation.challenge} />
        <Section title="Actuación mejorada" text={innovation.action} />
        {innovation.implementation.length > 0 && (
          <section>
            <h3 className="font-heading text-base font-semibold text-texto">Claves para adaptarla</h3>
            <ol className="mt-2 list-inside list-decimal space-y-2 text-base leading-relaxed text-texto/75">
              {innovation.implementation.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </section>
        )}
        <section className="rounded-lg border-l-4 border-accent-ia bg-accent-ia/5 p-4">
          <h3 className="font-heading text-base font-semibold text-texto">Resultados esperados</h3>
          <p className="mt-2 text-base leading-relaxed text-texto/75">{innovation.expectedImpact}</p>
        </section>
        <p className="border-t border-border pt-4 text-sm leading-relaxed text-texto/60">
          Caso de referencia para orientar la reflexión; sus resultados son los esperados, no
          mediciones.
        </p>
      </div>
    </Modal>
  );
}
