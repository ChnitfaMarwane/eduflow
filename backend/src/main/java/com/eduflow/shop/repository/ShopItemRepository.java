package com.eduflow.shop.repository;

import com.eduflow.shop.domain.ShopItem;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ShopItemRepository extends JpaRepository<ShopItem, UUID> {
    List<ShopItem> findAllByActiveTrueOrderByPriceCoinsAscNameAsc();

    Optional<ShopItem> findByItemKey(String itemKey);

    boolean existsByItemKey(String itemKey);
}
