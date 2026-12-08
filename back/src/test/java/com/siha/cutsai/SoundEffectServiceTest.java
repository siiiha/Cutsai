package com.siha.cutsai;

import com.siha.cutsai.common.exception.ApiException;
import com.siha.cutsai.soundeffect.mapper.SoundEffectMapper;
import com.siha.cutsai.soundeffect.service.DatabaseSoundEffectStorage;
import com.siha.cutsai.soundeffect.service.LocalSoundEffectStorage;
import com.siha.cutsai.soundeffect.service.SoundEffectAdminServiceImpl;
import com.siha.cutsai.soundeffect.service.SoundEffectServiceImpl;
import com.siha.cutsai.soundeffect.service.SoundEffectStorage;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockMultipartFile;
import tools.jackson.databind.ObjectMapper;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.AdditionalMatchers.aryEq;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * AI작성: 공개 검색과 업로드 입력의 핵심 경계를 확인한다.
 */
class SoundEffectServiceTest {
    private final SoundEffectMapper mapper = mock(SoundEffectMapper.class);
    private final SoundEffectStorage storage = mock(SoundEffectStorage.class);

    /** AI작성: 관리자 목록에서 태그를 일괄 조회하고 태그 없는 항목도 유지한다. */
    @Test
    void batchesAdminTags() {
        var first = new SoundEffectMapper.AdminRow(1, "첫째", 1, "분류", true, null, null, null, null, null);
        var second = new SoundEffectMapper.AdminRow(2, "둘째", 1, "분류", true, null, null, null, null, null);
        when(mapper.adminList()).thenReturn(List.of(first, second));
        when(mapper.groupedTags(any())).thenCallRealMethod();
        when(mapper.tagsForIds(List.of(1L, 2L))).thenReturn(List.of(
                new SoundEffectMapper.TagRow(1, "a"), new SoundEffectMapper.TagRow(1, "b")));
        var items = new SoundEffectAdminServiceImpl(mapper, storage).list();
        assertEquals(List.of("a", "b"), items.get(0).tags());
        assertEquals(List.of(), items.get(1).tags());
        verify(mapper).tagsForIds(List.of(1L, 2L));
    }

    /** AI작성: 빈 공개·관리자 목록에서는 태그 SQL을 호출하지 않는다. */
    @Test
    void skipsTagsForEmptyLists() {
        when(mapper.groupedTags(any())).thenCallRealMethod();
        assertTrue(new SoundEffectServiceImpl(mapper, storage).search(null, null, null, 1, 20).items().isEmpty());
        assertTrue(new SoundEffectAdminServiceImpl(mapper, storage).list().isEmpty());
        verify(mapper, never()).tagsForIds(any());
    }

    /**
     * AI작성: 검색어와 카테고리 필터 및 전체 개수가 조회에 전달되는지 확인한다.
     */
    @Test
    void searchesByKeywordAndCategory() {
        when(mapper.search("강함", List.of(), "충격", 0, 20)).thenReturn(
                List.of(new SoundEffectMapper.Row(7, "쾅", "웹툰 사용")));
        when(mapper.groupedTags(any())).thenCallRealMethod();
        when(mapper.tagsForIds(List.of(7L))).thenReturn(List.of(new SoundEffectMapper.TagRow(7, "강함")));
        when(mapper.count("강함", List.of(), "충격")).thenReturn(1L);
        var result = new SoundEffectServiceImpl(mapper, storage).search("강함", null, "충격", 1, 20);
        assertEquals(1, result.total());
        assertEquals(List.of("강함"), result.items().get(0).tags());
        verify(mapper).tagsForIds(List.of(7L));
        assertEquals("/api/sound-effects/7/file", result.items().get(0).downloadUrl());
    }

