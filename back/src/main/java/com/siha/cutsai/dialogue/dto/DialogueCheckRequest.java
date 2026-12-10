package com.siha.cutsai.dialogue.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** AI작성: 화면과 동일하게 대사는 공백을 제외하고 필수이며 최대 500자이다. */
public record DialogueCheckRequest(@NotBlank @Size(max = 500) String text) {}
