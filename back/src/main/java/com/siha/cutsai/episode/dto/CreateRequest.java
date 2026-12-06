package com.siha.cutsai.episode.dto;

import java.util.List;
import java.time.LocalDate;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import com.siha.cutsai.episode.service.StageService;

/** AI작성: 회차 등록 단계명은 공통 최대 길이를 적용한다. */
public record CreateRequest(
        @NotBlank @Size(max = 50) String episodeLabel,
        @Size(max = StageService.MAX_STAGE_NAME_LENGTH) String stage,
        LocalDate dueDate,
        List<@NotBlank @Size(max = StageService.MAX_STAGE_NAME_LENGTH) String> stages) {
}
