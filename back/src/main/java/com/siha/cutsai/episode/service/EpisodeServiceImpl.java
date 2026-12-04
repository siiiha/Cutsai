package com.siha.cutsai.episode.service;

import com.siha.cutsai.common.exception.ApiException;
import com.siha.cutsai.episode.mapper.EpisodeMapper;
import com.siha.cutsai.episode.mapper.EpisodeMapper.EpisodeRow;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.time.format.DateTimeParseException;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** AI작성: 회차 소유권과 입력값을 검증하고 진행률을 계산한다. */
@Service
public class EpisodeServiceImpl implements EpisodeService {
    private static final List<String> STAGES = List.of("콘티", "선화", "채색", "후보정", "편집");
    private final EpisodeMapper mapper;
    /** AI작성: 회차 데이터 접근을 연결한다. */
    public EpisodeServiceImpl(EpisodeMapper mapper) {
        this.mapper = mapper;
    }

    /** AI작성: 현재 회원의 목록만 반환한다. */
    public List<EpisodeResponse> list(long memberId) {
        return mapper.findAll(memberId).stream().map(EpisodeServiceImpl::response).toList();
    }
    /** AI작성: 완료 여부와 마감일을 이용해 집계하고 마감일 없는 회차는 뒤에 둔다. */
    public DashboardResponse dashboard(long memberId) {
        List<EpisodeResponse> items = list(memberId);
        LocalDate today = LocalDate.now(ZoneId.of("Asia/Seoul"));
        List<DashboardEpisode> upcoming = items.stream()
                .sorted(Comparator.comparing(EpisodeResponse::dueDate, Comparator.nullsLast(Comparator.naturalOrder())))
                .map(item -> new DashboardEpisode(item.episodeId(), item.episodeLabel(), item.dueDate(),
                        item.dueDate() == null ? null : ChronoUnit.DAYS.between(today, item.dueDate()),
                        item.stage(), item.progress(), item.isCompleted())).toList();
        long completed = items.stream().filter(EpisodeResponse::isCompleted).count();
        return new DashboardResponse(items.size(), items.size() - completed, completed, upcoming);
    }
    /** AI작성: 기본 단계와 회원별 중복 제약을 적용한다. */
    @Transactional
    public EpisodeResponse create(long memberId, String label, String stage, LocalDate dueDate) {
        EpisodeRow row = new EpisodeRow();
        row.memberId = memberId;
        row.episodeLabel = validLabel(label);
        row.stage = validStage(stage == null ? "콘티" : stage);
        row.dueDate = dueDate;
        try {
            mapper.insert(row);
        } catch (DuplicateKeyException e) {
            throw duplicate();
        }
        return response(row);
    }
    /** AI작성: 생략된 값은 유지하고 명시적 null 마감일은 제거한다. */
    @Transactional
    public EpisodeResponse update(long memberId, long id, Map<String, Object> changes) {
        EpisodeRow row = find(memberId, id);
        if (changes.containsKey("episodeLabel")) {
            row.episodeLabel = validLabel(asString(changes.get("episodeLabel")));
        }
        if (changes.containsKey("stage")) {
            row.stage = validStage(asString(changes.get("stage")));
        }
        if (changes.containsKey("dueDate")) {
            Object value = changes.get("dueDate");
            try {
                row.dueDate = value == null ? null : LocalDate.parse(asString(value));
            } catch (DateTimeParseException e) {
                throw invalid();
            }
        }
        try {
            if (mapper.update(memberId, id, row.episodeLabel, row.stage, row.dueDate) == 0) {
                throw missing();
            }
        } catch (DuplicateKeyException e) {
            throw duplicate();
        }
        return response(find(memberId, id));
    }
    /** AI작성: 단계와 독립적으로 완료 시각을 변경한다. */
    @Transactional
    public EpisodeResponse complete(long memberId, long id, boolean completed) {
        find(memberId, id);
        if (mapper.complete(memberId, id, completed) == 0) {
            throw missing();
        }
        return response(find(memberId, id));
    }
    /** AI작성: 다른 회원의 회차는 없는 회차로 처리한다. */
    @Transactional
    public void delete(long memberId, long id) {
        if (mapper.delete(memberId, id) == 0) {
            throw missing();
        }
    }
    /** AI작성: 회원 범위로 단일 회차를 찾는다. */
    private EpisodeRow find(long memberId, long id) {
        return mapper.find(memberId, id).orElseThrow(EpisodeServiceImpl::missing);
    }
    /** AI작성: 전체 단계를 균등하게 나누며 완료된 회차는 100%로 표시한다. */
    static EpisodeResponse response(EpisodeRow row) {
        // AI작성: 저장된 단계가 허용 목록에 없으면 잘못된 진행률을 반환하지 않는다.
        int stageIndex = STAGES.indexOf(row.stage);
        if (stageIndex < 0) {
            throw new IllegalStateException("저장된 회차 단계가 올바르지 않습니다. 회차 ID: " + row.episodeId);
        }
        return new EpisodeResponse(row.episodeId, row.episodeLabel, row.stage, row.dueDate,
                row.completed, row.completed ? 100 : stageIndex * 100 / STAGES.size());
    }
    /** AI작성: 회차명 길이와 공백을 검증한다. */
    static String validLabel(String value) {
        if (value == null || value.isBlank() || value.length() > 50) {
            throw invalid();
        }
        return value;
    }
    /** AI작성: 허용된 작업 단계만 받는다. */
    static String validStage(String value) {
        if (value == null || !STAGES.contains(value)) {
            throw invalid();
        }
        return value;
    }
    /** AI작성: 부분 수정 값의 타입을 검증한다. */
    static String asString(Object value) {
        if (!(value instanceof String s)) {
            throw invalid();
        }
        return s;
    }
    /** AI작성: 잘못된 요청을 공통 오류로 변환한다. */
    static ApiException invalid() {
        return new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION-001", "입력값을 확인해 주세요.");
    }
    /** AI작성: 다른 회원의 정보 노출을 방지한다. */
    static ApiException missing() {
        return new ApiException(HttpStatus.NOT_FOUND, "RESOURCE-001", "회차를 찾을 수 없습니다.");
    }
    /** AI작성: DB의 회원별 고유 제약 충돌을 안내한다. */
    static ApiException duplicate() {
        return new ApiException(HttpStatus.CONFLICT, "RESOURCE-002", "이미 존재하는 회차명입니다.");
    }
}
