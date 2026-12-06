package com.siha.cutsai.episode.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** AI작성: 작업방 이름의 필수 여부와 길이를 검증한다. */
public record CreateWorkspaceRequest(@NotBlank @Size(max = 10) String name) {
}
