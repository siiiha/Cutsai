package com.siha.cutsai.member;

import java.util.regex.Pattern;

/** AI작성: 회원가입과 닉네임 변경에 공통으로 적용할 규칙이다. */
public final class NicknamePolicy {
    // AI작성: 가입·계정·작업실 요청과 서비스에서 동일한 닉네임 길이 기준을 사용한다.
    public static final int MIN_LENGTH = 2;
    public static final int MAX_LENGTH = 12;
    private static final Pattern FORMAT = Pattern.compile(
            "[가-힣ㄱ-ㅎㅏ-ㅣA-Za-z0-9]{" + MIN_LENGTH + "," + MAX_LENGTH + "}");

    /** AI작성: 닉네임 규칙은 인스턴스로 생성하지 않는다. */
    private NicknamePolicy() {}

    /** AI작성: 앞뒤 공백이 제거된 닉네임의 문자와 길이를 검증한다. */
    public static boolean isValid(String nickname) {
        return nickname != null && FORMAT.matcher(nickname).matches();
    }
}
