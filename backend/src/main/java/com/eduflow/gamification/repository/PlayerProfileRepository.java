package com.eduflow.gamification.repository;

import com.eduflow.gamification.domain.PlayerProfile;
import com.eduflow.gamification.domain.RankTier;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface PlayerProfileRepository extends JpaRepository<PlayerProfile, UUID> {
    Optional<PlayerProfile> findByUserId(UUID userId);

    Optional<PlayerProfile> findByUserIdAndEstablishmentId(UUID userId, UUID establishmentId);

    List<PlayerProfile> findAllByEstablishmentIdOrderByXpDesc(UUID establishmentId);

    List<PlayerProfile> findAllByEstablishmentIdAndRankTierOrderByXpDesc(UUID establishmentId, RankTier rankTier);
}
