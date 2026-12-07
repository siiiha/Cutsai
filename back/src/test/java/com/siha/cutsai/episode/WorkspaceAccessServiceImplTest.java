package com.siha.cutsai.episode;

import com.siha.cutsai.common.exception.ApiException;
import com.siha.cutsai.episode.mapper.TeamWorkspaceMapper;
import com.siha.cutsai.episode.mapper.TeamWorkspaceMapper.WorkspaceRow;
import com.siha.cutsai.episode.service.WorkspaceAccessServiceImpl;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

/** AI작성: 공통 방 권한 검사의 반환값·조회 횟수와 403·404 구분을 검증한다. */
class WorkspaceAccessServiceImplTest {
    private final TeamWorkspaceMapper mapper = mock(TeamWorkspaceMapper.class);
    private final WorkspaceAccessServiceImpl service = new WorkspaceAccessServiceImpl(mapper);

    /** AI작성: 생성자는 한 번의 참여자 조회로 검증된 방 정보를 받는다. */
    @Test void ownerUsesSingleLookup() {
        WorkspaceRow row = new WorkspaceRow();
        row.ownerId = 1L;
        when(mapper.findWorkspace(10, 1)).thenReturn(Optional.of(row));
        assertSame(row, service.requireOwner(1, 10));
        verify(mapper, times(1)).findWorkspace(10, 1);
    }

    /** AI작성: 일반 팀원은 참여자 조회가 가능하지만 생성자 전용 작업은 403이다. */
    @Test void memberCannotPerformOwnerAction() {
        WorkspaceRow row = new WorkspaceRow();
        row.ownerId = 1L;
        when(mapper.findWorkspace(10, 2)).thenReturn(Optional.of(row));
        assertSame(row, service.requireMember(2, 10));
        ApiException error = assertThrows(ApiException.class, () -> service.requireOwner(2, 10));
        assertEquals(HttpStatus.FORBIDDEN, error.getStatus());
        assertEquals("AUTH-403", error.getCode());
    }

    /** AI작성: 방 없음과 비참여는 참여자·생성자 검사 모두 같은 404로 처리한다. */
    @Test void inaccessibleWorkspaceReturnsNotFound() {
        when(mapper.findWorkspace(10, 3)).thenReturn(Optional.empty());
        ApiException memberError = assertThrows(ApiException.class, () -> service.requireMember(3, 10));
        ApiException ownerError = assertThrows(ApiException.class, () -> service.requireOwner(3, 10));
        assertEquals(HttpStatus.NOT_FOUND, memberError.getStatus());
        assertEquals(HttpStatus.NOT_FOUND, ownerError.getStatus());
        assertEquals("RESOURCE-001", memberError.getCode());
        assertEquals(memberError.getCode(), ownerError.getCode());
    }
}
