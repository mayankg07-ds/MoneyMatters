package com.moneymatters.common.exception;

/** The request is well-formed but breaks a domain rule (e.g. selling more than is held). Mapped to HTTP 400. */
public class BusinessRuleException extends RuntimeException {
    public BusinessRuleException(String message) {
        super(message);
    }
}
