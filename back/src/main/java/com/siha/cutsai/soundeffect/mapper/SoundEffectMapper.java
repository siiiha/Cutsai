package com.siha.cutsai.soundeffect.mapper;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

/**
 * AI작성: 효과음 소재와 태그에 대한 DB 접근을 담당한다.
 */
@Mapper
public interface SoundEffectMapper {
    /**
     * AI작성: 개발 환경의 파일 내용을 저장한다.
     */
    int insertFile(@Param("key") String key, @Param("content") byte[] content);

    /**
     * AI작성: 저장 키에 해당하는 파일 내용을 조회한다.
     */
    Optional<byte[]> findFile(@Param("key") String key);

    /**
     * AI작성: 저장 키에 해당하는 파일 내용을 삭제한다.
     */
    int deleteFile(@Param("key") String key);

    /**
     * AI작성: 공개된 소재 중 검색 조건에 맞는 페이지를 조회한다.
     */
    List<Row> search(@Param("q") String q, @Param("tags") List<String> tags, @Param("category") String category,
                     @Param("offset") long offset, @Param("size") int size);

    /**
     * AI작성: 페이지와 무관한 전체 검색 결과 수를 조회한다.
     */
    long count(@Param("q") String q, @Param("tags") List<String> tags, @Param("category") String category);

    /**
     * AI작성: 소재의 검색 태그를 조회한다.
     */
    List<String> tags(@Param("id") long id);

    /** AI작성: 목록에 포함된 소재들의 태그를 소재 ID와 태그 순으로 한 번에 조회한다. */
    List<TagRow> tagsForIds(@Param("ids") List<Long> ids);

    /** AI작성: 빈 목록은 조회하지 않고 태그를 소재별로 묶어 기존 정렬 순서를 유지한다. */
    default java.util.Map<Long, List<String>> groupedTags(List<Long> ids) {
        if (ids.isEmpty()) return java.util.Map.of();
        return tagsForIds(ids).stream().collect(java.util.stream.Collectors.groupingBy(
                TagRow::id, java.util.stream.Collectors.mapping(TagRow::tag, java.util.stream.Collectors.toList())));
    }

    /** AI작성: 일괄 조회한 태그와 해당 소재 식별자를 담는다. */
    record TagRow(long id, String tag) {}


    /**
     * AI작성: 공개 소재의 저장 식별자를 조회한다.
     */
    String publicStorageKey(@Param("id") long id);

    /**
     * AI작성: 공개 여부와 관계없이 삭제 대상의 저장 키를 잠금 조회한다.
     */
    String storageKeyForUpdate(@Param("id") long id);

    /**
     * AI작성: 잠금 조회한 소재를 삭제한다.
     */
    int delete(@Param("id") long id);

    /**
     * AI작성: 분류가 존재하는지 확인한다.
     */
    boolean categoryExists(@Param("id") long id);

    /**
     * AI작성: 관리 화면에 선택 가능한 소재 분류를 제공한다.
     */
    List<Category> categories();

    /**
     * AI작성: 새 소재를 공개 상태로 등록한다.
     */
    int insert(@Param("categoryId") long categoryId, @Param("name") String name,
               @Param("key") String key, @Param("terms") String terms, @Param("memberId") long memberId);

    /**
     * AI작성: 동일 트랜잭션에서 방금 생성한 소재 번호를 조회한다.
     */
    long lastId();

    /**
     * AI작성: 소재에 태그를 추가한다.
     */
    int insertTag(@Param("id") long id, @Param("tag") String tag);

    /**
     * AI작성: 기존 소재 정보를 변경하되 공개 상태는 유지한다.
     */
    int update(@Param("id") long id, @Param("categoryId") long categoryId, @Param("name") String name,
               @Param("terms") String terms);

    /**
     * AI작성: 소재 태그를 교체하기 전에 기존 태그를 삭제한다.
     */
    int deleteTags(@Param("id") long id);

    /**
     * AI작성: 관리자가 공개된 소재를 확인한다.
     */
    List<AdminRow> adminList();

    record Row(long id, String name, String usageTerms) {
    }

    record Category(long id, String name) {
    }

    record AdminRow(long id, String name, long categoryId, String category, boolean isPublic, String creator,
                    LocalDate createdOn,
                    String source, String permissionBasis, String usageTerms) {
    }
}
