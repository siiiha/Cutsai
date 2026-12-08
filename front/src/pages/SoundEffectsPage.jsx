import { useEffect, useRef, useState } from "react";
import { AudioLines, BookOpenText, ImageOff, Search, X } from "lucide-react";
import PageTitle from "../components/PageTitle.jsx";
import client from "../api/client.js";
import { backendUrl } from "../api/backendUrl.js";
import SoundEffectAdmin, { useSoundEffectAdmin } from "../components/SoundEffectAdmin.jsx";
import { useDictionary } from "./DictionaryPage.jsx";
import dictionaryBat from "./dictionary-bat.webp";

// AI작성: 이미지 주소가 없거나 불러오지 못하면 대체 안내를 표시한다.
function SoundImage({ src, alt, className }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return <span className={`${className} sound-image-fallback`} role="img" aria-label="이미지를 불러올 수 없음"><ImageOff aria-hidden="true" size={24} /><span>이미지 없음</span></span>;
  return <img className={className} src={backendUrl(src)} alt={alt} onError={() => setFailed(true)} />;
}

// AI작성: 소재 검색과 독립된 표현 사전 상태를 유지하며 결과를 표시한다.
function ExpressionDictionary({ open, onClose, onSearchMaterial }) {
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

// AI작성: 비회원이 효과음 목록을 검색하고 파일을 미리보거나 다운로드한다.
export default function SoundEffects() {
  const [query, setQuery] = useState("");
  const [criteria, setCriteria] = useState({ q: "", category: "", page: 1 });
  const [result, setResult] = useState({ items: [], total: 0, page: 1, size: 20 });
  const [status, setStatus] = useState("loading");
  const [preview, setPreview] = useState(null);
  const [dictionaryOpen, setDictionaryOpen] = useState(false);
  const [dictionaryMounted, setDictionaryMounted] = useState(false);
  const dictionaryButtonRef = useRef(null);
  const resultsRef = useRef(null);
  const admin = useSoundEffectAdmin(() => { setPreview(null); setCriteria(current => ({ ...current })); });

  // AI작성: 조건이 바뀌면 공개 API를 호출하고 이전 요청의 늦은 응답은 무시한다.
  useEffect(() => {
    const controller = new AbortController();
    setStatus("loading");
    client.get("/sound-effects", { params: criteria, signal: controller.signal }).then(({ data }) => {
      setResult(data); setStatus("ready");
    }).catch(() => { if (!controller.signal.aborted) setStatus("error"); });
    return () => controller.abort();
  }, [criteria]);

  // AI작성: 입력한 검색어를 소재 이름과 태그에 적용한다.
  function search(event) { event.preventDefault(); setCriteria({ ...criteria, q: query.trim(), page: 1 }); }
  // AI작성: 선택한 카테고리에서 첫 페이지부터 검색한다.
  function selectCategory(category) { setCriteria({ ...criteria, category: category === "전체" ? "" : category, page: 1 }); }
  // AI작성: 사전 창을 닫을 때 화면 스크롤은 유지하고 연 버튼으로 초점을 돌린다.
  function closeDictionary() { setDictionaryOpen(false); dictionaryButtonRef.current?.focus({ preventScroll: true }); }
  // AI작성: 선택한 표제어로 전체 분류의 첫 페이지부터 소재를 검색한다.
  function searchExpression(expression) {
    setQuery(expression);
    setCriteria({ q: expression, category: "", page: 1 });
    if (window.matchMedia("(max-width: 700px)").matches) {
      closeDictionary();
      requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ block: "start" }));
    }
  }
  // AI작성: 소재 미리보기 위에서는 사전 창이 닫히지 않도록 Escape를 구분한다.
  useEffect(() => {
    if (!dictionaryOpen || preview) return;
    function onKeyDown(event) { if (event.key === "Escape") closeDictionary(); }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [dictionaryOpen, preview]);
  // AI작성: 파일 응답을 받아 브라우저에서 실제 다운로드를 시작한다.
  async function download(item) {
    try {
      const response = await fetch(backendUrl(item.downloadUrl));
      if (!response.ok) throw new Error("download failed");
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a"); link.href = url;
      link.download = `${item.name.replace(/[\\/:*?"<>|]/g, "_")}.png`;
      document.body.appendChild(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { window.alert("다운로드하지 못했습니다. 다시 시도해 주세요."); }
  }
  return <div className="workspace page-workspace"><main className="main">
    {/* AI작성: 검색과 이미지 중심 목록을 작업실의 민트색 카드 스타일로 표시한다. */}
    <style>{`
      .sound-intro{display:flex;align-items:flex-start;justify-content:space-between;gap:16px}.sound-intro .head{margin-bottom:18px}.sound-intro>section{flex:none}.sound-intro>section button{border-color:var(--studio-border)}
      .sound-search-panel{padding:18px 20px;margin-bottom:24px;border-color:var(--studio-border);background:#fff}.sound-search{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.sound-search-field{position:relative;flex:1 1 260px;min-width:0}.sound-search-field svg{position:absolute;left:13px;top:50%;transform:translateY(-50%);color:#71877b}.sound-search-field input{width:100%;height:42px;padding-left:40px;border-color:#a7ddba}.sound-search button,.sound-dictionary-link{height:42px;padding:0 17px;border-radius:9px}.sound-search button{cursor:pointer}.sound-dictionary-link{display:inline-flex;align-items:center;border:1px solid var(--studio-border);color:#087744;background:#f5fbf7;font-weight:700;text-decoration:none;white-space:nowrap}
      .sound-categories{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}.sound-categories button{height:34px;padding:0 15px;border:1px solid #cfe2d6;border-radius:20px;background:#fff;color:#52645a;font-size:13px;cursor:pointer}.sound-categories button[aria-pressed="true"]{border-color:#00c765;background:#d1f8df;color:#075a32}
      .sound-result-heading{margin:0 0 14px;font-size:15px}.sound-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:14px}.sound-card{min-width:0;padding:8px;border-color:var(--studio-border)}.sound-thumb-button{display:block;width:100%;height:auto;padding:0;border:1px solid #edf1ee;border-radius:8px;background:#f7faf8;cursor:pointer;overflow:hidden}.sound-thumb-button:hover{border-color:#62c88c}.sound-thumb-button:focus-visible{outline:3px solid #00b858;outline-offset:2px}.sound-thumb{display:block;width:100%;height:150px;object-fit:contain}.sound-image-fallback{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;color:#879a8d;font-size:12px}.sound-name{margin:10px 3px 6px;color:#1b2b21;font-weight:700;overflow-wrap:anywhere}.sound-tags{display:flex;flex-wrap:wrap;gap:5px;margin:0 3px 4px}.sound-tag{padding:4px 7px;border-radius:12px;background:#eaf5ee;color:#4e6b58;font-size:11px;overflow-wrap:anywhere}.sound-actions{display:flex;flex-wrap:wrap;gap:6px;margin:8px 3px 3px}.sound-actions button{height:32px;padding:0 8px;font-size:12px}
      .sound-state{padding:42px 20px;text-align:center;border:1px solid var(--studio-border);border-radius:14px;background:#fff}.sound-state p{margin:0}.sound-dialog{position:fixed;inset:0;z-index:100;background:#0009;display:grid;place-items:center;padding:20px}.sound-dialog .card{width:min(700px,100%);max-height:90vh;overflow:auto}.sound-preview-image{display:grid;place-items:center;max-height:60vh;min-height:120px;overflow:auto;background:#f7faf8;border-radius:8px}.sound-preview-image img{display:block;max-width:100%;max-height:60vh;width:auto;height:auto;object-fit:contain}.sound-image-fallback.sound-preview-fallback{min-height:150px}.sound-dialog-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:16px}
      @media(max-width:1000px){.sound-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}@media(max-width:600px){.sound-intro{flex-wrap:wrap}.sound-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.sound-search-panel{padding:14px}.sound-search-field{flex-basis:100%}.sound-thumb{height:130px}}@media(max-width:320px){.sound-grid{grid-template-columns:1fr}}
      /* AI작성: 데스크톱에서는 화면 위에 띄우고 좁은 화면에서는 전체 창으로 표시한다. */
      .dictionary-panel{position:fixed;right:20px;bottom:20px;z-index:90;display:flex;flex-direction:column;width:min(420px,calc(100vw - 40px));height:min(720px,calc(100dvh - 40px));border:1px solid #a9ddbd;border-radius:16px;background:#fff;box-shadow:0 12px 40px #173b292e;overflow:hidden}.dictionary-panel[hidden]{display:none}.dictionary-panel-header{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:16px 18px;border-bottom:1px solid #e1eee6}.dictionary-panel-header h2{display:flex;align-items:center;gap:8px;margin:0;font-size:18px}.dictionary-panel-header h2 svg{color:#00a85a}.dictionary-panel-header button{display:grid;place-items:center;width:34px;height:34px;padding:0;border:0;background:transparent;cursor:pointer}.dictionary-panel-body{min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:18px}.dictionary-greeting{display:flex;align-items:center;gap:12px;margin-bottom:16px}.dictionary-guide-icon{display:grid;place-items:center;flex:none;width:48px;height:48px;border-radius:16px;background:#eee6fa;color:#7858a8}.dictionary-greeting p{margin:0;padding:10px 14px;border:1px solid #d7c8e9;border-radius:14px;background:#fbf8ff;color:#473c56;font-size:13px}.dictionary-search-label{margin-bottom:6px;color:#556a5c;font-size:12px}.dictionary-panel input{height:40px;border-color:#a6dabb}.dictionary-types{display:flex;gap:6px;margin:12px 0 16px}.dictionary-types button{height:34px;padding:0 14px;border-radius:18px;color:#52645a;font-size:13px;cursor:pointer}.dictionary-types button[aria-pressed="true"]{border-color:#00c765;background:#d1f8df;color:#075a32}.dictionary-results{display:grid;gap:10px}.dictionary-result{padding:16px;border:1px solid #d9e9df;border-radius:12px}.dictionary-result-title{display:flex;align-items:center;gap:8px}.dictionary-result-title h3{font-size:18px}.dictionary-result-title span{padding:4px 9px;border-radius:12px;background:#efe5fb;color:#704996;font-size:12px;font-weight:700}.dictionary-result p{margin:8px 0;font-size:13px;overflow-wrap:anywhere}.dictionary-result p strong{color:#087744}.dictionary-result details{margin:10px 0;color:#596e61;font-size:12px}.dictionary-result summary{cursor:pointer}.dictionary-search-material{width:100%;height:38px;margin-top:8px;border-color:#b6edc9;background:#d7f9e4;color:#075a32;font-size:13px;cursor:pointer}
      /* AI작성: 캐릭터와 말풍선을 나란히 배치하고 좁은 창에서도 겹치지 않게 한다. */
      .dictionary-greeting{gap:18px;min-width:0}.dictionary-guide-bat{display:block;flex:none;width:140px;height:auto;object-fit:contain}.dictionary-greeting p{position:relative;display:flex;align-items:center;justify-content:center;flex:1;min-width:0;min-height:50px;padding:8px 16px;border-radius:22px;text-align:center;white-space:nowrap;font-size:15px;font-weight:700;line-height:1.4;color:#342b40}
      /* AI작성: 말풍선 꼬리의 테두리와 배경을 겹쳐 본문과 끊김 없이 연결한다. */
      .dictionary-greeting p::before,.dictionary-greeting p::after{content:"";position:absolute;top:50%;width:0;height:0;transform:translateY(-50%);border-style:solid}
      .dictionary-greeting p::before{left:-11px;border-width:8px 11px 8px 0;border-color:transparent #d7c8e9 transparent transparent}.dictionary-greeting p::after{left:-9px;border-width:7px 10px 7px 0;border-color:transparent #fbf8ff transparent transparent}
      /* AI작성: 유형 필터를 말풍선 아래에 두고 검색 결과와 간격을 유지한다. */
      .dictionary-greeting-content{flex:1;min-width:0}.dictionary-greeting-content .dictionary-types{display:flex;gap:6px;margin:8px 0 0}.dictionary-greeting-content .dictionary-types button{flex:1;min-width:0;padding:0 6px}.dictionary-search-field{margin-bottom:16px}
      @media(max-width:360px){.dictionary-greeting{gap:10px}.dictionary-guide-bat{width:98px}.dictionary-greeting p{padding:10px 8px;font-size:13px}}
      /* AI작성: 검색창 왼쪽에 돋보기를 두고 테두리를 강조한다. */
      .dictionary-search-field{position:relative}.dictionary-search-field svg{position:absolute;left:12px;top:50%;transform:translateY(-50%);color:#718379;pointer-events:none}.dictionary-panel .dictionary-search-field input{width:100%;padding-left:38px;border:2px solid #a6dabb}
      @media(max-width:700px){.dictionary-panel{inset:0;width:100%;height:100dvh;max-height:none;border:0;border-radius:0}.dictionary-panel-body{padding:16px}}
    `}</style>
    {/* AI작성: 메뉴와 페이지 제목을 동일하게 표시한다. */}
    <div className="sound-intro"><PageTitle icon={AudioLines} title="효과음 찾기" description="웹툰에 쓰기 좋은 효과음을 찾고, 장면에 맞게 골라보세요." /><SoundEffectAdmin admin={admin} /></div>
    <section className="card sound-search-panel" aria-label="소재 검색과 분류">
      <form className="sound-search" onSubmit={search}>
        <div className="sound-search-field"><Search aria-hidden="true" size={18} /><input aria-label="검색어" placeholder="소재 이름 또는 태그 검색" value={query} onChange={e => setQuery(e.target.value)} /></div>
        <button className="primary" type="submit">검색</button><button ref={dictionaryButtonRef} type="button" className="sound-dictionary-link" aria-expanded={dictionaryOpen} aria-controls="expression-dictionary" onClick={() => { setDictionaryMounted(true); setDictionaryOpen(true); }}>표현 사전 ›</button>
      </form>
      {/* AI작성: 전체와 승인된 여섯 분류를 지정 순서로 표시한다. */}
      <nav className="sound-categories" aria-label="소재 분류">{["전체", "동작", "충격", "감정·반응", "목소리·신체음", "사물·환경음", "연출"].map(category => <button key={category} type="button" aria-pressed={(criteria.category || "전체") === category} onClick={() => selectCategory(category)}>{category}</button>)}</nav>
    </section>
    <div ref={resultsRef} />
    {status === "loading" && <p role="status">소재를 불러오는 중입니다.</p>}
    {status === "error" && <p role="alert">소재를 불러오지 못했습니다. <button onClick={() => setCriteria({ ...criteria })}>다시 시도</button></p>}
    {status === "ready" && <><h2 className="sound-result-heading">검색 결과 {result.total}개</h2>
      {!result.items.length ? <div className="sound-state"><p>검색 결과가 없습니다. 검색어나 분류를 바꿔 보세요.</p></div> : <div className="sound-grid">{result.items.map(item => { const managed = admin.categories && admin.items.find(entry => entry.id === item.id); return <article className="card sound-card" key={item.id}>
        <button type="button" className="sound-thumb-button" aria-label={`${item.name} 미리보기 및 다운로드`} onClick={() => setPreview(item)}><SoundImage key={item.previewUrl || "missing"} className="sound-thumb" src={item.previewUrl} alt="" /></button><p className="sound-name">{item.name}</p><div className="sound-tags">{(item.tags || []).map((tag, index) => <span className="sound-tag" key={`${tag}-${index}`}>#{tag}</span>)}</div>
        {managed && <div className="sound-actions"><button type="button" disabled={admin.busy} onClick={() => { admin.setError(""); admin.setEditing(managed); }}>수정</button><button type="button" disabled={admin.busy} onClick={() => admin.remove(managed)}>삭제</button></div>}
      </article>; })}</div>}
      {/* AI작성: 회차 관리와 같은 버튼으로 페이지를 다섯 개씩 표시한다. */}
      {result.total > 0 && (() => { const totalPages = Math.ceil(result.total / result.size); const firstPage = Math.floor((criteria.page - 1) / 5) * 5 + 1; return <nav className="episode-pagination" aria-label="소재 목록 페이지"><button type="button" className="episode-page-group" aria-label="이전 페이지" disabled={criteria.page === 1} onClick={() => setCriteria(current => ({ ...current, page: current.page - 1 }))}>‹ 이전</button>{Array.from({ length: Math.min(5, totalPages - firstPage + 1) }, (_, index) => firstPage + index).map(number => <button key={number} type="button" className={`episode-page-number${number === criteria.page ? " primary" : ""}`} aria-current={number === criteria.page ? "page" : undefined} onClick={() => setCriteria(current => ({ ...current, page: number }))}>{number}</button>)}<button type="button" className="episode-page-group" aria-label="다음 페이지" disabled={criteria.page >= totalPages} onClick={() => setCriteria(current => ({ ...current, page: current.page + 1 }))}>다음 ›</button></nav>; })()}
    </>}
    {dictionaryMounted && <ExpressionDictionary open={dictionaryOpen} onClose={closeDictionary} onSearchMaterial={searchExpression} />}
    {preview && <div className="sound-dialog" role="dialog" aria-modal="true" aria-label={`${preview.name} 미리보기`}><div className="card"><h2>{preview.name}</h2><div className="sound-preview-image" tabIndex={0} aria-label="소재 미리보기"><SoundImage key={preview.previewUrl || "missing"} className="sound-preview-fallback" src={preview.previewUrl} alt={preview.name} /></div>{preview.usageTerms && <p>이용 조건: {preview.usageTerms}</p>}<div className="sound-dialog-actions"><button type="button" onClick={() => setPreview(null)}>닫기</button><button type="button" className="primary" onClick={() => download(preview)}>다운로드</button></div></div></div>}
  </main></div>;
}
