package com.siha.cutsai.soundeffect;

import com.siha.cutsai.common.exception.ApiException;
import java.io.IOException;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.List;
import lombok.extern.slf4j.Slf4j;
import javax.imageio.ImageIO;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;

/** AI작성: 소재의 PNG 검증과 비공개 등록을 처리한다. */
@Service
@Slf4j
public class SoundEffectAdminServiceImpl implements SoundEffectAdminService {
    private static final long MAX_BYTES = 10L * 1024 * 1024;
    private final SoundEffectMapper mapper;
    private final SoundEffectStorage storage;

    /** AI작성: DB와 파일 저장소를 주입한다. */
    public SoundEffectAdminServiceImpl(SoundEffectMapper mapper, SoundEffectStorage storage) {
        this.mapper = mapper;
        this.storage = storage;
    }

    /** AI작성: 파일과 필수 권리 정보를 검증하고 트랜잭션 실패 시 파일을 정리한다. */
    @Override
    @Transactional
    public long create(long memberId, MultipartFile file, long categoryId, String name, String tags,
                       String creator, LocalDate createdOn, String source, String basis, String terms) {
        if (file == null || file.isEmpty() || file.getSize() > MAX_BYTES || !mapper.categoryExists(categoryId)
                || invalid(name, 100) || invalid(creator, 100) || createdOn == null || invalid(source, 500)
                || invalid(basis, 4000) || invalid(terms, 4000)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION-001", "PNG 파일과 소재·권리 정보를 확인해 주세요.");
        }
        List<String> tagList = parseTags(tags);
        try (var input = ImageIO.createImageInputStream(file.getInputStream())) {
            var readers = ImageIO.getImageReaders(input);
            if (!readers.hasNext()) throw new IOException("Unrecognized image");
            var reader = readers.next();
            try {
                if (!"png".equalsIgnoreCase(reader.getFormatName())) throw new IOException("Not PNG");
                reader.setInput(input, true, true);
                long pixels = (long) reader.getWidth(0) * reader.getHeight(0);
                if (pixels < 1 || pixels > 40_000_000L) throw new IOException("Invalid image size");
                if (reader.read(0) == null) throw new IOException("Unreadable PNG");
            } finally { reader.dispose(); }
        } catch (IOException | RuntimeException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION-001", "올바른 PNG 파일을 선택해 주세요.");
        }
        final String key;
        try { key = storage.save(file); }
        catch (IOException ex) { throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "STORAGE-001", "파일을 저장하지 못했습니다."); }
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            /** AI작성: DB 등록이 완료되지 않았다면 남은 파일을 제거한다. */
            @Override public void afterCompletion(int status) {
                if (status != STATUS_COMMITTED) {
                    try { storage.delete(key); } catch (IOException ex) { log.warn("등록 실패 소재의 파일 정리에 실패했습니다.", ex); }
                }
            }
        });
        mapper.insert(categoryId, name.trim(), key, creator.trim(), createdOn, source.trim(), basis.trim(), terms.trim(), memberId);
        long id = mapper.lastId();
        tagList.forEach(tag -> mapper.insertTag(id, tag));
        return id;
    }

    /** AI작성: 필수 문자열의 길이를 검증한다. */
    private boolean invalid(String value, int max) { return value == null || value.isBlank() || value.trim().length() > max; }

    /** AI작성: 쉼표로 구분된 태그의 개수와 길이를 검증한다. */
    private List<String> parseTags(String tags) {
        List<String> result = Arrays.stream((tags == null ? "" : tags).split(","))
                .map(String::trim).filter(tag -> !tag.isEmpty()).distinct().toList();
        if (result.size() > 20 || result.stream().anyMatch(tag -> tag.length() > 50))
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION-001", "태그는 각각 50자 이내, 최대 20개까지 입력해 주세요.");
        return result;
    }

    /** AI작성: 수정된 권리 정보를 다시 검토할 수 있도록 소재를 비공개로 전환한다. */
    @Override @Transactional
    public void update(long id, long categoryId, String name, String tags, String creator,
                       LocalDate createdOn, String source, String basis, String terms) {
        if (!mapper.categoryExists(categoryId) || invalid(name, 100) || invalid(creator, 100) || createdOn == null
                || invalid(source, 500) || invalid(basis, 4000) || invalid(terms, 4000))
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION-001", "소재와 권리 정보를 확인해 주세요.");
        List<String> tagList = parseTags(tags);
        if (mapper.update(id, categoryId, name.trim(), creator.trim(), createdOn, source.trim(), basis.trim(), terms.trim()) == 0)
            throw new ApiException(HttpStatus.NOT_FOUND, "RESOURCE-001", "소재를 찾을 수 없습니다.");
        mapper.deleteTags(id);
        tagList.forEach(tag -> mapper.insertTag(id, tag));
    }

    /** AI작성: 소재가 없으면 공개 상태를 변경하지 않는다. */
    @Override public void setPublic(long id, boolean isPublic) {
        if (mapper.setPublic(id, isPublic) == 0) throw new ApiException(HttpStatus.NOT_FOUND, "RESOURCE-001", "소재를 찾을 수 없습니다.");
    }

    /** AI작성: 관리자의 전체 소재 목록을 반환한다. */
    @Override public List<AdminItem> list() {
        return mapper.adminList().stream().map(item -> new AdminItem(item, mapper.tags(item.id()))).toList();
    }

    /** AI작성: 등록 가능한 분류 목록을 반환한다. */
    @Override public List<SoundEffectMapper.Category> categories() { return mapper.categories(); }
}
