package com.siha.cutsai.member.mapper;

import com.siha.cutsai.member.dto.StudioProfile.Image;
import com.siha.cutsai.member.dto.StudioScene;
import java.util.List;
import java.util.Optional;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

/** AI작성: 모든 장면과 이미지 접근을 회원 번호로 제한한다. */
@Mapper
public interface StudioSceneMapper {
    /** AI작성: 회원 행을 잠가 동시 저장의 개수 제한과 순서를 보호한다. */
    Optional<Long> lockMember(@Param("memberId") long memberId);
    /** AI작성: 장면을 저장된 순서대로 조회한다. */
    List<StudioScene> findAll(@Param("memberId") long memberId);
    /** AI작성: 바이너리를 읽지 않고 이미지 소유권만 확인한다. */
    boolean ownsImage(@Param("memberId") long memberId, @Param("imageId") long imageId);
    /** AI작성: 회원 소유 이미지 원본을 조회한다. */
    Optional<Image> findImage(@Param("memberId") long memberId, @Param("imageId") long imageId);
    /** AI작성: 이미지 저장 후 같은 연결에서 새 번호를 조회한다. */
    void insertImage(@Param("memberId") long memberId, @Param("image") Image image);
    /** AI작성: 현재 트랜잭션 연결의 마지막 이미지 번호를 반환한다. */
    long lastImageId();
    /** AI작성: 전체 저장 전에 해당 회원의 장면만 제거한다. */
    void deleteAll(@Param("memberId") long memberId);
    /** AI작성: 요청 목록의 순서를 장면에 저장한다. */
    void insertScene(@Param("memberId") long memberId, @Param("imageId") Long imageId,
                     @Param("dialogue") String dialogue, @Param("position") int position, @Param("sceneName") String sceneName);
    /** AI작성: 어떤 장면에서도 참조하지 않는 본인 이미지만 정리한다. */
    void deleteUnusedImages(@Param("memberId") long memberId);
}
