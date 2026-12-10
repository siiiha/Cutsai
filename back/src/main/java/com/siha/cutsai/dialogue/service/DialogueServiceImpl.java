package com.siha.cutsai.dialogue.service;

import com.siha.cutsai.common.exception.ApiException;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

/** AI작성: 바른 교정 API를 호출하고 오류나 부분 처리 결과를 공통 오류로 변환한다. */
@Service
public class DialogueServiceImpl implements DialogueService {
    private final String apiKey;
    private final RestClient client;
    private final DialogueRequestLimiter limiter;

    /** AI작성: API 키는 환경 설정에서만 읽고 HTTP 요청 시간을 제한한다. */
    public DialogueServiceImpl(@Value("${BAREUN_API_KEY:}") String apiKey, DialogueRequestLimiter limiter) {
        this.apiKey = apiKey;
        this.limiter = limiter;
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory();
        factory.setReadTimeout(Duration.ofSeconds(15));
        this.client = RestClient.builder().baseUrl("https://api.bareun.ai")
                .requestFactory(factory).build();
    }

    /** AI작성: 원문과 교정문이 정상인 경우에만 교정 정보를 반환한다. */
    @Override
    public Map<String, Object> check(String text, String remoteAddress) {
        if (apiKey.isBlank()) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "SPELL-001", "맞춤법 검사 설정을 확인해 주세요.");
        }
        // AI작성: 바른 API 호출 전에 접속자별 및 전체 요청 제한을 확인한다.
        limiter.check(remoteAddress);
        try {
            Map<?, ?> response = client.post().uri("/bareun.RevisionService/CorrectError")
                    .header("api-key", apiKey)
                    .body(Map.of("document", Map.of("content", text, "language", "ko_KR"), "encodingType", "UTF16"))
                    .retrieve().body(Map.class);
            if (response == null || !text.equals(response.get("origin"))
                    || !(response.get("revised") instanceof String)
                    || response.containsKey("truncation")) {
                throw new IllegalStateException("Invalid spelling response");
            }
            Map<String, Object> result = new LinkedHashMap<>();
            result.put("origin", response.get("origin"));
            result.put("revised", response.get("revised"));
            result.put("revisedBlocks", response.containsKey("revisedBlocks") ? response.get("revisedBlocks") : java.util.List.of());
            result.put("helps", response.containsKey("helps") ? response.get("helps") : Map.of());
            return result;
        } catch (Exception e) {
            throw new ApiException(HttpStatus.BAD_GATEWAY, "SPELL-002", "맞춤법 검사에 실패했어요. 잠시 후 다시 시도해 주세요.");
        }
    }
}
