package com.siha.cutsai.episode.dto;

/** AI작성: 로그인 회원 기준 생성자 여부를 포함한 작업방 응답이다. */
public record WorkspaceResponse(long workspaceId, String name, boolean isOwner, long completedCount) {
    /** AI작성: 기존 생성 호출은 완료 누적 수가 없는 새 방으로 호환한다. */
    public WorkspaceResponse(long workspaceId, String name, boolean isOwner) {
        this(workspaceId, name, isOwner, 0);
    }
}
