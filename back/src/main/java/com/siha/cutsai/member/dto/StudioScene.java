package com.siha.cutsai.member.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.util.List;

/** AI작성: 장면과 회원 소유 이미지 참조 및 요청 순서를 정의한다. */
public record StudioScene(long sceneId, Long imageId, String dialogue, int displayOrder) {
    /** AI작성: 빈 목록은 전체 삭제이며 장면은 최대 열 개까지 저장한다. */
    public record Save(@NotNull @Size(max = 10) List<@NotNull @Valid Input> scenes) {}

    /** AI작성: 기존 이미지 번호 또는 이번 요청의 images 파일 인덱스 중 하나를 사용한다. */
    public record Input(@Positive Long imageId, @PositiveOrZero Integer fileIndex,
                        @Size(max = 100) String dialogue) {}
}
