package com.siha.cutsai.auth.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import com.siha.cutsai.auth.AuthHash;
import com.siha.cutsai.auth.mapper.LoginRateLimitMapper;
import com.siha.cutsai.common.exception.ApiException;
import com.siha.cutsai.member.mapper.MemberMapper;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;

/** AI작성: 로그인 바이트 제한의 단락 평가와 기존 실패·성공 흐름을 확인한다. */
class LoginServiceImplTest {
    private final LoginRateLimitMapper limits = mock(LoginRateLimitMapper.class);
    private final MemberMapper members = mock(MemberMapper.class);
    private final PasswordEncoder encoder = mock(PasswordEncoder.class);
    private LoginServiceImpl service;

    /** AI작성: 계정·IP 제한과 테스트 회원 및 미가입자 비교용 해시를 준비한다. */
    @BeforeEach void setUp() {
        when(encoder.encode(anyString())).thenReturn("dummy-hash");
        service = new LoginServiceImpl(limits, members, encoder);
        when(limits.findForUpdate(anyString(), anyString())).thenReturn(new LoginRateLimitMapper.Limit(0, null));
        when(members.findCredentialsByEmailForUpdate("writer@example.com"))
                .thenReturn(Optional.of(new MemberMapper.MemberCredentials(1, "stored-hash")));
    }

    /** AI작성: 73바이트 입력은 해시 비교 없이 계정·IP 실패를 각각 기록한다. */
    @Test void oversizedPasswordSkipsComparisonAndRecordsFailure() {
        ApiException error = assertThrows(ApiException.class,
                () -> service.authenticate("writer@example.com", "a".repeat(73), "127.0.0.1"));
        assertEquals(HttpStatus.UNAUTHORIZED, error.getStatus());
        assertEquals("AUTH-LOGIN-INVALID", error.getCode());
        verify(encoder, never()).matches(any(), anyString());
        verify(limits).update(eq("ACCOUNT"), eq(AuthHash.sha256("writer@example.com")), eq(1), isNull(), any());
        verify(limits).update(eq("IP"), eq(AuthHash.sha256("127.0.0.1")), eq(1), isNull(), any());
        verify(limits, never()).delete(anyString(), anyString());
    }

    /** AI작성: 72바이트 경계 입력은 원래 문자열로 비교하고 성공 시 두 제한을 해제한다. */
    @Test void boundaryPasswordUsesOriginalValue() {
        String password = "가".repeat(24);
        when(encoder.matches(password, "stored-hash")).thenReturn(true);
        assertEquals(1L, service.authenticate("Writer@Example.com", password, "127.0.0.1"));
        verify(encoder).matches(password, "stored-hash");
        verify(limits).delete("ACCOUNT", AuthHash.sha256("writer@example.com"));
        verify(limits).delete("IP", AuthHash.sha256("127.0.0.1"));
        verify(limits, never()).update(anyString(), anyString(), anyInt(), any(), any());
    }

    /** AI작성: 다섯 번째 실패는 비교 생략 여부와 관계없이 기존 잠금 오류를 반환한다. */
    @Test void fifthOversizedAttemptLocksLogin() {
        when(limits.findForUpdate(anyString(), anyString())).thenReturn(new LoginRateLimitMapper.Limit(4, null));
        ApiException error = assertThrows(ApiException.class,
                () -> service.authenticate("writer@example.com", "a".repeat(73), "127.0.0.1"));
        assertEquals(HttpStatus.TOO_MANY_REQUESTS, error.getStatus());
        assertEquals("AUTH-LOGIN-LOCKED", error.getCode());
        verify(limits, times(2)).update(anyString(), anyString(), eq(5), notNull(), any());
        verify(encoder, never()).matches(any(), anyString());
    }

    /** AI작성: 미가입자도 더미 해시로 비교하되 기존 로그인 실패 응답을 유지한다. */
    @Test void missingMemberStillComparesDummyHash() {
        when(members.findCredentialsByEmailForUpdate("writer@example.com")).thenReturn(Optional.empty());
        ApiException error = assertThrows(ApiException.class,
                () -> service.authenticate("writer@example.com", "password1!", "127.0.0.1"));
        assertEquals("AUTH-LOGIN-INVALID", error.getCode());
        verify(encoder).matches("password1!", "dummy-hash");
        verify(limits, times(2)).update(anyString(), anyString(), eq(1), isNull(), any());
    }
}
