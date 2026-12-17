export type ShopItemCategory =
  | 'AVATAR_FRAME'
  | 'PROFILE_TITLE'
  | 'MAP_THEME'
  | 'STREAK_FREEZE';

export type ShopItemRarity = 'COMMON' | 'RARE' | 'EPIC' | 'LEGENDARY';

export interface ShopItemView {
  id: string;
  itemKey: string;
  name: string;
  description: string | null;
  category: ShopItemCategory;
  priceCoins: number;
  iconEmoji: string | null;
  rarity: ShopItemRarity;
  owned: boolean;
  quantity: number;
  equipped: boolean;
}

export interface EquippedCosmeticSummary {
  itemId: string;
  itemKey: string;
  name: string;
  iconEmoji: string | null;
  rarity: ShopItemRarity;
}

export interface ShopCatalogResponse {
  coins: number;
  items: ShopItemView[];
  equippedFrame: EquippedCosmeticSummary | null;
  equippedTitle: EquippedCosmeticSummary | null;
  equippedMapTheme: EquippedCosmeticSummary | null;
  streakFreezes: number;
}
