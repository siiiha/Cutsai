package com.siha.cutsai.soundeffect;

import java.util.List;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.core.io.Resource;

/** AI작성: 관리자의 소재 등록과 공개 상태 변경 계약이다. */
public interface SoundEffectAdminService {
    /** AI작성: PNG 소재를 등록 즉시 공개한다. */
    long create(long memberId, MultipartFile file, long categoryId, String name, String tags,
                String terms);
    /** AI작성: 관리자가 소재의 공개 상태를 바꾼다. */
    void setPublic(long id, boolean isPublic);
    /** AI작성: 관리자가 소재와 저장 파일을 삭제한다. */
    void delete(long id);
    /** AI작성: 소재 정보를 수정하고 공개 전 재검토하도록 비공개로 전환한다. */
    void update(long id, long categoryId, String name, String tags, String terms);
    /** AI작성: 관리자가 비공개 항목을 포함한 목록을 조회한다. */
    List<AdminItem> list();
    /** AI작성: 소재 등록에 사용할 분류를 조회한다. */
    List<SoundEffectMapper.Category> categories();
    /** AI작성: 관리자가 비공개 소재를 포함해 이미지 파일을 확인한다. */
    Resource file(long id);
    /** AI작성: 관리자 화면의 소재 정보와 태그를 함께 전달한다. */
    record AdminItem(SoundEffectMapper.AdminRow item, List<String> tags) {}
}
