package com.siha.cutsai.episode;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.mockito.ArgumentMatchers.*;
import com.siha.cutsai.episode.mapper.*;
import com.siha.cutsai.episode.service.*;
import java.util.List;
import org.junit.jupiter.api.Test;

/** AI작성: 목록 단계 일괄 조회의 회차 분리·순서·진행률과 빈 목록을 검증한다. */
class StageBatchQueryTest {
    /** AI작성: 개인·팀 모두 복수 회차의 단계를 한 번에 읽고 기존 순서를 유지한다. */
    @Test void groupsStagesForPersonalAndTeam() {
        for (boolean team : new boolean[]{false, true}) {
            StageMapper mapper = mock(StageMapper.class);
            String table = team ? "team_episode_stage" : "personal_episode_stage";
            var first = stage(1, 11, 0);
            var second = stage(1, 12, 1);
            var other = stage(2, 21, 0);
            when(mapper.listForEpisodes(table, List.of(1L, 2L))).thenReturn(List.of(first, second, other));
            var result = new StageServiceImpl(mapper, mock(WorkspaceAccessService.class))
                    .stagesForEpisodes(team, List.of(1L, 2L));
            assertEquals(List.of(first, second), result.get(1L));
            assertEquals(List.of(other), result.get(2L));
            verify(mapper).listForEpisodes(table, List.of(1L, 2L));
            verifyNoMoreInteractions(mapper);
        }
    }

    /** AI작성: 빈 회차 목록은 개인·팀 모두 단계 SQL을 실행하지 않는다. */
    @Test void skipsEmptyIds() {
        StageMapper mapper = mock(StageMapper.class);
        var service = new StageServiceImpl(mapper, mock(WorkspaceAccessService.class));
        assertTrue(service.stagesForEpisodes(false, List.of()).isEmpty());
        assertTrue(service.stagesForEpisodes(true, List.of()).isEmpty());
        verifyNoInteractions(mapper);
    }

    /** AI작성: 실제 단계 서비스를 거친 개인 목록도 일괄 조회와 기존 진행률을 유지한다. */
    @Test void personalListKeepsProgress() {
        StageMapper stageMapper = mock(StageMapper.class);
        EpisodeMapper episodes = mock(EpisodeMapper.class);
        var first = stage(1, 11, 0);
        var second = stage(1, 12, 1);
        when(stageMapper.listForEpisodes("personal_episode_stage", List.of(1L))).thenReturn(List.of(first, second));
        var row = new EpisodeMapper.EpisodeRow();
        row.episodeId = 1L; row.episodeLabel = "1화"; row.currentStageId = 12L;
        when(episodes.findAll(7)).thenReturn(List.of(row));
        var service = new EpisodeServiceImpl(episodes, new StageServiceImpl(stageMapper, mock(WorkspaceAccessService.class)));
        var result = service.list(7).get(0);
        assertEquals(50, result.progress());
        assertEquals(List.of(11L, 12L), result.stages().stream().map(s -> s.stageId()).toList());
        verify(stageMapper).listForEpisodes("personal_episode_stage", List.of(1L));
        verifyNoMoreInteractions(stageMapper);
    }

    /** AI작성: 팀 목록은 참여 권한 확인 후 단계 일괄 조회와 기존 진행률을 유지한다. */
    @Test void teamListChecksAccessBeforeBatch() {
        StageMapper stageMapper = mock(StageMapper.class);
        TeamWorkspaceMapper workspaces = mock(TeamWorkspaceMapper.class);
        WorkspaceAccessService access = mock(WorkspaceAccessService.class);
        var row = new TeamWorkspaceMapper.TeamEpisodeRow();
        row.episodeId = 1L; row.episodeLabel = "1화"; row.currentStageId = 12L;
        when(workspaces.findEpisodes(10, 7)).thenReturn(List.of(row));
        when(stageMapper.listForEpisodes("team_episode_stage", List.of(1L)))
                .thenReturn(List.of(stage(1, 11, 0), stage(1, 12, 1)));
        var service = new TeamWorkspaceServiceImpl(workspaces, new StageServiceImpl(stageMapper, access), access);
        assertEquals(50, service.listEpisodes(7, 10).get(0).progress());
        var order = inOrder(access, workspaces, stageMapper);
        order.verify(access).requireMember(7, 10);
        order.verify(workspaces).findEpisodes(10, 7);
        order.verify(stageMapper).listForEpisodes("team_episode_stage", List.of(1L));
        verifyNoMoreInteractions(stageMapper);
    }

    /** AI작성: 일괄 조회 결과를 표현하는 소속 회차가 있는 단계 대역이다. */
    private StageMapper.EpisodeStage stage(long episodeId, long stageId, int position) {
        var stage = new StageMapper.EpisodeStage();
        stage.episodeId = episodeId; stage.stageId = stageId; stage.position = position; stage.name = "단계" + position;
        return stage;
    }
}
