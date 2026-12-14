package com.siha.cutsai.auth.service;

import com.siha.cutsai.auth.mapper.EmailVerificationMapper;
import com.siha.cutsai.auth.mapper.EmailVerificationMapper.Verification;
import com.siha.cutsai.common.exception.ApiException;
import com.siha.cutsai.member.mapper.MemberMapper;
import java.sql.Connection;
import java.time.LocalDateTime;
import java.util.IdentityHashMap;
import java.util.Map;
import java.util.Optional;
import javax.sql.DataSource;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.jdbc.datasource.DataSourceUtils;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.transaction.support.TransactionTemplate;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

/** AI작성: 실제 Spring JDBC 트랜잭션 관리자의 연결 분리·커밋·롤백을 DB 대역으로 검증한다. */
class EmailVerificationTransactionTest {
    private DataSource source;
    private EmailVerificationMapper mapper;
    private EmailVerificationServiceImpl service;
    private TransactionTemplate outer;
    private Verification committed;
    private final Map<Connection, Verification> pending = new IdentityHashMap<>();

    /** AI작성: 연결별 변경은 커밋할 때만 반영하는 JDBC 대역과 인증 상태를 준비한다. */
    @BeforeEach
    @SuppressWarnings("unchecked")
    void setUp() throws Exception {
        source = mock(DataSource.class);
        when(source.getConnection()).thenAnswer(call -> connection());
        var manager = new DataSourceTransactionManager(source);
        outer = new TransactionTemplate(manager);
        var encoder = new BCryptPasswordEncoder(4);
        committed = new Verification(encoder.encode("123456"), LocalDateTime.now().plusMinutes(5),
                LocalDateTime.now(), 0, LocalDateTime.now(), 0);
        mapper = mock(EmailVerificationMapper.class);
        when(mapper.findForUpdate(anyString(), anyString())).thenAnswer(call -> Optional.of(current()));
        when(mapper.updateFailedAttempts(anyString(), anyString(), anyInt())).thenAnswer(call -> {
            Verification state = current();
            pending.put(DataSourceUtils.getConnection(source), new Verification(state.codeHash(), state.expiresAt(),
                    state.verifiedAt(), call.getArgument(2), state.resendWindowStartedAt(), state.resendCount()));
            return 1;
        });
        when(mapper.consume(anyString(), anyString(), any())).thenAnswer(call -> {
            Verification state = current();
            pending.put(DataSourceUtils.getConnection(source), new Verification(state.codeHash(), call.getArgument(2),
                    null, state.failedAttempts(), state.resendWindowStartedAt(), state.resendCount()));
            return 1;
        });
        service = new EmailVerificationServiceImpl(mapper, mock(MemberMapper.class), encoder,
                mock(ObjectProvider.class), manager);
    }

    /** AI작성: Spring의 실제 커밋·롤백 호출로만 대역 저장 상태를 변경한다. */
    private Connection connection() throws Exception {
        Connection connection = mock(Connection.class);
        when(connection.getAutoCommit()).thenReturn(true);
        doAnswer(call -> {
            Verification changed = pending.remove(connection);
            if (changed != null) committed = changed;
            return null;
        }).when(connection).commit();
        doAnswer(call -> { pending.remove(connection); return null; }).when(connection).rollback();
        return connection;
    }

    /** AI작성: 현재 트랜잭션의 미커밋 변경을 우선 읽는다. 실제 SQL·행 잠금은 검증 범위가 아니다. */
    private Verification current() {
        return pending.getOrDefault(DataSourceUtils.getConnection(source), committed);
    }

    /** AI작성: 상위 가입·재설정 트랜잭션이 매번 롤백돼도 오입력 다섯 번이 누적된다. */
    @Test
    void wrongAttemptsSurviveOuterRollbackAndLockCode() {
        for (int attempt = 1; attempt <= 5; attempt++) {
            assertThrows(ApiException.class, () -> outer.execute(status -> {
                service.consumeVerified("test@example.com", EmailVerificationService.Purpose.PASSWORD_RESET, "000000");
                return null;
            }));
            assertEquals(attempt, committed.failedAttempts());
        }
        assertThrows(ApiException.class, () -> outer.execute(status -> {
            service.consumeVerified("test@example.com", EmailVerificationService.Purpose.PASSWORD_RESET, "123456");
            return null;
        }));
        verify(mapper, never()).consume(anyString(), anyString(), any());
    }

    /** AI작성: 정상 코드 사용 뒤 업무가 실패하면 사용 완료도 롤백되어 재시도가 가능하다. */
    @Test
    void successfulConsumptionRollsBackWithBusinessOperation() {
        assertThrows(IllegalStateException.class, () -> outer.execute(status -> {
            service.consumeVerified("test@example.com", EmailVerificationService.Purpose.SIGNUP, "123456");
            throw new IllegalStateException("테스트용 후속 작업 실패");
        }));
        assertNotNull(committed.verifiedAt());
        assertDoesNotThrow(() -> outer.execute(status -> {
            service.consumeVerified("test@example.com", EmailVerificationService.Purpose.SIGNUP, "123456");
            return null;
        }));
        assertNull(committed.verifiedAt());
        assertThrows(ApiException.class, () -> outer.execute(status -> {
            service.consumeVerified("test@example.com", EmailVerificationService.Purpose.SIGNUP, "123456");
            return null;
        }));
    }
}
