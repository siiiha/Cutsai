package com.siha.cutsai.auth;

import java.util.Locale;

/** AI작성: 인증 기능에서 이메일을 같은 형식으로 정규화한다. */
public final class EmailNormalizer {
    /** AI작성: 정규화 도구는 인스턴스로 생성하지 않는다. */
    private EmailNormalizer() {}

    /** AI작성: 이메일의 앞뒤 공백을 제거하고 언어 설정과 무관하게 소문자로 바꾼다. */
    public static String normalize(String email) {
        return email.strip().toLowerCase(Locale.ROOT);
    }
}
