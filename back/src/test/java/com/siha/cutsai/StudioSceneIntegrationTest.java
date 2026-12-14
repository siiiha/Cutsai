package com.siha.cutsai;

import com.siha.cutsai.common.jwt.JwtProvider;
import com.siha.cutsai.member.dto.StudioScene;
import com.siha.cutsai.member.mapper.MemberMapper;
import com.siha.cutsai.member.mapper.StudioSceneMapper;
import java.time.Instant;
import java.util.Base64;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** AI작성: 실제 JWT와 요청 검증을 적용하고 DB 저장소만 대체해 장면 접근을 검증한다. */
@SpringBootTest
class StudioSceneIntegrationTest {
    private static final String PATH = "/api/account/studio-profile/scenes";
    @Autowired private WebApplicationContext context;
    @Autowired private JwtProvider jwt;
    @MockitoBean private MemberMapper members;
    @MockitoBean private StudioSceneMapper scenes;
    // AI작성: HTTP 검증에서는 실제 DB 연결 대신 트랜잭션 경계를 대체한다.
    @MockitoBean private org.springframework.transaction.PlatformTransactionManager transactions;
    private MockMvc mvc;
    private String token;

    /** AI작성: 테스트 전용 서명 키를 메모리에서 생성한다. */
    @DynamicPropertySource
    static void key(DynamicPropertyRegistry properties) {
        byte[] key = new byte[32];
        new java.security.SecureRandom().nextBytes(key);
        properties.add("jwt.secret", () -> Base64.getEncoder().encodeToString(key));
    }

    /** AI작성: 인증된 본인 회원과 빈 장면을 준비한다. */
    @BeforeEach
    void setup() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        when(members.findAuthenticationState(1)).thenReturn(Optional.of(new MemberMapper.AuthenticationState(true, 0, false)));
        when(scenes.lockMember(1)).thenReturn(Optional.of(1L));
        when(scenes.findAll(1)).thenReturn(List.of());
        token = "Bearer " + jwt.createAccessToken(1, Instant.now());
    }

    /** AI작성: 조회와 변경, 이미지 모두 미인증 요청을 거절한다. */
    @Test
    void requiresAuthentication() throws Exception {
        mvc.perform(get(PATH)).andExpect(status().isUnauthorized());
        mvc.perform(multipart(PATH).file(settings("{\"scenes\":[]}"))).andExpect(status().isUnauthorized());
        mvc.perform(delete(PATH + "/1")).andExpect(status().isUnauthorized());
        mvc.perform(get(PATH + "/images/1")).andExpect(status().isUnauthorized());
    }

    /** AI작성: 외부 회원 번호 파라미터를 무시하고 본인 목록만 조회한다. */
    @Test
    void usesAuthenticatedOwner() throws Exception {
        mvc.perform(get(PATH).param("memberId", "2").header("Authorization", token))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data").isEmpty())
                .andExpect(header().string("Cache-Control", "no-store"));
        verify(scenes).findAll(1);
        verify(scenes, never()).findAll(2);
        mvc.perform(get(PATH + "/images/99").header("Authorization", token)).andExpect(status().isNotFound());
        mvc.perform(delete(PATH + "/99").header("Authorization", token)).andExpect(status().isNotFound());
    }

    /** AI작성: 중첩 목록의 길이와 null, 음수 참조를 HTTP 계층에서 검증한다. */
    @Test
    void validatesNestedSettings() throws Exception {
        for (String json : List.of("{}", "{\"scenes\":[null]}", "{\"scenes\":[{\"fileIndex\":-1}]}",
                "{\"scenes\":[{\"dialogue\":\"" + "가".repeat(101) + "\"}]}")) {
            mvc.perform(multipart(PATH).file(settings(json)).header("Authorization", token))
                    .andExpect(status().isBadRequest());
        }
        verify(scenes, never()).deleteAll(anyLong());
    }

    /** AI작성: 장면 저장 요청을 공통 응답으로 반환한다. */
    @Test
    void savesDialogue() throws Exception {
        mvc.perform(multipart(PATH).file(settings("{\"scenes\":[{\"dialogue\":\"안녕\"}]}"))
                        .header("Authorization", token)).andExpect(status().isOk());
        verify(scenes).insertScene(1, null, "안녕", 0, null);
    }

    /** AI작성: JSON 파트를 올바른 콘텐츠 유형으로 만든다. */
    private MockMultipartFile settings(String json) {
        return new MockMultipartFile("settings", "", "application/json", json.getBytes(java.nio.charset.StandardCharsets.UTF_8));
    }
}
