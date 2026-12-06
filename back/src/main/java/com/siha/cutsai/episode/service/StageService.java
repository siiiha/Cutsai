package com.siha.cutsai.episode.service;

import com.siha.cutsai.episode.mapper.StageMapper.Stage;
import java.util.List;
import java.util.Map;

/** AI작성: 개인·팀 회차의 공통 단계 관리 계약이다. */
public interface StageService {

    /** AI작성: 개인 기본값 또는 방 기본값을 회차별로 복사한다. */
    void initialize(boolean team, long episodeId, Long workspaceId, List<String> names, String currentName);

    /** AI작성: 현재 ID 이동과 단계 목록 변경을 원자적으로 처리한다. */
    void edit(boolean team, long episodeId, Map<String, Object> changes);

    /** AI작성: 방 생성 시 기본 5단계를 저장한다. */
    void initializeWorkspace(long workspaceId);

    /** AI작성: 참여자에게 방 기본 단계 및 버전을 반환한다. */
    StageList workspace(long memberId, long workspaceId);

    /** AI작성: 생성자만 방 기본 단계 목록을 수정한다. */
    StageList editWorkspace(long memberId, long workspaceId, Map<String, Object> changes);

    /** AI작성: 회차 응답에 포함할 실제 단계 목록을 조회한다. */
    List<Stage> stages(boolean team, long episodeId);

    /** AI작성: 방 기본 단계와 충돌 검사용 버전을 전달한다. */
    record StageList(long version, List<Stage> stages) {
    }
}
