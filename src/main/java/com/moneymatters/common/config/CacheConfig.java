package com.moneymatters.common.config;

import com.github.benmanes.caffeine.cache.Caffeine;
import org.springframework.cache.CacheManager;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.cache.caffeine.CaffeineCacheManager;
import org.springframework.cache.transaction.TransactionAwareCacheManagerProxy;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Duration;

/**
 * Every cache has a lifetime and a size limit, so prices cannot go stale forever and memory stays bounded.
 * The transaction-aware wrapper delays evictions until commit; otherwise a parallel read could
 * re-cache the old data between the eviction and the commit.
 */
@Configuration
@EnableCaching
public class CacheConfig {

    @Bean
    public CacheManager cacheManager() {
        CaffeineCacheManager manager = new CaffeineCacheManager();
        register(manager, "stockPrices", Duration.ofMinutes(5), 2_000);
        register(manager, "priceHistory", Duration.ofHours(6), 300);
        register(manager, "stockFundamentals", Duration.ofHours(6), 1_000);
        register(manager, "portfolioAnalytics", Duration.ofHours(1), 1_000);
        register(manager, "aiPortfolioAnalysis", Duration.ofHours(1), 1_000);
        register(manager, "marketSearch", Duration.ofHours(1), 2_000);
        register(manager, "marketResolve", Duration.ofHours(24), 2_000);
        return new TransactionAwareCacheManagerProxy(manager);
    }

    private static void register(CaffeineCacheManager manager, String name, Duration ttl, long maxSize) {
        manager.registerCustomCache(name,
            Caffeine.newBuilder().expireAfterWrite(ttl).maximumSize(maxSize).build());
    }
}
