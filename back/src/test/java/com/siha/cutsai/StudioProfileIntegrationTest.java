package com.siha.cutsai;

import com.siha.cutsai.common.jwt.JwtProvider;
import com.siha.cutsai.member.dto.StudioProfile;
import com.siha.cutsai.member.dto.StudioProfile.ImageKind;
import com.siha.cutsai.member.mapper.MemberMapper;
import com.siha.cutsai.member.mapper.StudioProfileMapper;
import com.siha.cutsai.member.service.AccountService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.time.Instant;
import java.util.Base64;
import java.util.Optional;

import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** AI작성: 실제 JWT 필터와 multipart 요청을 사용하고 DB 경계만 대체한다. */
@SpringBootTest
class StudioProfileIntegrationTest {
    private static final String PATH = "/api/account/studio-profile";
    @Autowired private WebApplicationContext context;
    @Autowired private JwtProvider jwt;
    @MockitoBean private MemberMapper members;
    @MockitoBean private StudioProfileMapper profiles;
    @MockitoBean private AccountService accounts;
    private MockMvc mvc;
    private String ownerToken;
    private String otherToken;

    @DynamicPropertySource
    static void signingKey(DynamicPropertyRegistry properties) {
        byte[] key = new byte[32];
        new java.security.SecureRandom().nextBytes(key);
        properties.add("jwt.secret", () -> Base64.getEncoder().encodeToString(key));
    }

