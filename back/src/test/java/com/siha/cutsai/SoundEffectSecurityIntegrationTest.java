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
        // AI작성: 같은 토큰도 요청마다 DB에서 읽은 최신 관리자 권한을 적용한다.
        when(members.findAuthenticationState(1)).thenReturn(
                Optional.of(new MemberMapper.AuthenticationState(true, 0, true)),
                Optional.of(new MemberMapper.AuthenticationState(true, 0, false)));
        when(members.findAuthenticationState(2)).thenReturn(
                Optional.of(new MemberMapper.AuthenticationState(true, 0, false)));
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
        // AI작성: 인증된 네 요청에서 회원 조회는 각각 한 번만 수행한다.
        org.mockito.Mockito.verify(members, org.mockito.Mockito.times(2)).findAuthenticationState(1);
        org.mockito.Mockito.verify(members, org.mockito.Mockito.times(2)).findAuthenticationState(2);
        org.mockito.Mockito.verify(members, org.mockito.Mockito.never()).findTokenState(org.mockito.ArgumentMatchers.anyLong());
        org.mockito.Mockito.verify(members, org.mockito.Mockito.never()).isAdmin(org.mockito.ArgumentMatchers.anyLong());
    }
    /** AI작성: 탈퇴·버전 불일치·없는 회원은 관리자 플래그와 관계없이 인증을 거절한다. */
    @Test
    void rejectsInactiveStaleAndMissingAccounts() throws Exception {
        when(members.findAuthenticationState(1)).thenReturn(
                Optional.of(new MemberMapper.AuthenticationState(false, 0, true)),
                Optional.of(new MemberMapper.AuthenticationState(true, 1, true)),
                Optional.empty());
        String token = "Bearer " + jwt.createAccessToken(1, Instant.now());
        var mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        for (int i = 0; i < 3; i++) {
            mvc.perform(get("/api/admin/sound-effects").header("Authorization", token))
                    .andExpect(status().isUnauthorized());
        }
        org.mockito.Mockito.verify(members, org.mockito.Mockito.times(3)).findAuthenticationState(1);
        org.mockito.Mockito.verify(members, org.mockito.Mockito.never()).findTokenState(org.mockito.ArgumentMatchers.anyLong());
        org.mockito.Mockito.verify(members, org.mockito.Mockito.never()).isAdmin(org.mockito.ArgumentMatchers.anyLong());
    }

}
