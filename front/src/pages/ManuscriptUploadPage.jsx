import { useRef, useState } from "react";
import { GripVertical, ImagePlus, MonitorPlay } from "lucide-react";
import PageTitle from "../components/PageTitle.jsx";
import { useManuscript } from "./ManuscriptContext.jsx";

// AI작성: 기존 미리보기와 지연 로딩 경로에서 공유 상태를 사용할 수 있게 한다.
export { ManuscriptProvider, useManuscript } from "./ManuscriptContext.jsx";

// AI작성: 원고를 추가하고 읽는 순서를 정리하는 화면이다.
export default function ManuscriptUpload() {
  const { files, errors, loading, addFiles, removeFile, clearFiles, moveFile } = useManuscript();
  // AI작성: 선택한 화면 너비를 미리보기에 적용한다.
  const [previewWidth, setPreviewWidth] = useState(360);
  // AI작성: 드래그 중인 항목을 표시해 이동 상태를 알려준다.
  const [draggingId, setDraggingId] = useState(null);
  // AI작성: 드래그 중인 파일이 놓일 항목과 위치를 표시한다.
  const [dropPosition, setDropPosition] = useState(null);
  const input = useRef(null);
  const dragged = useRef(null);
  return <div className="workspace page-workspace"><main className="main">
    <PageTitle icon={MonitorPlay} title="원고 미리보기" description="작업한 원고를 모바일 화면에서 미리볼 수 있어요." />
    {/* AI작성: 목록과 미리보기가 같은 파일 순서를 사용하도록 한 화면에 배치한다. */}
    <style>{`
      /* AI작성: 두 카드의 하단을 맞추고 파일 목록만 남은 높이에서 스크롤한다. */
      .manuscript-editor{display:grid;grid-template-columns:minmax(300px,380px) minmax(0,1fr);grid-template-rows:calc(clamp(200px,100dvh - 390px,600px) + 92px);gap:16px}
      .manuscript-editor-files,.manuscript-editor-preview{min-width:0;border-color:var(--studio-border);padding:20px}
      .manuscript-editor-files{display:flex;flex-direction:column;min-height:0}.manuscript-editor-files .manuscript-file-list{flex:1;min-height:0}.manuscript-editor-files .manuscript-errors{overflow-y:auto;min-height:0}
      /* AI작성: 파일이 없으면 왼쪽 카드 높이를 내용에 맞춘다. */
      .manuscript-editor-files.is-empty{align-self:start}.manuscript-editor-files.is-empty .manuscript-file-list{flex:none}
      .manuscript-add{display:flex;width:100%;height:42px;align-items:center;justify-content:center;gap:7px;margin-top:14px;border-radius:9px;cursor:pointer}
      .manuscript-editor .drop{padding:25px 12px;background:#f8fbf9}.manuscript-editor .drop h2{margin:0;font-size:14px}.manuscript-editor .drop p{font-size:12px}
      .manuscript-list-heading{margin:20px 0 4px;gap:10px}.manuscript-list-heading h2{margin:0;font-size:15px}.manuscript-list-heading button{height:34px;font-size:12px}
      /* AI작성: 파일이 많아지면 목록 상자 안에서 스크롤한다. */
      .manuscript-file-list{max-height:clamp(200px,calc(100dvh - 390px),600px);overflow-y:auto}
      /* AI작성: 드래그 손잡이와 이동 중인 항목을 시각적으로 구분한다. */
      .manuscript-editor .manuscript-file{cursor:grab}.manuscript-editor .manuscript-file:active{cursor:grabbing}.manuscript-editor .manuscript-file.is-dragging{opacity:.45}.manuscript-drag-handle{flex:none;color:#718379}
      /* AI작성: 파일을 놓을 위치에 가로선을 표시한다. */
      .manuscript-editor .manuscript-file{position:relative}.manuscript-file.drop-before::before,.manuscript-file.drop-after::after{content:"";position:absolute;left:0;right:0;height:3px;border-radius:2px;background:#087744;z-index:1;pointer-events:none}.manuscript-file.drop-before::before{top:0}.manuscript-file.drop-after::after{bottom:0}
      .manuscript-editor .manuscript-file{gap:7px;padding:8px}.manuscript-file-thumb{width:46px;height:55px;flex:none;border-radius:6px;object-fit:cover;background:#edf3ef}.manuscript-file-number{flex:none;min-width:17px;text-align:center;color:#087744;font-size:12px}.manuscript-editor .manuscript-file span{font-size:12px}.manuscript-editor .manuscript-file button{height:32px;padding:0 8px}
      /* AI작성: 미리보기 너비 선택을 제목 옆에 배치한다. */
      .manuscript-preview-toolbar{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px}.manuscript-preview-toolbar label{display:flex;align-items:center;gap:8px;font-size:13px}.manuscript-preview-toolbar select{height:36px;padding:0 10px;border:1px solid var(--studio-border);border-radius:8px;background:white;font:inherit}
      /* AI작성: 미리보기 높이를 화면에 맞추고 스크롤을 회색 영역에 표시한다. */
      .manuscript-preview-heading{margin:0;font-size:18px}.manuscript-preview-area{display:flex;justify-content:center;align-items:flex-start;height:clamp(200px,calc(100dvh - 390px),600px);overflow-y:auto;padding:16px;background:#f2f7f4;border:1px solid #e0ebe4;border-radius:10px}
      .manuscript-editor .manuscript-reader{max-width:100%;height:auto;min-height:0;margin:0;overflow:visible}.manuscript-editor .manuscript-reader img{display:block;width:100%;height:auto;margin:0;padding:0;border:0}
      .manuscript-preview-empty{display:grid;place-items:center;width:100%;min-height:100%;text-align:center;color:#718379;font-size:13px}
      @media(max-width:800px){.manuscript-editor{grid-template-columns:minmax(0,1fr);grid-template-rows:auto}.manuscript-editor-files .manuscript-file-list{flex:none}.manuscript-preview-area{height:50vh;min-height:240px;padding:12px}.manuscript-preview-empty{min-height:216px}}
      @media(max-width:380px){.manuscript-editor-files,.manuscript-editor-preview{padding:14px}.manuscript-editor .manuscript-file{gap:4px}.manuscript-file-thumb{width:38px;height:46px}.manuscript-editor .manuscript-file button{padding:0 6px}}
    `}</style>
    <div className="manuscript-editor">
      <section className={`card manuscript-editor-files${files.length === 0 ? " is-empty" : ""}`} aria-label="원고 파일 관리">
        <input ref={input} type="file" accept="image/png,image/jpeg,.png,.jpg,.jpeg" multiple hidden onChange={(event) => { addFiles(event.target.files); event.target.value = ""; }} />
        <div className="drop" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); addFiles(event.dataTransfer.files); }}>
          <h2>이미지 파일을 끌어다 놓으세요</h2><p>PNG, JPG 여러 장을 선택할 수 있습니다.</p>
        </div>
        {/* AI작성: 드롭 영역 아래에서 파일 선택 창을 열 수 있다. */}
        <button type="button" className="primary manuscript-add" disabled={loading} onClick={() => input.current.click()}><ImagePlus aria-hidden="true" size={18} /> 파일 추가</button>
        {loading && <p role="status">이미지를 확인하고 있습니다.</p>}
        {errors.length > 0 && <div className="manuscript-errors" role="alert"><b>건너뛴 파일</b><ul>{errors.map((error, index) => <li key={index}>{error.name}: {error.reason}</li>)}</ul></div>}
        <div className="row spread manuscript-list-heading"><h2>업로드한 파일 ({files.length})</h2><button type="button" disabled={!files.length && !errors.length && !loading} onClick={clearFiles}>모두 비우기</button></div>
        {files.length === 0 && <p>추가된 이미지가 없습니다.</p>}
        <div className="manuscript-file-list" tabIndex={0} aria-label="업로드한 파일 목록" onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setDropPosition(null); }}>
        {files.map((item, index) => <div className={`row file manuscript-file${draggingId === item.id ? " is-dragging" : ""}${dropPosition?.index === index ? ` drop-${dropPosition.side}` : ""}`} key={item.id} draggable onDragStart={() => { dragged.current = index; setDraggingId(item.id); }} onDragOver={(event) => { if (dragged.current === null) return; event.preventDefault(); const rect = event.currentTarget.getBoundingClientRect(); setDropPosition({ index, side: event.clientY < rect.top + rect.height / 2 ? "before" : "after" }); }} onDrop={(event) => { event.preventDefault(); event.stopPropagation(); if (dragged.current !== null) { const rect = event.currentTarget.getBoundingClientRect(); const insertion = index + (event.clientY >= rect.top + rect.height / 2 ? 1 : 0); moveFile(dragged.current, insertion - (dragged.current < insertion ? 1 : 0)); } dragged.current = null; setDraggingId(null); setDropPosition(null); }} onDragEnd={() => { dragged.current = null; setDraggingId(null); setDropPosition(null); }}>
          <GripVertical className="manuscript-drag-handle" aria-hidden="true" size={16} /><b className="manuscript-file-number" aria-label={`${index + 1}번째`}>{index + 1}</b><img className="manuscript-file-thumb" src={item.url} alt="" draggable={false} /><span title={item.file.name}>{item.file.name}</span>
          <button type="button" aria-label={`${item.file.name} 위로 이동`} disabled={index === 0} onClick={() => moveFile(index, index - 1)}>↑</button>
          <button type="button" aria-label={`${item.file.name} 아래로 이동`} disabled={index === files.length - 1} onClick={() => moveFile(index, index + 1)}>↓</button>
          <button type="button" aria-label={`${item.file.name} 제거`} onClick={() => removeFile(item.id)}>×</button>
        </div>)}
        </div>
      </section>
      <section className="card manuscript-editor-preview" aria-label="모바일 원고 미리보기"><div className="manuscript-preview-toolbar"><h2 className="manuscript-preview-heading">모바일 미리보기</h2><label><select aria-label="미리보기 너비" value={previewWidth} onChange={(event) => setPreviewWidth(Number(event.target.value))}>{[360, 390, 430, 690].map((width) => <option key={width} value={width}>{width}px</option>)}</select></label></div><div className="manuscript-preview-area" aria-label="원고 미리보기" tabIndex={0}>{files.length ? <div className="reader manuscript-reader" style={{ width: previewWidth }}>{files.map(item => <img key={item.id} src={item.url} alt={item.file.name} />)}</div> : <div className="manuscript-preview-empty">원고를 추가하면 여기에 미리보기가 표시돼요</div>}</div></section>
    </div>
  </main></div>;
}
