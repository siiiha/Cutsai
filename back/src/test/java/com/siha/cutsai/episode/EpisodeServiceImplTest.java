package com.siha.cutsai.episode;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.siha.cutsai.common.exception.ApiException;
import com.siha.cutsai.common.exception.GlobalExceptionHandler;
import com.siha.cutsai.episode.controller.EpisodeController;
import com.siha.cutsai.episode.mapper.EpisodeMapper;
import com.siha.cutsai.episode.mapper.EpisodeMapper.EpisodeRow;
import com.siha.cutsai.episode.service.EpisodeServiceImpl;
import java.util.Map;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.method.annotation.AuthenticationPrincipalArgumentResolver;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

/** AI작성: 회차 소유권과 진행률의 핵심 규칙을 검증한다. */
class EpisodeServiceImplTest {
    private final EpisodeMapper mapper = mock(EpisodeMapper.class);
    private final com.siha.cutsai.episode.service.StageService stages=mock(com.siha.cutsai.episode.service.StageService.class);
    private final EpisodeServiceImpl service = new EpisodeServiceImpl(mapper,stages);

    /** AI작성: 검색어 생략·빈 문자열은 전체 목록과 기존 페이지 정보를 유지한다. */
    @Test void pagingWithoutSearchKeepsResults() {
        var items = pagingItems();
        for (String search : new String[]{null, ""}) {
            var result = com.siha.cutsai.episode.service.EpisodeService.page(items, search, "all", null, 2, 2);
            assertEquals(List.of(items.get(2)), result.items());
            assertEquals(3, result.total());
            assertEquals(2, result.totalPages());
            assertEquals(2, result.page());
        }
    }

    /** AI작성: 대소문자 혼합 검색도 필터 후 전체 건수와 페이지 순서를 유지한다. */
    @Test void pagingSearchIgnoresCaseAndCombinesFilters() {
        var items = pagingItems();
        var result = com.siha.cutsai.episode.service.EpisodeService.page(items, "aLpHa", "all", null, 2, 1);
        assertEquals(List.of(items.get(2)), result.items());
        assertEquals(2, result.total());
        assertEquals(2, result.totalPages());
        var completed = com.siha.cutsai.episode.service.EpisodeService.page(items, "ALPHA", "completed", "선화", 1, 20);
        assertEquals(List.of(items.get(2)), completed.items());
        var missing = com.siha.cutsai.episode.service.EpisodeService.page(items, "missing", "all", null, 1, 20);
        assertTrue(missing.items().isEmpty());
        assertEquals(0, missing.total());
        assertEquals(0, missing.totalPages());
    }

    /** AI작성: 검색·상태·단계 필터와 페이지 순서를 확인할 최소 회차 목록이다. */
    private List<com.siha.cutsai.episode.dto.EpisodeResponse> pagingItems() {
        return List.of(
                new com.siha.cutsai.episode.dto.EpisodeResponse(1, "Alpha 1", "콘티", null, false, 0, 1L, 0, List.of()),
                new com.siha.cutsai.episode.dto.EpisodeResponse(2, "Beta 2", "선화", null, false, 0, 2L, 0, List.of()),
                new com.siha.cutsai.episode.dto.EpisodeResponse(3, "aLPHA 3", "선화", null, true, 100, 3L, 0, List.of()));
    }

