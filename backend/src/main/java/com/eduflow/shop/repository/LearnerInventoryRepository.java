package com.eduflow.shop.repository;

import com.eduflow.shop.domain.LearnerInventory;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface LearnerInventoryRepository extends JpaRepository<LearnerInventory, UUID> {
    List<LearnerInventory> findAllByLearnerId(UUID learnerId);

    Optional<LearnerInventory> findByLearnerIdAndShopItemId(UUID learnerId, UUID shopItemId);
}
