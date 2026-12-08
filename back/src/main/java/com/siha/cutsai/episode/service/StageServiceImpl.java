package com.siha.cutsai.episode.service;

import com.siha.cutsai.episode.dto.StageResponse;
import com.siha.cutsai.episode.dto.StageList;
import com.siha.cutsai.common.exception.ApiException;
import com.siha.cutsai.episode.mapper.StageMapper;
import com.siha.cutsai.episode.mapper.StageMapper.Stage;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** AI작성: 부모 행 잠금과 버전 검증으로 개인·팀 회차 단계 변경을 직렬화한다. */
@Service
@Transactional
public class StageServiceImpl implements StageService {
    // AI작성: 생성과 편집에서 작업단계는 최대 8개까지 허용한다.
    private static final int MAX_STAGE_COUNT = 8;
    private static final List<String> DEFAULTS = List.of("콘티", "선화", "채색", "후보정", "편집");
    // AI작성: 동적 SQL 식별자는 외부 입력 대신 아래 고정 상수만 사용한다.
    private static final String WORKSPACE_STAGE_TABLE = "workspace_stage";
    private static final String WORKSPACE_ID_COLUMN = "workspace_id";
    private static final String PERSONAL_STAGE_TABLE = "personal_episode_stage";
    private static final String TEAM_STAGE_TABLE = "team_episode_stage";
    private static final String PERSONAL_EPISODE_TABLE = "episode_schedule";
    private static final String TEAM_EPISODE_TABLE = "team_episode_schedule";
    private static final String EPISODE_ID_COLUMN = "episode_id";

    private final StageMapper mapper;
    private final WorkspaceAccessService access;

    /** AI작성: 단계 저장과 기존 작업방 권한 조회를 연결한다. */
    public StageServiceImpl(StageMapper mapper, WorkspaceAccessService access) {
        this.mapper = mapper;
        this.access = access;
    }

    /** AI작성: 기존 초기화 호출도 공통 단계 결정 및 저장 흐름을 사용한다. */
    public void initialize(boolean team, long id, Long workspaceId, List<String> names, String currentName) {
        initialize(team, id, prepare(team, workspaceId, names, currentName));
    }

    /** AI작성: 기본값 조회와 검증을 등록 전에 끝내고 실제 현재 단계 위치를 결정한다. */
    public StagePlan prepare(boolean team, Long workspaceId, List<String> names, String currentName) {
        if (team) {
            if (workspaceId == null || mapper.lockWorkspace(workspaceId) == null) {
                throw EpisodeServiceImpl.missing();
            }
        }
        if (names == null) {
            names = team ? workspaceStages(workspaceId).stream().map(s -> s.name).toList() : DEFAULTS;
        }
        validateNames(names);
        List<String> normalized = names.stream().map(String::trim).toList();
        int currentPosition = currentName == null ? 0 : normalized.lastIndexOf(currentName);
        if (currentPosition < 0) {
            throw EpisodeServiceImpl.invalid();
        }
        return new StagePlan(normalized, currentPosition);
    }

    /** AI작성: 미리 확정한 순서와 현재 위치를 사용해 단계 목록을 복사한다. */
    public void initialize(boolean team, long id, StagePlan plan) {
        List<Stage> copied = newStages(plan.names());
        saveStages(table(team), EPISODE_ID_COLUMN, id, copied);
        Stage current = copied.get(plan.currentPosition());
        mapper.move(parent(team), id, current.stageId, current.name);
    }

    /** AI작성: 생성 화면에 표시할 기본 단계명을 반환한다. */
    public List<String> defaultWorkspaceStages() { return DEFAULTS; }

    /** AI작성: 요청된 단계가 없으면 기존 기본값으로 생성한다. */
    public void initializeWorkspace(long id) { initializeWorkspace(id, null); }

    /** AI작성: 검증된 단계들을 방 생성 트랜잭션에 함께 저장한다. */
    public void initializeWorkspace(long id, List<String> names) {
        List<String> values = names == null ? DEFAULTS : names;
        validateNames(values);
        // AI작성: 기존 공백 제거를 유지하고 신규 단계 생성·저장을 공통 처리한다.
        saveStages(WORKSPACE_STAGE_TABLE, WORKSPACE_ID_COLUMN, id,
                newStages(values.stream().map(String::trim).toList()));
    }

    /** AI작성: 빈 목록은 SQL을 생략하고 회차별 단계 순서를 유지하며 일괄 조회한다. */
    @Override
    public Map<Long, List<Stage>> stagesForEpisodes(boolean team, List<Long> ids) {
        if (ids.isEmpty()) return Map.of();
        Map<Long, List<Stage>> grouped = new HashMap<>();
        for (var stage : mapper.listForEpisodes(table(team), ids)) {
            grouped.computeIfAbsent(stage.episodeId, ignored -> new ArrayList<>()).add(stage);
        }
        return grouped;
    }

