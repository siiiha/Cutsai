import { useEffect, useMemo, useState } from "react";
import { backendUrl } from "../../api/backendUrl.js";
import { filterDictionary } from "./dictionaryFilter.js";

const DICTIONARY_INDEX_URL = backendUrl("/dictionary-index.json");

// AI작성: 공개 JSON과 유형·검색어 필터를 사전 화면과 표현 사전 창에서 공유한다.
export function useDictionary() {
  const [entries, setEntries] = useState([]);
  const [query, setQuery] = useState("");
  const [type, setType] = useState("전체");
  const [status, setStatus] = useState("loading");

  useEffect(() => {
    const controller = new AbortController();
    // AI작성: 목록에 등록된 초성별 파일을 모두 읽어 기존 검색 데이터로 합친다.
    fetch(DICTIONARY_INDEX_URL, { cache: "no-cache", signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error("dictionary unavailable");
        return response.json();
      })
      .then((files) => {
        if (!Array.isArray(files) || files.some((file) => typeof file !== "string" || !/^dictionary-[ㄱ-ㅎ가-힣]+\.json$/.test(file))) throw new Error("invalid dictionary index");
        return Promise.all(files.map((file) => fetch(backendUrl(`/${encodeURIComponent(file)}`), { cache: "no-cache", signal: controller.signal })
          .then((response) => {
            if (!response.ok) throw new Error("dictionary unavailable");
            return response.json();
          })
          .then((data) => {
            if (!Array.isArray(data)) throw new Error("invalid dictionary");
            return data;
          })));
      })
      .then((groups) => {
        setEntries(groups.flat());
        setStatus("ready");
      })
      .catch(() => { if (!controller.signal.aborted) setStatus("error"); });
    return () => controller.abort();
  }, []);

  // AI작성: 유형 필터와 표현·뜻·태그 검색을 현재 브라우저에서 함께 적용한다.
  const results = useMemo(() => filterDictionary(entries, query, type), [entries, query, type]);

  return { entries, query, setQuery, type, setType, status, results };
}

