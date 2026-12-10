package com.siha.cutsai.dialogue.service;

import java.util.Map;

/** AI작성: 대사 맞춤법 점검 기능을 정의한다. */
public interface DialogueService {
    /** AI작성: 대사를 검사하고 교정 결과를 반환한다. */
    Map<String, Object> check(String text, String remoteAddress);
}
