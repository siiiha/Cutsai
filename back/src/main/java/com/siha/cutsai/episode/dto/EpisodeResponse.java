package com.siha.cutsai.episode.dto;

import java.util.List;
import java.time.LocalDate;

/** AI작성: 회차의 진행률을 포함한 응답이다. */
public record EpisodeResponse(
        long episodeId,
        String episodeLabel,
        String stage,
        LocalDate dueDate,
        boolean isCompleted,
        int progress,
        Long currentStageId,
        long version,
        List<StageResponse> stages) {
}
