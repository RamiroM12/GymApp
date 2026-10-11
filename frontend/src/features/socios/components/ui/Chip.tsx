import { forwardRef } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/shared/utils/cn';

interface ChipProps extends React.HTMLAttributes<HTMLSpanElement> {
  /** Si el chip es removible */
  removable?: boolean;
  /** Callback al hacer click en remover */
  onRemove?: () => void;
  /** Variante visual */
  variant?: 'default' | 'filter' | 'selected';
  /** Tamaño */
  size?: 'sm' | 'md';
}

/**
 * Chip removible accesible
 * - Keyboard: Focus visible, Enter/Space para remover
 * - ARIA: role="button" cuando es removible, aria-label descriptivo
 */
export const Chip = forwardRef<HTMLSpanElement, ChipProps>(
  ({ 
    className, 
    children, 
    removable = false, 
    onRemove, 
    variant = 'default', 
    size = 'md',
    ...props 
  }, ref) => {
    const baseStyles = 'inline-flex items-center gap-1.5 font-medium rounded-full transition-colors';
    
    const sizeStyles = {
      sm: 'px-2 py-0.5 text-xs',
      md: 'px-2.5 py-1 text-sm',
    };

    const variantStyles = {
      default: 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200',
      filter: 'bg-accent/15 text-accent border border-accent/30',
      selected: 'bg-accent text-white',
    };

    const removeButtonStyles = 'ml-0.5 p-0.5 rounded-full hover:bg-black/10 dark:hover:bg-white/10 transition-colors focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2';

    if (removable) {
      return (
        <span
          ref={ref}
          className={cn(baseStyles, sizeStyles[size], variantStyles[variant], className)}
          {...props}
        >
          <span>{children}</span>
          <button
            type="button"
            onClick={onRemove}
            className={cn(removeButtonStyles)}
            aria-label={`Remover filtro: ${children}`}
            tabIndex={0}
          >
            <X size={size === 'sm' ? 12 : 14} aria-hidden="true" />
          </button>
        </span>
      );
    }

    return (
      <span
        ref={ref}
        className={cn(baseStyles, sizeStyles[size], variantStyles[variant], className)}
        {...props}
      >
        {children}
      </span>
    );
  }
);

Chip.displayName = 'Chip';

/**
 * Grupo de chips con layout responsivo
 */
interface ChipGroupProps {
  children: React.ReactNode;
  className?: string;
  /** Gap entre chips */
  gap?: number;
}

export function ChipGroup({ children, className, gap = 2 }: ChipGroupProps) {
  return (
    <div 
      className={cn('flex flex-wrap items-center', className)} 
      style={{ gap: `${gap}px` }}
      role="group"
      aria-label="Filtros activos"
    >
      {children}
    </div>
  );
}