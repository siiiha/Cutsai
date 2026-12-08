package com.siha.cutsai.episode.service;

import com.siha.cutsai.episode.dto.StageList;
import com.siha.cutsai.episode.mapper.StageMapper.Stage;
import java.util.List;
import java.util.Map;

/** AI작성: 개인·팀 회차의 공통 단계 관리 계약이다. */
public interface StageService {

    /** AI작성: 단계명은 등록과 편집 모두 최대 8자로 제한한다. */
    int MAX_STAGE_NAME_LENGTH = 8;

    /** AI작성: 개인 기본값 또는 방 기본값을 회차별로 복사한다. */
    void initialize(boolean team, long episodeId, Long workspaceId, List<String> names, String currentName);

    /** AI작성: 등록 전에 사용할 단계 목록과 최초 현재 단계 위치를 확정한다. */
    StagePlan prepare(boolean team, Long workspaceId, List<String> names, String currentName);

    /** AI작성: 확정된 목록을 회차별 ID로 복사하고 현재 단계를 연결한다. */
    void initialize(boolean team, long episodeId, StagePlan plan);

    /** AI작성: 등록과 단계 저장이 공유하는 검증 완료 목록과 현재 위치다. */
    record StagePlan(List<String> names, int currentPosition) {
        /** AI작성: 결정된 단계 목록이 외부 변경으로 달라지지 않게 복사한다. */
        public StagePlan {
            names = List.copyOf(names);
        }

        /** AI작성: 회차 최초 저장에 사용할 실제 현재 단계명을 반환한다. */
        public String currentName() {
            return names.get(currentPosition);
        }
    }

    /** AI작성: 현재 ID 이동과 단계 목록 변경을 원자적으로 처리한다. */
    void edit(boolean team, long episodeId, Map<String, Object> changes);

    /** AI작성: 방 생성 화면에서 서버 기본 단계명을 조회한다. */
    List<String> defaultWorkspaceStages();

    /** AI작성: 요청 단계 또는 기본값을 새 방에 저장한다. */
    void initializeWorkspace(long workspaceId, List<String> names);

    /** AI작성: 방 생성 시 기본 5단계를 저장한다. */
    void initializeWorkspace(long workspaceId);

    /** AI작성: 참여자에게 방 기본 단계 및 버전을 반환한다. */
    StageList workspace(long memberId, long workspaceId);

    /** AI작성: 생성자만 방 기본 단계 목록을 수정한다. */
    StageList editWorkspace(long memberId, long workspaceId, Map<String, Object> changes);

    /** AI작성: 권한 확인된 목록의 단계를 회차별로 묶어 반환한다. */
    Map<Long, List<Stage>> stagesForEpisodes(boolean team, List<Long> ids);

    /** AI작성: 회차 응답에 포함할 실제 단계 목록을 조회한다. */
    List<Stage> stages(boolean team, long episodeId);


}
