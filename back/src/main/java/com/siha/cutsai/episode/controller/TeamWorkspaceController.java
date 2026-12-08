package com.siha.cutsai.episode.controller;

import com.siha.cutsai.episode.dto.DefaultWorkspaceRequest;
import com.siha.cutsai.episode.dto.DefaultWorkspaceResponse;
import com.siha.cutsai.episode.dto.CreateWorkspaceRequest;
import com.siha.cutsai.episode.dto.Items;
import com.siha.cutsai.episode.dto.EpisodePage;
import com.siha.cutsai.episode.dto.StageList;
import com.siha.cutsai.common.dto.ApiResponse;
import com.siha.cutsai.episode.dto.CompletionRequest;
import com.siha.cutsai.episode.dto.CreateRequest;
import com.siha.cutsai.episode.dto.EpisodeResponse;
import com.siha.cutsai.episode.service.TeamWorkspaceService;
import com.siha.cutsai.episode.dto.InvitationPreview;
import com.siha.cutsai.episode.dto.InvitationResponse;
import com.siha.cutsai.episode.dto.MemberResponse;
import com.siha.cutsai.episode.dto.WorkspaceResponse;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.RequestParam;
import com.siha.cutsai.episode.service.EpisodeService;
import com.siha.cutsai.episode.service.StageService;

/** AI작성: 작업방, 초대 및 팀 회차의 요청과 응답을 처리한다. */
@RestController
@RequestMapping("/api")
public class TeamWorkspaceController {
    /** AI작성: 로그인 회원의 기본방을 공통 응답으로 반환한다. */
    @GetMapping("/members/me/default-workspace")
    public ApiResponse<DefaultWorkspaceResponse> defaultWorkspace(
            @AuthenticationPrincipal Long memberId) {
        return ApiResponse.ok(service.getDefaultWorkspace(memberId));
    }

    /** AI작성: 회원 ID를 입력받지 않고 인증된 본인의 기본방만 변경한다. */
    @PutMapping("/members/me/default-workspace")
    public ApiResponse<DefaultWorkspaceResponse> setDefaultWorkspace(
            @AuthenticationPrincipal Long memberId,
            @Valid @RequestBody DefaultWorkspaceRequest request) {
        return ApiResponse.ok(service.setDefaultWorkspace(memberId, request.workspaceId()));
    }
    private final TeamWorkspaceService service;
    private final StageService stages;

    /** AI작성: 작업방 서비스와 컨트롤러를 연결한다. */
    public TeamWorkspaceController(TeamWorkspaceService service, StageService stages) {
        this.service = service;
        this.stages = stages;
    }

    /** AI작성: 로그인 회원이 참여한 작업방 목록을 반환한다. */
    @GetMapping("/team-workspaces")
    public ApiResponse<Items<WorkspaceResponse>> listWorkspaces(@AuthenticationPrincipal Long memberId) {
        return ApiResponse.ok(new Items<>(service.listWorkspaces(memberId)));
    }

