package com.moneymatters.ai.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.moneymatters.ai.config.NvidiaProperties;
import com.moneymatters.ai.exception.AiUnavailableException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
@Slf4j
@RequiredArgsConstructor
public class NemotronService {

    private final NvidiaProperties props;
    private final ObjectMapper mapper = new ObjectMapper();
    private final HttpClient client = HttpClient.newBuilder()
        .connectTimeout(Duration.ofSeconds(10))
        .build();

    /**
     * @return the model's answer, never blank
     * @throws AiUnavailableException on any failure. Failures must not look like answers: they would be
     *         shown as analysis, cached, and charged against the user's hourly quota
     */
    public String chat(String systemPrompt, String userPrompt) {
        if (props.getApiKey() == null || props.getApiKey().isBlank()) {
            log.warn("NVIDIA API key not configured");
            throw new AiUnavailableException("AI features are not configured on this server.");
        }

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("model", props.getModel());
        body.put("messages", List.of(
            Map.of("role", "system", "content", systemPrompt),
            Map.of("role", "user", "content", userPrompt)
        ));
        body.put("temperature", props.getTemperature());
        body.put("max_tokens", props.getMaxTokens());

        try {
            String payload = mapper.writeValueAsString(body);
            HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(props.getApiUrl()))
                .timeout(Duration.ofSeconds(60))
                .header("Authorization", "Bearer " + props.getApiKey())
                .header("Content-Type", "application/json")
                .header("Accept", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(payload))
                .build();

            HttpResponse<String> res = client.send(req, HttpResponse.BodyHandlers.ofString());
            if (res.statusCode() >= 400) {
                log.error("Nemotron error {}: {}", res.statusCode(), res.body());
                throw new AiUnavailableException("The AI service is not available right now. Please try again shortly.");
            }
            JsonNode root = mapper.readTree(res.body());
            JsonNode choice = root.path("choices").get(0);
            if (choice == null || choice.isMissingNode()) {
                throw new AiUnavailableException("The AI returned no answer. Please try again.");
            }
            String content = choice.path("message").path("content").asText("");
            if (content.isBlank()) {
                throw new AiUnavailableException("The AI returned an empty answer. Please try again.");
            }
            return content;
        } catch (AiUnavailableException e) {
            throw e;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new AiUnavailableException("The AI request was interrupted. Please try again.");
        } catch (Exception e) {
            log.error("Nemotron call failed", e);
            throw new AiUnavailableException("The AI service is not responding. Please try again in a moment.");
        }
    }
}
