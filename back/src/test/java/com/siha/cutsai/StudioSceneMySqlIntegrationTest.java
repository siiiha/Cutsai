package com.siha.cutsai;

import com.siha.cutsai.common.exception.ApiException;
import com.siha.cutsai.common.jwt.JwtProvider;
import com.siha.cutsai.member.dto.StudioScene;
import com.siha.cutsai.member.mapper.StudioSceneMapper;
import com.siha.cutsai.member.service.StudioSceneService;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Base64;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.*;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.context.WebApplicationContext;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** AI작성: 명시적으로 지정한 격리 MySQL에서 실제 JWT·Mapper·트랜잭션을 검증한다. */
@SpringBootTest
@EnabledIfEnvironmentVariable(named = "CUTSAI_SCENE_MYSQL_TEST", matches = "true")
class StudioSceneMySqlIntegrationTest {
    private static final String PATH = "/api/account/studio-profile/scenes";
    @Autowired private StudioSceneService service;
    @Autowired private StudioSceneMapper mapper;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private PlatformTransactionManager transactions;
    @Autowired private WebApplicationContext context;
    @Autowired private JwtProvider jwt;
    private final List<Long> fixtures = new ArrayList<>();
    private long owner;
    private long other;
    private MockMvc mvc;
    private String token;

