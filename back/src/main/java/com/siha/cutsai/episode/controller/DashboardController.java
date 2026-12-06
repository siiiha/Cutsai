package com.siha.cutsai.episode.controller;

import com.siha.cutsai.common.dto.ApiResponse;
import com.siha.cutsai.episode.service.EpisodeService;
import com.siha.cutsai.episode.service.EpisodeService.DashboardResponse;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.RequestParam;
import com.siha.cutsai.episode.service.TeamWorkspaceService;

/** AI작성: 로그인 회원의 회차 요약을 제공한다. */
@RestController
public class DashboardController {
    private final EpisodeService service;
    private final TeamWorkspaceService teams;
    public DashboardController(EpisodeService service, TeamWorkspaceService teams) {
        this.service = service;
        this.teams = teams;
    }

    /** AI작성: 현재 회원의 회차 집계를 조회한다. */
    @GetMapping("/api/dashboard")
    public ApiResponse<DashboardResponse> dashboard(@AuthenticationPrincipal Long memberId, @RequestParam(required = false) Long workspaceId) {
        return ApiResponse.ok(workspaceId == null ? service.dashboard(memberId) : EpisodeService.summarize(teams.listEpisodes(memberId, workspaceId)));
    }
}
