package com.siha.cutsai.episode.dto;

import jakarta.validation.constraints.Positive;

/** AI작성: 양수 작업방 ID를 지정하며 명시적 null은 기본방 해제다. */
public record DefaultWorkspaceRequest(@Positive Long workspaceId) {}