    /** AI작성: 테스트 회원별 JWT와 설정 조회 결과를 준비한다. */
    @BeforeEach
    void setUp() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        when(members.findAuthenticationState(1)).thenReturn(Optional.of(new MemberMapper.AuthenticationState(true, 0, false)));
        when(members.findAuthenticationState(2)).thenReturn(Optional.of(new MemberMapper.AuthenticationState(true, 0, false)));
        ownerToken = "Bearer " + jwt.createAccessToken(1, Instant.now());
        otherToken = "Bearer " + jwt.createAccessToken(2, Instant.now());
        when(profiles.find(1)).thenReturn(Optional.of(new StudioProfile("작가", null, null, null, null, false, false, false)));
        when(profiles.find(2)).thenReturn(Optional.of(new StudioProfile("다른작가", null, null, null, null, false, false, false)));
    }

    /** AI작성: 기본 상태와 이미지 요청이 로그인 회원에게만 귀속되는지 확인한다. */
    @Test
    void readsOnlyOwnSettingsAndImage() throws Exception {
        byte[] png = png();
        when(profiles.findImage(1, ImageKind.AVATAR)).thenReturn(Optional.of(new StudioProfile.Image("image/png", png)));
        mvc.perform(get(PATH)).andExpect(status().isUnauthorized());
        mvc.perform(get(PATH + "/images/AVATAR")).andExpect(status().isUnauthorized());
        mvc.perform(get(PATH).param("memberId", "2").header("Authorization", ownerToken))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.nickname").value("작가"))
                .andExpect(jsonPath("$.data.hasAvatar").value(false));
        mvc.perform(get(PATH + "/images/AVATAR").header("Authorization", ownerToken))
                .andExpect(status().isOk()).andExpect(content().bytes(png)).andExpect(header().string("Cache-Control", "no-store"));
        mvc.perform(get(PATH + "/images/AVATAR").param("memberId", "1").header("Authorization", otherToken))
                .andExpect(status().isNotFound());
    }

    /** AI작성: 파일 없는 저장은 이미지를 유지하고 복원은 지정된 종류만 삭제한다. */
    @Test
    void keepsImagesUnlessExplicitlyChanged() throws Exception {
        mvc.perform(multipart(PATH).file(settings(false, false)).header("Authorization", ownerToken))
                .andExpect(status().isOk());
        verify(accounts).changeNickname(1, "작가");
        verify(profiles).save(1, false, null, "작업 중", null, null);
        verify(profiles, never()).saveImage(anyLong(), any(), any());
        verify(profiles, never()).deleteImage(anyLong(), any());

        byte[] png = png();
        mvc.perform(multipart(PATH).file(settings(true, false))
                        .file(new MockMultipartFile("characterImage", "character.png", "image/png", png))
                        .header("Authorization", ownerToken))
                .andExpect(status().isOk());
        verify(profiles).deleteImage(1, ImageKind.AVATAR);
        verify(profiles).saveImage(eq(1L), eq(ImageKind.CHARACTER), argThat(image ->
                "image/png".equals(image.mediaType()) && java.util.Arrays.equals(png, image.content())));
        verify(profiles, never()).deleteImage(1, ImageKind.CHARACTER);

        mvc.perform(multipart(PATH).file(settings(false, true))
                        .file(new MockMultipartFile("avatar", "avatar.png", "image/png", png))
                        .header("Authorization", ownerToken))
                .andExpect(status().isOk());
        verify(profiles).saveImage(eq(1L), eq(ImageKind.AVATAR), any());
        verify(profiles).deleteImage(1, ImageKind.CHARACTER);
    }

    /** AI작성: 잘못된 파일이나 용량 초과가 닉네임 변경 전에 거절되는지 확인한다. */
    @Test
    void rejectsInvalidImageBeforeAnyWrites() throws Exception {
        mvc.perform(multipart(PATH).file(settings(false, false))
                        .file(new MockMultipartFile("avatar", "fake.png", "image/png", new byte[] {1, 2}))
                        .header("Authorization", ownerToken))
                .andExpect(status().isBadRequest());
        mvc.perform(multipart(PATH).file(settings(false, false))
                        .file(new MockMultipartFile("avatar", "large.png", "image/png", new byte[5 * 1024 * 1024 + 1]))
                        .header("Authorization", ownerToken))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(accounts, profiles);
    }

    /** AI작성: 배경 저장과 삭제, 본인 이미지 조회와 잘못된 파일을 검증한다. */
    @Test
    void managesBackground() throws Exception {
        byte[] png = png();
        mvc.perform(multipart(PATH).file(settings(false, false))
                        .file(new MockMultipartFile("background", "background.png", "image/png", png))
                        .header("Authorization", ownerToken)).andExpect(status().isOk());
        verify(profiles).saveImage(eq(1L), eq(ImageKind.BACKGROUND), argThat(image ->
                "image/png".equals(image.mediaType()) && java.util.Arrays.equals(png, image.content())));
        when(profiles.findImage(1, ImageKind.BACKGROUND)).thenReturn(Optional.of(new StudioProfile.Image("image/png", png)));
        mvc.perform(get(PATH + "/images/BACKGROUND").header("Authorization", ownerToken))
                .andExpect(status().isOk()).andExpect(content().bytes(png));
        mvc.perform(get(PATH + "/images/BACKGROUND").header("Authorization", otherToken)).andExpect(status().isNotFound());
        String reset = "{\"nickname\":\"작가\",\"resetAvatar\":false,\"resetCharacterImage\":false,\"resetBackground\":true}";
        MockMultipartFile resetSettings = new MockMultipartFile("settings", "settings.json", "application/json", reset.getBytes(java.nio.charset.StandardCharsets.UTF_8));
        mvc.perform(multipart(PATH).file(resetSettings).header("Authorization", ownerToken)).andExpect(status().isOk());
        verify(profiles).deleteImage(1, ImageKind.BACKGROUND);
        mvc.perform(multipart(PATH).file(settings(false, false))
                        .file(new MockMultipartFile("background", "fake.png", "image/png", new byte[] {1, 2}))
                        .header("Authorization", ownerToken)).andExpect(status().isBadRequest());
    }

    /** AI작성: 기존 긴 소개는 유지하고 새로 입력한 22자 초과 소개는 거절한다. */
    @Test
    void keepsUnchangedLegacyStatusMessage() throws Exception {
        String legacy = "가".repeat(23);
        when(profiles.find(1)).thenReturn(Optional.of(new StudioProfile("작가", null, legacy, null, null, false, false, false)));
        String json = "{\"nickname\":\"작가\",\"statusMessage\":\"" + legacy
                + "\",\"resetAvatar\":false,\"resetCharacterImage\":false}";
        var part = new MockMultipartFile("settings", "settings.json", "application/json", json.getBytes(java.nio.charset.StandardCharsets.UTF_8));
        mvc.perform(multipart(PATH).file(part)
                        .file(new MockMultipartFile("background", "background.png", "image/png", png()))
                        .header("Authorization", ownerToken)).andExpect(status().isOk());
        verify(profiles).save(1, false, null, legacy, null, null);
        verify(profiles).saveImage(eq(1L), eq(ImageKind.BACKGROUND), any());

        clearInvocations(profiles);
        String changed = json.replace(legacy, "나".repeat(23));
        var changedPart = new MockMultipartFile("settings", "settings.json", "application/json", changed.getBytes(java.nio.charset.StandardCharsets.UTF_8));
        mvc.perform(multipart(PATH).file(changedPart).header("Authorization", ownerToken)).andExpect(status().isBadRequest());
        verify(profiles, never()).save(anyLong(), anyBoolean(), any(), any(), any(), any());

        String valid = json.replace(legacy, "나".repeat(22));
        var validPart = new MockMultipartFile("settings", "settings.json", "application/json", valid.getBytes(java.nio.charset.StandardCharsets.UTF_8));
        mvc.perform(multipart(PATH).file(validPart).header("Authorization", ownerToken)).andExpect(status().isOk());
        verify(profiles).save(1, false, null, "나".repeat(22), null, null);
    }

    /** AI작성: JSON과 실제 PNG로 브라우저 업로드와 같은 요청을 구성한다. */
    private MockMultipartFile settings(boolean resetAvatar, boolean resetCharacter) {
        String json = """
                {"nickname":"작가","statusMessage":"작업 중","characterName":" ","characterDialogue":"",
                 "resetAvatar":%s,"resetCharacterImage":%s}
                """.formatted(resetAvatar, resetCharacter);
        return new MockMultipartFile("settings", "settings.json", "application/json", json.getBytes(java.nio.charset.StandardCharsets.UTF_8));
    }

    /** AI작성: 검증에 사용할 작은 PNG를 생성한다. */
    private byte[] png() throws Exception {
        var output = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(2, 2, BufferedImage.TYPE_INT_RGB), "png", output);
        return output.toByteArray();
    }

    /** AI작성: 제목의 최대 길이와 공백 초기화를 인증된 요청으로 검증한다. */
    @Test
    void validatesStudioTitle() throws Exception {
        for (int length : new int[] {0, 20, 21}) {
            // AI작성: 제목 길이 검증이 누락된 primitive 플래그의 JSON 변환 실패와 섞이지 않게 한다.
            String json = "{\"nickname\":\"작가\",\"studioTitle\":\"" + "a".repeat(length)
                    + "\",\"resetAvatar\":false,\"resetCharacterImage\":false}";
            var part = new MockMultipartFile("settings", "settings.json", "application/json",
                    json.getBytes(java.nio.charset.StandardCharsets.UTF_8));
            mvc.perform(multipart(PATH).file(part).header("Authorization", ownerToken))
                    .andExpect(status().is(length > 20 ? 400 : 200));
        }
        verify(profiles).save(1, true, null, null, null, null);
        verify(profiles).save(1, true, "a".repeat(20), null, null, null);
        verify(profiles, times(2)).save(anyLong(), anyBoolean(), any(), any(), any(), any());
    }
}
