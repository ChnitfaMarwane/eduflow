package com.eduflow.shop;

import com.eduflow.auth.domain.Role;
import com.eduflow.auth.security.AuthenticatedUser;
import com.eduflow.common.error.ApiException;
import com.eduflow.gamification.domain.PlayerProfile;
import com.eduflow.gamification.repository.PlayerProfileRepository;
import com.eduflow.gamification.service.PlayerProfileService;
import com.eduflow.shop.api.ShopDtos.ShopCatalogResponse;
import com.eduflow.shop.domain.LearnerInventory;
import com.eduflow.shop.domain.ShopItem;
import com.eduflow.shop.domain.ShopItemCategory;
import com.eduflow.shop.domain.ShopItemRarity;
import com.eduflow.shop.repository.LearnerInventoryRepository;
import com.eduflow.shop.repository.ShopItemRepository;
import com.eduflow.shop.service.ShopService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ShopServiceTest {

    @Mock
    private ShopItemRepository shopItemRepository;
    @Mock
    private LearnerInventoryRepository inventoryRepository;
    @Mock
    private PlayerProfileService playerProfileService;
    @Mock
    private PlayerProfileRepository playerProfileRepository;

    private ShopService shopService;
    private UUID estId;
    private UUID learnerId;
    private AuthenticatedUser learnerPrincipal;

    @BeforeEach
    void setUp() {
        shopService = new ShopService(
                shopItemRepository,
                inventoryRepository,
                playerProfileService,
                playerProfileRepository
        );
        estId = UUID.randomUUID();
        learnerId = UUID.randomUUID();
        learnerPrincipal = new AuthenticatedUser(learnerId, estId, "learner@eduflow.dev", "Amine Benali", Role.LEARNER);
    }

    @Test
    void purchaseDeductsCoinsAndAddsItemToInventory() {
        ShopItem frame = createItem("frame-golden-laurel", "Golden Laurel Frame", ShopItemCategory.AVATAR_FRAME, 120, ShopItemRarity.RARE);
        PlayerProfile profile = createProfile(250);

        when(shopItemRepository.findById(frame.getId())).thenReturn(Optional.of(frame));
        when(playerProfileService.getOrCreateProfile(estId, learnerId)).thenReturn(profile);
        when(inventoryRepository.findByLearnerIdAndShopItemId(learnerId, frame.getId())).thenReturn(Optional.empty());
        when(playerProfileRepository.save(any(PlayerProfile.class))).thenAnswer(inv -> inv.getArgument(0));
        when(inventoryRepository.save(any(LearnerInventory.class))).thenAnswer(inv -> inv.getArgument(0));

        LearnerInventory ownedAfter = createInventory(frame.getId(), 1, false);
        when(shopItemRepository.findAllByActiveTrueOrderByPriceCoinsAscNameAsc()).thenReturn(List.of(frame));
        when(inventoryRepository.findAllByLearnerId(learnerId)).thenReturn(List.of(ownedAfter));

        ShopCatalogResponse response = shopService.purchaseItem(learnerPrincipal, frame.getId());

        assertThat(profile.getCoins()).isEqualTo(130);
        assertThat(response.coins()).isEqualTo(130);
        assertThat(response.items()).hasSize(1);
        assertThat(response.items().get(0).owned()).isTrue();
        verify(playerProfileRepository).save(profile);
        verify(inventoryRepository).save(any(LearnerInventory.class));
    }

    @Test
    void purchaseRejectsWhenCoinsAreInsufficient() {
        ShopItem title = createItem("title-grand-architect", "Grand Architect", ShopItemCategory.PROFILE_TITLE, 450, ShopItemRarity.LEGENDARY);
        PlayerProfile profile = createProfile(100);

        when(shopItemRepository.findById(title.getId())).thenReturn(Optional.of(title));
        when(playerProfileService.getOrCreateProfile(estId, learnerId)).thenReturn(profile);
        when(inventoryRepository.findByLearnerIdAndShopItemId(learnerId, title.getId())).thenReturn(Optional.empty());

        assertThatThrownBy(() -> shopService.purchaseItem(learnerPrincipal, title.getId()))
                .isInstanceOf(ApiException.class)
                .extracting("status")
                .isEqualTo(HttpStatus.BAD_REQUEST);

        assertThat(profile.getCoins()).isEqualTo(100);
        verify(playerProfileRepository, never()).save(any());
        verify(inventoryRepository, never()).save(any());
    }

    @Test
    void equipEnforcesCategoryExclusivityAndRejectsStreakFreeze() {
        ShopItem frameA = createItem("frame-golden-laurel", "Golden Laurel Frame", ShopItemCategory.AVATAR_FRAME, 120, ShopItemRarity.RARE);
        ShopItem frameB = createItem("frame-cyber-halo", "Cyber Neon Halo", ShopItemCategory.AVATAR_FRAME, 300, ShopItemRarity.EPIC);
        ShopItem titleA = createItem("title-code-artisan", "Code Artisan", ShopItemCategory.PROFILE_TITLE, 100, ShopItemRarity.COMMON);
        ShopItem freeze = createItem("streak-freeze-1d", "1-Day Streak Freeze", ShopItemCategory.STREAK_FREEZE, 75, ShopItemRarity.COMMON);

        LearnerInventory invFrameA = createInventory(frameA.getId(), 1, true);
        LearnerInventory invFrameB = createInventory(frameB.getId(), 1, false);
        LearnerInventory invTitleA = createInventory(titleA.getId(), 1, true);
        PlayerProfile profile = createProfile(50);

        when(shopItemRepository.findById(frameB.getId())).thenReturn(Optional.of(frameB));
        when(inventoryRepository.findAllByLearnerId(learnerId)).thenReturn(List.of(invFrameA, invFrameB, invTitleA));
        when(shopItemRepository.findAllById(any())).thenReturn(List.of(frameA, frameB, titleA));
        when(playerProfileService.getOrCreateProfile(estId, learnerId)).thenReturn(profile);
        when(shopItemRepository.findAllByActiveTrueOrderByPriceCoinsAscNameAsc()).thenReturn(List.of(frameA, frameB, titleA));

        ShopCatalogResponse response = shopService.equipItem(learnerPrincipal, frameB.getId());

        assertThat(invFrameA.isEquipped()).isFalse();
        assertThat(invFrameB.isEquipped()).isTrue();
        assertThat(invTitleA.isEquipped()).isTrue();
        assertThat(response.equippedFrame()).isNotNull();
        assertThat(response.equippedFrame().itemKey()).isEqualTo("frame-cyber-halo");
        assertThat(response.equippedTitle()).isNotNull();
        assertThat(response.equippedTitle().itemKey()).isEqualTo("title-code-artisan");

        // Streak freeze cannot be equipped
        when(shopItemRepository.findById(freeze.getId())).thenReturn(Optional.of(freeze));
        assertThatThrownBy(() -> shopService.equipItem(learnerPrincipal, freeze.getId()))
                .isInstanceOf(ApiException.class)
                .extracting("status")
                .isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void nonLearnerRolesAreRejectedWithForbidden() {
        UUID itemId = UUID.randomUUID();
        List<Role> forbiddenRoles = List.of(Role.INSTRUCTOR, Role.ADMIN, Role.PEDAGOGICAL_MANAGER, Role.PROCTOR);

        for (Role role : forbiddenRoles) {
            AuthenticatedUser staff = new AuthenticatedUser(UUID.randomUUID(), estId, "staff@eduflow.dev", "Staff", role);

            assertThatThrownBy(() -> shopService.getCatalog(staff))
                    .isInstanceOf(ApiException.class)
                    .extracting("status")
                    .isEqualTo(HttpStatus.FORBIDDEN);

            assertThatThrownBy(() -> shopService.purchaseItem(staff, itemId))
                    .isInstanceOf(ApiException.class)
                    .extracting("status")
                    .isEqualTo(HttpStatus.FORBIDDEN);

            assertThatThrownBy(() -> shopService.equipItem(staff, itemId))
                    .isInstanceOf(ApiException.class)
                    .extracting("status")
                    .isEqualTo(HttpStatus.FORBIDDEN);
        }
    }

    private ShopItem createItem(String key, String name, ShopItemCategory category, int price, ShopItemRarity rarity) {
        ShopItem item = new ShopItem();
        ReflectionTestUtils.setField(item, "id", UUID.randomUUID());
        item.setItemKey(key);
        item.setName(name);
        item.setDescription("Description for " + name);
        item.setCategory(category);
        item.setPriceCoins(price);
        item.setIconEmoji("🏆");
        item.setRarity(rarity);
        item.setActive(true);
        return item;
    }

    private PlayerProfile createProfile(int coins) {
        PlayerProfile profile = new PlayerProfile();
        ReflectionTestUtils.setField(profile, "id", UUID.randomUUID());
        profile.setEstablishmentId(estId);
        profile.setUserId(learnerId);
        profile.setCoins(coins);
        return profile;
    }

    private LearnerInventory createInventory(UUID itemId, int quantity, boolean equipped) {
        LearnerInventory inv = new LearnerInventory();
        ReflectionTestUtils.setField(inv, "id", UUID.randomUUID());
        inv.setEstablishmentId(estId);
        inv.setLearnerId(learnerId);
        inv.setShopItemId(itemId);
        inv.setQuantity(quantity);
        inv.setEquipped(equipped);
        return inv;
    }
}
