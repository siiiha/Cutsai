package com.siha.cutsai.episode.service;

import com.siha.cutsai.episode.dto.DefaultWorkspaceResponse;
import com.siha.cutsai.episode.dto.DashboardResponse;
import com.siha.cutsai.episode.dto.WorkspaceResponse;
import com.siha.cutsai.episode.dto.InvitationPreview;
import com.siha.cutsai.episode.dto.InvitationResponse;
import com.siha.cutsai.episode.dto.MemberResponse;
import com.siha.cutsai.common.exception.ApiException;
import com.siha.cutsai.episode.mapper.EpisodeMapper.EpisodeRow;
import com.siha.cutsai.episode.mapper.TeamWorkspaceMapper;
import com.siha.cutsai.episode.mapper.TeamWorkspaceMapper.TeamEpisodeRow;
import com.siha.cutsai.episode.mapper.TeamWorkspaceMapper.WorkspaceRow;
import com.siha.cutsai.episode.mapper.StageMapper.Stage;
import com.siha.cutsai.episode.dto.EpisodeResponse;
import java.security.SecureRandom;
import java.time.LocalDate;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** AI작성: 작업방 참여 권한과 초대 토큰, 팀 회차를 관리한다. */
@Service
public class TeamWorkspaceServiceImpl implements TeamWorkspaceService {
    private static final int TOKEN_BYTES = 32;
    private static final int MAX_NAME_LENGTH = 10;
    private static final SecureRandom RANDOM = new SecureRandom();
    private final TeamWorkspaceMapper mapper;
    private final StageService stages;
    // AI작성: 참여자·생성자 권한 검사는 중간 전달 메소드 없이 공통 서비스를 직접 호출한다.
    private final WorkspaceAccessService access;

    /** AI작성: 작업방 데이터 접근을 연결한다. */
    public TeamWorkspaceServiceImpl(TeamWorkspaceMapper mapper, StageService stages, WorkspaceAccessService access) {
        this.mapper = mapper;
        this.stages = stages;
        this.access = access;
    }

    /** AI작성: 방 잠금 안에서 기존 요약 계산과 공통 SQL 집계를 재사용한다. */
    @Override
    @Transactional
    public DashboardResponse dashboard(long memberId, long workspaceId) {
        DashboardResponse summary = EpisodeService.summarize(listEpisodes(memberId, workspaceId));
        return new DashboardResponse(
                summary.totalCount(), summary.inProgressCount(), mapper.countCompletedEpisodes(workspaceId),
                summary.upcomingEpisodes());
    }
    /** AI작성: 권한 없는 기본방은 조건부 해제하며 다른 기기의 새 설정은 보존한다. */
    @Override
    @Transactional
    public DefaultWorkspaceResponse getDefaultWorkspace(long memberId) {
        Long workspaceId = mapper.findDefaultWorkspaceId(memberId);
        if (workspaceId != null && mapper.findWorkspace(workspaceId, memberId).isEmpty()) {
            mapper.clearDefaultWorkspace(memberId, workspaceId);
            workspaceId = null;
        }
        return new DefaultWorkspaceResponse(workspaceId);
    }

    /** AI작성: 기존 참여 권한 검사와 방 잠금을 재사용해 내보내기·삭제와 직렬화한다. */
    @Override
    @Transactional
    public DefaultWorkspaceResponse setDefaultWorkspace(long memberId, Long workspaceId) {
        if (workspaceId != null) {
            if (workspaceId <= 0) {
                throw EpisodeServiceImpl.invalid();
            }
            access.requireMember(memberId, workspaceId);
        }
        mapper.setDefaultWorkspace(memberId, workspaceId);
        return new DefaultWorkspaceResponse(workspaceId);
    }
    /** AI작성: 로그인 회원의 작업방과 방별 생성자 여부를 반환한다. */
    @Override
    public List<WorkspaceResponse> listWorkspaces(long memberId) {
        return mapper.findWorkspaces(memberId).stream().map(row -> workspaceResponse(row, memberId)).toList();
    }

    /** AI작성: 작업방 생성과 생성자의 자동 참여를 함께 저장한다. */
    @Override
    @Transactional
    public WorkspaceResponse createWorkspace(long memberId, String name) {
        return createWorkspace(memberId, name, null);
    }

