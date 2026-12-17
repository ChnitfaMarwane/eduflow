package com.eduflow.shop.service;

import com.eduflow.auth.domain.Role;
import com.eduflow.auth.security.AuthenticatedUser;
import com.eduflow.common.error.ApiException;
import com.eduflow.gamification.domain.PlayerProfile;
import com.eduflow.gamification.repository.PlayerProfileRepository;
import com.eduflow.gamification.service.PlayerProfileService;
import com.eduflow.shop.api.ShopDtos.EquippedCosmeticSummary;
import com.eduflow.shop.api.ShopDtos.ShopCatalogResponse;
import com.eduflow.shop.api.ShopDtos.ShopItemView;
import com.eduflow.shop.domain.LearnerInventory;
import com.eduflow.shop.domain.ShopItem;
import com.eduflow.shop.domain.ShopItemCategory;
import com.eduflow.shop.repository.LearnerInventoryRepository;
import com.eduflow.shop.repository.ShopItemRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class ShopService {

    private final ShopItemRepository shopItemRepository;
    private final LearnerInventoryRepository inventoryRepository;
    private final PlayerProfileService playerProfileService;
    private final PlayerProfileRepository playerProfileRepository;

    @Autowired
    public ShopService(
            ShopItemRepository shopItemRepository,
            LearnerInventoryRepository inventoryRepository,
            PlayerProfileService playerProfileService,
            PlayerProfileRepository playerProfileRepository
    ) {
        this.shopItemRepository = shopItemRepository;
        this.inventoryRepository = inventoryRepository;
        this.playerProfileService = playerProfileService;
        this.playerProfileRepository = playerProfileRepository;
    }

    @Transactional
    public ShopCatalogResponse getCatalog(AuthenticatedUser principal) {
        requireLearner(principal);
        PlayerProfile profile = playerProfileService.getOrCreateProfile(
                principal.establishmentId(), principal.userId()
        );
        return buildCatalogResponse(principal.userId(), profile.getCoins());
    }

    @Transactional
    public ShopCatalogResponse purchaseItem(AuthenticatedUser principal, UUID itemId) {
        requireLearner(principal);

        ShopItem item = shopItemRepository.findById(itemId)
                .filter(ShopItem::isActive)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "SHOP_ITEM_NOT_FOUND",
                        "Shop item not found or unavailable."));

        PlayerProfile profile = playerProfileService.getOrCreateProfile(
                principal.establishmentId(), principal.userId()
        );

        Optional<LearnerInventory> existingOpt = inventoryRepository.findByLearnerIdAndShopItemId(
                principal.userId(), itemId
        );

        boolean isConsumable = item.getCategory() == ShopItemCategory.STREAK_FREEZE;
        if (!isConsumable && existingOpt.isPresent() && existingOpt.get().getQuantity() > 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "ITEM_ALREADY_OWNED",
                    "You already own this cosmetic item.");
        }

        if (profile.getCoins() < item.getPriceCoins()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INSUFFICIENT_COINS",
                    "Not enough coins to purchase this item.");
        }

        profile.setCoins(profile.getCoins() - item.getPriceCoins());
        playerProfileRepository.save(profile);

        if (existingOpt.isPresent()) {
            LearnerInventory existing = existingOpt.get();
            existing.setQuantity(existing.getQuantity() + 1);
            existing.setPurchasedAt(Instant.now());
            inventoryRepository.save(existing);
        } else {
            LearnerInventory fresh = new LearnerInventory();
            fresh.setEstablishmentId(principal.establishmentId());
            fresh.setLearnerId(principal.userId());
            fresh.setShopItemId(item.getId());
            fresh.setQuantity(1);
            fresh.setEquipped(false);
            fresh.setPurchasedAt(Instant.now());
            inventoryRepository.save(fresh);
        }

        return buildCatalogResponse(principal.userId(), profile.getCoins());
    }

    @Transactional
    public ShopCatalogResponse equipItem(AuthenticatedUser principal, UUID itemId) {
        requireLearner(principal);

        ShopItem targetItem = shopItemRepository.findById(itemId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "SHOP_ITEM_NOT_FOUND",
                        "Shop item not found."));

        if (targetItem.getCategory() == ShopItemCategory.STREAK_FREEZE) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "ITEM_NOT_EQUIPPABLE",
                    "Streak freezes are passive consumables and cannot be equipped.");
        }

        List<LearnerInventory> allOwned = inventoryRepository.findAllByLearnerId(principal.userId());
        LearnerInventory targetEntry = allOwned.stream()
                .filter(inv -> inv.getShopItemId().equals(itemId) && inv.getQuantity() > 0)
                .findFirst()
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "ITEM_NOT_OWNED",
                        "You must own this item before equipping it."));

        List<UUID> ownedItemIds = allOwned.stream().map(LearnerInventory::getShopItemId).toList();
        Map<UUID, ShopItem> itemById = new HashMap<>();
        shopItemRepository.findAllById(ownedItemIds).forEach(si -> itemById.put(si.getId(), si));

        List<LearnerInventory> toSave = new ArrayList<>();
        for (LearnerInventory inv : allOwned) {
            ShopItem invItem = itemById.get(inv.getShopItemId());
            if (invItem != null && invItem.getCategory() == targetItem.getCategory()) {
                boolean shouldEquip = inv.getShopItemId().equals(itemId);
                if (inv.isEquipped() != shouldEquip) {
                    inv.setEquipped(shouldEquip);
                    toSave.add(inv);
                }
            }
        }
        if (!targetEntry.isEquipped()) {
            targetEntry.setEquipped(true);
            toSave.add(targetEntry);
        }
        if (!toSave.isEmpty()) {
            inventoryRepository.saveAll(toSave);
        }

        PlayerProfile profile = playerProfileService.getOrCreateProfile(
                principal.establishmentId(), principal.userId()
        );
        return buildCatalogResponse(principal.userId(), profile.getCoins());
    }

    private ShopCatalogResponse buildCatalogResponse(UUID learnerId, int coins) {
        List<ShopItem> activeItems = shopItemRepository.findAllByActiveTrueOrderByPriceCoinsAscNameAsc();
        Map<UUID, LearnerInventory> inventoryByItemId = inventoryRepository.findAllByLearnerId(learnerId)
                .stream()
                .collect(Collectors.toMap(LearnerInventory::getShopItemId, Function.identity(), (a, b) -> a));

        EquippedCosmeticSummary equippedFrame = null;
        EquippedCosmeticSummary equippedTitle = null;
        EquippedCosmeticSummary equippedMapTheme = null;
        int streakFreezes = 0;

        List<ShopItemView> views = new ArrayList<>(activeItems.size());
        for (ShopItem item : activeItems) {
            LearnerInventory inv = inventoryByItemId.get(item.getId());
            int qty = inv != null ? inv.getQuantity() : 0;
            boolean owned = qty > 0;
            boolean equipped = owned && inv.isEquipped();

            views.add(new ShopItemView(
                    item.getId(),
                    item.getItemKey(),
                    item.getName(),
                    item.getDescription(),
                    item.getCategory(),
                    item.getPriceCoins(),
                    item.getIconEmoji(),
                    item.getRarity(),
                    owned,
                    qty,
                    equipped
            ));

            if (owned) {
                if (item.getCategory() == ShopItemCategory.STREAK_FREEZE) {
                    streakFreezes += qty;
                } else if (equipped) {
                    EquippedCosmeticSummary summary = new EquippedCosmeticSummary(
                            item.getId(),
                            item.getItemKey(),
                            item.getName(),
                            item.getIconEmoji(),
                            item.getRarity()
                    );
                    switch (item.getCategory()) {
                        case AVATAR_FRAME -> equippedFrame = summary;
                        case PROFILE_TITLE -> equippedTitle = summary;
                        case MAP_THEME -> equippedMapTheme = summary;
                        case STREAK_FREEZE -> { }
                    }
                }
            }
        }

        return new ShopCatalogResponse(
                coins,
                views,
                equippedFrame,
                equippedTitle,
                equippedMapTheme,
                streakFreezes
        );
    }

    private void requireLearner(AuthenticatedUser principal) {
        if (principal == null || principal.role() != Role.LEARNER) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "LEARNER_ONLY",
                    "The learner reward shop is strictly restricted to learner accounts."
            );
        }
    }
}
