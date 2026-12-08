package com.siha.cutsai;

import com.siha.cutsai.common.jwt.JwtProvider;
import com.siha.cutsai.member.mapper.MemberMapper;
import com.siha.cutsai.soundeffect.mapper.SoundEffectMapper;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * AI작성: 실제 보안 필터와 HTTP 경로에서 관리자 권한 경계를 검증한다.
 */
@SpringBootTest
class SoundEffectSecurityIntegrationTest {
    @Autowired
    private WebApplicationContext context;
    @Autowired
    private JwtProvider jwt;
    @MockitoBean
    private MemberMapper members;
    @MockitoBean
    private SoundEffectMapper soundEffects;

    /**
     * AI작성: 테스트에서만 사용할 임시 서명 키를 생성한다.
     */
    @DynamicPropertySource
    static void signingKey(DynamicPropertyRegistry properties) {
        byte[] key = new byte[32];
        new SecureRandom().nextBytes(key);
        properties.add("jwt.secret", () -> Base64.getEncoder().encodeToString(key));
    }

    /**
     * AI작성: 비회원도 서버에 등록된 분류를 조회할 수 있다.
     */
    @Test
    void publicCategoriesAreAvailableWithoutLogin() throws Exception {
        when(soundEffects.categories()).thenReturn(java.util.List.of(new SoundEffectMapper.Category(1, "동작")));
        var mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        mvc.perform(get("/api/sound-effects/categories"))
                .andExpect(status().isOk())
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$[0].name").value("동작"));
    }

    /**
     * AI작성: 비회원·일반 회원·관리자와 권한 해제 후 같은 토큰의 접근을 비교한다.
     */
    @Test
    void verifiesAdminAccessAndRevocation() throws Exception {
        when(members.findTokenState(1)).thenReturn(Optional.of(new MemberMapper.TokenState(true, 0)));
        when(members.findTokenState(2)).thenReturn(Optional.of(new MemberMapper.TokenState(true, 0)));
        when(members.isAdmin(1)).thenReturn(true, false);
        when(members.isAdmin(2)).thenReturn(false);
        String admin = jwt.createAccessToken(1, Instant.now());
        String member = jwt.createAccessToken(2, Instant.now());
        var mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        mvc.perform(get("/api/admin/sound-effects")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/admin/sound-effects").header("Authorization", "Bearer " + member))
                .andExpect(status().isForbidden());
        mvc.perform(multipart("/api/admin/sound-effects")
                .file(new MockMultipartFile("file", "sample.png", "image/png", new byte[]{1}))
                .header("Authorization", "Bearer " + member)).andExpect(status().isForbidden());
        mvc.perform(get("/api/admin/sound-effects").header("Authorization", "Bearer " + admin))
                .andExpect(status().isOk());
        mvc.perform(get("/api/admin/sound-effects").header("Authorization", "Bearer " + admin))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/sound-effects/7/file")).andExpect(status().isNotFound());
    }
}
