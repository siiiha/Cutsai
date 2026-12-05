import { useEffect, useMemo, useState } from "react";
import { BookOpenText } from "lucide-react";
import PageTitle from "../components/PageTitle.jsx";
import { backendUrl } from "../api/backendUrl.js";

const DICTIONARY_INDEX_URL = backendUrl("/dictionary-index.json");

// AI작성: 표현과 뜻, 태그에 검색어와 유형 필터를 함께 적용한다.
export function filterDictionary(entries, query, type) {
  const normalized = query.trim().toLocaleLowerCase();
  return entries.flatMap((entry) => (entry.senses ?? []).map((sense) => ({
    ...sense,
    id: `${entry.id}-${sense.senseId}`,
    expression: entry.rootExpression ?? entry.expression,
    derivedForms: entry.derivedForms ?? [],
    meaning: sense.description ?? sense.coreMeaning ?? entry.meaning ?? "",
    tags: entry.tags ?? [],
  }))).filter((entry) => {
    const typeMatches = type === "전체" || entry.type === type;
    const searchable = [entry.expression, ...entry.derivedForms, entry.coreMeaning, entry.meaning, ...(entry.semanticPath ?? []), ...entry.tags].join(" ").toLocaleLowerCase();
    return typeMatches && (!normalized || searchable.includes(normalized));
  });
}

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

// AI작성: 독립 사전 경로에서 기존 검색과 결과를 표시한다.
export default function DictionaryPage() {
  const { entries, query, setQuery, type, setType, status, results } = useDictionary();

  return <div className="workspace page-workspace"><main className="main">
    <PageTitle icon={BookOpenText} title="의성어·의태어 사전" description="장면에 어울리는 소리와 움직임의 표현을 찾아보세요." />
    <label htmlFor="dictionary-search">표현·뜻·태그 검색</label>
    <input id="dictionary-search" type="search" placeholder="예: 두근, 설렘, 긴장" value={query} onChange={(event) => setQuery(event.target.value)} />
    <nav className="row" aria-label="유형 필터" style={{ margin: "14px 0 22px" }}>
      {["전체", "의성어", "의태어"].map((option) => <button key={option} type="button" className={type === option ? "primary" : ""} aria-pressed={type === option} onClick={() => setType(option)}>{option}</button>)}
    </nav>
    {status === "loading" && <p role="status">사전을 불러오는 중입니다.</p>}
    {status === "error" && <p role="alert">사전 파일을 불러오지 못했어요. 잠시 후 새로고침해 주세요.</p>}
    {status === "ready" && entries.length === 0 && <p>아직 등록된 표현이 없어요</p>}
    {status === "ready" && entries.length > 0 && results.length === 0 && <p>검색 결과가 없어요</p>}
    {status === "ready" && results.length > 0 && <section className="stack" aria-live="polite">{results.map((entry) => <article className="card" key={entry.id}>
      <div className="row spread"><h2>{entry.expression}</h2><span className="badge">{entry.type}</span></div>
      <p>{entry.meaning}</p>
      {entry.coreMeaning && <p><strong>핵심 뜻</strong> · {entry.coreMeaning}</p>}
      {entry.derivedForms.length > 0 && <p><strong>활용형</strong> · {entry.derivedForms.join(", ")}</p>}
      {entry.semanticPath?.length > 0 && <p><strong>분류</strong> · {entry.semanticPath.join(" › ")}</p>}
      {entry.example && <p><strong>예문</strong> · {entry.example}</p>}
      {entry.tags?.length > 0 && <p aria-label="태그">{entry.tags.map((tag) => <span className="bubble" key={tag} style={{ marginRight: 6 }}>#{tag}</span>)}</p>}
    </article>)}</section>}
  </main></div>;
}
