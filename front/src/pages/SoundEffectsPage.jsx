import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AudioLines, ImageOff, Search } from "lucide-react";
import PageTitle from "../components/PageTitle.jsx";
import client from "../api/client.js";
import SoundEffectAdmin, { useSoundEffectAdmin } from "../components/SoundEffectAdmin.jsx";

// AI작성: 이미지 주소가 없거나 불러오지 못하면 대체 안내를 표시한다.
function SoundImage({ src, alt, className }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return <span className={`${className} sound-image-fallback`} role="img" aria-label="이미지를 불러올 수 없음"><ImageOff aria-hidden="true" size={24} /><span>이미지 없음</span></span>;
  return <img className={className} src={src} alt={alt} onError={() => setFailed(true)} />;
}

// AI작성: 비회원이 효과음 목록을 검색하고 파일을 미리보거나 다운로드한다.
export default function SoundEffects() {
  const [query, setQuery] = useState("");
  const [criteria, setCriteria] = useState({ q: "", category: "", page: 1 });
  const [result, setResult] = useState({ items: [], total: 0, page: 1, size: 20 });
  const [status, setStatus] = useState("loading");
  const [preview, setPreview] = useState(null);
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
  // AI작성: 검색 조건을 지우고 전체 목록을 다시 조회한다.
  function reset() { setQuery(""); setCriteria({ q: "", category: "", page: 1 }); }
  // AI작성: 선택한 카테고리에서 첫 페이지부터 검색한다.
  function selectCategory(category) { setCriteria({ ...criteria, category: category === "전체" ? "" : category, page: 1 }); }
  // AI작성: 파일 응답을 받아 브라우저에서 실제 다운로드를 시작한다.
  async function download(item) {
    try {
      const response = await fetch(item.downloadUrl);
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
      .sound-state{padding:42px 20px;text-align:center;border:1px solid var(--studio-border);border-radius:14px;background:#fff}.sound-state p{margin:0}.sound-pagination{display:flex;align-items:center;justify-content:center;gap:12px;margin-top:24px}.sound-pagination button{height:34px}.sound-dialog{position:fixed;inset:0;z-index:100;background:#0009;display:grid;place-items:center;padding:20px}.sound-dialog .card{width:min(700px,100%);max-height:90vh;overflow:auto}.sound-preview-image{display:grid;place-items:center;max-height:60vh;min-height:120px;overflow:auto;background:#f7faf8;border-radius:8px}.sound-preview-image img{display:block;max-width:100%;height:auto}.sound-image-fallback.sound-preview-fallback{min-height:150px}.sound-dialog-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:16px}
      @media(max-width:1000px){.sound-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}@media(max-width:600px){.sound-intro{flex-wrap:wrap}.sound-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.sound-search-panel{padding:14px}.sound-search-field{flex-basis:100%}.sound-thumb{height:130px}}@media(max-width:320px){.sound-grid{grid-template-columns:1fr}}
    `}</style>
    <div className="sound-intro"><PageTitle icon={AudioLines} title="효과음 소재 검색" description="웹툰에 사용할 효과음 이미지를 찾아보세요." /><SoundEffectAdmin admin={admin} /></div>
    <section className="card sound-search-panel" aria-label="소재 검색과 분류">
      <form className="sound-search" onSubmit={search}>
        <div className="sound-search-field"><Search aria-hidden="true" size={18} /><input aria-label="검색어" placeholder="소재 이름 또는 태그 검색" value={query} onChange={e => setQuery(e.target.value)} /></div>
        <button className="primary" type="submit">검색</button><button type="button" onClick={reset}>초기화</button><Link className="sound-dictionary-link" to="/dictionary">표현 사전 ›</Link>
      </form>
      <nav className="sound-categories" aria-label="소재 분류">{["전체", "움직임", "충격", "감정", "일상"].map(category => <button key={category} type="button" aria-pressed={(criteria.category || "전체") === category} onClick={() => selectCategory(category)}>{category}</button>)}</nav>
    </section>
    {status === "loading" && <p role="status">소재를 불러오는 중입니다.</p>}
    {status === "error" && <p role="alert">소재를 불러오지 못했습니다. <button onClick={() => setCriteria({ ...criteria })}>다시 시도</button></p>}
    {status === "ready" && <><h2 className="sound-result-heading">검색 결과 {result.total}개</h2>
      {!result.items.length ? <div className="sound-state"><p>검색 결과가 없습니다. 검색어나 분류를 바꾸거나 초기화해 보세요.</p></div> : <div className="sound-grid">{result.items.map(item => { const managed = admin.categories && admin.items.find(entry => entry.id === item.id); return <article className="card sound-card" key={item.id}>
        <button type="button" className="sound-thumb-button" aria-label={`${item.name} 미리보기 및 다운로드`} onClick={() => setPreview(item)}><SoundImage key={item.previewUrl || "missing"} className="sound-thumb" src={item.previewUrl} alt="" /></button><p className="sound-name">{item.name}</p><div className="sound-tags">{(item.tags || []).map((tag, index) => <span className="sound-tag" key={`${tag}-${index}`}>#{tag}</span>)}</div>
        {managed && <div className="sound-actions"><button type="button" disabled={admin.busy} onClick={() => { admin.setError(""); admin.setEditing(managed); }}>수정</button><button type="button" disabled={admin.busy} onClick={() => admin.remove(managed)}>삭제</button></div>}
      </article>; })}</div>}
      {result.total > 0 && <nav className="sound-pagination" aria-label="소재 목록 페이지"><button type="button" disabled={criteria.page <= 1} onClick={() => setCriteria({ ...criteria, page: criteria.page - 1 })}>이전</button><span>{criteria.page} 페이지</span><button type="button" disabled={criteria.page * result.size >= result.total} onClick={() => setCriteria({ ...criteria, page: criteria.page + 1 })}>다음</button></nav>}
    </>}
    {preview && <div className="sound-dialog" role="dialog" aria-modal="true" aria-label={`${preview.name} 미리보기`}><div className="card"><h2>{preview.name}</h2><div className="sound-preview-image" tabIndex={0} aria-label="소재 미리보기"><SoundImage key={preview.previewUrl || "missing"} className="sound-preview-fallback" src={preview.previewUrl} alt={preview.name} /></div>{preview.usageTerms && <p>이용 조건: {preview.usageTerms}</p>}<div className="sound-dialog-actions"><button type="button" onClick={() => setPreview(null)}>닫기</button><button type="button" className="primary" onClick={() => download(preview)}>다운로드</button></div></div></div>}
  </main></div>;
}
