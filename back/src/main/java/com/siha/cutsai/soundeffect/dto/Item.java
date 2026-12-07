package com.siha.cutsai.soundeffect.dto;

import java.util.List;

/** AI작성: 공개 효과음 목록의 항목 응답이다. */
public record Item(long id, String name, List<String> tags, String previewUrl, String downloadUrl, String usageTerms) {
}
