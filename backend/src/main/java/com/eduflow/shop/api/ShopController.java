package com.eduflow.shop.api;

import com.eduflow.auth.security.AuthenticatedUser;
import com.eduflow.auth.security.SecurityUtils;
import com.eduflow.shop.api.ShopDtos.ShopCatalogResponse;
import com.eduflow.shop.service.ShopService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/shop")
@Tag(name = "Learner Reward Shop", description = "LEARNER-only cosmetic & streak-freeze reward shop backed by PlayerProfile coins")
public class ShopController {

    private final ShopService shopService;

    public ShopController(ShopService shopService) {
        this.shopService = shopService;
    }

    @GetMapping("/catalog")
    @Operation(summary = "Get active shop catalog, learner coin balance, owned items, and equipped cosmetics summary (LEARNER only)")
    public ShopCatalogResponse getCatalog() {
        AuthenticatedUser principal = SecurityUtils.currentUser();
        return shopService.getCatalog(principal);
    }

    @PostMapping("/items/{itemId}/purchase")
    @Operation(summary = "Purchase a shop item using PlayerProfile coins (LEARNER only)")
    public ShopCatalogResponse purchaseItem(@PathVariable UUID itemId) {
        AuthenticatedUser principal = SecurityUtils.currentUser();
        return shopService.purchaseItem(principal, itemId);
    }

    @PostMapping("/items/{itemId}/equip")
    @Operation(summary = "Equip an owned cosmetic item, unequipping any other item in the same category (LEARNER only)")
    public ShopCatalogResponse equipItem(@PathVariable UUID itemId) {
        AuthenticatedUser principal = SecurityUtils.currentUser();
        return shopService.equipItem(principal, itemId);
    }
}