    /** AI작성: 방과 사용자가 선택한 기본 단계를 원자적으로 생성한다. */
    @Override
    @Transactional
    public WorkspaceResponse createWorkspace(long memberId, String name, List<String> names) {
        if (name == null || name.isBlank() || name.trim().length() > MAX_NAME_LENGTH) {
            throw EpisodeServiceImpl.invalid();
        }
        WorkspaceRow row = new WorkspaceRow();
        row.ownerId = memberId;
        row.name = name.trim();
        row.inviteToken = newToken();
        mapper.insertWorkspace(row);
        mapper.insertMember(row.workspaceId, memberId);
        stages.initializeWorkspace(row.workspaceId, names);
        return workspaceResponse(row, memberId);
    }

    /** AI작성: 유효한 초대의 방 이름만 공개한다. */
    @Override
    public InvitationPreview previewInvitation(String token, Long memberId) {
        WorkspaceRow workspace = mapper.findWorkspaceByInviteToken(validToken(token))
        .orElseThrow(TeamWorkspaceServiceImpl::invalidInvitation);
        // AI작성: 참여자만 자신이 속한 방 식별자를 확인할 수 있다.
        Long joinedWorkspaceId = memberId != null && mapper.findWorkspace(workspace.workspaceId, memberId).isPresent()
        ? workspace.workspaceId : null;
        return new InvitationPreview(workspace.name, joinedWorkspaceId);
    }

    /** AI작성: 방 행을 잠가 초대 재발급과 참여가 동시에 일어나지 않도록 한다. */
    @Override
    @Transactional
    public WorkspaceResponse joinWorkspace(long memberId, String token) {
        WorkspaceRow row = mapper.lockWorkspaceByInviteToken(validToken(token))
        .orElseThrow(TeamWorkspaceServiceImpl::invalidInvitation);
        if (mapper.findWorkspace(row.workspaceId, memberId).isEmpty()) {
            mapper.insertMember(row.workspaceId, memberId);
        }
        return workspaceResponse(row, memberId);
    }

    /** AI작성: 참여 회원만 같은 방의 팀원 목록을 조회한다. */
    @Override
    public List<MemberResponse> listMembers(long memberId, long workspaceId) {
        WorkspaceRow workspace = access.requireMember(memberId, workspaceId);
        return mapper.findMembers(workspaceId, memberId).stream()
        .map(row -> new MemberResponse(row.memberId, row.nickname, row.memberId.equals(workspace.ownerId)))
        .toList();
    }

    /** AI작성: 방 생성자에게만 현재 초대 토큰을 반환한다. */
    @Override
    public InvitationResponse getInvitation(long memberId, long workspaceId) {
        WorkspaceRow workspace = access.requireOwner(memberId, workspaceId);
        return new InvitationResponse(workspace.inviteToken);
    }

    /** AI작성: 생성자의 초대 재발급을 작업방 행 변경으로 직렬화한다. */
    @Override
    @Transactional
    public InvitationResponse rotateInvitation(long memberId, long workspaceId) {
        access.requireOwner(memberId, workspaceId);
        return rotate(memberId, workspaceId);
    }

    /** AI작성: 초대 토큰 교체와 팀원 참여 해제를 한 트랜잭션에서 수행한다. */
    @Override
    @Transactional
    public InvitationResponse removeMemberAndRotateInvitation(long memberId, long workspaceId, long targetMemberId) {
        access.requireOwner(memberId, workspaceId);
        if (memberId == targetMemberId) {
            throw EpisodeServiceImpl.invalid();
        }
        // AI작성: 먼저 방을 잠가 기존 링크로 참여하는 요청이 내보내기와 엇갈리지 않게 한다.
        InvitationResponse invitation = rotate(memberId, workspaceId);
        if (mapper.removeMember(workspaceId, memberId, targetMemberId) == 0) {
            throw new ApiException(HttpStatus.NOT_FOUND, "RESOURCE-001", "팀원을 찾을 수 없습니다.");
        }
        // AI작성: 참여 해제와 기본방 해제를 같은 트랜잭션으로 처리한다.
        mapper.clearDefaultWorkspace(targetMemberId, workspaceId);
        return invitation;
    }

