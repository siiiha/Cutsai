package com.siha.cutsai.episode.dto;

import java.util.List;

/** AI작성: 페이지 번호는 1부터 시작하며 필터 적용 후 전체 건수를 제공한다. */
public record EpisodePage(List<EpisodeResponse> items, int page, int size, int total, int totalPages) {
}
