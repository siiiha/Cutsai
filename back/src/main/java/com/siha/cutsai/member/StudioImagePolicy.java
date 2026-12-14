package com.siha.cutsai.member;

import com.siha.cutsai.common.ImageValidator;
import com.siha.cutsai.common.exception.ApiException;
import com.siha.cutsai.member.dto.StudioProfile.Image;
import java.io.IOException;
import java.util.Locale;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.web.multipart.MultipartFile;

/** AI작성: 작업실 프로필·배경·장면에 같은 이미지 제한과 오류를 적용한다. */
public final class StudioImagePolicy {
    private static final int MAX_MB = 5;
    private static final long MAX_BYTES = MAX_MB * 1024L * 1024L;
    private static final int MAX_MEGAPIXELS = 16;
    private static final long MAX_PIXELS = MAX_MEGAPIXELS * 1_000_000L;
    private static final Set<String> FORMATS = Set.of("png", "jpeg");

    private StudioImagePolicy() {}

    /** AI작성: 실제 이미지 형식·용량·픽셀 수를 검증하고 원본을 반환한다. */
    public static Image validate(MultipartFile file) {
        try {
            var image = ImageValidator.validate(file, MAX_BYTES, MAX_PIXELS, FORMATS, true);
            return new Image(image.mediaType(), image.content());
        } catch (IOException e) {
            throw invalidImage();
        }
    }

    /** AI작성: 파일 검증과 복원 요청 충돌에 동일한 오류를 반환한다. */
    public static ApiException invalidImage() {
        return new ApiException(HttpStatus.BAD_REQUEST, "STUDIO_IMAGE_INVALID",
                "PNG 또는 JPEG 이미지(파일당 " + MAX_MB + "MB, "
                        + String.format(Locale.ROOT, "%,d", MAX_MEGAPIXELS * 100) + "만 픽셀 이하)를 선택해 주세요.");
    }
}
