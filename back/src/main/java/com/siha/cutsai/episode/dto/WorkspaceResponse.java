package com.siha.cutsai.episode.dto;

/** AI작성: 로그인 회원 기준 생성자 여부를 포함한 작업방 응답이다. */
public record WorkspaceResponse(long workspaceId, String name, boolean isOwner, long completedCount) {}
