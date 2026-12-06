package com.siha.cutsai.episode.dto;

/** AI작성: Mapper 저장 객체와 분리된 작업 단계 응답이다. */
public record StageResponse(Long stageId, String name, int position) {
}
