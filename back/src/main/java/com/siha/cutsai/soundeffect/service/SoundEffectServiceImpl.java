package com.siha.cutsai.soundeffect.service;

import com.siha.cutsai.soundeffect.dto.Item;
import com.siha.cutsai.soundeffect.dto.Result;
import com.siha.cutsai.common.exception.ApiException;
import com.siha.cutsai.soundeffect.mapper.SoundEffectMapper;
import java.io.IOException;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

/**
 * AI작성: 배포 승인된 소재만 카탈로그에 포함한다.
 */
@Service
public class SoundEffectServiceImpl implements SoundEffectService {
    private final SoundEffectMapper mapper;
    private final SoundEffectStorage storage;

    /**
     * AI작성: 배포 카탈로그를 검색 서비스에 연결한다.
     */
    public SoundEffectServiceImpl(SoundEffectMapper mapper, SoundEffectStorage storage) {
        this.mapper = mapper;
        this.storage = storage;
    }

    /**
     * AI작성: 기존 분류 조회를 공개 화면에 제공한다.
     */
    @Override
    public List<SoundEffectMapper.Category> categories() {
        return mapper.categories();
    }

    /**
     * AI작성: 비공개이거나 파일이 없는 소재는 비회원에게 제공하지 않는다.
     */
    @Override
    public Resource file(long id) {
        String key = mapper.publicStorageKey(id);
        if (key == null) {
            throw new ApiException(HttpStatus.NOT_FOUND, "RESOURCE-001", "소재를 찾을 수 없습니다.");
        }
        try {
            Resource resource = storage.load(key);
            if (!resource.exists() || !resource.isReadable()) {
                throw new IOException("Missing file");
            }
            return resource;
        } catch (IOException ex) {
            throw new ApiException(HttpStatus.NOT_FOUND, "RESOURCE-001", "소재 파일을 찾을 수 없습니다.");
        }
    }

    /**
     * AI작성: 이름과 태그를 검색하고 전체 개수와 요청 페이지를 반환한다.
     */
    @Override
    public Result search(String query, String tags, String category, int page, int size) {
        if (page < 1 || size < 1) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION-001", "페이지와 조회 개수는 1 이상이어야 합니다.");
        }
        String keyword = query == null ? "" : query.trim().toLowerCase(Locale.ROOT);
        List<String> filters = tags == null ? List.of() : Arrays.stream(tags.split(","))
                .map(String::trim).filter(tag -> !tag.isEmpty()).map(tag -> tag.toLowerCase(Locale.ROOT)).toList();
        long start = (long) (page - 1) * size;
        String selectedCategory = category == null ? "" : category.trim();
        var rows = mapper.search(keyword, filters, selectedCategory, start, size);
        // AI작성: 검색 결과의 태그를 한 번에 조회해 항목별 추가 쿼리를 제거한다.
        var tagsById = mapper.groupedTags(rows.stream().map(SoundEffectMapper.Row::id).toList());
        List<Item> items = rows.stream().map(row -> {
            String url = "/api/sound-effects/" + row.id() + "/file";
            return new Item(row.id(), row.name(), tagsById.getOrDefault(row.id(), List.of()), url, url, row.usageTerms());
        }).toList();
        return new Result(items, page, size, mapper.count(keyword, filters, selectedCategory));
    }
}
