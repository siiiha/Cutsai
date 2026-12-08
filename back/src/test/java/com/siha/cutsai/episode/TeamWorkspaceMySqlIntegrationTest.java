package com.siha.cutsai.episode;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.siha.cutsai.common.exception.ApiException;
import com.siha.cutsai.episode.service.EpisodeService;
import com.siha.cutsai.episode.dto.EpisodeResponse;
import com.siha.cutsai.episode.service.TeamWorkspaceService;
import com.siha.cutsai.episode.dto.WorkspaceResponse;
import com.siha.cutsai.member.mapper.MemberMapper;
import java.security.SecureRandom;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.Base64;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Future;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.transaction.annotation.Transactional;

/** AI작성: 명시적으로 활성화한 로컬 MySQL에서 팀 작업방을 검증하고 데이터를 되돌린다. */
@SpringBootTest
@Transactional
@EnabledIfEnvironmentVariable(named = "CUTSAI_MYSQL_INTEGRATION", matches = "true")
class TeamWorkspaceMySqlIntegrationTest {
    /** AI작성: 독립 트랜잭션의 동시 삭제가 한 번만 누적되는지 확인하고 임시 회원을 정리한다. */
    @Test
    @Transactional(propagation = org.springframework.transaction.annotation.Propagation.NOT_SUPPORTED)
    void concurrentDeletionAccumulatesOnce() throws Exception {
        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 10);
        long owner = createMember("c", suffix);
        ExecutorService executor = java.util.concurrent.Executors.newFixedThreadPool(2);
        try {
            long room = workspaces.createWorkspace(owner, "동시 삭제").workspaceId();
            long episode = workspaces.createEpisode(owner, room, "완료 회차", null, null).episodeId();
            workspaces.completeEpisode(owner, room, episode, true);
            CountDownLatch start = new CountDownLatch(1);
            java.util.concurrent.Callable<Boolean> deletion = () -> {
                start.await();
                try {
                    workspaces.deleteEpisode(owner, room, episode);
                    return true;
                } catch (ApiException missing) {
                    assertEquals(HttpStatus.NOT_FOUND, missing.getStatus());
                    return false;
                }
            };
            Future<Boolean> first = executor.submit(deletion);
            Future<Boolean> second = executor.submit(deletion);
            start.countDown();
            int successes = (first.get(15, java.util.concurrent.TimeUnit.SECONDS) ? 1 : 0)
                    + (second.get(15, java.util.concurrent.TimeUnit.SECONDS) ? 1 : 0);
            assertEquals(1, successes);
            assertEquals(1, workspaces.dashboard(owner, room).completedCount());
            assertTrue(workspaces.listEpisodes(owner, room).isEmpty());
        } finally {
            executor.shutdownNow();
            executor.awaitTermination(20, java.util.concurrent.TimeUnit.SECONDS);
            jdbc.update("DELETE FROM member WHERE member_id = ?", owner);
        }
    }

    /** AI작성: 완료 삭제 보존·완료 취소·작업방 분리를 실제 DB에서 검증한다. */
    @Test
    void accumulatesOnlyDeletedCompletedEpisodes() {
        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 10);
        long owner = createMember("a", suffix);
        long first = workspaces.createWorkspace(owner, "누적 집계").workspaceId();
        long second = workspaces.createWorkspace(owner, "다른 방").workspaceId();
        long kept = workspaces.createEpisode(owner, first, "보존 회차", null, null).episodeId();
        long removed = workspaces.createEpisode(owner, first, "삭제 회차", null, null).episodeId();
        workspaces.completeEpisode(owner, first, kept, true);
        workspaces.completeEpisode(owner, first, removed, true);
        assertEquals(2, workspaces.dashboard(owner, first).completedCount());
        workspaces.deleteEpisode(owner, first, removed);
        assertEquals(2, workspaces.dashboard(owner, first).completedCount());
        assertEquals(1, workspaces.dashboard(owner, first).totalCount());
        workspaces.completeEpisode(owner, first, kept, false);
        assertEquals(1, workspaces.dashboard(owner, first).completedCount());
        workspaces.deleteEpisode(owner, first, kept);
        assertEquals(1, workspaces.dashboard(owner, first).completedCount());
        assertEquals(0, workspaces.dashboard(owner, second).completedCount());
        assertEquals(1, workspaces.listWorkspaces(owner).stream()
                .filter(room -> room.workspaceId() == first).findFirst().orElseThrow().completedCount());
        assertEquals(1L, jdbc.queryForObject(
                "SELECT deleted_completed_count FROM team_workspace WHERE workspace_id = ?", Long.class, first));
    }
    /** AI작성: DB 저장·회원 간 분리·내보내기·방 삭제 시 기본방 해제를 검증한다. */
    @Test
    void persistsAndClearsDefaultWorkspace() {
        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 10);
        long owner = createMember("a", suffix);
        long teammate = createMember("b", suffix);
        WorkspaceResponse room = workspaces.createWorkspace(owner, "기본방 테스트");
        workspaces.joinWorkspace(teammate, workspaces.getInvitation(owner, room.workspaceId()).token());
        workspaces.setDefaultWorkspace(owner, room.workspaceId());
        workspaces.setDefaultWorkspace(teammate, room.workspaceId());
        assertEquals(room.workspaceId(), jdbc.queryForObject(
                "SELECT default_workspace_id FROM member WHERE member_id = ?", Long.class, teammate));
        workspaces.removeMemberAndRotateInvitation(owner, room.workspaceId(), teammate);
        org.junit.jupiter.api.Assertions.assertNull(workspaces.getDefaultWorkspace(teammate).workspaceId());
        assertEquals(room.workspaceId(), workspaces.getDefaultWorkspace(owner).workspaceId());
        assertThrows(ApiException.class, () -> workspaces.setDefaultWorkspace(teammate, room.workspaceId()));
        workspaces.deleteWorkspace(owner, room.workspaceId());
        org.junit.jupiter.api.Assertions.assertNull(jdbc.queryForObject(
                "SELECT default_workspace_id FROM member WHERE member_id = ?", Long.class, owner));
    }
    @Autowired TeamWorkspaceService workspaces;
    @Autowired EpisodeService personalEpisodes;
    @Autowired MemberMapper members;
    @Autowired JdbcTemplate jdbc;

    /** AI작성: 테스트에 사용할 임시 JWT 서명 키를 생성한다. */
    @DynamicPropertySource
    static void testSigningKey(DynamicPropertyRegistry properties) {
        byte[] key = new byte[32];
        new SecureRandom().nextBytes(key);
        // AI작성: 별도 단계 검증 서버 실행 시 운영 DB 접속을 차단한다.
        if (System.getenv("STAGE_TEST_DB_URL") != null) {
            properties.add("spring.datasource.url", () -> System.getenv("STAGE_TEST_DB_URL"));
            properties.add("spring.datasource.username", () -> "root");
            properties.add("spring.datasource.password", () -> "");
        }
        properties.add("jwt.secret", () -> Base64.getEncoder().encodeToString(key));
    }

    /** AI작성: 두 방과 개인 회차를 분리하고 초대 재발급 및 재참여를 검증한다. */
    @Test
    void separatesRoomsAndRevokesOldInvitations() {
        assertEquals("cutsai", jdbc.queryForObject("SELECT DATABASE()", String.class));
        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 10);
        long owner = createMember("a", suffix);
        long teammate = createMember("b", suffix);
        long outsider = createMember("c", suffix);

        EpisodeResponse personal = personalEpisodes.create(owner, "12화", null, null);
        WorkspaceResponse first = workspaces.createWorkspace(owner, "첫 번째 방");
        WorkspaceResponse second = workspaces.createWorkspace(teammate, "두 번째 방");
        String oldToken = workspaces.getInvitation(owner, first.workspaceId()).token();

        assertEquals(first.workspaceId(), workspaces.joinWorkspace(teammate, oldToken).workspaceId());
        assertEquals(first.workspaceId(), workspaces.joinWorkspace(teammate, oldToken).workspaceId());
        assertEquals(2, workspaces.listMembers(owner, first.workspaceId()).size());

        EpisodeResponse firstEpisode = workspaces.createEpisode(teammate, first.workspaceId(), "12화", null, null);
        EpisodeResponse secondEpisode = workspaces.createEpisode(teammate, second.workspaceId(), "12화", null, null);
        assertNotEquals(firstEpisode.episodeId(), secondEpisode.episodeId());
        workspaces.updateEpisode(teammate, first.workspaceId(), firstEpisode.episodeId(),
                Map.of("currentStageId",firstEpisode.stages().get(2).stageId(),"version",firstEpisode.version(),"dueDate","2026-12-30"));
        assertEquals("채색", workspaces.listEpisodes(owner, first.workspaceId()).get(0).stage());
        assertEquals(LocalDate.of(2026, 12, 30), workspaces.listEpisodes(owner, first.workspaceId()).get(0).dueDate());
        assertEquals("콘티", workspaces.listEpisodes(teammate, second.workspaceId()).get(0).stage());
        assertEquals("12화", personalEpisodes.list(owner).get(0).episodeLabel());
        assertEquals(personal.episodeId(), personalEpisodes.list(owner).get(0).episodeId());

        assertEquals(HttpStatus.NOT_FOUND, assertThrows(ApiException.class,
                () -> workspaces.listEpisodes(outsider, first.workspaceId())).getStatus());
        assertEquals(HttpStatus.NOT_FOUND, assertThrows(ApiException.class,
                () -> workspaces.updateEpisode(owner, first.workspaceId(), secondEpisode.episodeId(),
                        Map.of("stage", "선화"))).getStatus());
        assertEquals(HttpStatus.FORBIDDEN, assertThrows(ApiException.class,
                () -> workspaces.rotateInvitation(teammate, first.workspaceId())).getStatus());
        assertEquals(HttpStatus.FORBIDDEN, assertThrows(ApiException.class,
                () -> workspaces.deleteWorkspace(teammate, first.workspaceId())).getStatus());
        assertEquals(HttpStatus.FORBIDDEN, assertThrows(ApiException.class,
                () -> workspaces.removeMemberAndRotateInvitation(teammate, first.workspaceId(), owner)).getStatus());

        String rotated = workspaces.rotateInvitation(owner, first.workspaceId()).token();
        assertNotEquals(oldToken, rotated);
        assertThrows(ApiException.class, () -> workspaces.joinWorkspace(outsider, oldToken));
        assertEquals(1, workspaces.listEpisodes(teammate, first.workspaceId()).size());

        String replacement = workspaces.removeMemberAndRotateInvitation(owner, first.workspaceId(), teammate).token();
        assertNotEquals(rotated, replacement);
        assertThrows(ApiException.class, () -> workspaces.joinWorkspace(teammate, rotated));
        assertThrows(ApiException.class, () -> workspaces.listEpisodes(teammate, first.workspaceId()));
        assertEquals(first.workspaceId(), workspaces.joinWorkspace(teammate, replacement).workspaceId());
        workspaces.deleteEpisode(teammate, first.workspaceId(), firstEpisode.episodeId());
        assertTrue(workspaces.listEpisodes(owner, first.workspaceId()).isEmpty());
        assertFalse(workspaces.listEpisodes(teammate, second.workspaceId()).isEmpty());
        assertEquals(1, personalEpisodes.list(owner).size());
    }

    /** AI작성: 충돌하지 않는 임시 회원을 만들고 회원 식별자를 조회한다. */
    private long createMember(String prefix, String suffix) {
        String email = "team-" + prefix + "-" + suffix + "@example.invalid";
        members.insert(email, "test-hash", prefix + suffix, LocalDateTime.now(ZoneOffset.UTC));
        return members.findCredentialsByEmail(email).orElseThrow().memberId();
    }
}
