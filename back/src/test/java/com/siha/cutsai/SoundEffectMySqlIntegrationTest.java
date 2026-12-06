package com.siha.cutsai;

import com.siha.cutsai.common.jwt.JwtProvider;
import com.siha.cutsai.soundeffect.mapper.SoundEffectMapper;
import com.siha.cutsai.soundeffect.service.DatabaseSoundEffectStorage;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.SecureRandom;
import java.sql.DriverManager;
import java.time.Instant;
import java.util.Base64;
import java.util.Properties;
import java.util.UUID;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.context.WebApplicationContext;
import tools.jackson.databind.ObjectMapper;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * AI작성: 별도 임시 MySQL 스키마에서 인증부터 업로드와 공개 파일 접근까지 확인한다.
 */
@SpringBootTest
@EnabledIfEnvironmentVariable(named = "CUTSAI_MYSQL_ISOLATED", matches = "true")
class SoundEffectMySqlIntegrationTest {
    private static final String PROVIDED_SCHEMA = System.getenv("CUTSAI_SFX_TEST_DB");
    private static final String SCHEMA = PROVIDED_SCHEMA == null || PROVIDED_SCHEMA.isBlank()
            ? "cutsai_sfx_test_" + UUID.randomUUID().toString().replace("-", "") : PROVIDED_SCHEMA;
    private static final Properties CONFIG = new Properties();
    private static Path storageDir;
    private static boolean schemaCreated;
    private static boolean emptySchemaConfirmed;
    @Autowired
    private WebApplicationContext context;
    @Autowired
    private JdbcTemplate jdbc;
    @Autowired
    private JwtProvider jwt;
    @Autowired
    private SoundEffectMapper soundEffectMapper;
    @Autowired
    private PlatformTransactionManager transactionManager;

