package com.siha.cutsai.episode.dto;

import java.util.List;

/** AI작성: 방 기본 단계와 충돌 검사용 버전을 전달한다. */
public record StageList(long version, List<StageResponse> stages) {
}
