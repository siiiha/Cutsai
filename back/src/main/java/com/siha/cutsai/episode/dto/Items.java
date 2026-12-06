package com.siha.cutsai.episode.dto;

import java.util.List;

/** AI작성: 목록을 기존 회차 API와 같은 형식으로 반환한다. */
public record Items<T>(List<T> items) {
}
