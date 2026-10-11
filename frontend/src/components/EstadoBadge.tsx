import React from 'react';

export interface EstadoBadgeProps {
  estado: 'activo' | 'vencido' | 'sin-membresia';
  tamanio?: 'sm' | 'md' | 'lg';
  mostrarTexto?: boolean;
}

export const EstadoBadge: React.FC<EstadoBadgeProps> = ({
  estado,
  tamanio: _tamanio = 'md',
  mostrarTexto = true,
}) => {
  // Colores según el estado
  const variantes = {
    activo: 'bg-green-100 text-green-800 border-green-200',
    vencido: 'bg-red-100 text-red-800 border-red-200',
    'sin-membresia': 'bg-gray-100 text-gray-800 border-gray-200',
  };

  const claseBase = 'inline-flex items-center rounded-full px-3 py-1.5 text-sm font-medium';
  const claseVariante = variantes[estado] || variantes['activo'];
  const texto = mostrarTexto
    ? estado === 'activo'
      ? 'Activo'
      : estado === 'vencido'
        ? 'Vencido'
        : 'Sin Membresía'
      : '';

  return (
    <span
      className={`${claseBase} ${claseVariante} rounded-md transition-colors duration-200`}
      aria-label={estado}
    >
      {mostrarTexto && texto}
    </span>
  );
};