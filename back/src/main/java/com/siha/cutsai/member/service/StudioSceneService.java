package com.siha.cutsai.member.service;

import com.siha.cutsai.member.dto.StudioProfile.Image;
import com.siha.cutsai.member.dto.StudioScene;
import java.util.List;
import org.springframework.web.multipart.MultipartFile;

/** AI작성: 작업실 장면의 조회와 원자적 목록 저장 계약이다. */
public interface StudioSceneService {
    /** AI작성: 본인의 장면 목록을 조회한다. */
    List<StudioScene> get(long memberId);
    /** AI작성: 요청 순서로 전체 장면을 교체한다. */
    List<StudioScene> save(long memberId, StudioScene.Save request, List<MultipartFile> files);
    /** AI작성: 지정한 장면을 삭제하고 순서를 다시 부여한다. */
    List<StudioScene> delete(long memberId, long sceneId);
    /** AI작성: 본인이 소유한 이미지 원본을 반환한다. */
    Image image(long memberId, long imageId);
}
