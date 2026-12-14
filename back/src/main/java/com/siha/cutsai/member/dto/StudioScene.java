package com.siha.cutsai.member.dto;

import com.fasterxml.jackson.annotation.JsonCreator;
import jakarta.validation.Valid;
import org.apache.ibatis.annotations.AutomapConstructor;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.util.List;

/** AI작성: 장면과 회원 소유 이미지 참조 및 요청 순서를 정의한다. */
public record StudioScene(long sceneId, Long imageId, String dialogue, int displayOrder, String sceneName) {
    /** AI작성: MyBatis가 이름을 포함한 전체 생성자를 사용한다. */
    @AutomapConstructor public StudioScene {}
    /** AI작성: 기존 호출의 이름 없는 장면을 유지한다. */
    public StudioScene(long sceneId, Long imageId, String dialogue, int displayOrder) { this(sceneId, imageId, dialogue, displayOrder, null); }
    /** AI작성: 빈 목록은 전체 삭제이며 장면은 최대 열 개까지 저장한다. */
    public record Save(@NotNull @Size(max = 10) List<@NotNull @Valid Input> scenes) {}

    /** AI작성: 기존 이미지 번호 또는 이번 요청의 images 파일 인덱스 중 하나를 사용한다. */
    public record Input(@Positive Long imageId, @PositiveOrZero Integer fileIndex,
                        @Size(max = 100) String dialogue, @Size(max = 30) String sceneName) {
        /** AI작성: JSON 요청은 이름이 없는 기존 요청도 허용한다. */
        @JsonCreator public Input {}
        /** AI작성: 기존 장면 입력 호출과 호환한다. */
        public Input(Long imageId, Integer fileIndex, String dialogue) { this(imageId, fileIndex, dialogue, null); }
    }
}