    /** AI작성: 생성자만 작업방을 삭제할 수 있다. */
    @Override
    @Transactional
    public void deleteWorkspace(long memberId, long workspaceId) {
        access.requireOwner(memberId, workspaceId);
        if (mapper.deleteWorkspace(workspaceId, memberId) == 0) {
            throw missingWorkspace();
        }
    }

    /** AI작성: 참여 중인 작업방의 회차 목록을 반환한다. */
    @Override
    @Transactional
    public List<EpisodeResponse> listEpisodes(long memberId, long workspaceId) {
        access.requireMember(memberId, workspaceId);
        List<TeamEpisodeRow> rows = mapper.findEpisodes(workspaceId, memberId);
        // AI작성: 방 참여 확인 후 조회한 회차들에 한해서만 단계를 일괄 조회한다.
        Map<Long, List<Stage>> grouped = stages.stagesForEpisodes(true, rows.stream().map(row -> row.episodeId).toList());
        return rows.stream().map(row -> episodeResponse(row, grouped.getOrDefault(row.episodeId, List.of()))).toList();
    }

    /** AI작성: 기존 개인 회차의 입력 검증을 적용해 팀 회차를 등록한다. */
    @Override
    @Transactional
    public EpisodeResponse createEpisode(long memberId, long workspaceId, String label, String stage, LocalDate dueDate) {
        return createEpisode(memberId, workspaceId, label, stage, dueDate, null);
    }

    /** AI작성: 요청 목록 또는 방 기본 단계 복사본을 저장한다. */
    @Transactional
    public EpisodeResponse createEpisode(long memberId, long workspaceId, String label, String stage, LocalDate dueDate, List<String> names) {
        access.requireMember(memberId, workspaceId);
        StageService.StagePlan plan = stages.prepare(true, workspaceId, names, stage);
        TeamEpisodeRow row = new TeamEpisodeRow();
        row.workspaceId = workspaceId;
        row.episodeLabel = EpisodeServiceImpl.validLabel(label);
        row.stage = plan.currentName();
        row.dueDate = dueDate;
        try {
            if (mapper.insertEpisode(row, memberId) == 0) {
                throw missingWorkspace();
            }
        } catch (DuplicateKeyException exception) {
            throw EpisodeServiceImpl.duplicate();
        }
        stages.initialize(true, row.episodeId, plan);
        return episodeResponse(requireEpisode(memberId, workspaceId, row.episodeId));
    }

    /** AI작성: 방에 속한 회차의 전달된 필드만 검증하고 수정한다. */
    @Override
    @Transactional
    public EpisodeResponse updateEpisode(long memberId, long workspaceId, long episodeId, Map<String, Object> changes) {
        TeamEpisodeRow row = requireEpisode(memberId, workspaceId, episodeId);
        stages.edit(true, episodeId, changes);
        row = requireEpisode(memberId, workspaceId, episodeId);
        if (changes.containsKey("episodeLabel")) {
            row.episodeLabel = EpisodeServiceImpl.validLabel(EpisodeServiceImpl.asString(changes.get("episodeLabel")));
        }
        if (changes.containsKey("dueDate")) {
            // AI작성: 개인 회차와 동일한 마감일 검증을 재사용한다.
            row.dueDate = EpisodeServiceImpl.parseDueDate(changes.get("dueDate"));
        }
        try {
            if (mapper.updateEpisode(row, memberId) == 0) {
                throw EpisodeServiceImpl.missing();
            }
        } catch (DuplicateKeyException exception) {
            throw EpisodeServiceImpl.duplicate();
        }
        return episodeResponse(requireEpisode(memberId, workspaceId, episodeId));
    }

    /** AI작성: 방에 속한 회차의 완료 여부를 수정한다. */
    @Override
    @Transactional
    public EpisodeResponse completeEpisode(long memberId, long workspaceId, long episodeId, boolean completed) {
        // AI작성: 삭제와 동일하게 작업방 다음 회차 순서로 잠가 완료 취소 경합을 직렬화한다.
        access.requireMember(memberId, workspaceId);
        requireEpisode(memberId, workspaceId, episodeId);
        if (mapper.completeEpisode(workspaceId, memberId, episodeId, completed) == 0) {
            throw EpisodeServiceImpl.missing();
        }
        return episodeResponse(requireEpisode(memberId, workspaceId, episodeId));
    }

