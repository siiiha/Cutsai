package com.siha.cutsai.common.exception;

import com.siha.cutsai.common.dto.ApiResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.multipart.support.MissingServletRequestPartException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

/**
 * 모든 Controller 에서 던져진 예외를 한곳에서 받아 실패 봉투로 응답한다. 덕분에 Controller 마다 try-catch 를 쓰지 않아도 된다.
 */
@Slf4j
@RestControllerAdvice
public class GlobalExceptionHandler {

    /** AI작성: 인증·계정 컨트롤러에서 기존 문구와 로컬 예외 처리 우선순위를 공유한다. */
    public abstract static class InputValidationController {
        /** AI작성: 잘못된 JSON과 입력 검증 실패를 기존 공통 응답으로 반환한다. */
        @ExceptionHandler({MethodArgumentNotValidException.class, HttpMessageNotReadableException.class})
        public ResponseEntity<ApiResponse<Void>> invalidRequest() {
            return invalidRequestResponse();
        }
    }

    /** AI작성: 인증과 계정 API에서 사용하는 입력 오류 응답을 생성한다. */
    public static ResponseEntity<ApiResponse<Void>> invalidRequestResponse() {
        return ResponseEntity.badRequest().body(ApiResponse.fail("VALIDATION-001", "요청 필수값과 형식을 확인해 주세요."));
    }

    // Service 에서 직접 던진 예외 (예: 없는 종목코드 → 404)
    @ExceptionHandler(ApiException.class)
    public ResponseEntity<ApiResponse<Void>> handleApi(ApiException e) {
        return ResponseEntity.status(e.getStatus()).body(ApiResponse.fail(e.getCode(), e.getMessage()));
    }

    // 없는 주소로 요청 (예: /api/v1/abc)
    @ExceptionHandler(NoResourceFoundException.class)
    public ResponseEntity<ApiResponse<Void>> handleNoResource(NoResourceFoundException e) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(ApiResponse.fail("NOT_FOUND", "요청한 주소가 없습니다."));
    }

    // 파라미터 타입이 맞지 않음 (예: ?page=abc)
    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ApiResponse<Void>> handleTypeMismatch(MethodArgumentTypeMismatchException e) {
        return ResponseEntity.badRequest().body(ApiResponse.fail("BAD_REQUEST", e.getName() + " 값이 올바르지 않습니다."));
    }

    /** AI작성: 요청 본문과 필수값, 업로드 크기의 검증 오류를 입력 오류로 반환한다. */
    @ExceptionHandler({MethodArgumentNotValidException.class, MissingServletRequestParameterException.class,
            MissingServletRequestPartException.class, MaxUploadSizeExceededException.class, HttpMessageNotReadableException.class})
    public ResponseEntity<ApiResponse<Void>> handleValidation(Exception e) {
        return ResponseEntity.badRequest().body(ApiResponse.fail("VALIDATION-001", "입력값과 이미지 파일 크기를 확인해 주세요."));
    }

    // 그 밖의 모든 예외 → 500. 원인은 서버 로그에만 남기고 응답에는 노출하지 않는다.
    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiResponse<Void>> handleEtc(Exception e) {
        log.error("처리되지 않은 예외", e);
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(ApiResponse.fail("INTERNAL_ERROR", "서버 오류가 발생했습니다."));
    }
}