    /**
     * AI작성: 이름이 무작위인 격리 스키마와 임시 저장소를 테스트 실행 때만 만든다.
     */
    @DynamicPropertySource
    static void setup(DynamicPropertyRegistry registry) throws Exception {
        if (!SCHEMA.matches("[A-Za-z0-9_]{1,64}") || SCHEMA.equalsIgnoreCase("cutsai")) {
            throw new IllegalArgumentException("An isolated test database is required");
        }
        try (InputStream input = Files.newInputStream(Path.of(".env"))) {
            CONFIG.load(input);
        }
        String username = System.getenv().getOrDefault("DB_USERNAME", CONFIG.getProperty("DB_USERNAME"));
        String password = System.getenv().getOrDefault("PASSWORD", CONFIG.getProperty("PASSWORD"));
        String base = "jdbc:mysql://localhost:3306/";
        try (var connection = DriverManager.getConnection(base, username,
                password); var statement = connection.createStatement()) {
            if (PROVIDED_SCHEMA == null || PROVIDED_SCHEMA.isBlank()) {
                statement.execute("CREATE DATABASE `" + SCHEMA + "` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
                schemaCreated = true;
            } else {
                try (var query = connection.prepareStatement(
                        "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = ?")) {
                    query.setString(1, SCHEMA);
                    try (var result = query.executeQuery()) {
                        if (!result.next() || result.getLong(1) != 0) {
                            throw new IllegalStateException("Test database must be empty");
                        }
                    }
                }
                emptySchemaConfirmed = true;
            }
            statement.execute("USE `" + SCHEMA + "`");
            // AI작성: 기존 회원 스키마에서 시작해 실제 마이그레이션을 적용한다.
            String schema = Files.readString(Path.of("src/main/resources/db/schema.sql"), StandardCharsets.UTF_8)
                    .replace("USE cutsai;", "");
            String originalMember = schema.substring(0, schema.indexOf(';'))
                    .replace("is_admin BOOLEAN NOT NULL DEFAULT FALSE,", "");
            statement.execute(originalMember);
            String migration = Files.readString(Path.of("src/main/resources/db/sound-effect-management-migration.sql"),
                    StandardCharsets.UTF_8);
            for (String command : migration.split(";")) {
                if (!command.isBlank()) {
                    statement.execute(command);
                }
            }
            String optional = Files.readString(
                    Path.of("src/main/resources/db/sound-effect-optional-metadata-migration.sql"),
                    StandardCharsets.UTF_8);
            for (String command : optional.split(";")) {
                if (!command.isBlank()) {
                    statement.execute(command);
                }
            }
            String fileMigration = Files.readString(
                    Path.of("src/main/resources/db/sound-effect-file-storage-migration.sql"), StandardCharsets.UTF_8);
            for (String command : fileMigration.split(";")) {
                if (!command.isBlank()) {
                    statement.execute(command);
                }
            }
        }
        storageDir = Files.createTempDirectory("cutsai-sfx-test-");
        byte[] key = new byte[32];
        new SecureRandom().nextBytes(key);
        registry.add("spring.datasource.url",
                () -> base + SCHEMA + "?serverTimezone=Asia/Seoul&characterEncoding=UTF-8");
        registry.add("spring.datasource.username", () -> username);
        registry.add("spring.datasource.password", () -> password);
        registry.add("jwt.secret", () -> Base64.getEncoder().encodeToString(key));
        registry.add("cutsai.sound-effects.storage-dir", () -> storageDir.toString());
        registry.add("cutsai.sound-effects.storage", () -> "database");
    }

    /**
     * AI작성: 테스트가 만든 이름의 스키마와 임시 저장 파일만 정리한다.
     */
    @AfterAll
    static void cleanup() throws Exception {
        if (!SCHEMA.matches("[A-Za-z0-9_]{1,64}") || SCHEMA.equalsIgnoreCase("cutsai")) {
            throw new IllegalStateException("Unexpected test schema");
        }
        String username = System.getenv().getOrDefault("DB_USERNAME", CONFIG.getProperty("DB_USERNAME"));
        String password = System.getenv().getOrDefault("PASSWORD", CONFIG.getProperty("PASSWORD"));
        if (schemaCreated || emptySchemaConfirmed) {
            try (var connection = DriverManager.getConnection("jdbc:mysql://localhost:3306/", username,
                    password); var statement = connection.createStatement()) {
                if (schemaCreated) {
                    if (!SCHEMA.matches("cutsai_sfx_test_[a-f0-9]{32}")) {
                        throw new IllegalStateException("Unexpected generated schema");
                    }
                    statement.execute("DROP DATABASE IF EXISTS `" + SCHEMA + "`");
                } else {
                    statement.execute("USE `" + SCHEMA + "`");
                    for (String table : new String[]{"sound_effect_file", "sound_effect_tag", "sound_effect",
                            "sound_effect_category", "episode_schedule", "refresh_token", "email_verification",
                            "login_rate_limit", "member"}) {
                        statement.execute("DROP TABLE IF EXISTS `" + table + "`");
                    }
                }
            }
        }
        if (storageDir != null && storageDir.getFileName().toString().startsWith("cutsai-sfx-test-")) {
            try (var files = Files.list(storageDir)) {
                for (Path file : files.toList()) {
                    Files.deleteIfExists(file);
                }
            }
            Files.deleteIfExists(storageDir);
        }
    }

    /**
     * AI작성: DB 파일은 같은 트랜잭션에서 저장과 롤백 및 삭제가 적용된다.
     */
    @Test
    void databaseStorageSupportsTransactions() throws Exception {
        DatabaseSoundEffectStorage database = new DatabaseSoundEffectStorage(soundEffectMapper);
        MockMultipartFile file = new MockMultipartFile("file", "input.png", "image/png", new byte[]{1, 2, 3});
        TransactionTemplate transaction = new TransactionTemplate(transactionManager);
        String key = transaction.execute(status -> {
            try {
                return database.save(file);
            } catch (java.io.IOException e) {
                throw new java.io.UncheckedIOException(e);
            }
        });
        assertArrayEquals(file.getBytes(), database.load(key).getContentAsByteArray());
        transaction.executeWithoutResult(status -> {
            database.delete(key);
            status.setRollbackOnly();
        });
        assertArrayEquals(file.getBytes(), database.load(key).getContentAsByteArray());
        transaction.executeWithoutResult(status -> database.delete(key));
        assertThrows(java.io.IOException.class, () -> database.load(key));
    }

    /**
     * AI작성: 회원 권한, PNG 등록, 공개 전후 조회와 파일 접근을 실제 HTTP 필터와 DB에서 확인한다.
     */
    @Test
    void administratorCanPublishOnlyValidatedPng() throws Exception {
        jdbc.update("INSERT INTO member(email,nickname,password_hash,is_admin) VALUES (?,?,?,?)",
                "admin@example.invalid", "admin-test", "test", true);
        jdbc.update("INSERT INTO member(email,nickname,password_hash,is_admin) VALUES (?,?,?,?)",
                "member@example.invalid", "member-test", "test", false);
        long admin = jdbc.queryForObject("SELECT member_id FROM member WHERE nickname=?", Long.class, "admin-test");
        long member = jdbc.queryForObject("SELECT member_id FROM member WHERE nickname=?", Long.class, "member-test");
        String adminToken = jwt.createAccessToken(admin, Instant.now());
        String memberToken = jwt.createAccessToken(member, Instant.now());
        var mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();

        mvc.perform(get("/api/admin/sound-effects")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/admin/sound-effects").header("Authorization", "Bearer " + memberToken))
                .andExpect(status().isForbidden());
        var bytes = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(2, 2, BufferedImage.TYPE_INT_ARGB), "png", bytes);
        var file = new MockMultipartFile("file", "sample.png", "image/png", bytes.toByteArray());
        var response = mvc.perform(multipart("/api/admin/sound-effects").file(file)
                        .param("categoryId", "2").param("name", "테스트 충돌").param("tags", "강함")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isCreated()).andReturn().getResponse();
        long id = new ObjectMapper().readTree(response.getContentAsString()).get("id").asLong();
        mvc.perform(get("/api/admin/sound-effects").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].item.name").value("테스트 충돌"))
                .andExpect(jsonPath("$[0].item.isPublic").value(true))
                .andExpect(jsonPath("$[0].tags[0]").value("강함"));
        // AI작성: 다른 환경에 남아 있을 수 있는 기존 비공개 소재는 자동 공개하지 않는다.
        jdbc.update("UPDATE sound_effect SET is_public = FALSE WHERE sound_effect_id = ?", id);
        mvc.perform(get("/api/sound-effects")).andExpect(status().isOk()).andExpect(jsonPath("$.total").value(0));
        mvc.perform(get("/api/admin/sound-effects").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
        jdbc.update("UPDATE sound_effect SET is_public = TRUE WHERE sound_effect_id = ?", id);
        jdbc.update("UPDATE sound_effect SET creator = ?, source = ?, permission_basis = ? WHERE sound_effect_id = ?",
                "보존 제작자", "보존 출처", "보존 근거", id);
        mvc.perform(get("/api/sound-effects").param("q", "강함").param("category", "충격"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(1));
        byte[] actual = mvc.perform(get("/api/sound-effects/" + id + "/file")).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsByteArray();
        assertArrayEquals(bytes.toByteArray(), actual);
        mvc.perform(patch("/api/admin/sound-effects/" + id).contentType("application/json")
                .content("{\"categoryId\":2,\"name\":\"수정 충돌\",\"tags\":\"강함,전투\"}")
                .header("Authorization", "Bearer " + adminToken)).andExpect(status().isNoContent());
        // AI작성: 수정 후에도 공개 목록과 원본 파일을 비회원이 사용할 수 있다.
        mvc.perform(get("/api/sound-effects/" + id + "/file")).andExpect(status().isOk());
        mvc.perform(get("/api/sound-effects").param("q", "수정 충돌"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(1));
        mvc.perform(patch("/api/admin/sound-effects/" + id + "/visibility").contentType("application/json")
                        .content("{\"isPublic\":false}").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isNotFound());
        mvc.perform(get("/api/admin/sound-effects").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].item.name").value("수정 충돌"))
                .andExpect(jsonPath("$[0].item.isPublic").value(true));
        assertEquals("보존 제작자",
                jdbc.queryForObject("SELECT creator FROM sound_effect WHERE sound_effect_id = ?", String.class, id));
        assertEquals("보존 근거",
                jdbc.queryForObject("SELECT permission_basis FROM sound_effect WHERE sound_effect_id = ?", String.class,
                        id));
        String storageKey = jdbc.queryForObject("SELECT storage_key FROM sound_effect WHERE sound_effect_id = ?",
                String.class, id);
        // AI작성: 개발 환경에서는 실제 PNG 바이트가 DB 파일 테이블에 저장된다.
        assertArrayEquals(bytes.toByteArray(), jdbc.queryForObject(
                "SELECT content FROM sound_effect_file WHERE storage_key = ?", byte[].class, storageKey));
        mvc.perform(delete("/api/admin/sound-effects/" + id)).andExpect(status().isUnauthorized());
        mvc.perform(delete("/api/admin/sound-effects/" + id).header("Authorization", "Bearer " + memberToken))
                .andExpect(status().isForbidden());
        mvc.perform(delete("/api/admin/sound-effects/" + id).header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isNoContent());
        assertEquals(0,
                jdbc.queryForObject("SELECT COUNT(*) FROM sound_effect WHERE sound_effect_id = ?", Integer.class, id));
        assertEquals(0,
                jdbc.queryForObject("SELECT COUNT(*) FROM sound_effect_tag WHERE sound_effect_id = ?", Integer.class,
                        id));
        assertEquals(0,
                jdbc.queryForObject("SELECT COUNT(*) FROM sound_effect_file WHERE storage_key = ?", Integer.class,
                        storageKey));
        mvc.perform(delete("/api/admin/sound-effects/" + id).header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isNotFound());
        jdbc.update("UPDATE member SET is_admin = FALSE WHERE member_id = ?", admin);
        mvc.perform(get("/api/admin/sound-effects").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isForbidden());
    }
}
