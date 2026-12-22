package com.moneymatters.portfolio.service;

import com.moneymatters.portfolio.repository.HoldingRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.util.List;

/** Keeps holding prices fresh while the Indian market is open (9:15 to 15:30 IST on weekdays). */
@Service
@RequiredArgsConstructor
@Slf4j
public class PriceUpdateService {

    private final HoldingRepository holdingRepository;
    private final HoldingService holdingService;

    @Scheduled(cron = "0 15,30,45 9 * * MON-FRI", zone = "Asia/Kolkata")
    @Scheduled(cron = "0 */15 10-14 * * MON-FRI", zone = "Asia/Kolkata")
    @Scheduled(cron = "0 0,15,30 15 * * MON-FRI", zone = "Asia/Kolkata")
    public void scheduledPriceUpdate() {
        List<String> userIds = holdingRepository.findUserIdsWithActiveHoldings();
        for (String userId : userIds) {
            try {
                // Through the HoldingService proxy: one transaction per user, so one failure affects one user
                holdingService.refreshAllHoldingPrices(userId);
            } catch (Exception e) {
                log.error("Scheduled price update failed for one user", e);
            }
        }
        log.info("Scheduled price update finished for {} user(s)", userIds.size());
    }
}
