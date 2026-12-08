package com.siha.cutsai.episode;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.siha.cutsai.common.exception.ApiException;
import com.siha.cutsai.episode.mapper.TeamWorkspaceMapper;
import com.siha.cutsai.episode.mapper.TeamWorkspaceMapper.TeamEpisodeRow;
import com.siha.cutsai.episode.mapper.TeamWorkspaceMapper.WorkspaceRow;
import com.siha.cutsai.episode.dto.InvitationResponse;
import com.siha.cutsai.episode.dto.WorkspaceResponse;
import com.siha.cutsai.episode.service.TeamWorkspaceServiceImpl;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.mockito.InOrder;
import org.springframework.http.HttpStatus;

/** AI작성: 작업방 참여와 권한, 회차 소속 검증을 확인한다. */
class TeamWorkspaceServiceImplTest {
    /** AI작성: 완료 회차는 방·회차 잠금 후 누적 증가와 삭제 순서로 처리한다. */
    @Test
    void completedDeletionAccumulatesUnderLocks() {
        when(mapper.findWorkspace(WORKSPACE_ID, MEMBER_ID)).thenReturn(Optional.of(workspace()));
        TeamEpisodeRow row = new TeamEpisodeRow();
        row.completed = true;
        long episodeId = 12L;
        when(mapper.findEpisode(WORKSPACE_ID, MEMBER_ID, episodeId)).thenReturn(Optional.of(row));
        when(mapper.incrementDeletedCompletedCount(WORKSPACE_ID)).thenReturn(1);
        when(mapper.deleteEpisode(WORKSPACE_ID, MEMBER_ID, episodeId)).thenReturn(1);
        service.deleteEpisode(MEMBER_ID, WORKSPACE_ID, episodeId);
        InOrder order = inOrder(mapper);
        order.verify(mapper).findWorkspace(WORKSPACE_ID, MEMBER_ID);
        order.verify(mapper).findEpisode(WORKSPACE_ID, MEMBER_ID, episodeId);
        order.verify(mapper).incrementDeletedCompletedCount(WORKSPACE_ID);
        order.verify(mapper).deleteEpisode(WORKSPACE_ID, MEMBER_ID, episodeId);
    }

    /** AI작성: 미완료 또는 완료 취소 상태의 회차 삭제는 누적하지 않는다. */
    @Test
    void incompleteDeletionDoesNotAccumulate() {
        when(mapper.findWorkspace(WORKSPACE_ID, MEMBER_ID)).thenReturn(Optional.of(workspace()));
        long episodeId = 12L;
        when(mapper.findEpisode(WORKSPACE_ID, MEMBER_ID, episodeId))
                .thenReturn(Optional.of(new TeamWorkspaceMapper.TeamEpisodeRow()));
        when(mapper.deleteEpisode(WORKSPACE_ID, MEMBER_ID, episodeId)).thenReturn(1);
        service.deleteEpisode(MEMBER_ID, WORKSPACE_ID, episodeId);
        verify(mapper, never()).incrementDeletedCompletedCount(WORKSPACE_ID);
    }

    /** AI작성: 이미 삭제한 회차는 재삭제 시 누적 수를 증가시키지 않는다. */
    @Test
    void missingDeletionDoesNotAccumulate() {
        when(mapper.findWorkspace(WORKSPACE_ID, MEMBER_ID)).thenReturn(Optional.of(workspace()));
        assertThrows(ApiException.class, () -> service.deleteEpisode(MEMBER_ID, WORKSPACE_ID, 12L));
        verify(mapper, never()).incrementDeletedCompletedCount(WORKSPACE_ID);
    }
    /** AI작성: 다른 회원의 설정을 변경하지 않고 본인 참여 방만 저장한다. */
    @Test
    void setsOwnDefaultWorkspaceAfterMembershipCheck() {
        when(mapper.findWorkspace(WORKSPACE_ID, MEMBER_ID)).thenReturn(Optional.of(workspace()));
        assertEquals(WORKSPACE_ID, service.setDefaultWorkspace(MEMBER_ID, WORKSPACE_ID).workspaceId());
        InOrder order = inOrder(mapper);
        order.verify(mapper).findWorkspace(WORKSPACE_ID, MEMBER_ID);
        order.verify(mapper).setDefaultWorkspace(MEMBER_ID, WORKSPACE_ID);
        verify(mapper, never()).setDefaultWorkspace(OWNER_ID, WORKSPACE_ID);
    }

    /** AI작성: 비참여 방은 기존 권한 오류로 거절하고 저장하지 않는다. */
    @Test
    void rejectsUnjoinedDefaultWorkspace() {
        ApiException error = assertThrows(ApiException.class,
                () -> service.setDefaultWorkspace(MEMBER_ID, WORKSPACE_ID));
        assertEquals(HttpStatus.NOT_FOUND, error.getStatus());
        verify(mapper, never()).setDefaultWorkspace(MEMBER_ID, WORKSPACE_ID);
    }

