import { Check } from 'lucide-react';

/** Shows where the payer is in a payment or funding flow. `current` is a 1-based step number. */
export function StepTrail({ steps, current, label = 'Payment steps' }: { steps: string[]; current: number; label?: string }) {
  return (
    <nav aria-label={label}>
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs font-semibold">
        {steps.map((step, index) => {
          const number = index + 1;
          const isDone = number < current;
          const isCurrent = number === current;
          return (
            <li key={step} className="flex items-center gap-2" aria-current={isCurrent ? 'step' : undefined}>
              <span
                aria-hidden="true"
                className={`grid h-6 w-6 shrink-0 place-items-center rounded-pill border text-[11px] tabular-nums ${
                  isCurrent
                    ? 'border-brand-strong bg-brand-strong text-on-brand'
                    : isDone
                      ? 'border-brand-line bg-brand-soft text-brand-strong'
                      : 'border-line bg-surface text-ink-3'
                }`}
              >
                {isDone ? <Check className="h-3.5 w-3.5" /> : number}
              </span>
              <span className={isCurrent ? 'text-ink' : isDone ? 'text-ink-2' : 'text-ink-3'}>{step}</span>
              {number < steps.length && <span aria-hidden="true" className="h-px w-4 bg-line-2 sm:w-6" />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
