package com.siha.cutsai.soundeffect.service;

import com.siha.cutsai.soundeffect.mapper.SoundEffectMapper;
import java.io.IOException;
import java.util.UUID;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Component;
import org.springframework.web.multipart.MultipartFile;

/**
 * AI작성: 개발 환경의 소재 파일을 별도 DB 테이블에 보관한다.
 */
@Component
@ConditionalOnProperty(name = "cutsai.sound-effects.storage", havingValue = "database", matchIfMissing = true)
public class DatabaseSoundEffectStorage implements SoundEffectStorage {
    private final SoundEffectMapper mapper;

    /**
     * AI작성: 소재 파일을 관리할 매퍼를 연결한다.
     */
    public DatabaseSoundEffectStorage(SoundEffectMapper mapper) {
        this.mapper = mapper;
    }

    /**
     * AI작성: 파일 바이트를 임의의 저장 키와 함께 현재 트랜잭션에 저장한다.
     */
    @Override
    public String save(MultipartFile file) throws IOException {
        String key = UUID.randomUUID() + ".png";
        mapper.insertFile(key, file.getBytes());
        return key;
    }

    /**
     * AI작성: 저장 키에 해당하는 파일을 읽고 없으면 오류로 처리한다.
     */
    @Override
    public Resource load(String key) throws IOException {
        byte[] content = mapper.findFile(key).orElseThrow(() -> new IOException("Missing file"));
        return new ByteArrayResource(content);
    }

    /**
     * AI작성: 파일 삭제를 현재 DB 트랜잭션에서 처리한다.
     */
    @Override
    public void delete(String key) {
        mapper.deleteFile(key);
    }

    /**
     * AI작성: 파일 저장과 삭제는 소재 정보와 함께 커밋하거나 롤백한다.
     */
    @Override
    public boolean transactional() {
        return true;
    }
}
