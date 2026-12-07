package com.siha.cutsai.soundeffect.controller;

import com.siha.cutsai.soundeffect.dto.Edit;
import com.siha.cutsai.soundeffect.dto.AdminItem;
import com.siha.cutsai.soundeffect.mapper.SoundEffectMapper.Category;
import com.siha.cutsai.soundeffect.service.SoundEffectAdminService;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

/**
 * AI작성: 서버에서 관리자 권한을 확인하는 소재 관리 API다.
 */
@RestController
@RequestMapping("/api/admin/sound-effects")
public class SoundEffectAdminController {
    private final SoundEffectAdminService service;

    /**
     * AI작성: 소재 관리 서비스를 주입한다.
     */
    public SoundEffectAdminController(SoundEffectAdminService service) {
        this.service = service;
    }

    /**
     * AI작성: 공개된 소재의 관리자 목록을 제공한다.
     */
    @GetMapping
    public List<AdminItem> list() {
        return service.list();
    }

    /**
     * AI작성: 등록 화면에 사용할 분류 목록을 제공한다.
     */
    @GetMapping("/categories")
    public List<Category> categories() {
        return service.categories();
    }

    /**
     * AI작성: PNG 소재를 등록 즉시 공개한다.
     */
    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<Map<String, Long>> create(@AuthenticationPrincipal Long memberId,
                                                    @RequestParam MultipartFile file, @RequestParam long categoryId,
                                                    @RequestParam String name,
                                                    @RequestParam(defaultValue = "") String tags,
                                                    @RequestParam(required = false) String usageTerms) {
        long id = service.create(memberId, file, categoryId, name, tags, usageTerms);
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("id", id));
    }

    /**
     * AI작성: 관리자만 소재 정보를 수정하며 기존 공개 상태를 유지한다.
     */
    @PatchMapping("/{id}")
    public ResponseEntity<Void> update(@PathVariable long id, @RequestBody Edit request) {
        service.update(id, request.categoryId(), request.name(), request.tags(), request.usageTerms());
        return ResponseEntity.noContent().build();
    }

    /**
     * AI작성: 관리자만 소재와 저장된 파일을 삭제할 수 있다.
     */
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable long id) {
        service.delete(id);
        return ResponseEntity.noContent().build();
    }

}
