package com.siha.cutsai.episode.dto;

import java.util.List;
import java.time.LocalDate;

/** AI작성: 대시보드에 필요한 마감일까지의 날짜를 포함한다. */
public record DashboardEpisode(
        long episodeId,
        String episodeLabel,
        LocalDate dueDate,
        Long dDay,
        String stage,
        int progress,
        boolean isCompleted,
        Long currentStageId,
        long version,
        List<StageResponse> stages) {
}
