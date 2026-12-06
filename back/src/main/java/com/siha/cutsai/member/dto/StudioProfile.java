package com.siha.cutsai.member.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** AI작성: 작업실 편집 입력과 저장 결과를 정의한다. */
public record StudioProfile(String nickname, String statusMessage, String characterName,
                            String characterDialogue, boolean hasAvatar, boolean hasCharacterImage) {

    public enum ImageKind { AVATAR, CHARACTER }

    /** AI작성: 한 줄 메시지는 프론트 입력과 동일하게 최대 22자로 검증한다. */
    public record Update(@NotBlank @Size(min = 2, max = 12) String nickname,
                         @Size(max = 22) String statusMessage,
                         @Size(max = 30) String characterName,
                         @Size(max = 100) String characterDialogue,
                         boolean resetAvatar, boolean resetCharacterImage) {}

    public record Image(String mediaType, byte[] content) {}
}
