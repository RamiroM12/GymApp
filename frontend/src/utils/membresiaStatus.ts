import { getDaysRemaining } from '@/features/socios/utils/formatters';
import { calcularEstadoMembresia } from '@/features/socios/utils/membresiaEstado';

export interface MembresiaStatus {
  label: string;
  variant: 'success' | 'warning' | 'error';
  daysRemaining: number | null;
}

/**
 * Estado de membresía para el detalle del socio.
 *
 * DELega en la lógica canónica (membresiaEstado.calcularEstadoMembresia) para
 * que el umbral "por vencer" y el parseo de fechas no puedan divergir entre la
 * lista y el detalle. Antes esta función tenía su propio umbral y su propio
 * cálculo de días.
 */
export function getMembresiaStatus(
  fechaFin: string,
  activa: boolean
): MembresiaStatus {
  const dias = getDaysRemaining(fechaFin);

  // Desactivada a mano: no es lo mismo que vencida
  if (!activa) {
    return { label: 'Inactiva', variant: 'error', daysRemaining: dias };
  }

  switch (calcularEstadoMembresia({ activa, fechaFin })) {
    case 'Activas':
      return { label: 'Activa', variant: 'success', daysRemaining: dias };
    case 'PorVencer':
      return { label: 'Por vencer', variant: 'warning', daysRemaining: dias };
    case 'Vencidas':
      return { label: 'Vencida', variant: 'error', daysRemaining: dias };
  }
}