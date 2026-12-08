package com.siha.cutsai.common.security;

import com.siha.cutsai.common.jwt.JwtProvider;
import com.siha.cutsai.member.mapper.MemberMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.util.StringUtils;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.List;

@Configuration
public class SecurityConfig {
    private final JwtAuthenticationEntryPoint authenticationEntryPoint;

    public SecurityConfig(JwtAuthenticationEntryPoint authenticationEntryPoint) {
        this.authenticationEntryPoint = authenticationEntryPoint;
    }

    /** AI작성: 세션을 사용하지 않는 JWT 보안 규칙과 공개 API를 등록한다. */
    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http, JwtProvider jwtProvider, MemberMapper memberMapper) throws Exception {
        return http
                .csrf(AbstractHttpConfigurer::disable)
                .cors(Customizer.withDefaults())
                .formLogin(AbstractHttpConfigurer::disable)
                .httpBasic(AbstractHttpConfigurer::disable)
                .logout(AbstractHttpConfigurer::disable)
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        // AI작성: 소재 관리 API는 서버에서 관리자 권한을 강제한다.
                        .requestMatchers("/api/admin/sound-effects/**", "/api/admin/sound-effects").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.POST, "/api/auth/login", "/api/auth/refresh",
                                "/api/auth/register", "/api/auth/account-recoveries", "/api/auth/email-verifications",
                                "/api/auth/email-verifications/verify", "/api/auth/email-verifications/resend",
                                "/api/auth/password-resets", "/api/dialogues/check", "/api/dialogues/split").permitAll()
                        // AI작성: 공개 카탈로그의 이미지도 로그인 없이 미리보고 내려받는다.
                        .requestMatchers(HttpMethod.GET, "/api/onomatopoeias", "/api/sound-effects", "/api/sound-effects/categories", "/api/sound-effects/*/file").permitAll()
                        // AI작성: 초대 미리보기만 공개하며 참여 요청과 작업방 API는 인증을 요구한다.
                        .requestMatchers(HttpMethod.GET, "/api/team-invitations/*").permitAll()
                        // AI작성: 사전 JSON은 비회원 화면이 읽는 공개 정적 파일이다.
                        .requestMatchers(HttpMethod.GET, "/dictionary.json", "/dictionary-*.json").permitAll()
                        .anyRequest().authenticated())
                .exceptionHandling(ex -> ex.authenticationEntryPoint(authenticationEntryPoint))
                .addFilterBefore(new JwtAuthenticationFilter(jwtProvider, memberMapper), UsernamePasswordAuthenticationFilter.class)
                .build();
    }

    /** AI작성: 회원가입과 로그인에서 재사용할 BCrypt 비밀번호 인코더를 제공한다. */
    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    /** AI작성: 운영 프런트 주소에서 보낸 인증 쿠키와 API 요청을 허용한다. */
    @Bean
    CorsConfigurationSource corsConfigurationSource(
            @Value("${cutsai.cors.allowed-origins:${CUTSAI_CORS_ALLOWED_ORIGINS:}}") String origins) {
        CorsConfiguration configuration = new CorsConfiguration();
        configuration.setAllowedOrigins(List.of(StringUtils.tokenizeToStringArray(origins, ",")));
        configuration.setAllowedMethods(List.of("GET", "HEAD", "POST", "PUT", "PATCH", "DELETE"));
        configuration.setAllowedHeaders(List.of("Authorization", "Content-Type", "X-Refresh-Transport", "Cache-Control"));
        configuration.setExposedHeaders(List.of("Content-Disposition"));
        configuration.setAllowCredentials(true);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/api/**", configuration);
        source.registerCorsConfiguration("/dictionary.json", configuration);
        source.registerCorsConfiguration("/dictionary-*.json", configuration);
        return source;
    }
}