    /** AI작성: 회차별 실제 단계 목록을 저장 순서대로 조회한다. */
    public List<Stage> stages(boolean team, long id) {
        return mapper.list(table(team), EPISODE_ID_COLUMN, id);
    }

    /** AI작성: 참여자에게 방 기본 단계와 편집 버전을 함께 반환한다. */
    public StageList workspace(long memberId, long id) {
        access.requireMember(memberId, id);
        var state = mapper.lockWorkspace(id);
        return new StageList(state.version, stageResponses(workspaceStages(id)));
    }

    /** AI작성: 생성자 권한과 버전을 확인해 이후 회차에 적용할 기본값을 변경한다. */
    public StageList editWorkspace(long memberId, long id, Map<String, Object> changes) {
        var state = mapper.lockWorkspace(id);
        if (state == null) {
            throw EpisodeServiceImpl.missing();
        }
        access.requireOwner(memberId, id);
        checkVersion(changes, state.version);
        List<Stage> updated = replace(
                WORKSPACE_STAGE_TABLE, WORKSPACE_ID_COLUMN, id, workspaceStages(id), changes.get("stages"));
        mapper.bumpWorkspace(id);
        // AI작성: 방 잠금이 유지되고 버전은 1 증가하므로 권한 검사와 잠금 조회를 반복하지 않는다.
        return new StageList(state.version + 1, stageResponses(updated));
    }

