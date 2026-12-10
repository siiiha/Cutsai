package com.siha.cutsai.dialogue.service;

import com.siha.cutsai.auth.AuthHash;
import com.siha.cutsai.common.exception.ApiException;
import java.time.Duration;
import java.util.HashMap;
import java.util.Map;
import java.util.function.LongSupplier;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

/** AI작성: 단일 서버에서 접속자별 및 전체 검사 요청 횟수를 제한한다. */
@Component
public class DialogueRequestLimiter {
    private static final long WINDOW_NANOS = Duration.ofMinutes(1).toNanos();
    private static final int PER_CLIENT_LIMIT = 10;
    private static final int GLOBAL_LIMIT = 30;
    private final LongSupplier clock;
    private final Map<String, Window> clients = new HashMap<>();
    private long globalStart;
    private int globalCount;

    /** AI작성: 시스템의 경과 시간으로 요청 제한 구간을 계산한다. */
    public DialogueRequestLimiter() {
        this(System::nanoTime);
    }

    /** AI작성: 테스트에서 시간 흐름을 제어할 수 있도록 시계를 주입한다. */
    DialogueRequestLimiter(LongSupplier clock) {
        this.clock = clock;
        this.globalStart = clock.getAsLong();
    }

    /** AI작성: 한 번에 한 요청씩 확인해 동시 요청도 제한을 초과하지 못하게 한다. */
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
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "SPELL-003", "맞춤법 검사 요청이 많아요. 잠시 후 다시 시도해 주세요.");
        }
        if (window == null) {
            window = new Window(now);
            clients.put(key, window);
        }
        window.count++;
        globalCount++;
    }

    /** AI작성: 접속자의 제한 구간 시작 시각과 요청 횟수를 보관한다. */
    private static final class Window {
        private final long start;
        private int count;

        /** AI작성: 첫 요청 시점부터 제한 구간을 시작한다. */
        private Window(long start) { this.start = start; }
    }
}
