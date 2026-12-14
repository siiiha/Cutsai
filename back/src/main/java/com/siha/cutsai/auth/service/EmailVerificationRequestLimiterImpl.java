package com.siha.cutsai.auth.service;

import com.siha.cutsai.common.exception.ApiException;
import java.time.Duration;
import java.util.function.LongSupplier;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

/** AI작성: 기존 대사 검사 제한과 같은 메모리 집계 방식으로 단일 서버의 메일 남용을 줄인다. */
@Service
public class EmailVerificationRequestLimiterImpl implements EmailVerificationRequestLimiter {
    private static final long WINDOW_NANOS = Duration.ofMinutes(10).toNanos();
    private static final int GLOBAL_LIMIT = 50;
    private final LongSupplier clock;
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

    /** AI작성: 실제 사용자 IP 보정 확인 전에는 IP를 집계하지 않고 전체 발송 시도만 제한한다. */
    @Override
    public synchronized void check(String remoteAddress) {
        long now = clock.getAsLong();
        if (now - globalStart >= WINDOW_NANOS) {
            globalStart = now;
            globalCount = 0;
        }
        if (globalCount >= GLOBAL_LIMIT) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "AUTH-006",
                    "인증메일 요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.");
        }
        globalCount++;
    }
}
