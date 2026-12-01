package com.siha.cutsai.soundeffect;

import java.io.IOException;
import java.io.InputStream;
import java.util.List;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import tools.jackson.databind.ObjectMapper;

/** AI작성: 배포 파일에서 공개 효과음 카탈로그를 읽는다. */
@Component
public class SoundEffectCatalog {
    private final List<SoundEffectService.Item> items;

    /** AI작성: 서버 시작 시 배포 카탈로그를 읽고 형식 오류를 바로 드러낸다. */
    public SoundEffectCatalog(ObjectMapper mapper) throws IOException {
        try (InputStream input = new ClassPathResource("sound-effects-catalog.json").getInputStream()) {
            items = List.of(mapper.readValue(input, SoundEffectService.Item[].class));
        }
    }

    /** AI작성: 검색 서비스에 배포된 카탈로그를 제공한다. */
    public List<SoundEffectService.Item> items() {
        return items;
    }
}
