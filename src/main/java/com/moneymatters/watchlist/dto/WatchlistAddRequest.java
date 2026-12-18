package com.moneymatters.watchlist.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Only the symbol is sent; name / exchange / Yahoo symbol are resolved server-side. */
public record WatchlistAddRequest(
        @NotBlank(message = "Symbol required")
        @Size(max = 40, message = "Symbol too long")
        String symbol
) {}
