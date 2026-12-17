package com.eduflow.shop.service;

import com.eduflow.shop.domain.ShopItem;
import com.eduflow.shop.domain.ShopItemCategory;
import com.eduflow.shop.domain.ShopItemRarity;
import com.eduflow.shop.repository.ShopItemRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Component
@Order(4)
@ConditionalOnProperty(name = "eduflow.seed.enabled", havingValue = "true")
public class ShopDevDataSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(ShopDevDataSeeder.class);

    private final ShopItemRepository shopItemRepository;

    public ShopDevDataSeeder(ShopItemRepository shopItemRepository) {
        this.shopItemRepository = shopItemRepository;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        List<SeedItem> items = List.of(
                new SeedItem(
                        "frame-golden-laurel",
                        "Golden Laurel Frame",
                        "A radiant gilded wreath framing your scholar avatar across leaderboards.",
                        ShopItemCategory.AVATAR_FRAME,
                        120,
                        "🏆",
                        ShopItemRarity.RARE
                ),
                new SeedItem(
                        "frame-cyber-halo",
                        "Cyber Neon Halo",
                        "Electric cyan and violet rings pulsing around your profile emblem.",
                        ShopItemCategory.AVATAR_FRAME,
                        300,
                        "⚡",
                        ShopItemRarity.EPIC
                ),
                new SeedItem(
                        "title-code-artisan",
                        "Code Artisan",
                        "Displays the 'Code Artisan' honorific beside your name in the academy.",
                        ShopItemCategory.PROFILE_TITLE,
                        100,
                        "🛠️",
                        ShopItemRarity.COMMON
                ),
                new SeedItem(
                        "title-grand-architect",
                        "Grand Architect",
                        "A prestigious legendary title reserved for dedicated masters of the curriculum.",
                        ShopItemCategory.PROFILE_TITLE,
                        450,
                        "👑",
                        ShopItemRarity.LEGENDARY
                ),
                new SeedItem(
                        "theme-emerald-citadel",
                        "Emerald Citadel Map",
                        "Transforms your Adventure Map into a sunlit emerald fortress landscape.",
                        ShopItemCategory.MAP_THEME,
                        200,
                        "🏰",
                        ShopItemRarity.RARE
                ),
                new SeedItem(
                        "theme-astral-observatory",
                        "Astral Observatory Map",
                        "Unlocks a celestial star-charted Adventure Map theme with twilight constellations.",
                        ShopItemCategory.MAP_THEME,
                        400,
                        "🌌",
                        ShopItemRarity.EPIC
                ),
                new SeedItem(
                        "streak-freeze-1d",
                        "1-Day Streak Freeze",
                        "Automatically shields your daily learning streak for one missed day.",
                        ShopItemCategory.STREAK_FREEZE,
                        75,
                        "❄️",
                        ShopItemRarity.COMMON
                ),
                new SeedItem(
                        "streak-freeze-golden-shield",
                        "Golden Shield Freeze",
                        "Reinforced royal frost shield that guards your streak during busy exam weeks.",
                        ShopItemCategory.STREAK_FREEZE,
                        180,
                        "🛡️",
                        ShopItemRarity.RARE
                )
        );

        int created = 0;
        for (SeedItem seed : items) {
            if (!shopItemRepository.existsByItemKey(seed.itemKey())) {
                ShopItem entity = new ShopItem();
                entity.setItemKey(seed.itemKey());
                entity.setName(seed.name());
                entity.setDescription(seed.description());
                entity.setCategory(seed.category());
                entity.setPriceCoins(seed.priceCoins());
                entity.setIconEmoji(seed.iconEmoji());
                entity.setRarity(seed.rarity());
                entity.setActive(true);
                shopItemRepository.save(entity);
                created++;
            }
        }
        if (created > 0) {
            log.info("ShopDevDataSeeder inserted {} reward shop items.", created);
        }
    }

    private record SeedItem(
            String itemKey,
            String name,
            String description,
            ShopItemCategory category,
            int priceCoins,
            String iconEmoji,
            ShopItemRarity rarity
    ) {
    }
}
