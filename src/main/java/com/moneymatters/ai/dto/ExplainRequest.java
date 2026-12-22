package com.moneymatters.ai.dto;

import jakarta.validation.constraints.NotEmpty;
import lombok.Data;
import java.util.Map;

@Data
public class ExplainRequest {
    private String type;
    private Map<String, Object> inputs;
    @NotEmpty(message = "Calculate a result first")
    private Map<String, Object> result;
}
