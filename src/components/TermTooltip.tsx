import { useId, useState } from 'react';
import { HelpCircle } from 'lucide-react';

const TERM_GLOSSARY: Record<string, { title: string; body: string }> = {
  'fan-in': {
    title: 'Fan-in',
    body: 'Multiple upstream accounts consolidating funds into a single recipient or cash-out account within a short time window.',
  },
  'fan-out': {
    title: 'Fan-out',
    body: 'A single recipient account rapidly splitting incoming funds across multiple downstream accounts.',
  },
  'shadow mode': {
    title: 'Shadow mode',
    body: 'Evaluating a candidate detection pattern on historical or simulated streams without altering production queues or triggering enforcement.',
  },
  'point-in-time': {
    title: 'Point-in-time',
    body: 'Evaluating only the information observed up to a given timestamp (observed_at), excluding events or reports that arrived later.',
  },
};

export function TermTooltip({ term }: { term: keyof typeof TERM_GLOSSARY }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const entry = TERM_GLOSSARY[term];

  return (
    <span className="relative inline-flex items-center gap-1 align-baseline">
      <span className="underline decoration-slate-300 decoration-dotted underline-offset-4">
        {entry.title}
      </span>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        aria-label={`Explain ${entry.title}`}
        onClick={() => setOpen((v) => !v)}
        onBlur={() => setTimeout(() => setOpen(false), 180)}
        className="inline-flex h-5 w-5 items-center justify-center rounded text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
      >
        <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      {open && (
        <span
          id={id}
          role="region"
          aria-label={`${entry.title} definition`}
          className="absolute left-0 top-full z-30 mt-1.5 w-72 rounded-lg border border-slate-200 bg-white p-3 text-left text-xs font-normal leading-relaxed text-slate-700 shadow-lg"
        >
          <span className="block font-semibold text-slate-900">{entry.title}</span>
          <span className="mt-1 block">{entry.body}</span>
        </span>
      )}
    </span>
  );
}
