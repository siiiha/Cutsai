import { useEffect, useState } from "react";
import { getStudioImage, getStudioSceneImage } from "../../api/studioProfileApi.js";

// AI작성: JWT로 받은 이미지나 선택한 파일의 미리보기 URL 수명을 관리한다.
export function useStudioImage(kind, exists, selection = null) {
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    let url;
    setPreview(null);

    // AI작성: 폐기된 요청의 미리보기 URL 생성을 막는다.
    function show(blob) {
      if (controller.signal.aborted) return;
      url = URL.createObjectURL(blob);
      setPreview({ url });
    }

    if (selection) show(selection);
    else if (selection !== false && exists) {
      // AI작성: 장면 원본도 기존 미리보기의 취소와 URL 해제 흐름을 재사용한다.
      const request = kind.startsWith("SCENE:")
        ? getStudioSceneImage(kind.slice(6), controller.signal)
        : getStudioImage(kind, controller.signal);
      request.then(show).catch(() => {
        if (!controller.signal.aborted) setPreview({ error: true });
      });
    }

    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [kind, exists, selection]);

  return preview;
}
