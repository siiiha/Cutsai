package com.siha.cutsai.soundeffect.dto;

/** AI작성: 관리자 효과음 수정 요청이다. */
public record Edit(long categoryId, String name, String tags, String usageTerms) {
}
