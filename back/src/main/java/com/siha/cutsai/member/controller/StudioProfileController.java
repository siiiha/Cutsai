package com.siha.cutsai.member.controller;

import com.siha.cutsai.common.dto.ApiResponse;
import com.siha.cutsai.member.dto.StudioProfile;
import com.siha.cutsai.member.dto.StudioProfile.ImageKind;
import com.siha.cutsai.member.dto.StudioProfile.Update;
import com.siha.cutsai.member.service.StudioProfileService;
import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

/** AI작성: 로그인 회원의 작업실 설정과 이미지 API를 제공한다. */
@RestController
@RequestMapping("/api/account/studio-profile")
public class StudioProfileController {
    private final StudioProfileService service;

    public StudioProfileController(StudioProfileService service) {
        this.service = service;
    }

    /** AI작성: 작업실 설정과 이미지 등록 여부를 반환한다. */
    @GetMapping
    public ResponseEntity<ApiResponse<StudioProfile>> get(@AuthenticationPrincipal Long memberId) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(ApiResponse.ok(service.get(memberId)));
    }

    /** AI작성: 텍스트와 선택한 이미지를 한 요청에서 저장한다. */
    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ApiResponse<StudioProfile> update(@AuthenticationPrincipal Long memberId,
                                             @Valid @RequestPart("settings") Update update,
                                             @RequestPart(name = "avatar", required = false) MultipartFile avatar,
                                             @RequestPart(name = "characterImage", required = false) MultipartFile characterImage,
                                             @RequestPart(name = "background", required = false) MultipartFile background) {
        return ApiResponse.ok(service.update(memberId, update, avatar, characterImage, background));
    }

    /** AI작성: 인증된 본인의 이미지를 바이너리 응답으로 제공한다. */
    @GetMapping("/images/{kind}")
    public ResponseEntity<byte[]> image(@AuthenticationPrincipal Long memberId, @PathVariable ImageKind kind) {
        var image = service.getImage(memberId, kind);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .contentType(MediaType.parseMediaType(image.mediaType())).body(image.content());
    }
}
