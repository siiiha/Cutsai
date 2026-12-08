package com.siha.cutsai.soundeffect.service;

import com.siha.cutsai.soundeffect.dto.AdminItem;
import com.siha.cutsai.common.ImageValidator;
import com.siha.cutsai.common.exception.ApiException;
import com.siha.cutsai.soundeffect.mapper.SoundEffectMapper;
import java.io.IOException;
import java.util.Arrays;
import java.util.List;
import java.util.Set;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;

/**
 * AI작성: 소재의 PNG 검증과 등록을 처리한다.
 */
@Service
@Slf4j
public class SoundEffectAdminServiceImpl implements SoundEffectAdminService {
    private static final long MAX_BYTES = 10L * 1024 * 1024;
    // AI작성: 이미지와 태그의 기존 제한값을 상수로 관리한다.
    private static final long MAX_IMAGE_PIXELS = 40_000_000L;
    private static final int MAX_TAG_COUNT = 20;
    private static final int MAX_TAG_LENGTH = 50;
    private static final int MAX_NAME_LENGTH = 100;
    private static final int MAX_TERMS_LENGTH = 4000;
    private final SoundEffectMapper mapper;
    private final SoundEffectStorage storage;

    /**
     * AI작성: DB와 파일 저장소를 주입한다.
     */
    public SoundEffectAdminServiceImpl(SoundEffectMapper mapper, SoundEffectStorage storage) {
        this.mapper = mapper;
        this.storage = storage;
    }

    /**
     * AI작성: PNG와 선택 이용 조건을 검증하고 등록한 소재를 공개한다.
     */
    @Override
    @Transactional
    public long create(long memberId, MultipartFile file, long categoryId, String name, String tags,
                       String terms) {
        if (file == null || file.isEmpty() || file.getSize() > MAX_BYTES || !mapper.categoryExists(categoryId)
                || invalidMetadata(name, terms)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION-001", "PNG 파일과 소재 정보를 확인해 주세요.");
        }
        List<String> tagList = parseTags(tags);
        try {
            // AI작성: 소재의 PNG 전용 제한을 공통 이미지 검증기에 전달한다.
            ImageValidator.validate(file, MAX_BYTES, MAX_IMAGE_PIXELS, Set.of("png"), false);
        } catch (IOException | RuntimeException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION-001", "올바른 PNG 파일을 선택해 주세요.");
        }
        final String key;
        try {
            key = storage.save(file);
        } catch (IOException ex) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "STORAGE-001", "파일을 저장하지 못했습니다.");
        }
        if (!storage.transactional()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                /** AI작성: DB 등록이 완료되지 않았다면 남은 파일을 제거한다. */
                @Override
                public void afterCompletion(int status) {
                    if (status != STATUS_COMMITTED) {
                        try {
                            storage.delete(key);
                        } catch (IOException ex) {
                            log.warn("등록 실패 소재의 파일 정리에 실패했습니다.", ex);
                        }
                    }
                }
            });
        }
        mapper.insert(categoryId, name.trim(), key, normalizeTerms(terms), memberId);
        long id = mapper.lastId();
        tagList.forEach(tag -> mapper.insertTag(id, tag));
        return id;
    }

    /**
     * AI작성: 필수 문자열의 길이를 검증한다.
     */
    private boolean invalid(String value, int max) {
        return value == null || value.isBlank() || value.trim().length() > max;
    }

    /**
     * AI작성: 등록과 수정에 공통인 이름과 이용 조건 길이를 검증한다.
     */
    private boolean invalidMetadata(String name, String terms) {
        return invalid(name, MAX_NAME_LENGTH) || (terms != null && terms.trim().length() > MAX_TERMS_LENGTH);
    }

    /**
     * AI작성: 비어 있는 선택 이용 조건은 NULL로 저장한다.
     */
    private String normalizeTerms(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    /**
     * AI작성: 쉼표로 구분된 태그의 개수와 길이를 검증한다.
     */
    private List<String> parseTags(String tags) {
        List<String> result = Arrays.stream((tags == null ? "" : tags).split(","))
                .map(String::trim).filter(tag -> !tag.isEmpty()).distinct().toList();
        if (result.size() > MAX_TAG_COUNT || result.stream().anyMatch(tag -> tag.length() > MAX_TAG_LENGTH)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION-001", "태그는 각각 50자 이내, 최대 20개까지 입력해 주세요.");
        }
        return result;
    }

    /**
     * AI작성: 소재 정보를 수정하고 공개 상태는 변경하지 않는다.
     */
    @Override
    @Transactional
    public void update(long id, long categoryId, String name, String tags, String terms) {
        if (!mapper.categoryExists(categoryId) || invalidMetadata(name, terms)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION-001", "소재 정보를 확인해 주세요.");
        }
        List<String> tagList = parseTags(tags);
        if (mapper.update(id, categoryId, name.trim(), normalizeTerms(terms)) == 0) {
            throw missing();
        }
        mapper.deleteTags(id);
        tagList.forEach(tag -> mapper.insertTag(id, tag));
    }

    /**
     * AI작성: 소재 삭제가 확정된 뒤 파일을 정리하고 실패 시 운영 로그를 남긴다.
     */
    @Override
    @Transactional
    public void delete(long id) {
        String key = mapper.storageKeyForUpdate(id);
        if (key == null) {
            throw missing();
        }
        // AI작성: DB 파일은 소재와 함께 롤백되도록 커밋 전에 삭제한다.
        if (storage.transactional()) {
            try {
                storage.delete(key);
            } catch (IOException ex) {
                throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "STORAGE-001", "파일을 삭제하지 못했습니다.");
            }
        }
        if (mapper.delete(id) != 1) {
            throw missing();
        }
        if (!storage.transactional()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                /** AI작성: DB 롤백 시 원본 파일을 보존하고 커밋 후에만 삭제한다. */
                @Override
                public void afterCommit() {
                    try {
                        storage.delete(key);
                    } catch (IOException ex) {
                        log.error("삭제된 소재의 파일 정리에 실패했습니다. 소재 ID={}, 저장 키={}", id, key, ex);
                    }
                }
            });
        }
    }

    /** AI작성: 존재하지 않는 소재의 오류 응답을 공통 생성한다. */
    private ApiException missing() {
        return new ApiException(HttpStatus.NOT_FOUND, "RESOURCE-001", "소재를 찾을 수 없습니다.");
    }

    /**
     * AI작성: 관리자의 전체 소재 목록을 반환한다.
     */
    @Override
    public List<AdminItem> list() {
        var rows = mapper.adminList();
        // AI작성: 관리자 목록도 태그를 일괄 조회하고 태그 없는 소재는 빈 목록을 유지한다.
        var tagsById = mapper.groupedTags(rows.stream().map(SoundEffectMapper.AdminRow::id).toList());
        return rows.stream().map(item -> new AdminItem(item, tagsById.getOrDefault(item.id(), List.of()))).toList();
    }

    /**
     * AI작성: 등록 가능한 분류 목록을 반환한다.
     */
    @Override
    public List<SoundEffectMapper.Category> categories() {
        return mapper.categories();
    }

}
