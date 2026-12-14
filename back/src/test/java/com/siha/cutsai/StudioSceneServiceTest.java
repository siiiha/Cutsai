package com.siha.cutsai;

import com.siha.cutsai.common.exception.ApiException;
import com.siha.cutsai.member.dto.StudioScene;
import com.siha.cutsai.member.mapper.StudioSceneMapper;
import com.siha.cutsai.member.service.StudioSceneServiceImpl;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.util.Collections;
import java.util.List;
import java.util.Optional;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

/** AI작성: 장면 제한과 소유권, 이미지 공유 및 검증 실패 시 원본 보존을 확인한다. */
class StudioSceneServiceTest {
    private StudioSceneMapper mapper;
    private StudioSceneServiceImpl service;

    /** AI작성: 회원 잠금과 빈 조회 결과를 준비한다. */
    @BeforeEach
    void setup() {
        mapper = mock(StudioSceneMapper.class);
        service = new StudioSceneServiceImpl(mapper);
        when(mapper.lockMember(1)).thenReturn(Optional.of(1L));
        when(mapper.findAll(1)).thenReturn(List.of());
    }

    /** AI작성: 10개와 100자 경계는 허용하고 11개는 쓰기 전에 거절한다. */
    @Test
    void validatesLimits() {
        StudioScene.Input input = new StudioScene.Input(null, null, "가".repeat(100));
        service.save(1, new StudioScene.Save(Collections.nCopies(10, input)), null);
        verify(mapper, times(10)).insertScene(eq(1L), isNull(), anyString(), anyInt(), isNull());
        clearInvocations(mapper);
        assertThrows(ApiException.class, () -> service.save(1, new StudioScene.Save(Collections.nCopies(11, input)), null));
        verify(mapper, never()).deleteAll(anyLong());
    }

    /** AI작성: 공백 장면과 길이 초과 및 두 이미지 참조는 원본을 건드리지 않는다. */
    @Test
    void rejectsInvalidInputsBeforeMutation() {
        for (StudioScene.Input input : List.of(new StudioScene.Input(null, null, "  "),
                new StudioScene.Input(null, null, "가".repeat(101)), new StudioScene.Input(2L, 0, "대사"),
                new StudioScene.Input(null, -1, null), new StudioScene.Input(null, 0, null))) {
            assertThrows(ApiException.class, () -> service.save(1, new StudioScene.Save(List.of(input)), List.of()));
        }
        verify(mapper, never()).deleteAll(anyLong());
        verify(mapper, never()).insertImage(anyLong(), any());
    }

    /** AI작성: 타인 이미지 참조는 404로 처리한다. */
    @Test
    void rejectsForeignImage() {
        ApiException error = assertThrows(ApiException.class, () -> service.save(1,
                new StudioScene.Save(List.of(new StudioScene.Input(99L, null, null))), null));
        assertEquals(404, error.getStatus().value());
        verify(mapper, never()).deleteAll(anyLong());
    }

    /** AI작성: 같은 업로드를 두 장면이 공유해도 원본은 한 번만 저장한다. */
    @Test
    void sharesUploadAndPreservesOrder() throws Exception {
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(1, 1, BufferedImage.TYPE_INT_RGB), "png", bytes);
        MockMultipartFile file = new MockMultipartFile("images", "x.png", "image/png", bytes.toByteArray());
        when(mapper.lastImageId()).thenReturn(7L);
        service.save(1, new StudioScene.Save(List.of(new StudioScene.Input(null, 0, " 첫째 "),
                new StudioScene.Input(null, 0, null))), List.of(file));
        verify(mapper, times(1)).insertImage(eq(1L), any());
        verify(mapper).insertScene(1, 7L, "첫째", 0, null);
        verify(mapper).insertScene(1, 7L, null, 1, null);
        verify(mapper).deleteUnusedImages(1);
    }

    /** AI작성: 위장 이미지와 미참조 업로드를 쓰기 전에 거절한다. */
    @Test
    void rejectsInvalidAndUnusedFiles() {
        MockMultipartFile file = new MockMultipartFile("images", "x.png", "image/png", new byte[]{1, 2});
        assertThrows(ApiException.class, () -> service.save(1,
                new StudioScene.Save(List.of(new StudioScene.Input(null, 0, null))), List.of(file)));
        assertThrows(ApiException.class, () -> service.save(1, new StudioScene.Save(List.of()), List.of(file)));
        verify(mapper, never()).deleteAll(anyLong());
        verify(mapper, never()).insertImage(anyLong(), any());
    }

    /** AI작성: 빈 목록은 장면과 미사용 이미지 전체 삭제를 수행한다. */
    @Test
    void clearsAll() {
        service.save(1, new StudioScene.Save(List.of()), null);
        verify(mapper).deleteAll(1);
        verify(mapper).deleteUnusedImages(1);
        verify(mapper, never()).insertScene(anyLong(), any(), any(), anyInt(), any());
    }

    /** AI작성: 삭제 후 남은 장면 순서를 0부터 다시 저장하고 공유 이미지를 참조한다. */
    @Test
    void deletesOnlyOwnedScene() {
        when(mapper.findAll(1)).thenReturn(List.of(new StudioScene(10, 7L, null, 0), new StudioScene(11, 7L, "남음", 1)));
        service.delete(1, 10);
        verify(mapper).insertScene(1, 7L, "남음", 0, null);
        clearInvocations(mapper);
        assertThrows(ApiException.class, () -> service.delete(1, 99));
        verify(mapper, never()).deleteAll(anyLong());
    }

    /** AI작성: 장면 이름을 정리해 저장하고 길이 초과는 변경 전에 거절한다. */
    @Test
    void savesSceneName() {
        service.save(1, new StudioScene.Save(List.of(new StudioScene.Input(null, null, "대사", "  웃음  "))), null);
        verify(mapper).insertScene(1, null, "대사", 0, "웃음");
        clearInvocations(mapper);
        assertThrows(ApiException.class, () -> service.save(1, new StudioScene.Save(List.of(new StudioScene.Input(null, null, "대사", "가".repeat(31)))), null));
        verify(mapper, never()).deleteAll(anyLong());
    }

    /** AI작성: 탈퇴 회원과 타인 이미지 조회를 거절한다. */
    @Test
    void rejectsMissingMemberAndImage() {
        assertThrows(ApiException.class, () -> service.save(2, new StudioScene.Save(List.of()), null));
        assertThrows(ApiException.class, () -> service.image(1, 9));
        verify(mapper, never()).deleteAll(anyLong());
    }
}
