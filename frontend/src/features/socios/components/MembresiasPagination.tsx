import { cn } from '@/shared/utils/cn';

interface MembresiasPaginationProps {
  /** Página actual (1-indexada) */
  paginaActual: number;
  /** Total de páginas calculadas */
  totalPaginas: number;
  /** Total de elementos tras filtrar */
  totalItems: number;
  /** Elementos por página */
  pageSize: number;
  /** Callback al cambiar de página */
  onPageChange: (page: number) => void;
  /** Si está cargando */
  loading?: boolean;
  /** Etiqueta del recurso para el texto accesible ("membresías") */
  etiqueta?: string;
}

/** Calcula el texto "Mostrando X a Y de Z membresías" */
function buildPaginacionText(
  paginaActual: number,
  pageSize: number,
  totalItems: number,
  etiqueta: string
): string {
  if (totalItems === 0) return `No hay ${etiqueta}`;

  const inicio = (paginaActual - 1) * pageSize + 1;
  const fin = Math.min(paginaActual * pageSize, totalItems);

  return `Mostrando ${inicio} a ${fin} de ${totalItems} ${etiqueta}`;
}

/** Genera las páginas visibles con elipsis (máximo 7 botones) */
function getVisiblePages(
  paginaActual: number,
  totalPaginas: number
): (number | 'ellipsis')[] {
  if (totalPaginas <= 7) {
    return Array.from({ length: totalPaginas }, (_, i) => i + 1);
  }

  const pages: (number | 'ellipsis')[] = [1];

  if (paginaActual > 3) pages.push('ellipsis');

  const inicio = Math.max(2, paginaActual - 1);
  const fin = Math.min(totalPaginas - 1, paginaActual + 1);

  for (let i = inicio; i <= fin; i++) {
    pages.push(i);
  }

  if (paginaActual < totalPaginas - 2) pages.push('ellipsis');

  pages.push(totalPaginas);

  return pages;
}

/**
 * Paginación client-side accesible.
 * - Botones: Primera, Anterior, Números, Siguiente, Última
 * - ARIA labels descriptivos y aria-current en la página activa
 * - No renderiza nada si no hay resultados
 */
export function MembresiasPagination({
  paginaActual,
  totalPaginas,
  totalItems,
  pageSize,
  onPageChange,
  loading = false,
  etiqueta = 'membresías',
}: MembresiasPaginationProps) {
  if (totalItems === 0) return null;

  const visiblePages = getVisiblePages(paginaActual, totalPaginas);
  const esPrimera = paginaActual === 1;
  const esUltima = paginaActual === totalPaginas;

  const clasesBoton = cn(
    'p-2 rounded-lg text-gray-600 dark:text-gray-400',
    'hover:bg-gray-100 dark:hover:bg-gray-800',
    'disabled:opacity-50 disabled:cursor-not-allowed',
    'focus:outline-none focus:ring-2 focus:ring-accent',
    'transition-colors duration-200'
  );

  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 py-3 px-4 border-t border-gray-200 dark:border-gray-700">
      <div
        className="text-sm text-gray-600 dark:text-gray-400"
        aria-live="polite"
      >
        {buildPaginacionText(paginaActual, pageSize, totalItems, etiqueta)}
      </div>

      {totalPaginas > 1 && (
        <nav className="flex items-center gap-1" aria-label="Paginación">
          <button
            type="button"
            onClick={() => onPageChange(1)}
            disabled={esPrimera || loading}
            className={clasesBoton}
            aria-label="Primera página"
          >
            <svg
              className="size-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M11 19l-7-7 7-7m8 14l-7-7 7-7"
              />
            </svg>
          </button>

          <button
            type="button"
            onClick={() => onPageChange(paginaActual - 1)}
            disabled={esPrimera || loading}
            className={clasesBoton}
            aria-label="Página anterior"
          >
            <svg
              className="size-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 19l-7-7 7-7"
              />
            </svg>
          </button>

          {visiblePages.map((page, index) =>
            page === 'ellipsis' ? (
              <span
                key={`ellipsis-${index}`}
                className="px-2 text-gray-400"
                aria-hidden="true"
              >
                …
              </span>
            ) : (
              <button
                key={page}
                type="button"
                onClick={() => onPageChange(page)}
                disabled={loading}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-sm font-medium transition-colors',
                  'focus:outline-none focus:ring-2 focus:ring-accent',
                  paginaActual === page
                    ? 'bg-accent text-white'
                    : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
                )}
                aria-label={`Página ${page}`}
                aria-current={paginaActual === page ? 'page' : undefined}
              >
                {page}
              </button>
            )
          )}

          <button
            type="button"
            onClick={() => onPageChange(paginaActual + 1)}
            disabled={esUltima || loading}
            className={clasesBoton}
            aria-label="Página siguiente"
          >
            <svg
              className="size-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 5l7 7-7 7"
              />
            </svg>
          </button>

          <button
            type="button"
            onClick={() => onPageChange(totalPaginas)}
            disabled={esUltima || loading}
            className={clasesBoton}
            aria-label="Última página"
          >
            <svg
              className="size-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M13 5l7 7-7 7m-8-14l7 7-7 7"
              />
            </svg>
          </button>
        </nav>
      )}
    </div>
  );
}