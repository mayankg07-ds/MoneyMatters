package com.moneymatters.portfolio.repository;

import com.moneymatters.portfolio.entity.Holding;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface HoldingRepository extends JpaRepository<Holding, Long> {

    Optional<Holding> findByClerkUserIdAndAssetSymbol(String clerkUserId, String assetSymbol);

    /** Ownership is part of the lookup, so another user's id behaves exactly like a missing one. */
    Optional<Holding> findByIdAndClerkUserId(Long id, String clerkUserId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT h FROM Holding h WHERE h.clerkUserId = :clerkUserId AND h.assetSymbol = :assetSymbol")
    Optional<Holding> findForUpdate(@Param("clerkUserId") String clerkUserId, @Param("assetSymbol") String assetSymbol);

    @Query("SELECT DISTINCT h.clerkUserId FROM Holding h WHERE h.active = true")
    List<String> findUserIdsWithActiveHoldings();

    List<Holding> findByClerkUserId(String clerkUserId);

    @Query("SELECT h FROM Holding h WHERE h.clerkUserId = :clerkUserId AND h.active = true")
    List<Holding> findActiveHoldingsByClerkUserId(@Param("clerkUserId") String clerkUserId);

    List<Holding> findByClerkUserIdAndAssetType(String clerkUserId, Holding.AssetType assetType);

    List<Holding> findByAssetSymbol(String assetSymbol);

    boolean existsByClerkUserIdAndAssetSymbol(String clerkUserId, String assetSymbol);
}
