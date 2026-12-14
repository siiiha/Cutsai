import { BookOpenText } from "lucide-react";
import PageTitle from "../../components/PageTitle.jsx";
import { useDictionary } from "./useDictionary.js";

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
