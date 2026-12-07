package com.siha.cutsai.episode.dto;

/** AI작성: 공개 초대 화면에 이름과 참여 회원에게만 작업방 식별자를 노출한다. */
public record InvitationPreview(String name, Long workspaceId) {}
