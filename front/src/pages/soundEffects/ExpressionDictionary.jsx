import { useEffect, useRef } from "react";
import { BookOpenText, Search, X } from "lucide-react";
import { useDictionary } from "../dictionary/useDictionary.js";
import dictionaryBat from "../dictionary/dictionary-bat.webp";

// AI작성: 소재 검색과 독립된 표현 사전 상태를 유지하며 결과를 표시한다.
export default function ExpressionDictionary({ open, onClose, onSearchMaterial }) {
  const { entries, query, setQuery, type, setType, status, results } = useDictionary();
  const inputRef = useRef(null);
  useEffect(() => { if (open) inputRef.current?.focus({ preventScroll: true }); }, [open]);

  return <aside id="expression-dictionary" className="dictionary-panel" role="dialog" aria-label="표현 사전" aria-modal="false" hidden={!open}>
    <div className="dictionary-panel-header"><h2><BookOpenText aria-hidden="true" size={21} />표현 사전</h2><button type="button" aria-label="표현 사전 닫기" onClick={onClose}><X aria-hidden="true" size={20} /></button></div>
    <div className="dictionary-panel-body">
      {/* AI작성: 박쥐 캐릭터가 표현 사전의 안내 문구를 말하는 형태로 표시한다. */}
      <div className="dictionary-greeting"><img className="dictionary-guide-bat" src={dictionaryBat} alt="" /><div className="dictionary-greeting-content"><p>어떤 표현을 찾고 있어요?</p><nav className="dictionary-types" aria-label="표현 유형 필터">{["전체", "의성어", "의태어"].map(option => <button key={option} type="button" aria-pressed={type === option} onClick={() => setType(option)}>{option}</button>)}</nav></div></div>
      {/* AI작성: 돋보기 아이콘을 표시하면서 검색창의 접근성 이름을 유지한다. */}
      <div className="dictionary-search-field"><Search size={18} aria-hidden="true" /><input ref={inputRef} id="expression-dictionary-search" type="search" aria-label="표현·뜻·태그 검색" placeholder="예: 두근, 설렘, 긴장" value={query} onChange={event => setQuery(event.target.value)} /></div>
      {status === "loading" && <p role="status">사전을 불러오는 중입니다.</p>}
      {status === "error" && <p role="alert">사전 파일을 불러오지 못했어요. 페이지를 새로고침해 주세요.</p>}
      {status === "ready" && entries.length === 0 && <p>아직 등록된 표현이 없어요.</p>}
      {status === "ready" && entries.length > 0 && results.length === 0 && <p>검색 결과가 없어요. 검색어나 분류를 바꿔 보세요.</p>}
      {status === "ready" && results.length > 0 && <section className="dictionary-results" aria-label="표현 검색 결과" aria-live="polite">{results.map(entry => <article className="dictionary-result" key={entry.id}>
        <div className="dictionary-result-title"><h3>{entry.expression}</h3><span>{entry.type}</span></div>
        {entry.meaning && <p><strong>뜻</strong> {entry.meaning}</p>}
        {entry.example && <p><strong>예문</strong> {entry.example}</p>}
        {(entry.coreMeaning || entry.derivedForms.length > 0 || entry.semanticPath?.length > 0 || entry.tags?.length > 0) && <details><summary>자세히 보기</summary>{entry.coreMeaning && <p><strong>핵심 뜻</strong> {entry.coreMeaning}</p>}{entry.derivedForms.length > 0 && <p><strong>활용형</strong> {entry.derivedForms.join(", ")}</p>}{entry.semanticPath?.length > 0 && <p><strong>분류</strong> {entry.semanticPath.join(" › ")}</p>}{entry.tags?.length > 0 && <p><strong>태그</strong> {entry.tags.map(tag => `#${tag}`).join(" ")}</p>}</details>}
        <button type="button" className="dictionary-search-material" onClick={() => onSearchMaterial(entry.expression)}>이 표현으로 소재 검색</button>
      </article>)}</section>}
    </div>
  </aside>;
}

