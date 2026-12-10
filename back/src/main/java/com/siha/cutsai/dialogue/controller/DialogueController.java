package com.siha.cutsai.dialogue.controller;

import com.siha.cutsai.common.dto.ApiResponse;
import com.siha.cutsai.dialogue.dto.DialogueCheckRequest;
import com.siha.cutsai.dialogue.service.DialogueService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.Map;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** AI작성: 비회원에게 대사 맞춤법 점검을 제공한다. */
@RestController
@RequestMapping("/api/dialogues")
public class DialogueController {
    private final DialogueService service;

    /** AI작성: 대사 점검 서비스를 주입한다. */
    public DialogueController(DialogueService service) { this.service = service; }

    /** AI작성: 대사를 검증하고 점검 결과를 공통 응답으로 반환한다. */
    @PostMapping("/check")
    public ApiResponse<Map<String, Object>> check(@Valid @RequestBody DialogueCheckRequest request, HttpServletRequest servletRequest) {
        return ApiResponse.ok(service.check(request.text(), servletRequest.getRemoteAddr()));
    }
}