    /** AI작성: 완료 해제 후 기존 단계에 해당하는 진행률을 계산한다. */
    @Test void completionRestoresStageProgress() {
        EpisodeRow row = new EpisodeRow(); row.episodeId = 1L; row.stage = "채색"; row.currentStageId=3L;
        when(stages.stages(false,1)).thenReturn(java.util.List.of(
            new com.siha.cutsai.episode.mapper.StageMapper.Stage(1L,"콘티",0),
            new com.siha.cutsai.episode.mapper.StageMapper.Stage(2L,"선화",1),
            new com.siha.cutsai.episode.mapper.StageMapper.Stage(3L,"채색",2),
            new com.siha.cutsai.episode.mapper.StageMapper.Stage(4L,"후보정",3),
            new com.siha.cutsai.episode.mapper.StageMapper.Stage(5L,"편집",4))); row.episodeLabel = "1화"; row.completed = true;
        when(mapper.find(7, 1)).thenReturn(Optional.of(row));
        when(mapper.complete(7, 1, false)).thenAnswer(call -> { row.completed = false; return 1; });
        when(mapper.findAll(7)).thenReturn(List.of(row));
        // AI작성: 목록의 일괄 조회와 단일 완료 변경의 개별 조회를 각각 준비한다.
        var storedStages = stages.stages(false, 1);
        when(stages.stagesForEpisodes(false, List.of(1L))).thenReturn(Map.of(1L, storedStages));
        assertEquals(100, service.list(7).get(0).progress());
        assertEquals(40, service.complete(7, 1, false).progress());
    }
    /** AI작성: 다른 회원의 회차는 존재하지 않는 회차로 처리한다. */
    @Test void rejectsOtherMembersEpisode() {
        when(mapper.find(2, 10)).thenReturn(Optional.empty());
        assertEquals(HttpStatus.NOT_FOUND, assertThrows(ApiException.class, () -> service.update(2, 10, Map.of("stage", "선화"))).getStatus());
        verify(mapper, never()).update(anyLong(), anyLong(), any(), any(), any());
    }
    /** AI작성: DB 고유 제약 충돌을 중복 오류로 변환한다. */
    @Test void rejectsDuplicateLabel() {
        // AI작성: 회차 insert 전에 확정하는 단계 목록을 제공한다.
        when(stages.prepare(false, null, null, null)).thenReturn(
                new com.siha.cutsai.episode.service.StageService.StagePlan(List.of("콘티"), 0));
        when(mapper.insert(any())).thenThrow(new DuplicateKeyException("duplicate"));
        assertEquals(HttpStatus.CONFLICT, assertThrows(ApiException.class, () -> service.create(1, "1화", null, null)).getStatus());
    }

    /** AI작성: 알 수 없는 단계는 완료 여부와 관계없이 진행률 계산을 중단한다. */
    @Test void rejectsUnknownStoredStage() {
        EpisodeRow row = new EpisodeRow();
        row.episodeId = 1L;
        row.stage = "알 수 없는 단계";
        when(mapper.findAll(7)).thenReturn(List.of(row));
        assertThrows(IllegalStateException.class, () -> service.list(7));
        row.completed = true;
        assertThrows(IllegalStateException.class, () -> service.list(7));
    }

    /** AI작성: 잘못된 저장 단계는 공통 500 응답으로 변환하고 상세 원인을 노출하지 않는다. */
    @Test void unknownStoredStageReturnsCommonServerError() throws Exception {
        EpisodeRow row = new EpisodeRow();
        row.episodeId = 1L;
        row.stage = "알 수 없는 단계";
        when(mapper.findAll(7)).thenReturn(List.of(row));
        SecurityContextHolder.getContext().setAuthentication(
                UsernamePasswordAuthenticationToken.authenticated(7L, null, List.of()));
        try {
            MockMvcBuilders.standaloneSetup(new EpisodeController(service))
                    .setControllerAdvice(new GlobalExceptionHandler())
                    .setCustomArgumentResolvers(new AuthenticationPrincipalArgumentResolver())
                    .build().perform(get("/api/episodes"))
                    .andExpect(status().isInternalServerError())
                    .andExpect(jsonPath("$.success").value(false))
                    .andExpect(jsonPath("$.error.code").value("INTERNAL_ERROR"))
                    .andExpect(jsonPath("$.error.message").value("서버 오류가 발생했습니다."));
        } finally {
            SecurityContextHolder.clearContext();
        }
    }
}
