package com.siha.cutsai.episode.dto;

import java.util.List;

/** AI작성: 회차 수와 마감순 회차 목록이다. */
public record DashboardResponse(
        long totalCount,
        long inProgressCount,
        long completedCount,
        List<DashboardEpisode> upcomingEpisodes) {
}
