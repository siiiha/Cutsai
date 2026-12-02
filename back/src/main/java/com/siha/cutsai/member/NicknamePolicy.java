package com.siha.cutsai.member;

import java.util.regex.Pattern;

/** AI작성: 회원가입과 닉네임 변경에 공통으로 적용할 규칙이다. */
public final class NicknamePolicy {
    private static final Pattern FORMAT = Pattern.compile("[가-힣ㄱ-ㅎㅏ-ㅣA-Za-z0-9]{2,12}");

    /** AI작성: 닉네임 규칙은 인스턴스로 생성하지 않는다. */
    private NicknamePolicy() {}

    /** AI작성: 앞뒤 공백이 제거된 닉네임의 문자와 길이를 검증한다. */
    public static boolean isValid(String nickname) {
        return nickname != null && FORMAT.matcher(nickname).matches();
    }
}
