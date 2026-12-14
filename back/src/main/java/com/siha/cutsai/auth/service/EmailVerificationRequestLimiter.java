package com.siha.cutsai.auth.service;

/** AI작성: 인증메일 발송·재발송의 전체 한도를 검사하며 사용자 IP 보정 전에는 IP별 제한을 적용하지 않는다. */
public interface EmailVerificationRequestLimiter {
    /** AI작성: 이메일·인증 목적과 무관하게 한도를 합산하고 초과 시 요청을 거부한다. */
    void check(String remoteAddress);
}
