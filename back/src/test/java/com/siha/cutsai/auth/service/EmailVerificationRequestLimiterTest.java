package com.siha.cutsai.auth.service;

import com.siha.cutsai.common.exception.ApiException;
import java.time.Duration;
import java.util.ArrayList;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicLong;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

import static org.junit.jupiter.api.Assertions.*;

/** AI작성: 메일 발송의 접속자·전체 한도와 시간 경계 및 동시 요청을 확인한다. */
class EmailVerificationRequestLimiterTest {
    /** AI작성: 같은 접속자는 열 번 허용하고 다른 접속자의 한도는 분리한다. */
    @Test
    void limitsEachClient() {
        var limiter = new EmailVerificationRequestLimiterImpl(() -> 0L);
        for (int i = 0; i < 10; i++) limiter.check("192.0.2.1");
        var error = assertThrows(ApiException.class, () -> limiter.check("192.0.2.1"));
        assertEquals(HttpStatus.TOO_MANY_REQUESTS, error.getStatus());
        assertEquals("AUTH-006", error.getCode());
        assertDoesNotThrow(() -> limiter.check("192.0.2.2"));
    }

    /** AI작성: IP 한도로 거부된 요청은 전체 허용 횟수를 추가 소모하지 않는다. */
    @Test
    void limitsAllClientsAndDoesNotCountRejectedAttempts() {
        var limiter = new EmailVerificationRequestLimiterImpl(() -> 0L);
        for (int i = 0; i < 10; i++) limiter.check("192.0.2.1");
        assertThrows(ApiException.class, () -> limiter.check("192.0.2.1"));
        for (int i = 0; i < 40; i++) limiter.check("client-" + i);
        assertThrows(ApiException.class, () -> limiter.check("client-next"));
    }

    /** AI작성: 10분 직전에는 차단하고 정확한 경계부터 접속자·전체 한도를 다시 허용한다. */
    @Test
    void resetsAtWindowBoundary() {
        var now = new AtomicLong();
        var limiter = new EmailVerificationRequestLimiterImpl(now::get);
        for (int i = 0; i < 50; i++) limiter.check("client-" + i);
        now.set(Duration.ofMinutes(10).toNanos() - 1);
        assertThrows(ApiException.class, () -> limiter.check("client-next"));
        now.incrementAndGet();
        for (int i = 0; i < 10; i++) limiter.check("client-0");
        assertThrows(ApiException.class, () -> limiter.check("client-0"));
    }

    /** AI작성: 전체 구간이 갱신돼도 늦게 시작한 접속자의 미만료 구간은 유지한다. */
    @Test
    void retainsClientWindowAcrossGlobalReset() {
        var now = new AtomicLong();
        var limiter = new EmailVerificationRequestLimiterImpl(now::get);
        now.set(Duration.ofMinutes(5).toNanos());
        for (int i = 0; i < 10; i++) limiter.check("client");
        now.set(Duration.ofMinutes(10).toNanos());
        assertThrows(ApiException.class, () -> limiter.check("client"));
        now.set(Duration.ofMinutes(15).toNanos());
        assertDoesNotThrow(() -> limiter.check("client"));
    }

    /** AI작성: 주소를 확인할 수 없는 요청은 같은 접속자로 처리해 제한 우회를 막는다. */
    @Test
    void combinesMissingAddresses() {
        var limiter = new EmailVerificationRequestLimiterImpl(() -> 0L);
        for (int i = 0; i < 10; i++) limiter.check(null);
        assertThrows(ApiException.class, () -> limiter.check(" "));
    }

    /** AI작성: 같은 IP의 동시 요청도 열 건까지만 허용한다. */
    @Test
    void limitsConcurrentClientRequests() throws Exception {
        assertEquals(10, concurrentAllowed(false));
    }

    /** AI작성: 서로 다른 IP의 동시 요청도 전체 쉰 건까지만 허용한다. */
    @Test
    void limitsConcurrentGlobalRequests() throws Exception {
        assertEquals(50, concurrentAllowed(true));
    }

    /** AI작성: 대기 없이 여러 요청을 제출하고 제한을 통과한 개수만 집계한다. */
    private int concurrentAllowed(boolean differentAddresses) throws Exception {
        var limiter = new EmailVerificationRequestLimiterImpl(() -> 0L);
        var executor = Executors.newFixedThreadPool(12);
        try {
            var results = new ArrayList<java.util.concurrent.Future<Boolean>>();
            for (int i = 0; i < 80; i++) {
                String address = differentAddresses ? "client-" + i : "client";
                results.add(executor.submit(() -> {
                    try { limiter.check(address); return true; }
                    catch (ApiException error) { return false; }
                }));
            }
            int allowed = 0;
            for (var result : results) if (result.get()) allowed++;
            return allowed;
        } finally { executor.shutdownNow(); }
    }
}
