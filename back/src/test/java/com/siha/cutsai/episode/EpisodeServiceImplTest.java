package com.siha.cutsai.episode;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import com.siha.cutsai.common.exception.ApiException;
import com.siha.cutsai.episode.mapper.EpisodeMapper;
import com.siha.cutsai.episode.mapper.EpisodeMapper.EpisodeRow;
import com.siha.cutsai.episode.service.EpisodeServiceImpl;
import java.util.Map;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;

/** AI작성: 회차 소유권과 진행률의 핵심 규칙을 검증한다. */
class EpisodeServiceImplTest {
    private final EpisodeMapper mapper = mock(EpisodeMapper.class);
    private final EpisodeServiceImpl service = new EpisodeServiceImpl(mapper);

    /** AI작성: 완료 해제 후 기존 단계에 해당하는 진행률을 계산한다. */
    @Test void completionRestoresStageProgress() {
        EpisodeRow row = new EpisodeRow(); row.episodeId = 1L; row.stage = "채색"; row.episodeLabel = "1화"; row.completed = true;
        when(mapper.find(7, 1)).thenReturn(Optional.of(row));
        when(mapper.complete(7, 1, false)).thenAnswer(call -> { row.completed = false; return 1; });
        when(mapper.findAll(7)).thenReturn(List.of(row));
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
        when(mapper.insert(any())).thenThrow(new DuplicateKeyException("duplicate"));
        assertEquals(HttpStatus.CONFLICT, assertThrows(ApiException.class, () -> service.create(1, "1화", null, null)).getStatus());
    }
}
