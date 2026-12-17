package com.eduflow.shop.api;

import com.eduflow.shop.domain.ShopItemCategory;
import com.eduflow.shop.domain.ShopItemRarity;

import java.util.List;
import java.util.UUID;

public final class ShopDtos {

    private ShopDtos() {
    }

    public record ShopItemView(
            UUID id,
            String itemKey,
            String name,
            String description,
            ShopItemCategory category,
            int priceCoins,
            String iconEmoji,
            ShopItemRarity rarity,
            boolean owned,
            int quantity,
            boolean equipped
    ) {
    }

    public record EquippedCosmeticSummary(
            UUID itemId,
            String itemKey,
            String name,
            String iconEmoji,
            ShopItemRarity rarity
    ) {
    }

    public record ShopCatalogResponse(
            int coins,
            List<ShopItemView> items,
            EquippedCosmeticSummary equippedFrame,
            EquippedCosmeticSummary equippedTitle,
            EquippedCosmeticSummary equippedMapTheme,
            int streakFreezes
    ) {
    }
}
