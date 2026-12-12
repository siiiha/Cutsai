package com.siha.cutsai.auth.service;

import com.siha.cutsai.common.exception.ApiException;
import java.time.Duration;
import java.util.ArrayList;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicLong;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import static org.junit.jupiter.api.Assertions.*;

/** AI작성: IP별 제한 중단 후에도 전체 한도·시간 경계·동시 요청 제한을 검증한다. */
class EmailVerificationRequestLimiterTest {
    /** AI작성: 같은 프록시 주소로 모여도 쉰 번까지 허용하고 전체 한도에서 차단한다. */
    @Test
    void allowsSameAddressBeyondTenAndLimitsGlobalRequests() {
        var limiter = new EmailVerificationRequestLimiterImpl(() -> 0L);
        for (int i = 0; i < 50; i++) limiter.check("127.0.0.1");
        var error = assertThrows(ApiException.class, () -> limiter.check("127.0.0.1"));
        assertEquals(HttpStatus.TOO_MANY_REQUESTS, error.getStatus());
        assertEquals("AUTH-006", error.getCode());
        assertThrows(ApiException.class, () -> limiter.check("192.0.2.1"));
    }

    /** AI작성: 주소가 없거나 달라도 전체 한도는 하나로 합산한다. */
    @Test
    void combinesAllAddresses() {
        var limiter = new EmailVerificationRequestLimiterImpl(() -> 0L);
        for (int i = 0; i < 50; i++) limiter.check(i % 2 == 0 ? null : "client-" + i);
        assertThrows(ApiException.class, () -> limiter.check(" "));
    }

    /** AI작성: 10분 직전에는 차단하고 정확한 경계부터 전체 쉰 건을 다시 허용한다. */
    @Test
    void resetsAtWindowBoundary() {
        var now = new AtomicLong();
        var limiter = new EmailVerificationRequestLimiterImpl(now::get);
        for (int i = 0; i < 50; i++) limiter.check("127.0.0.1");
        now.set(Duration.ofMinutes(10).toNanos() - 1);
        assertThrows(ApiException.class, () -> limiter.check("127.0.0.1"));
        now.incrementAndGet();
        for (int i = 0; i < 50; i++) limiter.check("127.0.0.1");
        assertThrows(ApiException.class, () -> limiter.check("127.0.0.1"));
    }

    /** AI작성: 같은 프록시 주소로 동시에 요청해도 전체 쉰 건까지만 허용한다. */
    @Test
    void limitsConcurrentRequests() throws Exception {
        var limiter = new EmailVerificationRequestLimiterImpl(() -> 0L);
        var executor = Executors.newFixedThreadPool(12);
        try {
            var results = new ArrayList<java.util.concurrent.Future<Boolean>>();
            for (int i = 0; i < 80; i++) {
                results.add(executor.submit(() -> {
                    try { limiter.check("127.0.0.1"); return true; }
                    catch (ApiException error) { return false; }
                }));
            }
            int allowed = 0;
            for (var result : results) if (result.get()) allowed++;
            assertEquals(50, allowed);
        } finally { executor.shutdownNow(); }
    }
}