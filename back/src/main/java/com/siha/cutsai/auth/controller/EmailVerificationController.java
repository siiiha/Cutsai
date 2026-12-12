package com.siha.cutsai.auth.controller;

import com.siha.cutsai.auth.service.EmailVerificationService;
import com.siha.cutsai.auth.service.EmailVerificationRequestLimiter;
import com.siha.cutsai.auth.service.EmailVerificationService.Purpose;
import com.siha.cutsai.common.dto.ApiResponse;
import com.siha.cutsai.common.exception.GlobalExceptionHandler;
import jakarta.validation.Valid;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** AI작성: 가입과 비밀번호 재설정에 필요한 이메일 인증 API를 제공한다. */
@RestController
@RequestMapping("/api/auth/email-verifications")
// AI작성: 기존 입력 오류 응답을 공통 부모의 예외 처리 메소드로 유지한다.
public class EmailVerificationController extends GlobalExceptionHandler.InputValidationController {
    private final EmailVerificationService service;
    private final EmailVerificationRequestLimiter limiter;

    /** AI작성: 이메일별 제한을 수행하는 서비스와 접속자·전체 발송 요청 제한을 연결한다. */
    public EmailVerificationController(EmailVerificationService service, EmailVerificationRequestLimiter limiter) {
        this.service = service;
        this.limiter = limiter;
    }

    /** AI작성: 인증 목적에 맞는 이메일 인증 코드 발송을 요청한다. */
    @PostMapping
    public ResponseEntity<ApiResponse<Void>> send(@Valid @RequestBody SendRequest request, HttpServletRequest servletRequest) {
        // AI작성: 전달 헤더를 직접 신뢰하지 않고 서버가 해석한 접속 주소로 최초 발송·재발송을 합산한다.
        limiter.check(servletRequest.getRemoteAddr());
        service.send(request.email(), request.purpose());
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(null));
    }

    /** AI작성: 수신한 6자리 인증 코드를 검증한다. */
    @PostMapping("/verify")
    public ResponseEntity<ApiResponse<Void>> verify(@Valid @RequestBody VerifyRequest request) {
        service.verify(request.email(), request.purpose(), request.code());
        return ResponseEntity.ok(ApiResponse.ok(null));
    }

    /** AI작성: 이전 코드를 무효화하고 새 인증 코드를 발송한다. */
    @PostMapping("/resend")
    public ResponseEntity<ApiResponse<Void>> resend(@Valid @RequestBody SendRequest request, HttpServletRequest servletRequest) {
        // AI작성: 이메일·목적·엔드포인트를 바꿔도 동일한 발송 요청 한도를 사용한다.
        limiter.check(servletRequest.getRemoteAddr());
        service.resend(request.email(), request.purpose());
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(null));
    }

    /** AI작성: 발송과 재발송에 필요한 이메일 및 인증 목적이다. */
    public record SendRequest(@NotBlank @Email @Size(max = 254) String email, @NotNull Purpose purpose) {}

    /** AI작성: 인증 코드 검증에 필요한 이메일과 목적, 6자리 코드다. */
    public record VerifyRequest(@NotBlank @Email @Size(max = 254) String email, @NotNull Purpose purpose,
                                @NotBlank @Pattern(regexp = "[0-9]{6}") String code) {}
}