    /** AI작성: 미설정과 명시적 해제를 null로 구분해 제공한다. */
    @Test
    void returnsUnsetAndAllowsClear() {
        org.junit.jupiter.api.Assertions.assertNull(service.getDefaultWorkspace(MEMBER_ID).workspaceId());
        org.junit.jupiter.api.Assertions.assertNull(service.setDefaultWorkspace(MEMBER_ID, null).workspaceId());
        verify(mapper).setDefaultWorkspace(MEMBER_ID, null);
    }

    /** AI작성: 무효한 기존 기본방만 조건부 해제한다. */
    @Test
    void clearsLostMembershipOnRead() {
        when(mapper.findDefaultWorkspaceId(MEMBER_ID)).thenReturn(WORKSPACE_ID);
        org.junit.jupiter.api.Assertions.assertNull(service.getDefaultWorkspace(MEMBER_ID).workspaceId());
        verify(mapper).clearDefaultWorkspace(MEMBER_ID, WORKSPACE_ID);
    }
    private static final long WORKSPACE_ID = 10L;
    private static final long OWNER_ID = 1L;
    private static final long MEMBER_ID = 2L;
    private static final String TOKEN = "a".repeat(64);

    private final TeamWorkspaceMapper mapper = mock(TeamWorkspaceMapper.class);
    private final TeamWorkspaceServiceImpl service = new TeamWorkspaceServiceImpl(mapper, mock(com.siha.cutsai.episode.service.StageService.class), new com.siha.cutsai.episode.service.WorkspaceAccessServiceImpl(mapper));

    /** AI작성: 작업방 이름은 10자까지 허용하고 11자는 저장 전에 거절한다. */
    @Test
    void workspaceNameLengthBoundary() {
        org.mockito.Mockito.doAnswer(invocation -> {
            WorkspaceRow row = invocation.getArgument(0);
            row.workspaceId = WORKSPACE_ID;
            return 1;
        }).when(mapper).insertWorkspace(org.mockito.ArgumentMatchers.any(WorkspaceRow.class));
        assertEquals("가나다라마바사아자차", service.createWorkspace(OWNER_ID, "가나다라마바사아자차").name());
        assertThrows(ApiException.class, () -> service.createWorkspace(OWNER_ID, "가나다라마바사아자차카"));
        verify(mapper, org.mockito.Mockito.times(1)).insertWorkspace(org.mockito.ArgumentMatchers.any(WorkspaceRow.class));
    }
    /** AI작성: 기존 참여자는 유효한 링크를 다시 열어도 중복 등록하지 않는다. */
    @Test
    void existingMemberJoinsWithoutDuplicate() {
        WorkspaceRow workspace = workspace();
        when(mapper.lockWorkspaceByInviteToken(TOKEN)).thenReturn(Optional.of(workspace));
        when(mapper.findWorkspace(WORKSPACE_ID, MEMBER_ID)).thenReturn(Optional.of(workspace));

        WorkspaceResponse result = service.joinWorkspace(MEMBER_ID, TOKEN);

        assertEquals(WORKSPACE_ID, result.workspaceId());
        assertFalse(result.isOwner());
        verify(mapper, never()).insertMember(WORKSPACE_ID, MEMBER_ID);
    }

    /** AI작성: 유효한 링크로 처음 참여하면 회원을 한 번 등록한다. */
    @Test
    void newMemberJoinsValidInvitation() {
        when(mapper.lockWorkspaceByInviteToken(TOKEN)).thenReturn(Optional.of(workspace()));
        when(mapper.findWorkspace(WORKSPACE_ID, MEMBER_ID)).thenReturn(Optional.empty());

        assertEquals(WORKSPACE_ID, service.joinWorkspace(MEMBER_ID, TOKEN).workspaceId());
        verify(mapper).insertMember(WORKSPACE_ID, MEMBER_ID);
    }

    /** AI작성: 유효하지 않은 초대는 참여 시점에 거절한다. */
    @Test
    void expiredInvitationCannotJoin() {
        when(mapper.lockWorkspaceByInviteToken(TOKEN)).thenReturn(Optional.empty());

        ApiException error = assertThrows(ApiException.class, () -> service.joinWorkspace(MEMBER_ID, TOKEN));

        assertEquals(HttpStatus.NOT_FOUND, error.getStatus());
        assertEquals("INVITATION-001", error.getCode());
        verify(mapper, never()).insertMember(WORKSPACE_ID, MEMBER_ID);
    }

