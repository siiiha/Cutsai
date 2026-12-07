package com.siha.cutsai.soundeffect.service;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Component;
import org.springframework.web.multipart.MultipartFile;

/**
 * AI작성: 개발 환경의 소재 파일을 배포물 밖의 지정된 경로에 보관한다.
 */
@Component
@ConditionalOnProperty(name = "cutsai.sound-effects.storage", havingValue = "local")
public class LocalSoundEffectStorage implements SoundEffectStorage {
    private final Path root;

    /**
     * AI작성: 운영 환경에서 명시적으로 지정할 수 있는 파일 저장 경로를 설정한다.
     */
    public LocalSoundEffectStorage(
            @Value("${cutsai.sound-effects.storage-dir:${user.home}/cutsai-sound-effects}") String root) {
        this.root = Path.of(root).toAbsolutePath().normalize();
    }

    /**
     * AI작성: 임의의 안전한 파일명으로 PNG 파일을 저장한다.
     */
    public String save(MultipartFile file) throws IOException {
        Files.createDirectories(root);
        String key = UUID.randomUUID() + ".png";
        Path target = root.resolve(key);
        try (InputStream input = file.getInputStream()) {
            Files.copy(input, target);
        } catch (IOException ex) {
            try {
                Files.deleteIfExists(target);
            } catch (IOException cleanup) {
                ex.addSuppressed(cleanup);
            }
            throw ex;
        }
        return key;
    }

    /**
     * AI작성: 검증된 저장 키로 파일을 찾는다.
     */
    public Resource load(String key) throws IOException {
        if (key == null || !key.matches("[0-9a-f-]{36}\\.png")) {
            throw new IOException("Invalid storage key");
        }
        return new FileSystemResource(root.resolve(key));
    }

    /**
     * AI작성: 등록 도중 실패한 파일을 삭제한다.
     */
    public void delete(String key) throws IOException {
        Resource resource = load(key);
        Files.deleteIfExists(resource.getFile().toPath());
    }
}
