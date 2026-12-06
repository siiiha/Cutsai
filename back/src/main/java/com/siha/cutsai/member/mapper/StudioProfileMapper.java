package com.siha.cutsai.member.mapper;

import com.siha.cutsai.member.dto.StudioProfile;
import com.siha.cutsai.member.dto.StudioProfile.Image;
import com.siha.cutsai.member.dto.StudioProfile.ImageKind;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.Optional;

/** AI작성: 회원 번호로 작업실 설정과 이미지에 접근한다. */
@Mapper
public interface StudioProfileMapper {
    /** AI작성: 이미지 본문 없이 설정과 파일 등록 여부를 조회한다. */
    Optional<StudioProfile> find(@Param("memberId") long memberId);

    /** AI작성: 최초 저장과 기존 설정 수정을 처리한다. */
    // AI작성: 제목의 미설정 상태와 기존 요청 호환성을 처리한다.
    void save(@Param("memberId") long memberId, @Param("updateTitle") boolean updateTitle,
              @Param("studioTitle") String studioTitle, @Param("statusMessage") String statusMessage,
              @Param("characterName") String characterName, @Param("characterDialogue") String characterDialogue);

    /** AI작성: 이미지 바이트를 단일 행의 컬럼으로 조회한다. */
    Optional<Image> findImage(@Param("memberId") long memberId, @Param("kind") ImageKind kind);

    /** AI작성: 회원별 이미지 한 장을 등록하거나 교체한다. */
    void saveImage(@Param("memberId") long memberId, @Param("kind") ImageKind kind, @Param("image") Image image);

    /** AI작성: 해당 이미지를 삭제해 기본 표시로 되돌린다. */
    void deleteImage(@Param("memberId") long memberId, @Param("kind") ImageKind kind);
}
