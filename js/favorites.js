/**
 * ColorAid — Gerenciamento de Favoritos (favorites.js)
 * Camada de organização e consulta de cores favoritas sobre o repositório local.
 */

import { colorStorage } from './color-storage.js';

export function createFavoritesService(storage = colorStorage) {
  return {
    async list({ query = '', category = 'all', sortBy = 'recent' } = {}) {
      const items = await storage.searchSamples({
        query,
        category,
        favoritesOnly: true,
      });

      if (sortBy === 'name') {
        return items.slice().sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
      }
      if (sortBy === 'category') {
        return items.slice().sort((a, b) => a.category.localeCompare(b.category, 'pt-BR'));
      }
      return items;
    },

    async toggle(id) {
      return storage.toggleFavorite(id);
    },

    async setFavorite(id, isFavorite) {
      return storage.updateSample(id, { favorite: Boolean(isFavorite) });
    },
  };
}

export const favoritesService = createFavoritesService();

export function initFavorites() {
  return favoritesService;
}
