package com.siha.cutsai.auth;

/** AI작성: 비밀번호 입력과 BCrypt 처리에 공통으로 사용하는 기준이다. */
public final class PasswordPolicy {
    public static final int MIN_LENGTH = 8;
    public static final int MAX_LENGTH = 16;
    public static final int MAX_BCRYPT_BYTES = 72;
    public static final String FORMAT = "(?s)^(?=.*[A-Za-z])(?=.*[0-9])(?=.*[\\p{P}\\p{S}]).*$";

    /** AI작성: 상수 모음은 인스턴스로 생성하지 않는다. */
    private PasswordPolicy() {}
}
