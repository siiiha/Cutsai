package com.siha.cutsai.soundeffect.service;

import com.siha.cutsai.soundeffect.dto.AdminItem;
import com.siha.cutsai.soundeffect.mapper.SoundEffectMapper.Category;
import java.util.List;
import org.springframework.web.multipart.MultipartFile;

/**
 * AI작성: 관리자의 소재 등록과 공개 상태 변경 계약이다.
 */
public interface SoundEffectAdminService {
    /**
     * AI작성: PNG 소재를 등록 즉시 공개한다.
     */
    long create(long memberId, MultipartFile file, long categoryId, String name, String tags,
                String terms);

    /**
     * AI작성: 관리자가 소재와 저장 파일을 삭제한다.
     */
    void delete(long id);

    /**
     * AI작성: 소재 정보를 수정하고 기존 공개 상태를 유지한다.
     */
    void update(long id, long categoryId, String name, String tags, String terms);

    /**
     * AI작성: 관리자가 공개된 소재 목록을 조회한다.
     */
    List<AdminItem> list();

    /**
     * AI작성: 소재 등록에 사용할 분류를 조회한다.
     */
    List<Category> categories();

}
