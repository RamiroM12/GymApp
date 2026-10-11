/**
 * Utilidades para generar iniciales y avatares
 */

/**
 * Extrae iniciales del nombre completo (máx 2 letras)
 * Ej: "Juan Pérez" → "JP", "María" → "M"
 */
export function getInitials(nombre: string, apellido?: string): string {
  const parts = [nombre.trim(), apellido?.trim()].filter((p): p is string => Boolean(p));
  
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  
  return (parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase();
}

/**
 * Genera color de fondo consistente basado en el nombre
 * Usa hash simple para que el mismo nombre siempre tenga el mismo color
 */
export function getAvatarColor(nombre: string, apellido?: string): string {
  const str = `${nombre} ${apellido ?? ''}`.trim();
  let hash = 0;
  
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  
  // Paleta de colores OKLCH para avatares (buen contraste con blanco)
  const colors = [
    'oklch(55% 0.15 145)',   // Verde
    'oklch(55% 0.22 25)',    // Rojo
    'oklch(65% 0.18 85)',    // Ámbar
    'oklch(55% 0.25 260)',   // Azul
    'oklch(60% 0.22 320)',   // Magenta
    'oklch(50% 0.18 200)',   // Cian
    'oklch(65% 0.15 45)',    // Naranja
    'oklch(45% 0.15 280)',   // Violeta
  ];
  
  const index = Math.abs(hash) % colors.length;
  return colors[index];
}

/**
 * Genera estilo inline para avatar
 */
export function getAvatarStyle(nombre: string, apellido?: string): React.CSSProperties {
  return {
    backgroundColor: getAvatarColor(nombre, apellido),
    color: 'white',
  };
}

/**
 * Separa nombre completo en nombre y apellido
 * Útil cuando el backend manda nombreCompleto
 */
export function splitNombreCompleto(nombreCompleto: string): { nombre: string; apellido: string } {
  const parts = nombreCompleto.trim().split(/\s+/);
  
  if (parts.length === 0) return { nombre: '', apellido: '' };
  if (parts.length === 1) return { nombre: parts[0], apellido: '' };
  
  // Última palabra = apellido, resto = nombre
  const apellido = parts[parts.length - 1];
  const nombre = parts.slice(0, -1).join(' ');
  
  return { nombre, apellido };
}