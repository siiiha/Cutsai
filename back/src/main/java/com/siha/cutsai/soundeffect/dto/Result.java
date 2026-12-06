package com.siha.cutsai.soundeffect.dto;

import java.util.List;

/** AI작성: 공개 효과음 검색의 페이지 응답이다. */
public record Result(List<Item> items, int page, int size, long total) {
}