    /** AI작성: 현재 단계 이동·목록 변경·삭제를 같은 트랜잭션으로 처리한다. */
    public void edit(boolean team, long id, Map<String, Object> changes) {
        var state = mapper.lock(parent(team), id);
        if (state == null) {
            throw EpisodeServiceImpl.missing();
        }
        checkVersion(changes, state.version);
        if (changes.containsKey("stage")) {
            throw EpisodeServiceImpl.invalid();
        }
        List<Stage> old = stages(team, id), next = old;
        Long targetPosition = changes.containsKey("currentStagePosition") ? number(changes.get("currentStagePosition")) : null;
        if (targetPosition != null && (!changes.containsKey("stages") || changes.containsKey("currentStageId"))) {
            throw EpisodeServiceImpl.invalid();
        }
        Long requested = requestedStageId(changes, state.currentStageId);
        // AI작성: 현재 단계 이동을 저장한 뒤 제거 대상 단계를 삭제한다.
        List<Stage> removed = new ArrayList<>();
        if (changes.containsKey("stages")) {
            next = parse(changes.get("stages"), old);
            if (targetPosition != null && targetPosition >= next.size()) {
                throw EpisodeServiceImpl.invalid();
            }
            if (targetPosition == null && findStage(next, requested) == null) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "STAGE-001", "현재 단계 삭제 시 남는 기존 단계 ID를 지정해 주세요.");
            }
            saveStages(table(team), EPISODE_ID_COLUMN, id, next);
            removed = findRemovedStages(old, next);
        }
        Long target = targetPosition != null ? next.get(targetPosition.intValue()).stageId : requested;
        Stage current = findStage(next, target);
        if (current == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "STAGE-001", "현재 단계 삭제 시 남는 단계 ID를 currentStageId로 지정해 주세요.");
        }
        mapper.move(parent(team), id, current.stageId, current.name);
        for (Stage s : removed) {
            mapper.delete(table(team), EPISODE_ID_COLUMN, id, s.stageId);
        }
    }

    /** AI작성: 이동 대상 검증과 현재 단계 선택에 공통으로 사용할 ID 일치 단계를 찾는다. */
    private Stage findStage(List<Stage> stages, Long stageId) {
        for (Stage stage : stages) {
            if (Objects.equals(stage.stageId, stageId)) {
                return stage;
            }
        }
        return null;
    }

    /** AI작성: 이동할 단계 ID가 요청에 없으면 기존 현재 단계 ID를 유지한다. */
    private Long requestedStageId(Map<String, Object> changes, Long currentStageId) {
        if (changes.containsKey("currentStageId")) {
            return number(changes.get("currentStageId"));
        }
        return currentStageId;
    }

    /** AI작성: 기존 ID를 유지해 목록을 교체하고 신규 생성 ID가 반영된 저장 목록을 반환한다. */
    private List<Stage> replace(String table, String column, long id, List<Stage> old, Object value) {
        List<Stage> next = parse(value, old);
        saveStages(table, column, id, next);
        for (Stage stage : findRemovedStages(old, next)) {
            mapper.delete(table, column, id, stage.stageId);
        }
        return next;
    }

    /** AI작성: 저장 후 목록에 남지 않는 기존 단계를 찾아 삭제 대상만 반환한다. */
    private List<Stage> findRemovedStages(List<Stage> old, List<Stage> next) {
        Set<Long> remainingIds = new HashSet<>();
        for (Stage stage : next) {
            remainingIds.add(stage.stageId);
        }

        List<Stage> removed = new ArrayList<>();
        for (Stage stage : old) {
            if (!remainingIds.contains(stage.stageId)) {
                removed.add(stage);
            }
        }
        return removed;
    }

    /** AI작성: 확정된 이름 순서대로 아직 ID가 없는 신규 단계 목록을 생성한다. */
    private List<Stage> newStages(List<String> names) {
        List<Stage> result = new ArrayList<>();
        for (int i = 0; i < names.size(); i++) {
            result.add(new Stage(null, names.get(i), i));
        }
        return result;
    }

    /** AI작성: 방 기본 단계와 회차 단계의 신규 저장 및 기존 ID 유지 갱신을 공통 처리한다. */
    private void saveStages(String table, String column, long id, List<Stage> stages) {
        for (Stage stage : stages) {
            if (stage.stageId == null) {
                mapper.insert(table, column, id, stage);
            } else {
                mapper.update(table, column, id, stage);
            }
        }
    }

    /** AI작성: 단계 1~8개, 이름 길이, ID 소유 범위와 중복 ID를 검증한다. */
    private List<Stage> parse(Object value, List<Stage> old) {
        if (!(value instanceof List<?> list) || list.isEmpty() || list.size() > MAX_STAGE_COUNT) {
            throw EpisodeServiceImpl.invalid();
        }
        // AI작성: 기존 단계 ID를 한 번 수집해 항목마다 전체 목록을 다시 순회하지 않는다.
        Set<Long> existingIds = new HashSet<>();
        for (Stage stage : old) {
            existingIds.add(stage.stageId);
        }

        List<Stage> result = new ArrayList<>();
        Set<Long> ids = new HashSet<>();
        for (Object item : list) {
            if (!(item instanceof Map<?, ?> m) || !(m.get("name") instanceof String name)) {
                throw EpisodeServiceImpl.invalid();
            }
            validateName(name);
            Long id = m.get("stageId") == null ? null : number(m.get("stageId"));
            if (id != null && (!ids.add(id) || !existingIds.contains(id))) {
                throw EpisodeServiceImpl.invalid();
            }
            result.add(new Stage(id, name.trim(), result.size()));
        }
        return result;
    }

    /** AI작성: 단계 목록이 1~8개인지 확인하고 각 단계명을 검증한다. */
    private void validateNames(List<String> names) {
        if (names.isEmpty() || names.size() > MAX_STAGE_COUNT) {
            throw EpisodeServiceImpl.invalid();
        }
        for (String name : names) {
            validateName(name);
        }
    }

    /** AI작성: 등록과 편집에 공통으로 사용하는 단계명의 공백 및 길이를 검증한다. */
    private void validateName(String name) {
        if (name == null || name.isBlank() || name.length() > MAX_STAGE_NAME_LENGTH) {
            throw EpisodeServiceImpl.invalid();
        }
    }

    /** AI작성: 버전·ID·배열 위치에는 음수가 아닌 JSON 정수만 허용한다. */
    private long number(Object value) {
        if (!(value instanceof Byte || value instanceof Short || value instanceof Integer || value instanceof Long)) {
            throw EpisodeServiceImpl.invalid();
        }
        long n = ((Number)value).longValue();
        if (n<0) {
            throw EpisodeServiceImpl.invalid();
        }
        return n;
    }

    /** AI작성: 오래된 편집 요청을 거절해 최신 변경이 덮어써지는 것을 방지한다. */
    private void checkVersion(Map<String, Object> changes, long actual) {
        if (number(changes.get("version")) != actual) {
            throw new ApiException(HttpStatus.CONFLICT, "STAGE-409", "다른 요청이 먼저 변경했습니다. 다시 조회해 주세요.");
        }
    }

    /** AI작성: 저장용 단계 객체를 API 응답 DTO로 변환한다. */
    private List<StageResponse> stageResponses(List<Stage> stages) {
        return stages.stream()
                .map(stage -> new StageResponse(stage.stageId, stage.name, stage.position))
                .toList();
    }

    /** AI작성: 새 회차가 복사할 작업방 기본 단계들을 조회한다. */
    private List<Stage> workspaceStages(long id) {
        return mapper.list(WORKSPACE_STAGE_TABLE, WORKSPACE_ID_COLUMN, id);
    }

    /** AI작성: 외부 입력 없이 개인·팀 단계 테이블을 선택한다. */
    private String table(boolean team) {
        return team ? TEAM_STAGE_TABLE : PERSONAL_STAGE_TABLE;
    }

    /** AI작성: 외부 입력 없이 잠글 개인·팀 회차 테이블을 선택한다. */
    private String parent(boolean team) {
        return team ? TEAM_EPISODE_TABLE : PERSONAL_EPISODE_TABLE;
    }
}
