import { useEffect, useState } from "react";
import client from "../api/client.js";
import SoundEffectAdmin, { useSoundEffectAdmin, PrivateSoundEffectThumb } from "../components/SoundEffectAdmin.jsx";

// AI작성: 비회원이 효과음 목록을 검색하고 파일을 미리보거나 다운로드한다.
export default function SoundEffects() {
  const [query, setQuery] = useState("");
  const [criteria, setCriteria] = useState({ q: "", category: "", page: 1 });
  const [result, setResult] = useState({ items: [], total: 0, page: 1, size: 20 });
  const [status, setStatus] = useState("loading");
  const [preview, setPreview] = useState(null);
  const admin = useSoundEffectAdmin(() => { setPreview(null); setCriteria(current => ({ ...current })); });
  const privateItems = admin.categories ? admin.items.filter(item => {
    const keyword = criteria.q.trim().toLowerCase();
    return !item.isPublic && (!criteria.category || item.category === criteria.category)
      && (!keyword || item.name.toLowerCase().includes(keyword) || item.tags.some(tag => tag.toLowerCase().includes(keyword)));
  }) : [];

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
  return <div className="workspace"><main className="main">
    <style>{`.sound-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:14px}.sound-card{padding:14px;min-width:0}.sound-thumb-button{display:block;width:100%;height:auto;padding:0;border:0;cursor:pointer}.sound-thumb{display:block;width:100%;height:150px;object-fit:contain}.sound-actions{display:flex;flex-wrap:wrap;gap:6px}.sound-actions button{padding:0 8px}.sound-dialog{position:fixed;inset:0;z-index:100;background:#0009;display:grid;place-items:center;padding:20px}.sound-dialog .card{max-width:90vw;max-height:90vh;overflow:auto}.sound-preview-image{max-width:80vw;max-height:65vh;overflow:auto}.sound-preview-image img{display:block;width:auto;height:auto;max-width:none;max-height:none}@media(max-width:1000px){.sound-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}@media(max-width:600px){.sound-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.sound-search{flex-wrap:wrap}}`}</style>
    <header className="head"><h1>효과음 소재 검색</h1><p>웹툰에 사용할 효과음 이미지를 찾아보세요.</p></header>
    <SoundEffectAdmin admin={admin} />
    <form className="row sound-search" onSubmit={search}>
      <input aria-label="검색어" placeholder="소재 이름 또는 태그 검색" value={query} onChange={e => setQuery(e.target.value)} />
      <button className="primary" type="submit">검색</button><button type="button" onClick={reset}>초기화</button>
    </form><br />
    <nav className="row sound-search" aria-label="소재 분류">{["전체", "움직임", "충격", "감정", "일상"].map(category => <button key={category} type="button" className={(criteria.category || "전체") === category ? "primary" : ""} aria-pressed={(criteria.category || "전체") === category} onClick={() => selectCategory(category)}>{category}</button>)}</nav><br />
    {status === "loading" && <p role="status">소재를 불러오는 중입니다.</p>}
    {status === "error" && <p role="alert">소재를 불러오지 못했습니다. <button onClick={() => setCriteria({ ...criteria })}>다시 시도</button></p>}
    {status === "ready" && <><h2>{admin.categories ? "공개 검색 결과" : "검색 결과"} {result.total}개</h2>
      {!result.items.length ? <p>{privateItems.length ? "공개 소재 검색 결과가 없습니다." : "검색 결과가 없습니다. 검색어나 분류를 바꾸거나 초기화해 보세요."}</p> : <div className="sound-grid">{result.items.map(item => { const managed = admin.categories && admin.items.find(entry => entry.id === item.id); return <article className="card sound-card" key={item.id}>
        <button type="button" className="sound-thumb-button" aria-label={`${item.name} 미리보기`} onClick={() => setPreview(item)}><img className="sound-thumb" src={item.previewUrl} alt="" /></button><p>{item.name}</p><p>{item.tags.join(", ")}</p>{item.usageTerms && <p>이용 조건: {item.usageTerms}</p>}
        <div className="sound-actions"><button type="button" className="soft" onClick={() => download(item)}>다운로드</button>{managed && <><button type="button" disabled={admin.busy} onClick={() => { admin.setError(""); admin.setEditing(managed); }}>수정</button><button type="button" disabled={admin.busy} onClick={() => admin.toggle(managed)}>비공개 전환</button><button type="button" disabled={admin.busy} onClick={() => admin.remove(managed)}>삭제</button></>}</div>
      </article>; })}</div>}
      <div className="row"><button disabled={criteria.page <= 1} onClick={() => setCriteria({ ...criteria, page: criteria.page - 1 })}>이전</button><span>{criteria.page} 페이지</span><button disabled={criteria.page * result.size >= result.total} onClick={() => setCriteria({ ...criteria, page: criteria.page + 1 })}>다음</button></div>
      {privateItems.length > 0 && <><h2>비공개 소재 {privateItems.length}개</h2><div className="sound-grid">{privateItems.map(item => <article className="card sound-card" key={item.id}>
        <PrivateSoundEffectThumb item={item} onPreview={setPreview} /><p>{item.name} · 비공개</p><p>{item.tags.join(", ")}</p>{item.usageTerms && <p>이용 조건: {item.usageTerms}</p>}
        <div className="sound-actions"><button type="button" disabled={admin.busy} onClick={() => { admin.setError(""); admin.setEditing(item); }}>수정</button><button type="button" disabled={admin.busy} onClick={() => admin.toggle(item)}>공개하기</button><button type="button" disabled={admin.busy} onClick={() => admin.remove(item)}>삭제</button></div>
      </article>)}</div></>}
    </>}
    {preview && <div className="sound-dialog" role="dialog" aria-modal="true" aria-label={`${preview.name} 미리보기`}><div className="card"><h2>{preview.name}</h2><div className="sound-preview-image" tabIndex={0} aria-label="원본 크기 미리보기"><img src={preview.previewUrl} alt={preview.name} /></div><button onClick={() => setPreview(null)}>닫기</button></div></div>}
  </main></div>;
}
