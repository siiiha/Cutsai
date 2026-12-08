package com.siha.cutsai.auth;

import java.nio.charset.StandardCharsets;

/** AI작성: 비밀번호 입력과 BCrypt 처리에 공통으로 사용하는 기준이다. */
public final class PasswordPolicy {
    public static final int MIN_LENGTH = 8;
    public static final int MAX_LENGTH = 16;
    public static final int MAX_BCRYPT_BYTES = 72;
    public static final String FORMAT = "(?s)^(?=.*[A-Za-z])(?=.*[0-9])(?=.*[\\p{P}\\p{S}]).*$";

    /** AI작성: 호출자가 null을 검증한 비밀번호의 UTF-8 바이트 수가 BCrypt 제한 이내인지 확인한다. */
    public static boolean isWithinBcryptLimit(String password) {
        return password.getBytes(StandardCharsets.UTF_8).length <= MAX_BCRYPT_BYTES;
    }

    /** AI작성: 공통 비밀번호 정책은 인스턴스로 생성하지 않는다. */
    private PasswordPolicy() {}
}
