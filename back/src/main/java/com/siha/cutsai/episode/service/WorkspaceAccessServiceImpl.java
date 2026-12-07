package com.siha.cutsai.episode.service;

import com.siha.cutsai.common.exception.ApiException;
import com.siha.cutsai.episode.mapper.TeamWorkspaceMapper;
import com.siha.cutsai.episode.mapper.TeamWorkspaceMapper.WorkspaceRow;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

/** AI작성: 기존 MyBatis 참여자 조회를 재사용해 방 권한 규칙을 한곳에서 적용한다. */
@Service
public class WorkspaceAccessServiceImpl implements WorkspaceAccessService {
    private final TeamWorkspaceMapper mapper;

    /** AI작성: 호출한 Service의 트랜잭션에서 사용하는 작업방 Mapper를 주입한다. */
    public WorkspaceAccessServiceImpl(TeamWorkspaceMapper mapper) {
        this.mapper = mapper;
    }

    /** AI작성: 비참여자는 방 존재 여부를 구분하지 못하도록 같은 404를 반환한다. */
    @Override
    public WorkspaceRow requireMember(long memberId, long workspaceId) {
        return mapper.findWorkspace(workspaceId, memberId)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND, "RESOURCE-001", "작업방을 찾을 수 없습니다."));
    }

    /** AI작성: 참여한 일반 팀원은 생성자 전용 작업을 실행할 수 없다. */
    @Override
    public WorkspaceRow requireOwner(long memberId, long workspaceId) {
        WorkspaceRow workspace = requireMember(memberId, workspaceId);
        if (workspace.ownerId.longValue() != memberId) {
            throw new ApiException(HttpStatus.FORBIDDEN, "AUTH-403", "작업방 생성자만 사용할 수 있습니다.");
        }
        return workspace;
    }
}
