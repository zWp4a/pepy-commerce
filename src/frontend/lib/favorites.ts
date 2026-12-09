import { useSyncExternalStore } from "react";

/**
 * Favoritos, guardados en el navegador.
 *
 * Es lo que más vuelve a traer a alguien que todavía no compra: arma su
 * lista, se va, y al volver la encuentra. No necesita cuenta ni servidor.
 */
const KEY = "pepy:favoritos";

function read(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

let ids: string[] = read();
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

/** Devuelve si quedó marcado. */
export function toggleFavorite(id: string): boolean {
  ids = ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];
  try {
    localStorage.setItem(KEY, JSON.stringify(ids));
  } catch {
    // Modo privado o sin espacio: funciona igual mientras dure la visita.
  }
  emit();
  return ids.includes(id);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Otra pestaña abierta con la tienda también los ve cambiar.
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      ids = read();
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function useFavorites(): string[] {
  return useSyncExternalStore(subscribe, () => ids);
}
