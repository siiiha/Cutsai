package com.siha.cutsai.auth.controller;

import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.siha.cutsai.auth.service.EmailVerificationService;
import com.siha.cutsai.auth.service.EmailVerificationRequestLimiterImpl;
import com.siha.cutsai.auth.service.EmailVerificationService.Purpose;
import com.siha.cutsai.common.exception.GlobalExceptionHandler;
import com.siha.cutsai.common.exception.ApiException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.http.HttpStatus;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.validation.beanvalidation.LocalValidatorFactoryBean;

/** AI작성: 이메일 인증 API의 요청 검증과 HTTP 응답을 확인한다. */
class EmailVerificationControllerTest {
    private EmailVerificationService service;
    private MockMvc mvc;

    /** AI작성: 컨트롤러와 입력 검증기를 독립적으로 준비한다. */
    @BeforeEach
    void setUp() {
        service = mock(EmailVerificationService.class);
        LocalValidatorFactoryBean validator = new LocalValidatorFactoryBean();
        validator.afterPropertiesSet();
        mvc = MockMvcBuilders.standaloneSetup(new EmailVerificationController(service, new EmailVerificationRequestLimiterImpl()))
                .setControllerAdvice(new GlobalExceptionHandler()).setValidator(validator).build();
    }

    /** AI작성: 발송 요청이 201을 반환하고 가입 목적으로 서비스에 전달되는지 확인한다. */
    @Test
    void sendsVerification() throws Exception {
        mvc.perform(post("/api/auth/email-verifications").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"test@example.com\",\"purpose\":\"SIGNUP\"}"))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.success").value(true));
        verify(service).send("test@example.com", Purpose.SIGNUP);
    }

    /** AI작성: 코드 검증 요청이 200을 반환하고 재설정 목적으로 전달되는지 확인한다. */
    @Test
    void verifiesCode() throws Exception {
        mvc.perform(post("/api/auth/email-verifications/verify").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"test@example.com\",\"purpose\":\"PASSWORD_RESET\",\"code\":\"012345\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.success").value(true));
        verify(service).verify("test@example.com", Purpose.PASSWORD_RESET, "012345");
    }

    /** AI작성: 재발송 요청이 201을 반환하고 서비스에 전달되는지 확인한다. */
    @Test
    void resendsCode() throws Exception {
        mvc.perform(post("/api/auth/email-verifications/resend").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"test@example.com\",\"purpose\":\"SIGNUP\"}"))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.success").value(true));
        verify(service).resend("test@example.com", Purpose.SIGNUP);
    }

    /** AI작성: 잘못된 이메일과 인증 목적은 서비스 호출 전에 거부한다. */
    @Test
    void rejectsInvalidEmailAndPurpose() throws Exception {
        mvc.perform(post("/api/auth/email-verifications").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"invalid\",\"purpose\":\"SIGNUP\"}"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.error.code").value("VALIDATION-001"));
        mvc.perform(post("/api/auth/email-verifications/resend").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"test@example.com\",\"purpose\":\"OTHER\"}"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.error.code").value("VALIDATION-001"));
        verifyNoInteractions(service);
    }

    /** AI작성: 6자리 숫자가 아닌 인증 코드를 거부한다. */
    @Test
    void rejectsInvalidCode() throws Exception {
        mvc.perform(post("/api/auth/email-verifications/verify").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"test@example.com\",\"purpose\":\"SIGNUP\",\"code\":\"12345a\"}"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.error.code").value("VALIDATION-001"));
        verifyNoInteractions(service);
    }

    /** AI작성: 동일 IP도 열 회를 넘어 허용하고 발송·재발송을 합산한 쉰한 번째 요청은 차단한다. */
    @Test
    void combinesSendAndResendAcrossEmailsAndPurposes() throws Exception {
        for (int i = 0; i < 50; i++) {
            String path = i % 2 == 0 ? "/api/auth/email-verifications" : "/api/auth/email-verifications/resend";
            String purpose = i % 2 == 0 ? "SIGNUP" : "PASSWORD_RESET";
            mvc.perform(post(path).contentType(MediaType.APPLICATION_JSON)
                            .header("X-Forwarded-For", "192.0.2." + i)
                            .content("{\"email\":\"test" + i + "@example.com\",\"purpose\":\"" + purpose + "\"}"))
                    .andExpect(status().isCreated());
        }
        mvc.perform(post("/api/auth/email-verifications").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"another@example.com\",\"purpose\":\"SIGNUP\"}"))
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.error.code").value("AUTH-006"));
        verify(service, times(25)).send(anyString(), any());
        verify(service, times(25)).resend(anyString(), any());
        mvc.perform(post("/api/auth/email-verifications").with(request -> {
                    request.setRemoteAddr("192.0.2.100"); return request;
                }).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"other@example.com\",\"purpose\":\"SIGNUP\"}"))
                .andExpect(status().isTooManyRequests());
    }

    /** AI작성: SMTP 등 서비스 오류로 발송이 실패해도 시도 횟수를 되돌리지 않는다. */
    @Test
    void failedSendsStillConsumeRequestLimit() throws Exception {
        doThrow(new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "AUTH-MAIL-UNAVAILABLE", "테스트용 발송 실패"))
                .when(service).send(anyString(), any());
        for (int i = 0; i < 50; i++) {
            mvc.perform(post("/api/auth/email-verifications").contentType(MediaType.APPLICATION_JSON)
                            .content("{\"email\":\"test@example.com\",\"purpose\":\"SIGNUP\"}"))
                    .andExpect(status().isServiceUnavailable());
        }
        mvc.perform(post("/api/auth/email-verifications/resend").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"test@example.com\",\"purpose\":\"SIGNUP\"}"))
                .andExpect(status().isTooManyRequests());
        verify(service, never()).resend(anyString(), any());
    }

    /** AI작성: 코드 확인 요청은 메일 발송 한도를 소모하지 않는다. */
    @Test
    void verificationDoesNotConsumeMailRequestLimit() throws Exception {
        for (int i = 0; i < 12; i++) {
            mvc.perform(post("/api/auth/email-verifications/verify").contentType(MediaType.APPLICATION_JSON)
                            .content("{\"email\":\"test@example.com\",\"purpose\":\"SIGNUP\",\"code\":\"123456\"}"))
                    .andExpect(status().isOk());
        }
        mvc.perform(post("/api/auth/email-verifications").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"test@example.com\",\"purpose\":\"SIGNUP\"}"))
                .andExpect(status().isCreated());
    }
}
