package com.siha.cutsai.episode.service;

import com.siha.cutsai.episode.mapper.TeamWorkspaceMapper.WorkspaceRow;

/** AI작성: 작업방 및 단계 관리에서 공통으로 사용하는 권한 검사 계약이다. */
public interface WorkspaceAccessService {
    /** AI작성: 참여자에게만 방 정보를 반환하고 비참여자와 없는 방은 404로 처리한다. */
    WorkspaceRow requireMember(long memberId, long workspaceId);

    /** AI작성: 참여 여부를 확인한 뒤 생성자만 방 정보를 반환받을 수 있게 한다. */
    WorkspaceRow requireOwner(long memberId, long workspaceId);
}
