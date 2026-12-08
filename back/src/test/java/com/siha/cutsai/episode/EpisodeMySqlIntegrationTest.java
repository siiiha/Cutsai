package com.siha.cutsai.episode;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.siha.cutsai.common.exception.ApiException;
import com.siha.cutsai.common.jwt.JwtProvider;
import com.siha.cutsai.episode.service.EpisodeService;
import com.siha.cutsai.member.mapper.MemberMapper;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Base64;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

/** AI작성: 명시적으로 활성화한 로컬 MySQL에서 회차 기능을 검증하고 테스트 데이터를 되돌린다. */
@SpringBootTest
@Transactional
@EnabledIfEnvironmentVariable(named = "CUTSAI_MYSQL_INTEGRATION", matches = "true")
class EpisodeMySqlIntegrationTest {
    @Autowired EpisodeService episodes;
    @Autowired MemberMapper members;
    @Autowired JdbcTemplate jdbc;
    @Autowired JwtProvider jwt;
    @Autowired WebApplicationContext context;

    /** AI작성: 테스트 실행에 사용할 임시 JWT 서명 키를 생성한다. */
    @DynamicPropertySource
    static void testSigningKey(DynamicPropertyRegistry properties) {
        byte[] key = new byte[32]; new SecureRandom().nextBytes(key);
        // AI작성: 별도 단계 검증 서버 실행 시 운영 DB 접속을 차단한다.
        if (System.getenv("STAGE_TEST_DB_URL") != null) {
            properties.add("spring.datasource.url", () -> System.getenv("STAGE_TEST_DB_URL"));
            properties.add("spring.datasource.username", () -> "root");
            properties.add("spring.datasource.password", () -> "");
        }
        properties.add("jwt.secret", () -> Base64.getEncoder().encodeToString(key));
    }

    /** AI작성: 실제 DB에서 등록·수정·완료·삭제와 중복 및 소유권을 검증한다. */
    @Test
    void managesOnlyOwnersEpisodes() {
        assertEquals("cutsai", jdbc.queryForObject("SELECT DATABASE()", String.class));
        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 10);
        LocalDateTime now = LocalDateTime.now(ZoneOffset.UTC);
        String firstEmail = "episode-a-" + suffix + "@example.invalid";
        String secondEmail = "episode-b-" + suffix + "@example.invalid";
        members.insert(firstEmail, "test-hash", "a" + suffix, now);
        members.insert(secondEmail, "test-hash", "b" + suffix, now);
        long owner = members.findCredentialsByEmail(firstEmail).orElseThrow().memberId();
        long other = members.findCredentialsByEmail(secondEmail).orElseThrow().memberId();

        var created = episodes.create(owner, "1화", "채색", null);
        assertEquals(40, created.progress());
        assertNull(created.dueDate());
        assertEquals(1, episodes.list(owner).size());
        assertTrue(episodes.list(other).isEmpty());
        assertEquals(HttpStatus.CONFLICT, assertThrows(ApiException.class, () -> episodes.create(owner, "1화", null, null)).getStatus());
        assertDoesNotThrow(() -> episodes.create(other, "1화", null, null));
        assertEquals(HttpStatus.NOT_FOUND, assertThrows(ApiException.class, () -> episodes.update(other, created.episodeId(), Map.of("stage", "편집"))).getStatus());
        assertEquals(HttpStatus.NOT_FOUND, assertThrows(ApiException.class, () -> episodes.complete(other, created.episodeId(), true)).getStatus());
        assertEquals(HttpStatus.NOT_FOUND, assertThrows(ApiException.class, () -> episodes.delete(other, created.episodeId())).getStatus());
        Map<String, Object> changes = new HashMap<>(); changes.put("episodeLabel", "2화"); changes.put("dueDate", "2026-12-01"); changes.put("currentStageId", created.stages().get(1).stageId()); changes.put("version",created.version());
        assertEquals(20, episodes.update(owner, created.episodeId(), changes).progress());
        assertEquals(100, episodes.complete(owner, created.episodeId(), true).progress());
        assertEquals(1, episodes.dashboard(owner).completedCount());
        assertEquals(0, episodes.dashboard(owner).inProgressCount());
        // AI??: ??? ??? ?? ???? ???? ?? ?? ? ?? ????.
        assertTrue(episodes.dashboard(owner).upcomingEpisodes().isEmpty());
        assertEquals(20, episodes.complete(owner, created.episodeId(), false).progress());
        assertEquals(1, episodes.dashboard(owner).inProgressCount());
        assertEquals(1, episodes.dashboard(owner).upcomingEpisodes().size());
        changes.clear(); changes.put("dueDate", null); changes.put("version",episodes.list(owner).get(0).version());
        assertNull(episodes.update(owner, created.episodeId(), changes).dueDate());
        episodes.delete(owner, created.episodeId());
        assertTrue(episodes.list(owner).isEmpty());
    }

    /** AI작성: 실제 JWT 필터와 HTTP 요청에서 회원별 권한 및 응답 형식을 검증한다. */
    @Test
    void protectsHttpRequestsWithJwtAndOwnership() throws Exception {
        assertEquals("cutsai", jdbc.queryForObject("SELECT DATABASE()", String.class));
        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 10);
        String firstEmail = "http-a-" + suffix + "@example.invalid";
        String secondEmail = "http-b-" + suffix + "@example.invalid";
        LocalDateTime now = LocalDateTime.now(ZoneOffset.UTC);
        members.insert(firstEmail, "test-hash", "c" + suffix, now);
        members.insert(secondEmail, "test-hash", "d" + suffix, now);
        long owner = members.findCredentialsByEmail(firstEmail).orElseThrow().memberId();
        long other = members.findCredentialsByEmail(secondEmail).orElseThrow().memberId();
        String ownerToken = "Bearer " + jwt.createAccessToken(owner, Instant.now());
        String otherToken = "Bearer " + jwt.createAccessToken(other, Instant.now());
        var mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        mvc.perform(get("/api/episodes")).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/episodes").header("Authorization", ownerToken).contentType(MediaType.APPLICATION_JSON)
                .content("{\"episodeLabel\":\"1화\",\"stage\":\"채색\"}"))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.data.progress").value(40));
        long id = episodes.list(owner).get(0).episodeId();
        mvc.perform(post("/api/episodes").header("Authorization", ownerToken).contentType(MediaType.APPLICATION_JSON)
                .content("{\"episodeLabel\":\"1화\"}"))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.error.code").value("RESOURCE-002"));
        mvc.perform(patch("/api/episodes/{id}/completion", id).header("Authorization", otherToken)
                .contentType(MediaType.APPLICATION_JSON).content("{\"isCompleted\":true}"))
                .andExpect(status().isNotFound());
        mvc.perform(patch("/api/episodes/{id}/completion", id).header("Authorization", ownerToken)
                .contentType(MediaType.APPLICATION_JSON).content("{\"isCompleted\":true}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.isCompleted").value(true))
                .andExpect(jsonPath("$.data.progress").value(100));
        mvc.perform(get("/api/dashboard").header("Authorization", ownerToken))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.completedCount").value(1));
        mvc.perform(delete("/api/episodes/{id}", id).header("Authorization", ownerToken))
                .andExpect(status().isNoContent());
    }
}
