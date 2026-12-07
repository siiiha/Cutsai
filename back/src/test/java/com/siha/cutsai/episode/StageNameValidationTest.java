package com.siha.cutsai.episode;

import com.siha.cutsai.common.exception.ApiException;
import com.siha.cutsai.episode.dto.CreateRequest;
import com.siha.cutsai.episode.mapper.StageMapper;
import com.siha.cutsai.episode.mapper.StageMapper.Stage;
import com.siha.cutsai.episode.service.WorkspaceAccessService;
import com.siha.cutsai.episode.service.StageServiceImpl;
import jakarta.validation.Validation;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

/** AI작성: 등록 DTO와 단계 등록·편집의 8자 경계를 함께 검증한다. */
class StageNameValidationTest {
    /** AI작성: 회차와 방 생성은 8개를 허용하고 9개는 저장 전에 거절한다. */
    @Test void validatesStageCountOnCreation() {
        var eight = java.util.Collections.nCopies(8, "콘티");
        var nine = java.util.Collections.nCopies(9, "콘티");
        assertEquals(8, service.prepare(false, null, eight, null).names().size());
        assertThrows(ApiException.class, () -> service.prepare(false, null, nine, null));
        service.initializeWorkspace(7L, eight);
        verify(mapper, times(8)).insert(anyString(), anyString(), eq(7L), any());
        clearInvocations(mapper);
        assertThrows(ApiException.class, () -> service.initializeWorkspace(7L, nine));
        verify(mapper, never()).insert(anyString(), anyString(), anyLong(), any());
    }

    /** AI작성: 개인·팀 회차와 방 기본 단계 편집은 8개 허용 및 9개 저장 차단을 공유한다. */
    @Test void validatesStageCountOnEditing() {
        var state = new StageMapper.State();
        when(mapper.lock(anyString(), anyLong())).thenReturn(state);
        when(mapper.lockWorkspace(7L)).thenReturn(state);
        var eight = java.util.Collections.nCopies(8, Map.of("name", "콘티"));
        var nine = java.util.Collections.nCopies(9, Map.of("name", "콘티"));
        for (boolean team : List.of(false, true)) {
            assertDoesNotThrow(() -> service.edit(team, 1L,
                    Map.of("version", 0, "stages", eight, "currentStagePosition", 0)));
            clearInvocations(mapper);
            assertThrows(ApiException.class, () -> service.edit(team, 1L,
                    Map.of("version", 0, "stages", nine, "currentStagePosition", 0)));
            verify(mapper, never()).insert(anyString(), anyString(), anyLong(), any());
        }
        assertEquals(8, service.editWorkspace(1L, 7L, Map.of("version", 0, "stages", eight)).stages().size());
        clearInvocations(mapper);
        assertThrows(ApiException.class, () -> service.editWorkspace(1L, 7L, Map.of("version", 0, "stages", nine)));
        verify(mapper, never()).insert(anyString(), anyString(), anyLong(), any());
    }

    private final StageMapper mapper = mock(StageMapper.class);
    private final StageServiceImpl service = new StageServiceImpl(mapper, mock(WorkspaceAccessService.class));

    /** AI작성: 개인·팀이 공유하는 등록 요청의 단계명은 8자를 허용하고 9자를 거절한다. */
    @Test void validatesRequestBoundary() {
        try (var factory = Validation.buildDefaultValidatorFactory()) {
            var validator = factory.getValidator();
            assertTrue(validator.validate(new CreateRequest("1화", "가".repeat(8), null, List.of("나".repeat(8)))).isEmpty());
            assertFalse(validator.validate(new CreateRequest("1화", "가".repeat(9), null, null)).isEmpty());
            assertFalse(validator.validate(new CreateRequest("1화", null, null, List.of("나".repeat(9)))).isEmpty());
        }
    }

    /** AI작성: Service 직접 등록도 같은 길이 제한과 공백 규칙을 적용한다. */
    @Test void validatesCreationBoundary() {
        assertEquals("가".repeat(8), service.prepare(false, null, List.of("가".repeat(8)), null).currentName());
        assertThrows(ApiException.class, () -> service.prepare(false, null, List.of("가".repeat(9)), null));
        assertThrows(ApiException.class, () -> service.prepare(false, null, List.of(" "), null));
        assertThrows(ApiException.class, () -> service.prepare(false, null, List.of(" " + "가".repeat(8)), null));
    }

    /** AI작성: 편집 요청도 8자를 허용하며 9자는 저장 전에 거절한다. */
    @Test void validatesEditingBoundary() {
        var state = new StageMapper.State();
        state.currentStageId = 1L;
        when(mapper.lock("episode_schedule", 1L)).thenReturn(state);
        when(mapper.list("personal_episode_stage", "episode_id", 1L)).thenReturn(List.of(new Stage(1L, "콘티", 0)));
        assertDoesNotThrow(() -> service.edit(false, 1L, Map.of("version", 0, "stages", List.of(Map.of("stageId", 1L, "name", "가".repeat(8))))));
        clearInvocations(mapper);
        assertThrows(ApiException.class, () -> service.edit(false, 1L, Map.of("version", 0, "stages", List.of(Map.of("stageId", 1L, "name", "가".repeat(9))))));
        verify(mapper, never()).update(anyString(), anyString(), anyLong(), any());
        verify(mapper, never()).move(anyString(), anyLong(), anyLong(), anyString());
    }

    /** AI작성: 방 생성 단계 저장과 검증을 확인한다. */
    @Test void validatesWorkspaceCreationStages() {
        service.initializeWorkspace(7L, List.of(" first ", "second"));
        var captor = org.mockito.ArgumentCaptor.forClass(Stage.class);
        verify(mapper, times(2)).insert(eq("workspace_stage"), eq("workspace_id"), eq(7L), captor.capture());
        assertEquals("first", captor.getAllValues().get(0).name);
        assertEquals("second", captor.getAllValues().get(1).name);
        assertThrows(ApiException.class, () -> service.initializeWorkspace(7L, List.of()));
        assertThrows(ApiException.class, () -> service.initializeWorkspace(7L, List.of("x".repeat(9))));
        assertEquals(5, service.defaultWorkspaceStages().size());
    }
}
