package com.eduflow.shop.domain;

import com.eduflow.common.model.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;

@Entity
@Table(name = "shop_items")
public class ShopItem extends BaseEntity {

    @Column(name = "item_key", nullable = false, unique = true, length = 64)
    private String itemKey;

    @Column(name = "name", nullable = false, length = 128)
    private String name;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @Enumerated(EnumType.STRING)
    @Column(name = "category", nullable = false, length = 32)
    private ShopItemCategory category;

    @Column(name = "price_coins", nullable = false)
    private int priceCoins;

    @Column(name = "icon_emoji", length = 16)
    private String iconEmoji;

    @Enumerated(EnumType.STRING)
    @Column(name = "rarity", nullable = false, length = 24)
    private ShopItemRarity rarity = ShopItemRarity.COMMON;

    @Column(name = "active", nullable = false)
    private boolean active = true;

    public String getItemKey() {
        return itemKey;
    }

    public void setItemKey(String itemKey) {
        this.itemKey = itemKey;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public ShopItemCategory getCategory() {
        return category;
    }

    public void setCategory(ShopItemCategory category) {
        this.category = category;
    }

    public int getPriceCoins() {
        return priceCoins;
    }

    public void setPriceCoins(int priceCoins) {
        this.priceCoins = Math.max(0, priceCoins);
    }

    public String getIconEmoji() {
        return iconEmoji;
    }

    public void setIconEmoji(String iconEmoji) {
        this.iconEmoji = iconEmoji;
    }

    public ShopItemRarity getRarity() {
        return rarity;
    }

    public void setRarity(ShopItemRarity rarity) {
        this.rarity = rarity;
    }

    public boolean isActive() {
        return active;
    }

    public void setActive(boolean active) {
        this.active = active;
    }
}
