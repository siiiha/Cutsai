package com.siha.cutsai.dialogue.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import com.siha.cutsai.common.exception.ApiException;
import java.time.Duration;
import java.util.ArrayList;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicLong;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** AI작성: 대사 검사 요청의 접속자별 및 서버 전체 제한을 검증한다. */
class DialogueRequestLimiterTest {
    /** AI작성: 한 접속자의 열한 번째 요청은 차단하고 다른 접속자는 허용한다. */
    @Test void limitsEachClient() {
        var limiter = new DialogueRequestLimiter(() -> 0L);
        for (int i = 0; i < 10; i++) limiter.check("client-a");
        var error = assertThrows(ApiException.class, () -> limiter.check("client-a"));
        assertEquals(HttpStatus.TOO_MANY_REQUESTS, error.getStatus());
        assertDoesNotThrow(() -> limiter.check("client-b"));
    }

    /** AI작성: 서로 다른 접속자여도 서버 전체 서른한 번째 요청은 차단한다. */
    @Test void limitsAllClients() {
        var limiter = new DialogueRequestLimiter(() -> 0L);
        for (int i = 0; i < 30; i++) limiter.check("client-" + i);
        assertThrows(ApiException.class, () -> limiter.check("client-next"));
    }

    /** AI작성: 1분이 지나면 만료된 접속자별 및 전체 제한이 갱신된다. */
    @Test void resetsAfterWindow() {
        var now = new AtomicLong();
        var limiter = new DialogueRequestLimiter(now::get);
        for (int i = 0; i < 10; i++) limiter.check("client-a");
        now.set(Duration.ofMinutes(1).toNanos());
        assertDoesNotThrow(() -> limiter.check("client-a"));
    }

    /** AI작성: 동시에 요청해도 접속자 제한을 넘어서 허용하지 않는다. */
    @Test void limitsConcurrentRequests() throws Exception {
        var limiter = new DialogueRequestLimiter(() -> 0L);
        var executor = Executors.newFixedThreadPool(12);
        try {
            var results = new ArrayList<java.util.concurrent.Future<Boolean>>();
            for (int i = 0; i < 30; i++) {
                results.add(executor.submit(() -> {
                    try { limiter.check("client-a"); return true; }
                    catch (ApiException e) { return false; }
                }));
            }
            int allowed = 0;
            for (var result : results) if (result.get()) allowed++;
            assertEquals(10, allowed);
        } finally {
            executor.shutdownNow();
        }
    }
}