    /** AI작성: 일반 팀원은 재발급, 내보내기, 방 삭제를 요청할 수 없다. */
    @Test
    void memberCannotUseOwnerActions() {
        when(mapper.findWorkspace(WORKSPACE_ID, MEMBER_ID)).thenReturn(Optional.of(workspace()));

        assertEquals(HttpStatus.FORBIDDEN,
                assertThrows(ApiException.class, () -> service.rotateInvitation(MEMBER_ID, WORKSPACE_ID)).getStatus());
        assertEquals(HttpStatus.FORBIDDEN,
                assertThrows(ApiException.class, () -> service.removeMemberAndRotateInvitation(MEMBER_ID, WORKSPACE_ID, OWNER_ID)).getStatus());
        assertEquals(HttpStatus.FORBIDDEN,
                assertThrows(ApiException.class, () -> service.deleteWorkspace(MEMBER_ID, WORKSPACE_ID)).getStatus());
        verify(mapper, never()).rotateInviteToken(org.mockito.ArgumentMatchers.anyLong(),
                org.mockito.ArgumentMatchers.anyLong(), anyString());
        verify(mapper, never()).deleteWorkspace(WORKSPACE_ID, MEMBER_ID);
    }

    /** AI작성: 일반 팀원은 초대 토큰을 조회할 수 없지만 참여 여부는 확인한다. */
    @Test
    void memberCanCheckMembershipButCannotReadInvitationToken() {
        WorkspaceRow room = workspace();
        when(mapper.findWorkspace(WORKSPACE_ID, MEMBER_ID)).thenReturn(Optional.of(room));
        when(mapper.findWorkspaceByInviteToken(TOKEN)).thenReturn(Optional.of(room));
        assertEquals(HttpStatus.FORBIDDEN,
                assertThrows(ApiException.class, () -> service.getInvitation(MEMBER_ID, WORKSPACE_ID)).getStatus());
        assertEquals(Long.valueOf(WORKSPACE_ID), service.previewInvitation(TOKEN, MEMBER_ID).workspaceId());
        assertEquals(null, service.previewInvitation(TOKEN, null).workspaceId());
    }
    /** AI작성: 비참여자는 초대 토큰을 조회할 수 없다. */
    @Test
    void nonMemberCannotReadInvitation() {
        when(mapper.findWorkspace(WORKSPACE_ID, MEMBER_ID)).thenReturn(Optional.empty());

        assertEquals(HttpStatus.NOT_FOUND,
                assertThrows(ApiException.class, () -> service.getInvitation(MEMBER_ID, WORKSPACE_ID)).getStatus());
    }

    /** AI작성: 다른 작업방의 회차를 선택한 방에서 수정하지 못한다. */
    @Test
    void rejectsEpisodeOutsideSelectedWorkspace() {
        long episodeId = 12L;
        when(mapper.findEpisode(WORKSPACE_ID, MEMBER_ID, episodeId)).thenReturn(Optional.empty());

        assertEquals(HttpStatus.NOT_FOUND,
                assertThrows(ApiException.class,
                        () -> service.updateEpisode(MEMBER_ID, WORKSPACE_ID, episodeId, Map.of("stage", "선화"))).getStatus());
        verify(mapper, never()).updateEpisode(org.mockito.ArgumentMatchers.any(), org.mockito.ArgumentMatchers.anyLong());
    }

    /** AI작성: 내보내기는 새 토큰으로 먼저 방을 잠근 후 대상 회원을 삭제한다. */
    @Test
    void ownerRotatesInvitationBeforeRemovingMember() {
        when(mapper.findWorkspace(WORKSPACE_ID, OWNER_ID)).thenReturn(Optional.of(workspace()));
        when(mapper.rotateInviteToken(org.mockito.ArgumentMatchers.eq(WORKSPACE_ID),
                org.mockito.ArgumentMatchers.eq(OWNER_ID), anyString())).thenReturn(1);
        when(mapper.removeMember(WORKSPACE_ID, OWNER_ID, MEMBER_ID)).thenReturn(1);

        InvitationResponse invitation = service.removeMemberAndRotateInvitation(OWNER_ID, WORKSPACE_ID, MEMBER_ID);

        assertTrue(invitation.token().matches("[0-9a-f]{64}"));
        InOrder order = inOrder(mapper);
        order.verify(mapper).rotateInviteToken(WORKSPACE_ID, OWNER_ID, invitation.token());
        order.verify(mapper).removeMember(WORKSPACE_ID, OWNER_ID, MEMBER_ID);
    }

    /** AI작성: 테스트용 작업방 데이터를 생성한다. */
    private WorkspaceRow workspace() {
        WorkspaceRow row = new WorkspaceRow();
        row.workspaceId = WORKSPACE_ID;
        row.ownerId = OWNER_ID;
        row.name = "작업방";
        row.inviteToken = TOKEN;
        return row;
    }
}
