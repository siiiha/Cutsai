package com.siha.cutsai.episode.controller;

import com.siha.cutsai.common.dto.ApiResponse;
import com.siha.cutsai.episode.service.EpisodeService;
import com.siha.cutsai.episode.service.EpisodeService.EpisodeResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;

/** AI작성: 인증된 회원의 회차 일정 API를 제공한다. */
@RestController
@RequestMapping("/api/episodes")
public class EpisodeController {
    private final EpisodeService service;
    public EpisodeController(EpisodeService service) { this.service = service; }
    /** AI작성: 회원의 회차 목록을 반환한다. */
    @GetMapping
    public ApiResponse<Items> list(@AuthenticationPrincipal Long memberId) { return ApiResponse.ok(new Items(service.list(memberId))); }
    /** AI작성: 새 회차를 등록한다. */
    @PostMapping
    public ResponseEntity<ApiResponse<EpisodeResponse>> create(@AuthenticationPrincipal Long memberId, @Valid @RequestBody CreateRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(service.create(memberId, request.episodeLabel(), request.stage(), request.dueDate())));
    }
    /** AI작성: 회차의 입력된 항목만 수정한다. */
    @PatchMapping("/{episodeId}")
    public ApiResponse<EpisodeResponse> update(@AuthenticationPrincipal Long memberId, @PathVariable long episodeId, @RequestBody Map<String, Object> changes) {
        return ApiResponse.ok(service.update(memberId, episodeId, changes));
    }
    /** AI작성: 완료 또는 완료 취소를 처리한다. */
    @PatchMapping("/{episodeId}/completion")
    public ApiResponse<EpisodeResponse> complete(@AuthenticationPrincipal Long memberId, @PathVariable long episodeId, @Valid @RequestBody CompletionRequest request) {
        return ApiResponse.ok(service.complete(memberId, episodeId, request.isCompleted()));
    }
    /** AI작성: 본인 회차를 삭제한다. */
    @DeleteMapping("/{episodeId}")
    public ResponseEntity<Void> delete(@AuthenticationPrincipal Long memberId, @PathVariable long episodeId) { service.delete(memberId, episodeId); return ResponseEntity.noContent().build(); }
    /** AI작성: 입력값 및 JSON 형식 오류를 안내한다. */
    @ExceptionHandler({MethodArgumentNotValidException.class, HttpMessageNotReadableException.class})
    public ResponseEntity<ApiResponse<Void>> invalid() { return ResponseEntity.badRequest().body(ApiResponse.fail("VALIDATION-001", "입력값을 확인해 주세요.")); }
    /** AI작성: 회차 등록 입력값이다. */
    public record CreateRequest(@NotBlank @Size(max = 50) String episodeLabel, String stage, LocalDate dueDate) {}
    /** AI작성: 변경할 완료 여부다. */
    public record CompletionRequest(@NotNull Boolean isCompleted) {}
    /** AI작성: 목록 응답 계약이다. */
    public record Items(List<EpisodeResponse> items) {}
}