    /** AI작성: 작업방을 생성하고 생성자를 자동으로 참여시킨다. */
    @PostMapping("/team-workspaces")
    public ResponseEntity<ApiResponse<WorkspaceResponse>> createWorkspace(
    @AuthenticationPrincipal Long memberId, @Valid @RequestBody CreateWorkspaceRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(service.createWorkspace(memberId, request.name(), request.stages())));
    }

    /** AI작성: 유효한 초대 링크에 해당하는 작업방 이름을 반환한다. */
    @GetMapping("/team-invitations/{token}")
    public ApiResponse<InvitationPreview> previewInvitation(@PathVariable String token, @AuthenticationPrincipal Long memberId) {
        return ApiResponse.ok(service.previewInvitation(token, memberId));
    }

    /** AI작성: 로그인 회원을 유효한 초대의 작업방에 참여시킨다. */
    @PostMapping("/team-invitations/{token}/members")
    public ApiResponse<WorkspaceResponse> joinWorkspace(@AuthenticationPrincipal Long memberId, @PathVariable String token) {
        return ApiResponse.ok(service.joinWorkspace(memberId, token));
    }

    /** AI작성: 작업방 참여자에게 팀원 목록을 반환한다. */
    @GetMapping("/team-workspaces/{workspaceId}/members")
    public ApiResponse<Items<MemberResponse>> listMembers(@AuthenticationPrincipal Long memberId, @PathVariable long workspaceId) {
        return ApiResponse.ok(new Items<>(service.listMembers(memberId, workspaceId)));
    }

    /** AI작성: 방 생성자에게 현재 초대 토큰을 반환한다. */
    @GetMapping("/team-workspaces/{workspaceId}/invitation")
    public ApiResponse<InvitationResponse> getInvitation(@AuthenticationPrincipal Long memberId, @PathVariable long workspaceId) {
        return ApiResponse.ok(service.getInvitation(memberId, workspaceId));
    }

    /** AI작성: 생성자가 초대 토큰을 재발급한다. */
    @PostMapping("/team-workspaces/{workspaceId}/invitation")
    public ApiResponse<InvitationResponse> rotateInvitation(@AuthenticationPrincipal Long memberId, @PathVariable long workspaceId) {
        return ApiResponse.ok(service.rotateInvitation(memberId, workspaceId));
    }

    /** AI작성: 생성자가 팀원을 내보내고 초대 토큰을 함께 재발급한다. */
    @DeleteMapping("/team-workspaces/{workspaceId}/members/{targetMemberId}")
    public ApiResponse<InvitationResponse> removeMember(@AuthenticationPrincipal Long memberId, @PathVariable long workspaceId, @PathVariable long targetMemberId) {
        return ApiResponse.ok(service.removeMemberAndRotateInvitation(memberId, workspaceId, targetMemberId));
    }

    /** AI작성: 생성자가 작업방을 삭제한다. */
    @DeleteMapping("/team-workspaces/{workspaceId}")
    public ResponseEntity<Void> deleteWorkspace(@AuthenticationPrincipal Long memberId, @PathVariable long workspaceId) {
        service.deleteWorkspace(memberId, workspaceId);
        return ResponseEntity.noContent().build();
    }

    /** AI작성: 참여 중인 작업방의 회차 목록을 반환한다. */
    @GetMapping("/team-workspaces/{workspaceId}/episodes")
    public ApiResponse<EpisodePage> listEpisodes(@AuthenticationPrincipal Long memberId, @PathVariable long workspaceId, @RequestParam(required = false) String search, @RequestParam(defaultValue = "all") String status, @RequestParam(required = false) String stage, @RequestParam(defaultValue = "1") int page, @RequestParam(defaultValue = "20") int size) {
        return ApiResponse.ok(EpisodeService.page(service.listEpisodes(memberId, workspaceId), search, status, stage, page, size));
    }

    /** AI작성: 선택한 방 전체 회차에서 단계 필터 옵션을 반환한다. */
    @GetMapping("/team-workspaces/{workspaceId}/episodes/stage-options")
    public ApiResponse<List<String>> stageOptions(@AuthenticationPrincipal Long memberId, @PathVariable long workspaceId) {
        return ApiResponse.ok(EpisodeService.options(service.listEpisodes(memberId, workspaceId)));
    }

    /** AI작성: 방 생성 화면에서 서버의 기본 단계명을 조회한다. */
    @GetMapping("/team-workspaces/default-stages")
    public ApiResponse<List<String>> defaultStages() {
        return ApiResponse.ok(stages.defaultWorkspaceStages());
    }

    /** AI작성: 방 참여자는 기본 단계와 편집 버전을 조회한다. */
    @GetMapping("/team-workspaces/{workspaceId}/stages")
    public ApiResponse<StageList> stages(@AuthenticationPrincipal Long memberId, @PathVariable long workspaceId) {
        return ApiResponse.ok(stages.workspace(memberId, workspaceId));
    }

    /** AI작성: 방 생성자만 기본 단계 전체 목록을 수정한다. */
    @PatchMapping("/team-workspaces/{workspaceId}/stages")
    public ApiResponse<StageList> editStages(@AuthenticationPrincipal Long memberId, @PathVariable long workspaceId, @RequestBody Map<String, Object> changes) {
        return ApiResponse.ok(stages.editWorkspace(memberId, workspaceId, changes));
    }

    /** AI작성: 참여 중인 작업방에 회차를 등록한다. */
    @PostMapping("/team-workspaces/{workspaceId}/episodes")
    public ResponseEntity<ApiResponse<EpisodeResponse>> createEpisode(@AuthenticationPrincipal Long memberId, @PathVariable long workspaceId, @Valid @RequestBody CreateRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(
        service.createEpisode(memberId, workspaceId, request.episodeLabel(), request.stage(), request.dueDate(), request.stages())));
    }

    /** AI작성: 선택한 작업방의 회차에서 전달된 필드를 변경한다. */
    @PatchMapping("/team-workspaces/{workspaceId}/episodes/{episodeId}")
    public ApiResponse<EpisodeResponse> updateEpisode(@AuthenticationPrincipal Long memberId, @PathVariable long workspaceId, @PathVariable long episodeId, @RequestBody Map<String, Object> changes) {
        return ApiResponse.ok(service.updateEpisode(memberId, workspaceId, episodeId, changes));
    }

    /** AI작성: 선택한 작업방 회차의 완료 여부를 변경한다. */
    @PatchMapping("/team-workspaces/{workspaceId}/episodes/{episodeId}/completion")
    public ApiResponse<EpisodeResponse> completeEpisode(@AuthenticationPrincipal Long memberId, @PathVariable long workspaceId, @PathVariable long episodeId, @Valid @RequestBody CompletionRequest request) {
        return ApiResponse.ok(service.completeEpisode(memberId, workspaceId, episodeId, request.isCompleted()));
    }

    /** AI작성: 선택한 작업방에 속한 회차를 삭제한다. */
    @DeleteMapping("/team-workspaces/{workspaceId}/episodes/{episodeId}")
    public ResponseEntity<Void> deleteEpisode(@AuthenticationPrincipal Long memberId, @PathVariable long workspaceId, @PathVariable long episodeId) {
        service.deleteEpisode(memberId, workspaceId, episodeId);
        return ResponseEntity.noContent().build();
    }




}
