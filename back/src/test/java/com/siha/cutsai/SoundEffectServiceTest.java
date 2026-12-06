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
import org.junit.jupiter.api.io.TempDir;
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

    /**
     * AI작성: 검색어와 카테고리 필터 및 전체 개수가 조회에 전달되는지 확인한다.
     */
    @Test
    void searchesByKeywordAndCategory() {
        when(mapper.search("강함", List.of(), "충격", 0, 20)).thenReturn(
                List.of(new SoundEffectMapper.Row(7, "쾅", "웹툰 사용")));
        when(mapper.tags(7)).thenReturn(List.of("강함"));
        when(mapper.count("강함", List.of(), "충격")).thenReturn(1L);
        var result = new SoundEffectServiceImpl(mapper, storage).search("강함", null, "충격", 1, 20);
        assertEquals(1, result.total());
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
    void localStorageRoundTrip(@TempDir Path directory) throws Exception {
        var local = new LocalSoundEffectStorage(directory.toString());
        byte[] content = {1, 2, 3, 4};
        String key = local.save(new MockMultipartFile("file", "input.png", "image/png", content));
        assertArrayEquals(content, Files.readAllBytes(local.load(key).getFile().toPath()));
        assertThrows(java.io.IOException.class, () -> local.load("../outside.png"));
        local.delete(key);
        assertFalse(local.load(key).exists());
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
