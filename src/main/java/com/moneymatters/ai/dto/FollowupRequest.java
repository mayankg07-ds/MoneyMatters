package com.moneymatters.ai.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class FollowupRequest {
    private String context;
    @NotBlank(message = "Please type a question")
    @Size(max = 500, message = "Question cannot exceed 500 characters")
    private String question;
    private String topic;
}
