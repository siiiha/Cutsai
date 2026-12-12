package com.siha.cutsai.auth.service;

import com.siha.cutsai.auth.AuthHash;
import com.siha.cutsai.common.exception.ApiException;
import java.time.Duration;
import java.util.HashMap;
import java.util.Map;
import java.util.function.LongSupplier;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

/** AI작성: 기존 대사 검사 제한과 같은 메모리 집계 방식으로 단일 서버의 메일 남용을 줄인다. */
@Service
public class EmailVerificationRequestLimiterImpl implements EmailVerificationRequestLimiter {
    private static final long WINDOW_NANOS = Duration.ofMinutes(10).toNanos();
    private static final int PER_CLIENT_LIMIT = 10;
    private static final int GLOBAL_LIMIT = 50;
    private final LongSupplier clock;
    private final Map<String, Window> clients = new HashMap<>();
    private long globalStart;
    private int globalCount;

    /** AI작성: 시각 변경에 영향받지 않는 경과 시간으로 제한을 계산한다. */
    public EmailVerificationRequestLimiterImpl() {
        this(System::nanoTime);
    }

    /** AI작성: 테스트에서 대기 없이 제한 구간을 이동할 수 있도록 시계를 주입한다. */
    EmailVerificationRequestLimiterImpl(LongSupplier clock) {
        this.clock = clock;
        this.globalStart = clock.getAsLong();
    }

    /** AI작성: 동시 요청을 직렬 집계하고 원본 IP는 저장하지 않으며 실패한 발송 시도도 한도에 포함한다. */
    @Override
    public synchronized void check(String remoteAddress) {
        long now = clock.getAsLong();
        if (now - globalStart >= WINDOW_NANOS) {
            globalStart = now;
            globalCount = 0;
        }
        clients.values().removeIf(window -> now - window.start >= WINDOW_NANOS);
        String key = AuthHash.sha256(remoteAddress == null || remoteAddress.isBlank() ? "unknown" : remoteAddress);
        Window window = clients.get(key);
        if (globalCount >= GLOBAL_LIMIT || (window != null && window.count >= PER_CLIENT_LIMIT)) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "AUTH-006",
                    "인증메일 요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.");
        }
        if (window == null) {
            window = new Window(now);
            clients.put(key, window);
        }
        window.count++;
        globalCount++;
    }

    /** AI작성: 접속자의 첫 허용 요청 시각과 해당 구간의 허용 횟수를 보관한다. */
    private static final class Window {
        private final long start;
        private int count;

        /** AI작성: 접속자별 제한 구간을 첫 요청부터 시작한다. */
        private Window(long start) { this.start = start; }
    }
}
