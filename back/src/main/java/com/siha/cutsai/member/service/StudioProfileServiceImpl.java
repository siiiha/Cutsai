package com.siha.cutsai.member.service;

import com.siha.cutsai.common.exception.ApiException;
import com.siha.cutsai.common.ImageValidator;
import com.siha.cutsai.member.dto.StudioProfile;
import com.siha.cutsai.member.dto.StudioProfile.Image;
import com.siha.cutsai.member.dto.StudioProfile.ImageKind;
import com.siha.cutsai.member.dto.StudioProfile.Update;
import com.siha.cutsai.member.mapper.StudioProfileMapper;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.Objects;
import java.util.Set;

@Service
public class StudioProfileServiceImpl implements StudioProfileService {
    private static final long MAX_IMAGE_BYTES = 5 * 1024 * 1024;
    private static final long MAX_IMAGE_PIXELS = 16_000_000;

    private final StudioProfileMapper profiles;
    private final AccountService accounts;

    /** AI작성: 작업실 저장소와 공통 닉네임 검증 서비스를 연결한다. */
    public StudioProfileServiceImpl(StudioProfileMapper profiles, AccountService accounts) {
        this.profiles = profiles;
        this.accounts = accounts;
    }

    /** AI작성: 설정이 없는 기존 회원도 닉네임과 기본 상태를 반환한다. */
    @Override
    public StudioProfile get(long memberId) {
        return profiles.find(memberId).orElseThrow(() ->
                new ApiException(HttpStatus.NOT_FOUND, "MEMBER_NOT_FOUND", "회원을 찾을 수 없습니다."));
    }

    /** AI작성: 회원 행을 잠그는 닉네임 변경과 이미지 교체를 동일 트랜잭션에 묶는다. */
    @Override
    @Transactional
    public StudioProfile update(long memberId, Update update, MultipartFile avatar, MultipartFile character, MultipartFile background) {
        Image avatarImage = validateImage(avatar, update.resetAvatar());
        Image characterImage = validateImage(character, update.resetCharacterImage());
        // AI작성: 기존 요청에 없는 배경 복원값은 변경 없음으로 취급한다.
        boolean resetBackground = Boolean.TRUE.equals(update.resetBackground());
        Image backgroundImage = validateImage(background, resetBackground);
        accounts.changeNickname(memberId, update.nickname());
        // AI작성: 회원 잠금 이후 기존 22자 초과 소개가 변경되지 않았을 때만 그대로 보존한다.
        String statusMessage = text(update.statusMessage());
        if (update.statusMessage() != null && update.statusMessage().length() > 22) {
            String previousStatus = get(memberId).statusMessage();
            if (!Objects.equals(statusMessage, text(previousStatus))) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "STUDIO_MESSAGE_INVALID", "한 줄 메시지는 22자 이내로 입력해 주세요.");
            }
            statusMessage = previousStatus;
        }
        // AI작성: 제목의 미설정 상태와 기존 요청 호환성을 처리한다.
        profiles.save(memberId, update.studioTitle() != null, text(update.studioTitle()), statusMessage, text(update.characterName()), text(update.characterDialogue()));
        applyImage(memberId, ImageKind.AVATAR, avatarImage, update.resetAvatar());
        applyImage(memberId, ImageKind.CHARACTER, characterImage, update.resetCharacterImage());
        applyImage(memberId, ImageKind.BACKGROUND, backgroundImage, resetBackground);
        return get(memberId);
    }

    /** AI작성: 회원 번호와 이미지 종류를 함께 사용해 본인 파일만 읽는다. */
    @Override
    public Image getImage(long memberId, ImageKind kind) {
        return profiles.findImage(memberId, kind).orElseThrow(() ->
                new ApiException(HttpStatus.NOT_FOUND, "STUDIO_IMAGE_NOT_FOUND", "등록된 이미지가 없습니다."));
    }

    /** AI작성: 파일과 복원 요청이 모두 없으면 기존 이미지를 유지한다. */
    private void applyImage(long memberId, ImageKind kind, Image image, boolean reset) {
        if (reset) profiles.deleteImage(memberId, kind);
        else if (image != null) profiles.saveImage(memberId, kind, image);
    }

    /** AI작성: 공백 입력을 기본 표시 상태로 저장한다. */
    private String text(String value) {
        if (value == null || value.isBlank()) return null;
        return value.strip();
    }

    /** AI작성: 확장자 대신 실제 이미지 형식과 디코딩 가능 여부를 확인한다. */
    private Image validateImage(MultipartFile file, boolean reset) {
        if (file == null) return null;
        if (reset) throw invalidImage();
        try {
            var image = ImageValidator.validate(file, MAX_IMAGE_BYTES, MAX_IMAGE_PIXELS, Set.of("png", "jpeg"), true);
            return new Image(image.mediaType(), image.content());
        } catch (IOException e) {
            throw invalidImage();
        }
    }

    /** AI작성: 업로드 실패의 공통 안내를 반환한다. */
    private ApiException invalidImage() {
        return new ApiException(HttpStatus.BAD_REQUEST, "STUDIO_IMAGE_INVALID",
                "PNG 또는 JPEG 이미지(파일당 5MB, 1,600만 픽셀 이하)를 선택해 주세요.");
    }
}
