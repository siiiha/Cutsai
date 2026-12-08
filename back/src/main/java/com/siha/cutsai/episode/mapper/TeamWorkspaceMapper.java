package com.siha.cutsai.episode.mapper;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

/** AI작성: 작업방과 구성원, 방별 회차에 접근하는 MyBatis 계약이다. */
@Mapper
public interface TeamWorkspaceMapper {
    /** AI작성: 잠근 작업방의 삭제 완료 누적 수를 원자적으로 증가시킨다. */
    int incrementDeletedCompletedCount(@Param("workspaceId") long workspaceId);

    /** AI작성: 남은 완료 회차와 삭제 완료 누적 수를 같은 SQL에서 집계한다. */
    long countCompletedEpisodes(@Param("workspaceId") long workspaceId);
    /** AI작성: 회원의 저장된 기본방 ID를 조회한다. */
    Long findDefaultWorkspaceId(@Param("memberId") long memberId);

    /** AI작성: 본인 기본방만 변경한다. */
    int setDefaultWorkspace(@Param("memberId") long memberId, @Param("workspaceId") Long workspaceId);

    /** AI작성: 지정한 방이 여전히 기본방일 때만 해제하여 다른 설정을 보존한다. */
    int clearDefaultWorkspace(@Param("memberId") long memberId, @Param("workspaceId") long workspaceId);
    /** AI작성: 회원이 참여한 작업방을 조회한다. */
    List<WorkspaceRow> findWorkspaces(@Param("memberId") long memberId);

    /** AI작성: 참여 회원에게만 작업방 정보를 반환한다. */
    Optional<WorkspaceRow> findWorkspace(@Param("workspaceId") long workspaceId,
                                         @Param("memberId") long memberId);

    /** AI작성: 초대 토큰으로 작업방을 찾고 재발급과 참여가 경합하지 않도록 잠근다. */
    Optional<WorkspaceRow> lockWorkspaceByInviteToken(@Param("token") String token);

    /** AI작성: 공개 초대 화면에 필요한 작업방을 조회한다. */
    Optional<WorkspaceRow> findWorkspaceByInviteToken(@Param("token") String token);

    /** AI작성: 작업방과 최초 초대 토큰을 저장한다. */
    int insertWorkspace(WorkspaceRow workspace);

    /** AI작성: 작업방에 회원을 추가하며 중복 참여는 서비스에서 처리한다. */
    int insertMember(@Param("workspaceId") long workspaceId, @Param("memberId") long memberId);

    /** AI작성: 참여한 회원에게만 팀원 목록을 반환한다. */
    List<MemberRow> findMembers(@Param("workspaceId") long workspaceId,
                                @Param("memberId") long memberId);

    /** AI작성: 생성자 요청에 한해 초대 토큰을 교체한다. */
    int rotateInviteToken(@Param("workspaceId") long workspaceId, @Param("ownerId") long ownerId,
                          @Param("token") String token);

    /** AI작성: 생성자 요청에 한해 다른 회원의 참여를 해제한다. */
    int removeMember(@Param("workspaceId") long workspaceId, @Param("ownerId") long ownerId,
                     @Param("targetMemberId") long targetMemberId);

    /** AI작성: 생성자 요청에 한해 작업방을 삭제한다. */
    int deleteWorkspace(@Param("workspaceId") long workspaceId, @Param("ownerId") long ownerId);

    /** AI작성: 참여 중인 방의 회차만 조회한다. */
    List<TeamEpisodeRow> findEpisodes(@Param("workspaceId") long workspaceId,
                                      @Param("memberId") long memberId);

    /** AI작성: 참여 중인 방에 속한 특정 회차만 조회한다. */
    Optional<TeamEpisodeRow> findEpisode(@Param("workspaceId") long workspaceId,
                                        @Param("memberId") long memberId, @Param("episodeId") long episodeId);

    /** AI작성: 참여 중인 방에 새 회차를 저장한다. */
    int insertEpisode(@Param("episode") TeamEpisodeRow episode, @Param("memberId") long memberId);

    /** AI작성: 참여 중인 방에 속한 회차의 정보를 변경한다. */
    int updateEpisode(@Param("episode") TeamEpisodeRow episode, @Param("memberId") long memberId);

    /** AI작성: 참여 중인 방에 속한 회차의 완료 상태를 변경한다. */
    int completeEpisode(@Param("workspaceId") long workspaceId, @Param("memberId") long memberId,
                        @Param("episodeId") long episodeId, @Param("completed") boolean completed);

    /** AI작성: 참여 중인 방에 속한 회차만 삭제한다. */
    int deleteEpisode(@Param("workspaceId") long workspaceId, @Param("memberId") long memberId,
                      @Param("episodeId") long episodeId);

    /** AI작성: 작업방 조회 결과와 새 작업방의 생성된 키를 담는다. */
    class WorkspaceRow {
        public long completedCount;
        public Long workspaceId;
        public Long ownerId;
        public String name;
        public String inviteToken;
    }

    /** AI작성: 팀원 식별자와 화면에 표시할 닉네임을 담는다. */
    class MemberRow {
        public Long memberId;
        public String nickname;
    }

    /** AI작성: 팀 회차 조회 결과와 생성된 키를 담는다. */
    class TeamEpisodeRow {
        public Long episodeId;
        public Long workspaceId;
        public String episodeLabel;
        public String stage;
        public LocalDate dueDate;
        public boolean completed;
        public Long currentStageId;
        public long version;
        public java.util.List<com.siha.cutsai.episode.mapper.StageMapper.Stage> stages;
    }
}
