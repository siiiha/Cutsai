package com.siha.cutsai.episode.service;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

/** AI작성: 회원별 회차 일정 처리 계약이다. */
public interface EpisodeService {
    /** AI작성: 본인 회차를 조회한다. */
    List<EpisodeResponse> list(long memberId);
    /** AI작성: 새 회차를 등록한다. */
    EpisodeResponse create(long memberId, String label, String stage, LocalDate dueDate);
    /** AI작성: 전달된 필드만 변경한다. */
    EpisodeResponse update(long memberId, long id, Map<String, Object> changes);
    /** AI작성: 완료 여부를 변경한다. */
    EpisodeResponse complete(long memberId, long id, boolean completed);
    /** AI작성: 본인 회차를 삭제한다. */
    void delete(long memberId, long id);
    /** AI작성: 회차의 진행률을 포함한 응답이다. */
    record EpisodeResponse(long episodeId, String episodeLabel, String stage, LocalDate dueDate, boolean isCompleted, int progress) {}
}
