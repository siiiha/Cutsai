package com.siha.cutsai.auth.service;

/** AI작성: 인증메일 발송·재발송 요청의 접속자별 및 서버 전체 한도를 검사한다. */
public interface EmailVerificationRequestLimiter {
    /** AI작성: 이메일·인증 목적과 무관하게 한도를 합산하고 초과 시 요청을 거부한다. */
    void check(String remoteAddress);
}
