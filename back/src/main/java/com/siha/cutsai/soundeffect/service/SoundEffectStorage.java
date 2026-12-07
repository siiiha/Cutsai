package com.siha.cutsai.soundeffect.service;

import java.io.IOException;
import org.springframework.core.io.Resource;
import org.springframework.web.multipart.MultipartFile;

/**
 * AI작성: 로컬과 향후 객체 저장소가 공통으로 구현할 파일 저장 계약이다.
 */
public interface SoundEffectStorage {
    /**
     * AI작성: 검증된 PNG를 저장하고 외부에 노출하지 않는 식별자를 반환한다.
     */
    String save(MultipartFile file) throws IOException;

    /**
     * AI작성: 저장 식별자로 파일을 읽는다.
     */
    Resource load(String key) throws IOException;

    /**
     * AI작성: DB 저장 실패 시 업로드한 파일을 정리한다.
     */
    void delete(String key) throws IOException;

    /**
     * AI작성: 저장과 삭제가 소재 정보와 같은 DB 트랜잭션에 참여하는지 나타낸다.
     */
    default boolean transactional() {
        return false;
    }
}
