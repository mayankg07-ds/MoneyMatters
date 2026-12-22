package com.moneymatters.ai.exception;

/** The AI provider failed, timed out or is not configured. Mapped to HTTP 503. */
public class AiUnavailableException extends RuntimeException {
    public AiUnavailableException(String message) {
        super(message);
    }
}
