package com.siha.cutsai.soundeffect.controller;

import com.siha.cutsai.soundeffect.dto.Result;
import com.siha.cutsai.soundeffect.mapper.SoundEffectMapper.Category;
import java.util.List;
import com.siha.cutsai.common.dto.ApiResponse;
import com.siha.cutsai.soundeffect.service.SoundEffectService;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

/**
 * AI작성: 비회원에게 효과음 소재 검색 API를 제공한다.
 */
@RestController
@RequestMapping("/api/sound-effects")
public class SoundEffectController {
    private final SoundEffectService service;

    /**
     * AI작성: 효과음 검색 서비스를 주입한다.
     */
    public SoundEffectController(SoundEffectService service) {
        this.service = service;
    }

    /**
     * AI작성: 검색 조건에 따른 소재 목록을 명세의 응답 형태로 반환한다.
     */
    @GetMapping
    public Result search(@RequestParam(required = false) String q,
                                            @RequestParam(required = false) String tags,
                                            @RequestParam(required = false) String category,
                                            @RequestParam(defaultValue = "1") int page,
                                            @RequestParam(defaultValue = "20") int size) {
        return service.search(q, tags, category, page, size);
    }

    /**
     * AI작성: 비회원에게 효과음 분류 목록을 제공한다.
     */
    @GetMapping("/categories")
    public List<Category> categories() {
        return service.categories();
    }

    /**
     * AI작성: 현재 공개된 소재만 비회원에게 이미지로 제공한다.
     */
    @GetMapping("/{id}/file")
    public ResponseEntity<Resource> file(@PathVariable long id) {
        return ResponseEntity.ok().header(HttpHeaders.CACHE_CONTROL, "no-store").contentType(MediaType.IMAGE_PNG)
                .body(service.file(id));
    }

    /**
     * AI작성: 페이지 번호와 조회 개수의 타입 오류를 공통 오류 형식으로 반환한다.
     */
    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ApiResponse<Void>> invalid() {
        return ResponseEntity.badRequest().body(ApiResponse.fail("VALIDATION-001", "페이지와 조회 개수를 확인해 주세요."));
    }
}
