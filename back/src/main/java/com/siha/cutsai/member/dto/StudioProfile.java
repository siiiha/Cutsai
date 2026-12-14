package com.siha.cutsai.member.dto;

import com.siha.cutsai.member.NicknamePolicy;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** AI작성: 작업실 편집 입력과 저장 결과를 정의한다. */
    // AI작성: 제목의 미설정 상태와 기존 요청 호환성을 처리한다.
public record StudioProfile(String nickname, String studioTitle, String statusMessage, String characterName,
                            String characterDialogue, boolean hasAvatar, boolean hasCharacterImage, boolean hasBackground) {

    public enum ImageKind { AVATAR, CHARACTER, BACKGROUND }

    /** AI작성: 한 줄 메시지는 프론트 입력과 동일하게 최대 22자로 검증한다. */
    public record Update(/* AI작성: 공통 닉네임 길이 기준을 재사용한다. */
                         @NotBlank @Size(min = NicknamePolicy.MIN_LENGTH, max = NicknamePolicy.MAX_LENGTH) String nickname,
    // AI작성: 제목의 미설정 상태와 기존 요청 호환성을 처리한다.
                         @Size(max = 20) String studioTitle,
                         @Size(max = 22) String statusMessage,
                         @Size(max = 30) String characterName,
                         @Size(max = 100) String characterDialogue,
                         boolean resetAvatar, boolean resetCharacterImage, Boolean resetBackground) {}

    public record Image(String mediaType, byte[] content) {}
}
