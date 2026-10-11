import type { ReactNode } from 'react';

interface ChartCardProps {
  title: string;
  subtitle?: string;
  /** Resumen textual accesible: queda `sr-only` dentro del `<figcaption>`. */
  summary: string;
  children: ReactNode;
}

/**
 * Card contenedora de un chart, con el mismo look que las cards de socios.
 * Envuelve el gráfico en un `<figure>` semántico y expone el resumen textual
 * para lectores de pantalla vía `<figcaption class="sr-only">`.
 */
export function ChartCard({ title, subtitle, summary, children }: ChartCardProps) {
  return (
    <figure className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
      <div className="mb-4">
        <h3 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
          {title}
        </h3>
        {subtitle && (
          <p className="text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            {subtitle}
          </p>
        )}
      </div>

      {children}

      <figcaption className="sr-only">{summary}</figcaption>
    </figure>
  );
}