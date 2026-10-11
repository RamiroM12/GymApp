import { cn } from '@/shared/utils/cn';
import { getInitials, getAvatarStyle } from '../utils/initials';
import { EstadoBadge } from './ui/Badge';
import { EstadosMembresia } from '../types/enums';

interface SocioAvatarProps {
  /** Nombre completo o nombre */
  nombre: string;
  /** Apellido (opcional) */
  apellido?: string;
  /** Estado para badge */
  estado?: EstadosMembresia;
  /** Tamaño */
  size?: 'sm' | 'md' | 'lg' | 'xl';
  /** Si mostrar badge de estado */
  showBadge?: boolean;
  /** Clase adicional */
  className?: string;
}

/**
 * Avatar con iniciales + badge de estado opcional
 * - Color consistente basado en nombre
 * - Accesible: alt text con nombre
 */
export function SocioAvatar({
  nombre,
  apellido,
  estado,
  size = 'md',
  showBadge = true,
  className,
}: SocioAvatarProps) {
  const sizeClasses = {
    sm: 'w-8 h-8 text-xs',
    md: 'w-10 h-10 text-sm',
    lg: 'w-12 h-12 text-base',
    xl: 'w-16 h-16 text-lg',
  };

  const badgeSizes = {
    sm: 'sm' as const,
    md: 'sm' as const,
    lg: 'md' as const,
    xl: 'md' as const,
  };

  const initials = getInitials(nombre, apellido);
  const style = getAvatarStyle(nombre, apellido);

  return (
    <div className={cn('relative inline-flex', className)}>
      <div
        className={cn(
          'rounded-full flex items-center justify-center font-semibold text-white',
          'shadow-sm ring-2 ring-white dark:ring-gray-900',
          sizeClasses[size]
        )}
        style={style}
        aria-label={apellido ? `${nombre} ${apellido}` : nombre}
      >
        {initials}
      </div>
      
      {showBadge && estado && (
        <EstadoBadge 
          estado={estado} 
          size={badgeSizes[size]} 
          className="absolute -bottom-1 -right-1"
        />
      )}
    </div>
  );
}