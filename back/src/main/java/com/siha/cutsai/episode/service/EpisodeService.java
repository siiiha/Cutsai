package com.siha.cutsai.episode.service;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

/** AI작성: 회원별 회차 일정 처리 계약이다. */
public interface EpisodeService {

    /** AI작성: 본인 회차를 조회한다. */
    List<EpisodeResponse> list(long memberId);

    /** AI작성: 회원의 회차 집계와 마감순 목록을 계산한다. */
    DashboardResponse dashboard(long memberId);

    /** AI작성: 새 회차를 등록한다. */
    EpisodeResponse create(long memberId, String label, String stage, LocalDate dueDate);

    /** AI작성: 개별 단계 목록으로 새 회차를 등록한다. */
    EpisodeResponse create(long memberId, String label, String stage, LocalDate dueDate, List<String> stages);

    /** AI작성: 전달된 필드만 변경한다. */
    EpisodeResponse update(long memberId, long id, Map<String, Object> changes);

    /** AI작성: 완료 여부를 변경한다. */
    EpisodeResponse complete(long memberId, long id, boolean completed);

    /** AI작성: 본인 회차를 삭제한다. */
    void delete(long memberId, long id);

    /** AI작성: 동일 범위의 전체 회차에서 단계명 옵션을 중복 없이 제공한다. */
    static List<String> options(List<EpisodeResponse> items) {
        return items.stream().flatMap(e -> e.stages().stream()).map(s -> s.name).distinct().sorted().toList();
    }

    /** AI작성: 검색·상태·현재 단계명을 함께 적용한 후 페이지를 자른다. */
    static EpisodePage page(List<EpisodeResponse> items, String search, String status, String stage, int page, int size) {
        if (page<1 || size<1 || size>100 || !(status.equals("all") || status.equals("completed") || status.equals("inProgress"))) {
            throw EpisodeServiceImpl.invalid();
        }
        List<EpisodeResponse> filtered = items.stream()
        .filter(e -> search == null || e.episodeLabel().toLowerCase(java.util.Locale.ROOT).contains(search.toLowerCase(java.util.Locale.ROOT)))
        .filter(e -> status.equals("all") || e.isCompleted() == status.equals("completed"))
        .filter(e -> stage == null || stage.equals(e.stage())).toList();
        int from = (int)Math.min((long)(page-1)*size, filtered.size()), to = Math.min(from+size, filtered.size());
        return new EpisodePage(filtered.subList(from, to), page, size, filtered.size(), (filtered.size()+size-1)/size);
    }

    /** AI작성: 개인 또는 선택한 방의 실제 단계 목록을 포함해 집계한다. */
    static DashboardResponse summarize(List<EpisodeResponse> items) {
        var today = java.time.LocalDate.now(java.time.ZoneId.of("Asia/Seoul"));
        var upcoming = items.stream().sorted(java.util.Comparator.comparing(EpisodeResponse::dueDate, java.util.Comparator.nullsLast(java.util.Comparator.naturalOrder())))
        .map(e -> new DashboardEpisode(e.episodeId(), e.episodeLabel(), e.dueDate(), e.dueDate() == null ? null : java.time.temporal.ChronoUnit.DAYS.between(today, e.dueDate()), e.stage(), e.progress(), e.isCompleted(), e.currentStageId(), e.version(), e.stages())).toList();
        long completed = items.stream().filter(EpisodeResponse::isCompleted).count();
        return new DashboardResponse(items.size(), items.size()-completed, completed, upcoming);
    }

    /** AI작성: 페이지 번호는 1부터 시작하며 필터 적용 후 전체 건수를 제공한다. */
    record EpisodePage(List<EpisodeResponse> items, int page, int size, int total, int totalPages) {
    }

    /** AI작성: 회차의 진행률을 포함한 응답이다. */
    record EpisodeResponse(long episodeId, String episodeLabel, String stage, LocalDate dueDate, boolean isCompleted, int progress, Long currentStageId, long version, List<com.siha.cutsai.episode.mapper.StageMapper.Stage> stages) {
    }

    /** AI작성: 대시보드에 필요한 마감일까지의 날짜를 포함한다. */
    record DashboardEpisode(long episodeId, String episodeLabel, LocalDate dueDate, Long dDay, String stage, int progress, boolean isCompleted, Long currentStageId, long version, List<com.siha.cutsai.episode.mapper.StageMapper.Stage> stages) {
    }

    /** AI작성: 회차 수와 마감순 회차 목록이다. */
    record DashboardResponse(long totalCount, long inProgressCount, long completedCount, List<DashboardEpisode> upcomingEpisodes) {
    }
}
