package com.siha.cutsai.member.service;

import com.siha.cutsai.common.ImageValidator;
import com.siha.cutsai.common.exception.ApiException;
import com.siha.cutsai.member.dto.StudioProfile.Image;
import com.siha.cutsai.member.dto.StudioScene;
import com.siha.cutsai.member.mapper.StudioSceneMapper;
import java.io.IOException;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

/** AI작성: 소유권, 장면 제한 및 이미지 정리를 하나의 트랜잭션에서 처리한다. */
@Service
public class StudioSceneServiceImpl implements StudioSceneService {
    private final StudioSceneMapper scenes;

    /** AI작성: 장면 저장소를 연결한다. */
    public StudioSceneServiceImpl(StudioSceneMapper scenes) { this.scenes = scenes; }

    /** AI작성: 조회는 인증된 회원 번호만 사용한다. */
    @Override
    public List<StudioScene> get(long memberId) { return scenes.findAll(memberId); }

    /** AI작성: 모든 입력 검증 후 기존 장면을 교체하여 실패 시 원본을 보존한다. */
    @Override
    @Transactional
    public List<StudioScene> save(long memberId, StudioScene.Save request, List<MultipartFile> files) {
        lock(memberId);
        if (request == null || request.scenes() == null || request.scenes().size() > 10) throw invalid();
        List<MultipartFile> uploads = files == null ? List.of() : files;
        Set<Integer> used = new HashSet<>();
        for (StudioScene.Input input : request.scenes()) {
            if (input == null || (input.dialogue() != null && input.dialogue().length() > 100)
                    || (input.sceneName() != null && input.sceneName().length() > 30)) throw invalid();
            if (input.imageId() != null && input.fileIndex() != null) throw invalid();
            if (input.imageId() != null && (input.imageId() <= 0 || !scenes.ownsImage(memberId, input.imageId())))
                throw missingImage();
            if (input.fileIndex() != null) {
                if (input.fileIndex() < 0 || input.fileIndex() >= uploads.size()) throw invalid();
                used.add(input.fileIndex());
            }
            if (input.imageId() == null && input.fileIndex() == null && text(input.dialogue()) == null) throw invalid();
        }
        if (used.size() != uploads.size()) throw invalid();
        List<Image> images = uploads.stream().map(this::validateImage).toList();
        List<Long> ids = new ArrayList<>();
        for (Image image : images) {
            scenes.insertImage(memberId, image);
            ids.add(scenes.lastImageId());
        }
        List<StudioScene> replacement = new ArrayList<>();
        for (StudioScene.Input input : request.scenes()) {
            Long imageId = input.fileIndex() == null ? input.imageId() : ids.get(input.fileIndex());
            replacement.add(new StudioScene(0, imageId, text(input.dialogue()), replacement.size(), text(input.sceneName())));
        }
        return replace(memberId, replacement);
    }

    /** AI작성: 다른 회원 또는 없는 장면은 404로 처리하고 남은 장면 순서를 유지한다. */
    @Override
    @Transactional
    public List<StudioScene> delete(long memberId, long sceneId) {
        lock(memberId);
        List<StudioScene> remaining = new ArrayList<>(scenes.findAll(memberId));
        if (!remaining.removeIf(scene -> scene.sceneId() == sceneId))
            throw new ApiException(HttpStatus.NOT_FOUND, "STUDIO_SCENE_NOT_FOUND", "장면을 찾을 수 없습니다.");
        return replace(memberId, remaining);
    }

    /** AI작성: 이미지 번호만으로 다른 회원의 원본에 접근하지 못하게 한다. */
    @Override
    public Image image(long memberId, long imageId) {
        return scenes.findImage(memberId, imageId).orElseThrow(this::missingImage);
    }

    /** AI작성: 회원별 동시 저장과 삭제를 직렬화한다. */
    private void lock(long memberId) {
        scenes.lockMember(memberId).orElseThrow(() ->
                new ApiException(HttpStatus.NOT_FOUND, "MEMBER_NOT_FOUND", "회원을 찾을 수 없습니다."));
    }

    /** AI작성: 전체 교체로 순서 고유 키 충돌을 피하고 참조가 사라진 이미지만 제거한다. */
    private List<StudioScene> replace(long memberId, List<StudioScene> replacement) {
        scenes.deleteAll(memberId);
        for (int i = 0; i < replacement.size(); i++) {
            StudioScene scene = replacement.get(i);
            scenes.insertScene(memberId, scene.imageId(), scene.dialogue(), i, scene.sceneName());
        }
        scenes.deleteUnusedImages(memberId);
        return scenes.findAll(memberId);
    }

    /** AI작성: 기존 공통 검증기로 실제 PNG/JPEG 형식과 5MiB·1,600만 픽셀 제한을 확인한다. */
    private Image validateImage(MultipartFile file) {
        try {
            ImageValidator.ValidatedImage image = ImageValidator.validate(file, 5L * 1024 * 1024,
                    16_000_000, Set.of("png", "jpeg"), true);
            return new Image(image.mediaType(), image.content());
        } catch (IOException e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "STUDIO_IMAGE_INVALID",
                    "PNG 또는 JPEG 이미지(파일당 5MB, 1,600만 픽셀 이하)를 선택해 주세요.");
        }
    }

    /** AI작성: 공백만 있는 대사는 미입력으로 처리한다. */
    private String text(String value) { return value == null || value.isBlank() ? null : value.strip(); }

    /** AI작성: 장면 입력 오류를 공통 예외 형식으로 반환한다. */
    private ApiException invalid() {
        return new ApiException(HttpStatus.BAD_REQUEST, "STUDIO_SCENE_INVALID", "장면은 최대 10개이며 이미지 또는 100자 이하 대사가 필요합니다. 이미지 참조를 확인해 주세요.");
    }

    /** AI작성: 존재 여부와 타인 소유 여부를 구별해 노출하지 않는다. */
    private ApiException missingImage() {
        return new ApiException(HttpStatus.NOT_FOUND, "STUDIO_IMAGE_NOT_FOUND", "등록된 이미지가 없습니다.");
    }
}
