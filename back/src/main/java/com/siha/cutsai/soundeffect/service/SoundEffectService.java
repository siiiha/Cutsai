package com.siha.cutsai.soundeffect.service;

import com.siha.cutsai.soundeffect.dto.Result;
import com.siha.cutsai.soundeffect.mapper.SoundEffectMapper.Category;
import java.util.List;
import org.springframework.core.io.Resource;

/**
 * AI작성: 공개 효과음 카탈로그 조회 계약이다.
 */
public interface SoundEffectService {
    /**
     * AI작성: 검색 조건에 맞는 공개 소재를 페이지 단위로 조회한다.
     */
    Result search(String query, String tags, String category, int page, int size);

    /**
     * AI작성: 공개 화면에 표시할 효과음 분류를 조회한다.
     */
    List<Category> categories();

    /**
     * AI작성: 공개된 소재의 이미지 파일을 조회한다.
     */
    Resource file(long id);


}
