package com.siha.cutsai.soundeffect;

import com.siha.cutsai.common.exception.ApiException;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

/** AI작성: 배포 승인된 소재만 카탈로그에 포함한다. */
@Service
public class SoundEffectServiceImpl implements SoundEffectService {
    private final SoundEffectCatalog catalog;

    /** AI작성: 배포 카탈로그를 검색 서비스에 연결한다. */
    public SoundEffectServiceImpl(SoundEffectCatalog catalog) {
        this.catalog = catalog;
    }

    /** AI작성: 이름과 태그를 검색하고 전체 개수와 요청 페이지를 반환한다. */
    @Override
    public Result search(String query, String tags, int page, int size) {
        if (page < 1 || size < 1) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION-001", "페이지와 조회 개수는 1 이상이어야 합니다.");
        }
        String keyword = query == null ? "" : query.trim().toLowerCase(Locale.ROOT);
        List<String> filters = tags == null ? List.of() : Arrays.stream(tags.split(","))
                .map(String::trim).filter(tag -> !tag.isEmpty()).map(tag -> tag.toLowerCase(Locale.ROOT)).toList();
        List<Item> matches = catalog.items().stream().filter(item ->
                (item.name().toLowerCase(Locale.ROOT).contains(keyword)
                        || item.tags().stream().anyMatch(tag -> tag.toLowerCase(Locale.ROOT).contains(keyword)))
                && filters.stream().allMatch(filter -> item.tags().stream().anyMatch(tag -> tag.toLowerCase(Locale.ROOT).equals(filter))))
                .toList();
        long start = (long) (page - 1) * size;
        int from = (int) Math.min(start, matches.size());
        int to = (int) Math.min(start + size, matches.size());
        return new Result(matches.subList(from, to), page, size, matches.size());
    }
}
