package com.eduflow.shop.domain;

import com.eduflow.common.model.TenantAwareEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "learner_inventory")
public class LearnerInventory extends TenantAwareEntity {

    @Column(name = "learner_id", nullable = false)
    private UUID learnerId;

    @Column(name = "shop_item_id", nullable = false)
    private UUID shopItemId;

    @Column(name = "quantity", nullable = false)
    private int quantity = 1;

    @Column(name = "equipped", nullable = false)
    private boolean equipped = false;

    @Column(name = "purchased_at", nullable = false)
    private Instant purchasedAt = Instant.now();

    public UUID getLearnerId() {
        return learnerId;
    }

    public void setLearnerId(UUID learnerId) {
        this.learnerId = learnerId;
    }

    public UUID getShopItemId() {
        return shopItemId;
    }

    public void setShopItemId(UUID shopItemId) {
        this.shopItemId = shopItemId;
    }

    public int getQuantity() {
        return quantity;
    }

    public void setQuantity(int quantity) {
        this.quantity = Math.max(0, quantity);
    }

    public boolean isEquipped() {
        return equipped;
    }

    public void setEquipped(boolean equipped) {
        this.equipped = equipped;
    }

    public Instant getPurchasedAt() {
        return purchasedAt;
    }

    public void setPurchasedAt(Instant purchasedAt) {
        this.purchasedAt = purchasedAt;
    }
}
