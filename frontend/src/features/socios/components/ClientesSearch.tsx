import { forwardRef, useEffect, useRef, useImperativeHandle } from 'react';
import { Search, X } from 'lucide-react';
import { cn } from '@/shared/utils/cn';

interface ClientesSearchProps {
  /** Valor actual de búsqueda */
  value: string;
  /** Callback al cambiar valor */
  onChange: (value: string) => void;
  /** Placeholder */
  placeholder?: string;
  /** Si está cargando */
  loading?: boolean;
  /** Callback al presionar Enter (abrir primer resultado) */
  onEnter?: () => void;
  /** data-testid para tests */
  testId?: string;
}

/**
 * Buscador con debounce manejado externamente
 * - Auto-focus al montar
 * - Botón limpiar cuando hay texto
 * - Accesible: label, aria-describedby
 */
export const ClientesSearch = forwardRef<HTMLInputElement, ClientesSearchProps>(
  ({ 
    value, 
    onChange, 
    placeholder = 'Buscar por nombre, DNI, email o teléfono...',
    loading = false,
    onEnter,
    testId = 'clientes-search',
    ...props 
  }, ref) => {
    // Ref interno para el input
    const inputRef = useRef<HTMLInputElement>(null);

    // Exponer el ref al padre via forwardRef
    useImperativeHandle(ref, () => inputRef.current!, [inputRef]);

    // Auto-focus al montar
    useEffect(() => {
      inputRef.current?.focus();
    }, []);

    const handleKeyDown = (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' && onEnter) {
        e.preventDefault();
        onEnter();
      }
      if (e.key === 'Escape') {
        onChange('');
        inputRef.current?.blur();
      }
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      onChange(e.target.value);
    };

    return (
      <div className="relative" data-testid={testId}>
        <label htmlFor="clientes-search" className="sr-only">
          Buscar clientes
        </label>
        <div className="relative">
          <Search 
            className={cn(
              'absolute left-3 top-1/2 -translate-y-1/2 text-gray-400',
              'size-5 pointer-events-none'
            )}
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            id="clientes-search"
            type="search"
            value={value}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            className={cn(
              'w-full pl-10 pr-10 py-2.5 text-sm',
              'rounded-lg border',
              'bg-white dark:bg-gray-900',
              'border-gray-200 dark:border-gray-700',
              'text-gray-900 dark:text-gray-100',
              'placeholder:text-gray-400 dark:placeholder:text-gray-500',
              'focus:outline-none focus:ring-2 focus:ring-accent focus:border-transparent',
              'transition-all duration-200'
            )}
            aria-label="Buscar clientes"
            aria-describedby="search-hint"
            {...props}
          />
          {value && (
            <button
              type="button"
              onClick={() => {
                onChange('');
                inputRef.current?.focus();
              }}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
              aria-label="Limpiar búsqueda"
            >
              <X size={16} className="text-gray-400" aria-hidden="true" />
            </button>
          )}
          {loading && (
            <div className="absolute right-10 top-1/2 -translate-y-1/2">
              <div className="w-5 h-5 border-2 border-accent border-t-transparent rounded-full animate-spin" aria-hidden="true" />
            </div>
          )}
        </div>
        <p id="search-hint" className="sr-only">
          Escribe para buscar. Escape para limpiar.
        </p>
      </div>
    );
  }
);

ClientesSearch.displayName = 'ClientesSearch';