    /** AI작성: 방에 속한 회차만 삭제한다. */
    @Override
    @Transactional
    public void deleteEpisode(long memberId, long workspaceId, long episodeId) {
        // AI작성: 방 잠금으로 동시 삭제를 직렬화하고 잠근 회차의 최종 완료 상태만 누적한다.
        access.requireMember(memberId, workspaceId);
        TeamEpisodeRow row = requireEpisode(memberId, workspaceId, episodeId);
        if (row.completed && mapper.incrementDeletedCompletedCount(workspaceId) != 1) {
            throw missingWorkspace();
        }
        if (mapper.deleteEpisode(workspaceId, memberId, episodeId) == 0) {
            throw EpisodeServiceImpl.missing();
        }
    }

    /** AI작성: 참여 여부와 회차의 작업방 소속을 함께 확인한다. */
    private TeamEpisodeRow requireEpisode(long memberId, long workspaceId, long episodeId) {
        return mapper.findEpisode(workspaceId, memberId, episodeId).orElseThrow(EpisodeServiceImpl::missing);
    }

    /** AI작성: 생성자 조건으로 현재 토큰을 교체한다. */
    private InvitationResponse rotate(long memberId, long workspaceId) {
        String token = newToken();
        if (mapper.rotateInviteToken(workspaceId, memberId, token) == 0) {
            throw missingWorkspace();
        }
        return new InvitationResponse(token);
    }

    /** AI작성: 추측하기 어려운 256비트 초대 토큰을 생성한다. */
    private static String newToken() {
        byte[] bytes = new byte[TOKEN_BYTES];
        RANDOM.nextBytes(bytes);
        return HexFormat.of().formatHex(bytes);
    }

    /** AI작성: 잘못된 형식의 토큰은 만료된 초대와 같은 오류로 처리한다. */
    private static String validToken(String token) {
        if (token == null || !token.matches("[0-9a-f]{" + (TOKEN_BYTES * 2) + "}")) {
            throw invalidInvitation();
        }
        return token;
    }

    /** AI작성: 방별 생성자 여부를 응답에 포함한다. */
    private static WorkspaceResponse workspaceResponse(WorkspaceRow row, long memberId) {
        return new WorkspaceResponse(row.workspaceId, row.name, row.ownerId.longValue() == memberId, row.completedCount);
    }

    /** AI작성: 개인 회차의 공통 진행률 계산과 응답 형식을 재사용한다. */
    private EpisodeResponse episodeResponse(TeamEpisodeRow teamRow) {
        return episodeResponse(teamRow, stages.stages(true, teamRow.episodeId));
    }

    /** AI작성: 목록에서 일괄 조회한 단계도 기존 개인 회차 응답 계산을 재사용한다. */
    private EpisodeResponse episodeResponse(TeamEpisodeRow teamRow, List<com.siha.cutsai.episode.mapper.StageMapper.Stage> stageList) {
        EpisodeRow row = new EpisodeRow();
        row.episodeId = teamRow.episodeId;
        row.episodeLabel = teamRow.episodeLabel;
        row.stage = teamRow.stage;
        row.dueDate = teamRow.dueDate;
        row.completed = teamRow.completed;
        row.currentStageId = teamRow.currentStageId;
        row.version = teamRow.version;
        row.stages = stageList;
        return EpisodeServiceImpl.response(row);
    }

    /** AI작성: 접근할 수 없는 방을 없는 방과 동일하게 처리한다. */
    private static ApiException missingWorkspace() {
        return new ApiException(HttpStatus.NOT_FOUND, "RESOURCE-001", "작업방을 찾을 수 없습니다.");
    }

    /** AI작성: 만료되었거나 잘못된 초대를 안내한다. */
    private static ApiException invalidInvitation() {
        return new ApiException(HttpStatus.NOT_FOUND, "INVITATION-001", "유효하지 않거나 만료된 초대 링크입니다.");
    }
}
