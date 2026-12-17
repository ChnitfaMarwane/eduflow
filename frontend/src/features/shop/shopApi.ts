import { apiRequest } from '../../services/apiClient';
import type { ShopCatalogResponse } from './types';

export const shopApi = {
  getCatalog: () => apiRequest<ShopCatalogResponse>('/api/v1/shop/catalog'),

  purchaseItem: (itemId: string) =>
    apiRequest<ShopCatalogResponse>(`/api/v1/shop/items/${itemId}/purchase`, {
      method: 'POST',
    }),

  equipItem: (itemId: string) =>
    apiRequest<ShopCatalogResponse>(`/api/v1/shop/items/${itemId}/equip`, {
      method: 'POST',
    }),
};
