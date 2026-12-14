import { useCallback, useEffect, useRef, useState } from "react";
import { getStudioImage, getStudioSceneImage } from "../../api/studioProfileApi.js";

const EMPTY_SCENE_IMAGES = new Map();

// AI작성: 설정 화면에서 같은 저장 장면 이미지를 한 번만 읽어 공유한다.
export function useStudioSceneImages(imageIds, accessToken) {
  const cache = useRef(new Map());
  const cacheToken = useRef(null);
  const [images, setImages] = useState(() => new Map());
  const [retryVersion, setRetryVersion] = useState(0);
  const idsKey = JSON.stringify([...new Set(imageIds.filter(Boolean).map(String))].sort());

  // AI작성: 선택 목록과 인증 범위가 바뀌면 불필요한 이미지 URL과 요청을 정리한다.
  useEffect(() => {
    const controller = new AbortController();
    const ids = JSON.parse(idsKey);
    const wanted = new Set(ids);
    let changed = false;
    if (cacheToken.current !== accessToken) {
      cache.current.forEach(image => { if (image.url) URL.revokeObjectURL(image.url); });
      cache.current.clear();
      cacheToken.current = accessToken;
      changed = true;
    }
    for (const [id, image] of cache.current) {
      if (!wanted.has(id)) {
        if (image.url) URL.revokeObjectURL(image.url);
        cache.current.delete(id);
        changed = true;
      }
    }
    if (changed) setImages(new Map(cache.current));
    if (!accessToken) return () => controller.abort();
    ids.forEach(id => {
      if (cache.current.has(id)) return;
      getStudioSceneImage(id, controller.signal).then(blob => {
        if (controller.signal.aborted) return;
        cache.current.set(id, { url: URL.createObjectURL(blob) });
        setImages(new Map(cache.current));
      }).catch(() => {
        if (controller.signal.aborted) return;
        cache.current.set(id, { error: true });
        setImages(new Map(cache.current));
      });
    });
    return () => controller.abort();
  }, [idsKey, accessToken, retryVersion]);

  // AI작성: 화면을 벗어나면 해당 화면에서 만든 모든 이미지 URL을 해제한다.
  useEffect(() => () => {
    cache.current.forEach(image => { if (image.url) URL.revokeObjectURL(image.url); });
    cache.current.clear();
    cacheToken.current = null;
  }, []);

  // AI작성: 원본 조회가 실패한 장면만 다시 요청할 수 있게 한다.
  const retry = useCallback(id => {
    const key = String(id);
    if (!cache.current.get(key)?.error) return;
    cache.current.delete(key);
    setImages(new Map(cache.current));
    setRetryVersion(value => value + 1);
  }, []);

  return { images: cacheToken.current === accessToken ? images : EMPTY_SCENE_IMAGES, retry };
}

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
