package com.moneymatters.watchlist.controller;

import com.moneymatters.common.dto.ApiResponse;
import com.moneymatters.market.service.MarketSearchService;
import com.moneymatters.user.UserService;
import com.moneymatters.watchlist.dto.WatchlistAddRequest;
import com.moneymatters.watchlist.dto.WatchlistItemResponse;
import com.moneymatters.watchlist.service.WatchlistService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/** The signed-in user's watchlist. Identity always comes from the JWT subject. */
@RestController
@RequestMapping("/v1/watchlist")
@RequiredArgsConstructor
@Slf4j
public class WatchlistController {

    private final WatchlistService watchlistService;
    private final UserService userService;

    @GetMapping
    public ResponseEntity<ApiResponse<List<WatchlistItemResponse>>> list(
            @RequestParam(name = "quotes", defaultValue = "true") boolean quotes,
            @AuthenticationPrincipal Jwt jwt) {
        List<WatchlistItemResponse> items = watchlistService.list(jwt.getSubject(), quotes);
        return ResponseEntity.ok(new ApiResponse<>(true, items, items.size() + " item(s)"));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<WatchlistItemResponse>> add(
            @Valid @RequestBody WatchlistAddRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        userService.ensureUserExists(jwt.getSubject(), jwt.getClaimAsString("email"));
        try {
            WatchlistService.AddResult result = watchlistService.add(jwt.getSubject(), request.symbol());
            return result.created()
                    ? ResponseEntity.status(HttpStatus.CREATED).body(new ApiResponse<>(true, result.item(), "Added to watchlist"))
                    : ResponseEntity.ok(new ApiResponse<>(true, result.item(), "Already in watchlist"));
        } catch (WatchlistService.InvalidSymbolException | WatchlistService.WatchlistFullException e) {
            return ResponseEntity.badRequest().body(new ApiResponse<>(false, null, e.getMessage()));
        } catch (MarketSearchService.MarketSearchException e) {
            log.warn("Watchlist add failed for '{}': {}", request.symbol(), e.getMessage());
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body(new ApiResponse<>(false, null, "Couldn't verify the symbol right now — try again"));
        }
    }

    @DeleteMapping
    public ResponseEntity<ApiResponse<Map<String, Boolean>>> remove(
            @RequestParam(name = "symbol", defaultValue = "") String symbol,
            @AuthenticationPrincipal Jwt jwt) {
        try {
            boolean removed = watchlistService.remove(jwt.getSubject(), symbol);
            return ResponseEntity.ok(new ApiResponse<>(true, Map.of("removed", removed),
                    removed ? "Removed from watchlist" : "Not in watchlist"));
        } catch (WatchlistService.InvalidSymbolException e) {
            return ResponseEntity.badRequest().body(new ApiResponse<>(false, null, e.getMessage()));
        }
    }
}
