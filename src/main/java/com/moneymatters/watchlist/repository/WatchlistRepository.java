package com.moneymatters.watchlist.repository;

import com.moneymatters.watchlist.entity.WatchlistItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface WatchlistRepository extends JpaRepository<WatchlistItem, Long> {

    List<WatchlistItem> findByClerkUserIdOrderByAddedAtDescIdDesc(String clerkUserId);

    Optional<WatchlistItem> findByClerkUserIdAndTradingViewSymbol(String clerkUserId, String tradingViewSymbol);

    long countByClerkUserId(String clerkUserId);

    long deleteByClerkUserIdAndTradingViewSymbol(String clerkUserId, String tradingViewSymbol);
}
