import { useEffect, useRef } from "react";
import { Pencil, UserRound } from "lucide-react";
import { useStudioImage } from "./studioProfileImages.js";

// AI작성: 이미지 선택과 검증에서 같은 허용 형식과 용량을 사용한다.
const IMAGE_TYPES = ["image/png", "image/jpeg"];
const IMAGE_MAX_MB = 5;
const IMAGE_MAX_BYTES = IMAGE_MAX_MB * 1024 * 1024;
const IMAGE_MAX_MEGAPIXELS = 16;
const IMAGE_MAX_PIXELS = IMAGE_MAX_MEGAPIXELS * 1_000_000;

// AI작성: 이미지 선택과 제거를 구분하여 저장 전 미리보기를 표시한다.
export default function ImagePicker({ kind, exists, selection, onChange, error, onError, label, changeLabel, onPreviewChange, fallbackSrc, storedImage, onImageRetry, disabled = false }) {
  const input = useRef(null);
  const selectionVersion = useRef(0);
  // AI작성: 저장된 장면은 공유 이미지를 사용하고 새 파일은 기존 미리보기 훅을 사용한다.
  const localImage = useStudioImage(kind, storedImage === undefined ? exists : false, selection);
  const image = selection === false ? null : selection ? localImage : storedImage === undefined ? localImage : storedImage;
  const hasImage = selection !== false && (Boolean(selection) || exists);

  // AI작성: 선택한 이미지의 미리보기 주소를 사용하는 화면과 공유한다.
  useEffect(() => {
    if (!onPreviewChange) return undefined;
    onPreviewChange(image);
    return () => onPreviewChange(null);
  }, [image, onPreviewChange]);

  // AI작성: 취소나 화면 이동 후에는 진행 중인 이미지 검증 결과를 무시한다.
  useEffect(() => () => { selectionVersion.current++; }, []);

  // AI작성: 기존 이미지 형식과 용량 검증을 이미지별로 표시한다.
  function choose(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const version = ++selectionVersion.current;
    if (!IMAGE_TYPES.includes(file.type) || file.size > IMAGE_MAX_BYTES || !file.size) {
      onError(`PNG 또는 JPEG 이미지(파일당 ${IMAGE_MAX_MB}MB, ${(IMAGE_MAX_PIXELS / 10_000).toLocaleString("ko-KR")}만 픽셀 이하)를 선택해 주세요.`);
      return;
    }
    // AI작성: 이미지 크기를 확인하는 동안 저장을 막고 최신 선택만 반영한다.
    onError("이미지를 확인하는 중입니다.");
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      if (version !== selectionVersion.current) return;
      if (image.naturalWidth * image.naturalHeight > IMAGE_MAX_PIXELS) {
        onError(`이미지는 ${(IMAGE_MAX_PIXELS / 10_000).toLocaleString("ko-KR")}만 픽셀 이하여야 합니다.`);
        return;
      }
      onError("");
      onChange(file);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      if (version === selectionVersion.current) onError("이미지를 읽을 수 없습니다. 다른 파일을 선택해 주세요.");
    };
    image.src = url;
  }

  return <div className="settings-image-column">
    <div className={`settings-image ${kind === "BACKGROUND" ? "settings-background-image" : ""}`}>
      <button type="button" className="settings-image-select" disabled={disabled} onClick={() => input.current?.click()} aria-label={`${label} 선택`}>
        {/* AI작성: 프로필 기본 이미지는 헤더와 같은 보라색 사람 아이콘으로 표시한다. */}
        {image?.url || fallbackSrc ? <img src={image?.url || fallbackSrc} alt="" /> : kind === "AVATAR" ? <span className="settings-default-avatar" aria-hidden="true"><UserRound size={64} strokeWidth={1.8} /></span> : <span aria-hidden="true">+</span>}
      </button>
      {/* AI작성: 썸네일을 눌러 이미지를 수정할 수 있음을 표시한다. */}
      {!changeLabel && <span className="settings-image-edit" aria-hidden="true"><Pencil size={18} /></span>}
      <input ref={input} className="settings-file" type="file" accept={IMAGE_TYPES.join(",")} onChange={choose} disabled={disabled} tabIndex={-1} />
      {hasImage && <button type="button" className="settings-image-remove" disabled={disabled} aria-label={`${label} 제거`} onClick={() => { selectionVersion.current++; onChange(false); onError(""); }}>×</button>}
    </div>
    {/* AI작성: 장면과 배경은 썸네일 옆에 명시적인 이미지 변경 버튼을 표시한다. */}
    {changeLabel && <button type="button" disabled={disabled} onClick={() => input.current?.click()}>{changeLabel}</button>}
    {(error || image?.error) && <small className="settings-error" role="alert">{error || "저장된 이미지를 불러오지 못했습니다."}</small>}
    {/* AI작성: 공유 장면 이미지의 조회 실패는 화면을 떠나지 않고 다시 시도한다. */}
    {!selection && image?.error && onImageRetry && <button type="button" disabled={disabled} onClick={onImageRetry}>이미지 다시 불러오기</button>}
  </div>;
}

