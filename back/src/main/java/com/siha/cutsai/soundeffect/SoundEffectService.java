package com.siha.cutsai.soundeffect;

import java.util.List;

/** AI작성: 공개 효과음 카탈로그 조회 계약이다. */
public interface SoundEffectService {
    /** AI작성: 검색 조건에 맞는 공개 소재를 페이지 단위로 조회한다. */
    Result search(String query, String tags, int page, int size);

    record Item(long id, String name, List<String> tags, String previewUrl, String downloadUrl) {}
    record Result(List<Item> items, int page, int size, long total) {}
}
