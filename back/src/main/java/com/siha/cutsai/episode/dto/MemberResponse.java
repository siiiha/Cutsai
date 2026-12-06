package com.siha.cutsai.episode.dto;

/** AI작성: 팀원 목록에 필요한 식별자와 닉네임이다. */
public record MemberResponse(long memberId, String nickname, boolean isOwner) {}