    /** AI작성: 기본 개발 DB 접속을 금지하고 전용 포트와 테스트 스키마만 허용한다. */
    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry properties) {
        String url = System.getenv("CUTSAI_SCENE_TEST_DB_URL");
        if (url == null || !url.matches("jdbc:mysql://127\\.0\\.0\\.1:13327/cutsai_scene_test_[a-f0-9]{12}"))
            throw new IllegalStateException("격리 장면 테스트 DB URL이 필요합니다.");
        properties.add("spring.datasource.url", () -> url);
        properties.add("spring.datasource.username", () -> "root");
        properties.add("spring.datasource.password", () -> "");
        byte[] key = new byte[32];
        new java.security.SecureRandom().nextBytes(key);
        properties.add("jwt.secret", () -> Base64.getEncoder().encodeToString(key));
    }

    /** AI작성: 격리 데이터 경로를 재확인한 후 이번 테스트 회원만 생성한다. */
    @BeforeEach
    void setup() {
        String data = jdbc.queryForObject("SELECT @@datadir", String.class).replace('\\', '/').toLowerCase();
        assertTrue(data.endsWith("/build/stage-verification/data/"));
        assertTrue(jdbc.queryForObject("SELECT DATABASE()", String.class).matches("cutsai_scene_test_[a-f0-9]{12}"));
        owner = member();
        other = member();
        mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        token = "Bearer " + jwt.createAccessToken(owner, Instant.now());
    }

    /** AI작성: 최초 마이그레이션 데이터는 보존하고 이번 테스트 회원과 참조만 정리한다. */
    @AfterEach
    void cleanup() {
        for (long memberId : fixtures) {
            jdbc.update("DELETE FROM studio_character_scene WHERE member_id=?", memberId);
            jdbc.update("DELETE FROM studio_character_image WHERE member_id=?", memberId);
            jdbc.update("DELETE FROM member WHERE member_id=?", memberId);
        }
        fixtures.clear();
    }

    /** AI작성: API부터 실제 이미지 원본과 순서 변경·삭제·미사용 원본 정리까지 검증한다. */
    @Test
    void managesScenesThroughApi() throws Exception {
        mvc.perform(multipart(PATH).file(settings("{\"scenes\":[{\"fileIndex\":0,\"dialogue\":\"첫째\"},{\"fileIndex\":0}]}"))
                .file(image()).header("Authorization", token)).andExpect(status().isOk())
                .andExpect(jsonPath("$.data[1].displayOrder").value(1));
        List<StudioScene> saved = service.get(owner);
        assertEquals(2, saved.size());
        long imageId = saved.get(0).imageId();
        assertEquals(imageId, saved.get(1).imageId());
        mvc.perform(get(PATH + "/images/" + imageId).header("Authorization", token))
                .andExpect(status().isOk()).andExpect(content().bytes(image().getBytes()));
        mvc.perform(get(PATH).header("Authorization", token)).andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].dialogue").value("첫째"));
        String reorder = "{\"scenes\":[{\"imageId\":" + imageId + "},{\"imageId\":" + imageId + ",\"dialogue\":\"첫째\"}]}";
        mvc.perform(multipart(PATH).file(settings(reorder)).header("Authorization", token)).andExpect(status().isOk());
        List<StudioScene> reordered = service.get(owner);
        assertNull(reordered.get(0).dialogue());
        assertEquals("첫째", reordered.get(1).dialogue());
        mvc.perform(delete(PATH + "/" + reordered.get(0).sceneId()).header("Authorization", token)).andExpect(status().isOk());
        assertEquals(0, service.get(owner).get(0).displayOrder());
        assertNotNull(service.image(owner, imageId));
        mvc.perform(multipart(PATH).file(settings("{\"scenes\":[]}")).header("Authorization", token)).andExpect(status().isOk());
        assertTrue(service.get(owner).isEmpty());
        assertEquals(0, countImages(owner));
    }

    /** AI작성: 실제 JWT와 DB로 다른 회원 장면·이미지 접근 및 참조를 차단한다. */
    @Test
    void isolatesOwners() throws Exception {
        List<StudioScene> saved = service.save(owner, new StudioScene.Save(List.of(new StudioScene.Input(null, 0, null))), List.of(image()));
        String otherToken = "Bearer " + jwt.createAccessToken(other, Instant.now());
        mvc.perform(get(PATH + "/images/" + saved.get(0).imageId()).header("Authorization", otherToken)).andExpect(status().isNotFound());
        mvc.perform(delete(PATH + "/" + saved.get(0).sceneId()).header("Authorization", otherToken)).andExpect(status().isNotFound());
        mvc.perform(multipart(PATH).file(settings("{\"scenes\":[{\"imageId\":" + saved.get(0).imageId() + "}]}"))
                .header("Authorization", otherToken)).andExpect(status().isNotFound());
        mvc.perform(get(PATH).param("memberId", Long.toString(owner)).header("Authorization", otherToken))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data").isEmpty());
        assertEquals(saved, service.get(owner));
    }

    /** AI작성: 저장과 원본 정리 뒤 상위 트랜잭션 실패 시 기존 장면·이미지까지 복원되는지 확인한다. */
    @Test
    void rollsBackReplacedScenesAndImages() throws Exception {
        List<StudioScene> before = service.save(owner,
                new StudioScene.Save(List.of(new StudioScene.Input(null, 0, "원본"))), List.of(image()));
        byte[] original = service.image(owner, before.get(0).imageId()).content();
        MockMultipartFile replacement = image();
        assertThrows(IllegalStateException.class, () -> new TransactionTemplate(transactions).executeWithoutResult(status -> {
            service.save(owner, new StudioScene.Save(List.of(new StudioScene.Input(null, 0, "교체"))), List.of(replacement));
            assertEquals("교체", service.get(owner).get(0).dialogue());
            throw new IllegalStateException("AI작성: 저장 이후 실패를 재현하여 롤백을 확인한다.");
        }));
        assertEquals(before, service.get(owner));
        assertArrayEquals(original, service.image(owner, before.get(0).imageId()).content());
        assertEquals(1, countImages(owner));
        assertThrows(ApiException.class, () -> service.save(owner,
                new StudioScene.Save(List.of(new StudioScene.Input(null, null, " "))), null));
        assertEquals(before, service.get(owner));
    }

    /** AI작성: 첫 저장이 잠금을 잡은 동안 둘째 저장이 대기하고 최종 열 장면만 남는지 검증한다. */
    @Test
    void serializesConcurrentSaves() throws Exception {
        ExecutorService executor = Executors.newSingleThreadExecutor();
        CountDownLatch entered = new CountDownLatch(1);
        List<Future<List<StudioScene>>> writes = new ArrayList<>();
        try {
            new TransactionTemplate(transactions).executeWithoutResult(status -> {
                mapper.lockMember(owner).orElseThrow();
                service.save(owner, tenScenes("첫 저장"), null);
                Future<List<StudioScene>> second = executor.submit(() -> {
                    entered.countDown();
                    return service.save(owner, tenScenes("둘째 저장"), null);
                });
                writes.add(second);
                try {
                    assertTrue(entered.await(5, TimeUnit.SECONDS));
                    assertThrows(TimeoutException.class, () -> second.get(300, TimeUnit.MILLISECONDS));
                    assertEquals("첫 저장", service.get(owner).get(0).dialogue());
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                    throw new IllegalStateException(e);
                }
            });
            assertEquals(10, writes.get(0).get(10, TimeUnit.SECONDS).size());
            List<StudioScene> finalScenes = service.get(owner);
            assertEquals(10, finalScenes.size());
            for (int i = 0; i < 10; i++) {
                assertEquals(i, finalScenes.get(i).displayOrder());
                assertEquals("둘째 저장", finalScenes.get(i).dialogue());
            }
        } finally {
            executor.shutdownNow();
            assertTrue(executor.awaitTermination(15, TimeUnit.SECONDS));
        }
    }

    /** AI작성: 테스트용 허구 회원을 만들고 정리 대상으로 기록한다. */
    private long member() {
        String suffix = UUID.randomUUID().toString().replace("-", "");
        String email = "scene-" + suffix + "@example.invalid";
        jdbc.update("INSERT INTO member(email,nickname,password_hash) VALUES(?,?,?)", email, suffix, "test-only");
        long memberId = jdbc.queryForObject("SELECT member_id FROM member WHERE email=?", Long.class, email);
        fixtures.add(memberId);
        return memberId;
    }

    /** AI작성: 요청 전체 저장의 경계 개수를 준비한다. */
    private StudioScene.Save tenScenes(String dialogue) {
        return new StudioScene.Save(Collections.nCopies(10, new StudioScene.Input(null, null, dialogue)));
    }

    /** AI작성: 회원 소유 원본의 실제 저장 개수를 확인한다. */
    private int countImages(long memberId) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM studio_character_image WHERE member_id=?", Integer.class, memberId);
    }

    /** AI작성: 이미지 검증기를 통과하는 테스트 원본을 메모리에서 생성한다. */
    private MockMultipartFile image() throws Exception {
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(1, 1, BufferedImage.TYPE_INT_RGB), "png", bytes);
        return new MockMultipartFile("images", "scene.png", "image/png", bytes.toByteArray());
    }

    /** AI작성: UTF-8 JSON을 multipart 설정 파트로 전달한다. */
    private MockMultipartFile settings(String json) {
        return new MockMultipartFile("settings", "", "application/json", json.getBytes(java.nio.charset.StandardCharsets.UTF_8));
    }
}
