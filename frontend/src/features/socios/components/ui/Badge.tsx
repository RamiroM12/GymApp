import { forwardRef } from 'react';
import { cn } from '@/shared/utils/cn';
import { EstadosMembresia, ESTADO_LABELS } from '@/features/socios/types/enums';
import { getEstadoClass } from '@/features/socios/utils/estadoUtils';

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  /** Variante visual del badge */
  variant?: 'success' | 'warning' | 'error' | 'default' | 'info';
  /** Tamaño del badge */
  size?: 'sm' | 'md' | 'lg';
  /** Si mostrar punto indicador */
  dot?: boolean;
}

/**
 * Badge accesible - siempre muestra texto, no solo color
 * Usa variables CSS definidas en index.css (OKLCH)
 */
export const Badge = forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, variant = 'default', size = 'md', dot = false, children, ...props }, ref) => {
    const baseStyles = 'inline-flex items-center font-medium rounded-full transition-colors';
    
    const sizeStyles = {
      sm: 'px-2 py-0.5 text-xs',
      md: 'px-2.5 py-1 text-sm',
      lg: 'px-3 py-1.5 text-base',
    };

    const variantStyles = {
      success: 'bg-estado-activo/15 text-estado-activo border border-estado-activo/30',
      warning: 'bg-estado-vencido/15 text-estado-vencido border border-estado-vencido/30',
      error: 'bg-estado-vencido/15 text-estado-vencido border border-estado-vencido/30',
      info: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300 border border-blue-200/30',
      default: 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200 border border-gray-200/30',
    };

    return (
      <span
        ref={ref}
        className={cn(baseStyles, sizeStyles[size], variantStyles[variant], className)}
        {...props}
      >
        {dot && (
          <span
            className={cn(
              'w-1.5 h-1.5 rounded-full mr-1.5 flex-shrink-0',
              variant === 'success' && 'bg-estado-activo',
              variant === 'warning' && 'bg-estado-vencido',
              variant === 'error' && 'bg-estado-vencido',
              variant === 'info' && 'bg-blue-500',
              variant === 'default' && 'bg-gray-400'
            )}
            aria-hidden="true"
          />
        )}
        {children}
      </span>
    );
  }
);

Badge.displayName = 'Badge';

/**
 * Badge especializado para estados de membresía
 * Accesible: color + texto obligatorio
 */
interface EstadoBadgeProps {
  estado: EstadosMembresia;
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
  className?: string;
  /**
   * Subconjunto temporal de `Activo`: la membresía vence dentro de los próximos
   * días (flag `venceProximo3Dias` que calcula el backend). Cuando es `true` y el
   * estado es `Activo`, el badge muestra "Por vencer" (ámbar) en vez de "Activo".
   *
   * NO cambia el estado real: el cliente sigue siendo Activo para pestañas,
   * filtros y contadores. Es puramente visual.
   */
  venceProximo?: boolean;
}

export const EstadoBadge = forwardRef<HTMLSpanElement, EstadoBadgeProps>(
  ({ estado, size = 'md', showText = true, className, venceProximo = false }, ref) => {
    const esPorVencer = venceProximo && estado === EstadosMembresia.Activo;
    const label = esPorVencer ? 'Por vencer' : ESTADO_LABELS[estado] ?? 'Desconocido';
    const baseClass = esPorVencer ? 'badge-estado-vence-pronto' : getEstadoClass(estado);
    
    const sizeStyles = {
      sm: 'px-2 py-0.5 text-xs',
      md: 'px-2.5 py-1 text-sm',
      lg: 'px-3 py-1.5 text-base',
    };

    return (
      <span
        ref={ref}
        className={cn(
          'inline-flex items-center font-medium rounded-full',
          sizeStyles[size],
          baseClass,
          className
        )}
        aria-label={`Estado: ${label}`}
      >
        {showText && <span>{label}</span>}
      </span>
    );
  }
);

EstadoBadge.displayName = 'EstadoBadge';