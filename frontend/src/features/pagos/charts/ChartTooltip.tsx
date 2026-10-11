import type { TooltipContentProps } from 'recharts';

/**
 * Recharts inyecta `active`/`payload`/etc. al clonar el elemento de `content`,
 * pero no son props del call site: por eso van como `Partial` (opcionales).
 */
type ChartTooltipProps = Partial<TooltipContentProps<number, string>> & {
  /** Formatea el valor de cada serie (conteo o revenue). */
  format: (value: number) => string;
};

/**
 * Tooltip custom de Recharts (v3), compartido por ambos charts.
 *
 * Usa los design tokens directo por CSS (`var(--…)`) porque son contenedores
 * HTML normales, donde las custom properties sí aplican. Se marca como
 * `role="status"` + `aria-live="polite"` para que el valor hover se anuncie.
 */
export function ChartTooltip({ active, payload, label, format }: ChartTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-lg border px-3 py-2 shadow-lg text-sm"
      style={{
        backgroundColor: 'var(--bg-secondary)',
        borderColor: 'var(--border-color)',
        color: 'var(--text-primary)',
      }}
    >
      {label !== undefined && label !== null && (
        <p className="font-medium mb-1">{label}</p>
      )}

      <ul className="flex flex-col gap-0.5">
        {payload.map((entry, index) => (
          <li key={String(entry.name ?? index)} className="flex items-center gap-2">
            <span
              className="inline-block w-2.5 h-2.5 rounded-sm"
              style={{ backgroundColor: entry.color }}
              aria-hidden="true"
            />
            <span style={{ color: 'var(--text-secondary)' }}>{entry.name}</span>
            <span className="ml-auto font-medium tabular-nums">
              {format(typeof entry.value === 'number' ? entry.value : Number(entry.value))}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}