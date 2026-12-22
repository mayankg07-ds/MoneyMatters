package com.moneymatters.common.exception;

/** The resource does not exist, or belongs to someone else. Mapped to HTTP 404. */
public class NotFoundException extends RuntimeException {
    public NotFoundException(String message) {
        super(message);
    }
}
