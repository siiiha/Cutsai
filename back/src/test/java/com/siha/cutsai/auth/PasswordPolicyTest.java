package com.siha.cutsai.auth;

import static org.junit.jupiter.api.Assertions.*;
import org.junit.jupiter.api.Test;

/** AI작성: BCrypt 입력 바이트 경계를 문자 길이와 구분하여 검증한다. */
class PasswordPolicyTest {
    /** AI작성: ASCII 비밀번호의 72바이트는 허용하고 73바이트는 거부한다. */
    @Test void checksAsciiBoundary() {
        assertTrue(PasswordPolicy.isWithinBcryptLimit("a".repeat(72)));
        assertFalse(PasswordPolicy.isWithinBcryptLimit("a".repeat(73)));
    }

    /** AI작성: UTF-8 한글과 보조 문자의 실제 바이트 수를 기준으로 검사한다. */
    @Test void checksMultibyteBoundary() {
        assertTrue(PasswordPolicy.isWithinBcryptLimit("가".repeat(24)));
        assertFalse(PasswordPolicy.isWithinBcryptLimit("가".repeat(24) + "a"));
        assertFalse(PasswordPolicy.isWithinBcryptLimit("가".repeat(25)));
        assertTrue(PasswordPolicy.isWithinBcryptLimit("😀".repeat(18)));
        assertFalse(PasswordPolicy.isWithinBcryptLimit("😀".repeat(18) + "a"));
    }

    /** AI작성: 필수값 검증은 호출부에 두고 기존 빈 문자열 및 null 처리 특성을 유지한다. */
    @Test void preservesInputContract() {
        assertTrue(PasswordPolicy.isWithinBcryptLimit(""));
        assertThrows(NullPointerException.class, () -> PasswordPolicy.isWithinBcryptLimit(null));
    }
}