    /**
     * AI작성: 비공개 또는 없는 파일은 저장소를 열지 않고 거부한다.
     */
    @Test
    void rejectsNonPublicFile() throws Exception {
        when(mapper.publicStorageKey(7)).thenReturn(null);
        ApiException ex = assertThrows(ApiException.class, () -> new SoundEffectServiceImpl(mapper, storage).file(7));
        assertEquals(HttpStatus.NOT_FOUND, ex.getStatus());
        verify(storage, never()).load(anyString());
    }

    /**
     * AI작성: PNG로 위장한 다른 파일을 저장 전에 거부한다.
     */
    @Test
    void rejectsInvalidPng() throws Exception {
        when(mapper.categoryExists(1)).thenReturn(true);
        var file = new MockMultipartFile("file", "fake.png", "image/png", new byte[]{1, 2, 3});
        var service = new SoundEffectAdminServiceImpl(mapper, storage);
        ApiException ex = assertThrows(ApiException.class, () -> service.create(1, file, 1, "소재", "태그", null));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());
        verify(storage, never()).save(any());
    }

    /**
     * AI작성: 10MiB를 넘는 파일은 저장 전에 거부한다.
     */
    @Test
    void rejectsOversizedPng() throws Exception {
        var file = new MockMultipartFile("file", "large.png", "image/png", new byte[10 * 1024 * 1024 + 1]);
        var service = new SoundEffectAdminServiceImpl(mapper, storage);
        ApiException ex = assertThrows(ApiException.class, () -> service.create(1, file, 1, "소재", "", null));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());
        verify(storage, never()).save(any());
    }

    /**
     * AI작성: 공개 상태 필드가 화면의 JSON 계약과 일치하는지 확인한다.
     */
    @Test
    void visibilityJsonUsesIsPublic() {
        var mapper = new ObjectMapper();
        var row = new SoundEffectMapper.AdminRow(1, "이름", 2, "충격", true, "제작자", LocalDate.of(2026, 12, 1), "출처", "근거",
                "조건");
        assertTrue(mapper.readTree(mapper.writeValueAsString(row)).get("isPublic").asBoolean());
    }

    /**
     * AI작성: 임시 로컬 저장소에서 실제 파일의 저장·조회·삭제가 같은 바이트를 유지한다.
     */
    @Test
    void localStorageRoundTrip() throws Exception {
        // AI작성: 접근 가능한 워크스페이스 안에 임시 폴더를 만들고 정리한다.
        Path directory = Files.createTempDirectory(Path.of("build"), "soundeffect-storage-");
        try {
        var local = new LocalSoundEffectStorage(directory.toString());
        byte[] content = {1, 2, 3, 4};
        String key = local.save(new MockMultipartFile("file", "input.png", "image/png", content));
        assertArrayEquals(content, Files.readAllBytes(local.load(key).getFile().toPath()));
        assertThrows(java.io.IOException.class, () -> local.load("../outside.png"));
        local.delete(key);
        assertFalse(local.load(key).exists());
        } finally {
            try (var files = Files.list(directory)) {
                for (Path file : files.toList()) Files.deleteIfExists(file);
            }
            Files.deleteIfExists(directory);
        }
    }

    /**
     * AI작성: DB 저장소가 같은 바이트를 저장·조회하고 없는 파일을 거부하는지 확인한다.
     */
    @Test
    void databaseStorageRoundTrip() throws Exception {
        DatabaseSoundEffectStorage database = new DatabaseSoundEffectStorage(mapper);
        byte[] content = {1, 2, 3, 4};
        String key = database.save(new MockMultipartFile("file", "input.png", "image/png", content));
        verify(mapper).insertFile(eq(key), aryEq(content));
        when(mapper.findFile(key)).thenReturn(Optional.of(content));
        assertArrayEquals(content, database.load(key).getContentAsByteArray());
        database.delete(key);
        verify(mapper).deleteFile(key);
        assertThrows(java.io.IOException.class, () -> database.load("missing"));
        assertTrue(database.transactional());
    }
}
