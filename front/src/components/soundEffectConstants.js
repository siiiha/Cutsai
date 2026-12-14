// AI작성: 효과음 파일 선택과 등록 검증에 같은 용량 제한을 사용한다.
export const SOUND_IMAGE_MAX_MB = 10;
export const SOUND_IMAGE_MAX_BYTES = SOUND_IMAGE_MAX_MB * 1024 * 1024;
// AI작성: 이미지 해상도 검증과 안내에 같은 픽셀 제한을 사용한다.
export const SOUND_IMAGE_MAX_MEGAPIXELS = 40;
export const SOUND_IMAGE_MAX_PIXELS = SOUND_IMAGE_MAX_MEGAPIXELS * 1_000_000;
