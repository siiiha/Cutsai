package com.siha.cutsai.member.service;

import com.siha.cutsai.member.dto.StudioProfile;
import com.siha.cutsai.member.dto.StudioProfile.Image;
import com.siha.cutsai.member.dto.StudioProfile.ImageKind;
import com.siha.cutsai.member.dto.StudioProfile.Update;
import org.springframework.web.multipart.MultipartFile;

/** AI작성: 본인의 작업실 설정 조회와 저장을 제공한다. */
public interface StudioProfileService {
    /** AI작성: 로그인 회원의 작업실 설정을 읽는다. */
    StudioProfile get(long memberId);

    /** AI작성: 화면의 변경 사항을 한 번에 적용한다. */
    StudioProfile update(long memberId, Update update, MultipartFile avatar, MultipartFile character, MultipartFile background);

    /** AI작성: 로그인 회원의 지정된 이미지를 읽는다. */
    Image getImage(long memberId, ImageKind kind);
}
