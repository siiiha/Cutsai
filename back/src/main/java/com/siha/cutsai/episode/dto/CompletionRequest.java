package com.siha.cutsai.episode.dto;

import jakarta.validation.constraints.NotNull;

/** AI작성: 변경할 완료 여부다. */
public record CompletionRequest(@NotNull Boolean isCompleted) {
}
