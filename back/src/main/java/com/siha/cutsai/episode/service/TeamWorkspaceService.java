package com.siha.cutsai.episode.service;

import com.siha.cutsai.episode.service.EpisodeService.EpisodeResponse;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

/** AI작성: 작업방과 초대, 팀 회차의 처리 계약이다. */
public interface TeamWorkspaceService {
    /** AI작성: 로그인 회원이 참여한 작업방을 조회한다. */
    List<WorkspaceResponse> listWorkspaces(long memberId);

    /** AI작성: 작업방을 생성하고 생성자를 자동으로 참여시킨다. */
    WorkspaceResponse createWorkspace(long memberId, String name);

    /** AI작성: 초대 화면에 표시할 유효한 작업방 이름을 조회한다. */
    InvitationPreview previewInvitation(String token, Long memberId);

    /** AI작성: 현재 유효한 초대 토큰으로 작업방에 참여한다. */
    WorkspaceResponse joinWorkspace(long memberId, String token);

    /** AI작성: 참여 중인 작업방의 팀원 목록을 조회한다. */
    List<MemberResponse> listMembers(long memberId, long workspaceId);

    /** AI작성: 참여 중인 작업방의 현재 초대 토큰을 조회한다. */
    InvitationResponse getInvitation(long memberId, long workspaceId);

    /** AI작성: 생성자가 초대 토큰을 재발급한다. */
    InvitationResponse rotateInvitation(long memberId, long workspaceId);

    /** AI작성: 생성자가 팀원을 내보내고 초대 토큰을 같은 트랜잭션에서 재발급한다. */
    InvitationResponse removeMemberAndRotateInvitation(long memberId, long workspaceId, long targetMemberId);

    /** AI작성: 생성자가 작업방을 삭제한다. */
    void deleteWorkspace(long memberId, long workspaceId);

    /** AI작성: 참여 중인 작업방의 회차 목록을 조회한다. */
    List<EpisodeResponse> listEpisodes(long memberId, long workspaceId);

    /** AI작성: 참여 중인 작업방에 회차를 등록한다. */
    EpisodeResponse createEpisode(long memberId, long workspaceId, String label, String stage, LocalDate dueDate);

    /** AI작성: 요청 목록 또는 방 기본 단계를 복사한다. */
    EpisodeResponse createEpisode(long memberId,long workspaceId,String label,String stage,LocalDate dueDate,List<String> stages);
    /** AI작성: 선택한 작업방에 속한 회차의 전달된 필드만 변경한다. */
    EpisodeResponse updateEpisode(long memberId, long workspaceId, long episodeId, Map<String, Object> changes);

    /** AI작성: 선택한 작업방에 속한 회차의 완료 여부를 변경한다. */
    EpisodeResponse completeEpisode(long memberId, long workspaceId, long episodeId, boolean completed);

    /** AI작성: 선택한 작업방에 속한 회차를 삭제한다. */
    void deleteEpisode(long memberId, long workspaceId, long episodeId);

    /** AI작성: 로그인 회원 기준 생성자 여부를 포함한 작업방 응답이다. */
    record WorkspaceResponse(long workspaceId, String name, boolean isOwner) {}

    /** AI작성: 공개 초대 화면에 이름과 참여 회원에게만 작업방 식별자를 노출한다. */
    record InvitationPreview(String name, Long workspaceId) {}

    /** AI작성: 초대 링크를 만들 때 사용할 현재 초대 토큰이다. */
    record InvitationResponse(String token) {}

    /** AI작성: 팀원 목록에 필요한 식별자와 닉네임이다. */
    record MemberResponse(long memberId, String nickname, boolean isOwner) {}
}
