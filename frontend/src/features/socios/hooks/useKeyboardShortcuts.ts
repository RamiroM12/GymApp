import { useEffect, useRef, useCallback } from 'react';

interface KeyboardShortcutsOptions {
  /** Función a llamar cuando se presiona '/' para enfocar búsqueda */
  onFocusSearch?: () => void;
  /** Función a llamar cuando se presiona Enter en búsqueda */
  onEnterSearch?: () => void;
  /** Función a llamar cuando se presiona Escape */
  onEscape?: () => void;
  /** Selector del input de búsqueda para detectar foco */
  searchInputSelector?: string;
}

/**
 * Hook para atajos de teclado globales
 * - '/' : Enfocar búsqueda (si no está ya enfocado)
 * - Enter en búsqueda: Abrir primer resultado
 * - Escape: Limpiar búsqueda / cerrar modales
 */
export function useKeyboardShortcuts({
  onFocusSearch,
  onEnterSearch,
  onEscape,
  searchInputSelector = '[data-search-input]',
}: KeyboardShortcutsOptions = {}) {
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Auto-focus en montaje
  useEffect(() => {
    const input = document.querySelector<HTMLInputElement>(searchInputSelector);
    if (input) {
      searchInputRef.current = input;
      // Pequeño delay para asegurar que el DOM esté listo
      setTimeout(() => input.focus(), 0);
    }
  }, [searchInputSelector]);

  const handleKeyDown = useCallback((event: KeyboardEvent) => {
    // Ignorar si el usuario está escribiendo en un input/textarea (excepto búsqueda)
    const target = event.target as HTMLElement;
    const isTyping = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable;
    const isSearchInput = target.matches(searchInputSelector);

    // '/' para enfocar búsqueda (global, salvo que ya esté en búsqueda)
    if (event.key === '/' && !isSearchInput && !isTyping && onFocusSearch) {
      event.preventDefault();
      onFocusSearch();
      return;
    }

    // Enter en input de búsqueda
    if (event.key === 'Enter' && isSearchInput && onEnterSearch) {
      event.preventDefault();
      onEnterSearch();
      return;
    }

    // Escape global
    if (event.key === 'Escape' && onEscape) {
      onEscape();
      return;
    }
  }, [onFocusSearch, onEnterSearch, onEscape, searchInputSelector]);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  // Retornar función para enfocar búsqueda programáticamente
  const focusSearch = useCallback(() => {
    const input = searchInputRef.current ?? document.querySelector<HTMLInputElement>(searchInputSelector);
    if (input) {
      input.focus();
      input.select();
    }
  }, [searchInputSelector]);

  return { focusSearch };
}