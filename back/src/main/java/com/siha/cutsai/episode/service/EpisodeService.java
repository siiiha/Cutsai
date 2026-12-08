package com.siha.cutsai.episode.service;

import com.siha.cutsai.episode.dto.StageResponse;
import com.siha.cutsai.episode.dto.EpisodePage;
import com.siha.cutsai.episode.dto.EpisodeResponse;
import com.siha.cutsai.episode.dto.DashboardEpisode;
import com.siha.cutsai.episode.dto.DashboardResponse;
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
        return items.stream().flatMap(e -> e.stages().stream()).map(StageResponse::name).distinct().sorted().toList();
    }

    /** AI작성: 검색·상태·단계 필터 후 미완료 회차를 먼저 정렬하고 페이지를 자른다. */
    static EpisodePage page(List<EpisodeResponse> items, String search, String status, String stage, int page, int size) {
        if (page<1 || size<1 || size>100 || !(status.equals("all") || status.equals("completed") || status.equals("inProgress"))) {
            throw EpisodeServiceImpl.invalid();
        }
        // AI작성: 검색어는 회차마다 변환하지 않고 요청당 한 번만 소문자로 변환한다.
        String keyword = search == null ? null : search.toLowerCase(java.util.Locale.ROOT);
        List<EpisodeResponse> filtered = items.stream()
        .filter(e -> keyword == null || e.episodeLabel().toLowerCase(java.util.Locale.ROOT).contains(keyword))
        .filter(e -> status.equals("all") || e.isCompleted() == status.equals("completed"))
        .filter(e -> stage == null || stage.equals(e.stage()))
        // AI작성: 페이지를 나누기 전에 완료 회차를 뒤로 보내며 같은 완료 상태의 기존 순서는 유지한다.
        .sorted(java.util.Comparator.comparing(EpisodeResponse::isCompleted)).toList();
        int from = (int)Math.min((long)(page-1)*size, filtered.size()), to = Math.min(from+size, filtered.size());
        return new EpisodePage(filtered.subList(from, to), page, size, filtered.size(), (filtered.size()+size-1)/size);
    }

    /** AI작성: 개인 또는 선택한 방의 실제 단계 목록을 포함해 집계한다. */
    static DashboardResponse summarize(List<EpisodeResponse> items) {
        var today = java.time.LocalDate.now(java.time.ZoneId.of("Asia/Seoul"));
        // AI??: ?? ???? ???? ?? ??? ????.
        var upcoming = items.stream().filter(e -> !e.isCompleted()).sorted(java.util.Comparator.comparing(EpisodeResponse::dueDate, java.util.Comparator.nullsLast(java.util.Comparator.naturalOrder())))
        .map(e -> new DashboardEpisode(e.episodeId(), e.episodeLabel(), e.dueDate(), e.dueDate() == null ? null : java.time.temporal.ChronoUnit.DAYS.between(today, e.dueDate()), e.stage(), e.progress(), e.isCompleted(), e.currentStageId(), e.version(), e.stages())).toList();
        long completed = items.stream().filter(EpisodeResponse::isCompleted).count();
        return new DashboardResponse(items.size(), items.size()-completed, completed, upcoming);
    }








}
