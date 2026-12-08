import { useId } from 'react';
import { Check } from 'lucide-react';
import { CARD_VARIANTS, DETAIL_VARIANTS } from '../../domain/layouts.js';
import { usePrefs } from '../../store/usePrefs.js';
import { cn } from '../../lib/cn.js';

/** Compact radio list: name + one-line description; arrow keys move (radiogroup pattern). */
function OptionList({ label, value, options, onChange, testid }) {
  const id = useId();
  const keys = Object.keys(options);
  const onKeyDown = (e) => {
    const i = keys.indexOf(value);
    const step = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = keys[(i + step + keys.length) % keys.length];
    onChange(next);
    e.currentTarget.querySelector(`[data-value="${next}"]`)?.focus();
  };
  return (
    <div>
      <h4 id={id} className="mb-1 text-2xs font-semibold uppercase tracking-[0.08em] text-ink-3">{label}</h4>
      <div role="radiogroup" aria-labelledby={id} data-testid={testid} onKeyDown={onKeyDown} className="overflow-hidden rounded-row bg-raised/60">
        {keys.map((key, i) => {
          const active = key === value;
          return (
            <button key={key} type="button" role="radio" aria-checked={active} tabIndex={active ? 0 : -1} data-value={key}
              onClick={() => onChange(key)}
              className={cn('flex min-h-11 w-full items-center gap-2.5 px-3 py-1.5 text-left transition-colors',
                i > 0 && 'border-t border-ink/[0.06]', active ? 'bg-accent/15' : 'hover:bg-raised')}>
              <span className="w-4 shrink-0 font-rounded text-2xs font-bold text-ink-3 num" aria-hidden="true">{i}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">{options[key].label}{i === 0 && <span className="font-normal text-ink-3"> · current</span>}</span>
                <span className="block truncate text-2xs text-ink-3">{options[key].description}</span>
              </span>
              {active && <Check className="size-4 shrink-0 text-accent" aria-hidden="true" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Pick one of 1 + 5 row layouts and 1 + 5 detail layouts; applied live and saved on this device. */
export function LayoutPicker() {
  const card = usePrefs((s) => s.card);
  const detail = usePrefs((s) => s.detail);
  const setCard = usePrefs((s) => s.setCard);
  const setDetail = usePrefs((s) => s.setDetail);
  return (
    <div data-testid="layout-picker" className="space-y-3">
      <OptionList label="Resort rows" value={card} options={CARD_VARIANTS} onChange={setCard} testid="card-variant" />
      <OptionList label="Resort details" value={detail} options={DETAIL_VARIANTS} onChange={setDetail} testid="detail-variant" />
    </div>
  );
}
