package com.siha.cutsai;

import com.siha.cutsai.common.jwt.JwtProvider;
import com.siha.cutsai.member.mapper.MemberMapper;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** AI작성: 비밀번호 갱신으로 DB 버전이 변경된 뒤 실제 JWT 필터의 접근 차단을 확인한다. */
@SpringBootTest
class PasswordChangeTokenInvalidationTest {
    @Autowired private WebApplicationContext context;
    @Autowired private JwtProvider jwt;
    @MockitoBean private MemberMapper members;

    /** AI작성: 실제 계정·키 없이 테스트 전용 서명 키를 생성한다. */
    @DynamicPropertySource
    static void signingKey(DynamicPropertyRegistry properties) {
        byte[] key = new byte[32];
        new SecureRandom().nextBytes(key);
        properties.add("jwt.secret", () -> Base64.getEncoder().encodeToString(key));
    }

    /** AI작성: 버전 변경 전 정상 토큰은 변경 후 거부하고 새 버전 토큰은 허용한다. */
    @Test
    void rejectsPreviousVersionAndAcceptsNewVersion() throws Exception {
        var mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        String path = "/api/members/me";
        String oldToken = "Bearer " + jwt.createAccessToken(1L, Instant.now(), 0);
        when(members.findAuthenticationState(1L))
                .thenReturn(Optional.of(new MemberMapper.AuthenticationState(true, 0, false)));
        // AI작성: 서비스의 404 응답으로 인증을 통과해 컨트롤러까지 도달했음을 확인한다.
        when(members.findById(1L)).thenReturn(Optional.empty());
        mvc.perform(get(path).header("Authorization", oldToken)).andExpect(status().isNotFound());
        when(members.findAuthenticationState(1L))
                .thenReturn(Optional.of(new MemberMapper.AuthenticationState(true, 1, false)));
        // AI작성: 보호 경로에서는 이전 버전 토큰이 컨트롤러에 도달하기 전에 거부된다.
        mvc.perform(get("/api/members/me").header("Authorization", oldToken))
                .andExpect(status().isUnauthorized());
        when(members.findById(1L)).thenReturn(Optional.empty());
        mvc.perform(get("/api/members/me").header("Authorization",
                        "Bearer " + jwt.createAccessToken(1L, Instant.now(), 1)))
                .andExpect(status().isNotFound());
    }
}
