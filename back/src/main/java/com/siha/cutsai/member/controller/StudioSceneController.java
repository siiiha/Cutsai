package com.siha.cutsai.member.controller;

import com.siha.cutsai.common.dto.ApiResponse;
import com.siha.cutsai.member.dto.StudioProfile.Image;
import com.siha.cutsai.member.dto.StudioScene;
import com.siha.cutsai.member.service.StudioSceneService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

/** AI작성: 로그인한 회원 본인의 캐릭터 장면 API를 제공한다. */
@RestController
@RequestMapping("/api/account/studio-profile/scenes")
public class StudioSceneController {
    private final StudioSceneService service;

    /** AI작성: 장면 서비스 계약을 연결한다. */
    public StudioSceneController(StudioSceneService service) { this.service = service; }

    /** AI작성: 빈 상태는 빈 배열로 반환한다. */
    @GetMapping
    public ResponseEntity<ApiResponse<List<StudioScene>>> get(@AuthenticationPrincipal Long memberId) {
        return response(service.get(memberId));
    }

    /** AI작성: 목록 순서와 이미지 업로드를 원자적으로 저장한다. */
    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<List<StudioScene>>> save(@AuthenticationPrincipal Long memberId,
            @Valid @RequestPart("settings") StudioScene.Save request,
            @RequestPart(name = "images", required = false) List<MultipartFile> images) {
        return response(service.save(memberId, request, images));
    }

    /** AI작성: 본인의 장면을 삭제하고 남은 목록을 반환한다. */
    @DeleteMapping("/{sceneId}")
    public ResponseEntity<ApiResponse<List<StudioScene>>> delete(@AuthenticationPrincipal Long memberId,
            @PathVariable long sceneId) {
        return response(service.delete(memberId, sceneId));
    }

    /** AI작성: 본인 이미지의 캐시를 막고 검증된 MIME 타입으로 반환한다. */
    @GetMapping("/images/{imageId}")
    public ResponseEntity<byte[]> image(@AuthenticationPrincipal Long memberId, @PathVariable long imageId) {
        Image image = service.image(memberId, imageId);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .contentType(MediaType.parseMediaType(image.mediaType())).body(image.content());
    }

    /** AI작성: 장면 응답에 기존 공통 형식과 캐시 방지 설정을 적용한다. */
    private ResponseEntity<ApiResponse<List<StudioScene>>> response(List<StudioScene> scenes) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(ApiResponse.ok(scenes));
    }
}
