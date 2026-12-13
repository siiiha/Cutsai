import { useEffect, useRef, useState } from "react";
import { ImagePlus, X } from "lucide-react";
import { SOUND_IMAGE_MAX_MB, SOUND_IMAGE_MAX_BYTES, SOUND_IMAGE_MAX_PIXELS } from "./soundEffectConstants.js";

// AI작성: 소재 등록과 수정에서 동일한 입력 길이 제한을 사용한다.
const SOUND_NAME_MAX_LENGTH = 12;
const SOUND_TERMS_MAX_LENGTH = 500;
// AI작성: 태그 검증과 오류 안내에 같은 개수·길이 제한을 사용한다.
const SOUND_TAG_MAX_COUNT = 20;
const SOUND_TAG_MAX_LENGTH = 50;
// AI작성: 파일 미리보기와 필드별 검증을 기존 등록 폼과 연결한다.
function SoundEffectRegistrationForm({ admin }) {
  const { categories, busy, error, setError, setOpen, create } = admin;
  const fileInput = useRef(null);
  const fileReadSequence = useRef(0);
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [imageReady, setImageReady] = useState(false);
  const [checkingFile, setCheckingFile] = useState(false);
  const [fileError, setFileError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  // AI작성: 폼 종료 후 파일 확인이 늦게 끝나도 상태를 변경하지 않는다.
  useEffect(() => () => { fileReadSequence.current += 1; }, []);

  // AI작성: 파일 교체나 폼 종료 시 이전 임시 이미지 주소를 해제한다.
  useEffect(() => {
    if (!file || fileError) { setPreviewUrl(""); return; }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file, fileError]);

  // AI작성: 파일명·크기와 PNG 시그니처를 확인한 뒤 이미지 로딩 결과를 기다린다.
  async function chooseFile(event) {
    const next = event.target.files?.[0] || null;
    const sequence = ++fileReadSequence.current;
    setImageReady(false); setFile(null); setFileError(""); setCheckingFile(false); setError("");
    if (!next) return;
    if (!next.name.toLowerCase().endsWith(".png") || (next.type && next.type !== "image/png")) { setFileError("PNG 파일을 선택해 주세요."); return; }
    if (!next.size) { setFileError("비어 있는 파일은 사용할 수 없습니다."); return; }
    if (next.size > SOUND_IMAGE_MAX_BYTES) { setFileError(`${SOUND_IMAGE_MAX_MB}MB 이하 PNG 파일을 선택해 주세요.`); return; }
    setCheckingFile(true);
    try {
      const bytes = new Uint8Array(await next.slice(0, 8).arrayBuffer());
      if (fileReadSequence.current !== sequence) return;
      if (bytes.length !== 8 || ![137, 80, 78, 71, 13, 10, 26, 10].every((value, index) => bytes[index] === value)) { setFileError("올바른 PNG 파일을 선택해 주세요."); return; }
      setFile(next);
    } catch {
      if (fileReadSequence.current === sequence) setFileError("파일을 읽지 못했습니다. 다시 선택해 주세요.");
    } finally {
      if (fileReadSequence.current === sequence) setCheckingFile(false);
    }
  }

  // AI작성: 서버의 입력 제한과 같은 기준을 필드별로 확인한 뒤 기존 등록 함수를 호출한다.
  function submit(event) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") || "").trim();
    const categoryId = String(form.get("categoryId") || "");
    const tags = [...new Set(String(form.get("tags") || "").split(",").map(tag => tag.trim()).filter(Boolean))];
    const terms = String(form.get("usageTerms") || "").trim();
    const errors = {};
    if (!name || name.length > SOUND_NAME_MAX_LENGTH) errors.name = `소재 이름은 1~${SOUND_NAME_MAX_LENGTH}자로 입력해 주세요.`;
    if (!categories.some(category => String(category.id) === categoryId)) errors.categoryId = "카테고리를 선택해 주세요.";
    if (tags.length > SOUND_TAG_MAX_COUNT || tags.some(tag => tag.length > SOUND_TAG_MAX_LENGTH)) errors.tags = `태그는 각각 ${SOUND_TAG_MAX_LENGTH}자 이내, 최대 ${SOUND_TAG_MAX_COUNT}개까지 입력해 주세요.`;
    if (terms.length > SOUND_TERMS_MAX_LENGTH) errors.usageTerms = `소재 이용 조건은 ${SOUND_TERMS_MAX_LENGTH.toLocaleString("ko-KR")}자 이내로 입력해 주세요.`;
    setFieldErrors(errors);
    if (!file && !fileError && !checkingFile) setFileError("PNG 파일을 선택해 주세요.");
    if (!file || fileError || checkingFile || !imageReady || Object.keys(errors).length) return;
    create(event);
  }

  // AI작성: 등록 중에는 닫지 않고, 닫을 때 등록 오류를 초기화한다.
  function close() { if (!busy) { setOpen(false); setError(""); } }
  // AI작성: 입력을 고칠 때 해당 필드의 오류만 지운다.
  function clearFieldError(name) { setFieldErrors(previous => ({ ...previous, [name]: "" })); }

  return <form onSubmit={submit} noValidate className="card modal sound-registration">

    <header className="sound-registration-header"><h2 id="sound-effect-registration-title">효과음 소재 등록</h2><button type="button" className="sound-registration-close" aria-label="닫기" disabled={busy} onClick={close}><X aria-hidden="true" size={20} /></button></header>
    <input ref={fileInput} type="file" name="file" accept="image/png,.png" hidden onChange={chooseFile} aria-describedby="sound-registration-file-error" />
    <div className="sound-registration-upload">
      {file && previewUrl && !fileError ? <><img className="sound-registration-image" src={previewUrl} alt="선택한 PNG 미리보기" onLoad={event => { if (event.currentTarget.naturalWidth * event.currentTarget.naturalHeight > SOUND_IMAGE_MAX_PIXELS) { setImageReady(false); setFileError(`이미지 크기는 ${(SOUND_IMAGE_MAX_PIXELS / 10_000).toLocaleString("ko-KR")}만 픽셀 이하여야 합니다.`); } else setImageReady(true); }} onError={() => { setImageReady(false); setFileError("이미지를 읽을 수 없습니다. 올바른 PNG 파일을 선택해 주세요."); }} /><span className="sound-registration-file">{file.name}</span><p>{(file.size / (1024 * 1024)).toFixed(2)}MB</p></> : <><ImagePlus aria-hidden="true" size={26} color="#087744" /><p>PNG · 최대 {SOUND_IMAGE_MAX_MB}MB</p></>}
      <button type="button" disabled={busy} onClick={() => fileInput.current?.click()}>{file && previewUrl && !fileError ? "파일 변경" : "PNG 파일 선택"}</button>
      {checkingFile && <p role="status">파일을 확인하고 있습니다.</p>}
      {fileError && <p id="sound-registration-file-error" className="sound-registration-error" role="alert">{fileError}</p>}
    </div>
    <div className="sound-registration-fields">
      <label>소재 이름<input name="name" maxLength={SOUND_NAME_MAX_LENGTH} required aria-invalid={!!fieldErrors.name} aria-describedby={fieldErrors.name ? "sound-registration-name-error" : undefined} onChange={() => clearFieldError("name")} />{fieldErrors.name && <small id="sound-registration-name-error" className="sound-registration-error" role="alert">{fieldErrors.name}</small>}</label>
      <label>카테고리<select name="categoryId" required aria-invalid={!!fieldErrors.categoryId} aria-describedby={fieldErrors.categoryId ? "sound-registration-category-error" : undefined} onChange={() => clearFieldError("categoryId")}>{categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}</select>{fieldErrors.categoryId && <small id="sound-registration-category-error" className="sound-registration-error" role="alert">{fieldErrors.categoryId}</small>}</label>
      <label>태그<input name="tags" placeholder="예: 충격, 낙하, 무게감" aria-invalid={!!fieldErrors.tags} aria-describedby={fieldErrors.tags ? "sound-registration-tags-error" : undefined} onChange={() => clearFieldError("tags")} />{fieldErrors.tags && <small id="sound-registration-tags-error" className="sound-registration-error" role="alert">{fieldErrors.tags}</small>}</label>
      <label>소재 이용 조건 (선택)<input name="usageTerms" maxLength={SOUND_TERMS_MAX_LENGTH} aria-invalid={!!fieldErrors.usageTerms} aria-describedby={fieldErrors.usageTerms ? "sound-registration-terms-error" : undefined} onChange={() => clearFieldError("usageTerms")} />{fieldErrors.usageTerms && <small id="sound-registration-terms-error" className="sound-registration-error" role="alert">{fieldErrors.usageTerms}</small>}</label>
    </div>
    {error && <p className="sound-registration-error" role="alert">{error}</p>}
    <p className="sound-registration-notice">등록한 소재는 바로 공개됩니다.</p>
    <div className="actions"><button type="button" disabled={busy} onClick={close}>취소</button><button type="submit" className="primary" disabled={busy}>{busy ? "등록 중" : "등록"}</button></div>
  </form>;
}

// AI작성: 관리자에게 등록 버튼과 등록·수정 모달을 제공한다.
export default function SoundEffectAdmin({ admin }) {
  const { categories, open, setOpen, error, setError, busy, editing, setEditing, registrationDialog, editingDialog, create, saveEdit } = admin;
  if (!categories) return error ? <p role="alert">{error}</p> : null;
  return <section style={{ marginBottom: 20 }}>
    {/* AI작성: 등록과 수정 모달에서 공통 스타일을 사용하고 오류 여백은 구분한다. */}
    <style>{`
      .sound-registration{width:min(480px,calc(100vw - 32px));max-width:100%;max-height:calc(100dvh - 32px);overflow-y:auto;padding:24px;border-color:var(--studio-border)}
      .sound-registration-header{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:18px}.sound-registration-header h2{margin:0;font-size:19px}.sound-registration-close{display:grid;place-items:center;width:34px;height:34px;padding:0;border:0;background:transparent;cursor:pointer}
      .sound-registration-upload{display:grid;justify-items:center;gap:9px;padding:18px;border:1px dashed #9fcdb0;border-radius:11px;background:#f7fcf8;text-align:center}.sound-registration-upload p{margin:0;font-size:12px}.sound-registration-upload button{height:34px;cursor:pointer}.sound-registration-upload button:disabled{cursor:not-allowed;opacity:.5}.sound-registration-image{width:100%;height:150px;object-fit:contain;border:1px solid #e1eae4;border-radius:8px;background-color:#fff;background-image:linear-gradient(45deg,#e9eeeb 25%,transparent 25%),linear-gradient(-45deg,#e9eeeb 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#e9eeeb 75%),linear-gradient(-45deg,transparent 75%,#e9eeeb 75%);background-size:16px 16px;background-position:0 0,0 8px,8px -8px,-8px 0}
      .sound-registration-file{max-width:100%;overflow-wrap:anywhere;color:#34483a;font-size:13px;font-weight:700}.sound-registration-fields{display:grid;gap:12px;margin-top:16px}.sound-registration-fields label{gap:6px}.sound-registration-fields input,.sound-registration-fields select{width:100%;height:38px;border:1px solid #e0e7e2;border-radius:8px;background:#fff;padding:0 13px;color:#151a17;font:inherit;font-weight:normal}.sound-registration-fields select{cursor:pointer}.sound-registration-optional{color:#84948a;font-weight:normal}.sound-registration-error{margin:0;color:#a6253b;font-size:12px}.sound-registration-notice{margin:16px 0 0;font-size:12px}.sound-registration .actions{margin-top:16px}.sound-registration .actions button{min-width:72px;height:38px;cursor:pointer}.sound-registration .actions button:disabled{cursor:not-allowed;opacity:.6}
      @media(max-width:480px){.sound-registration{padding:18px}.sound-registration-image{height:120px}}
          .sound-registration-edit .sound-registration-error{margin:12px 0 0}
    `}</style>
    <button type="button" onClick={() => { setError(""); setOpen(true); }}>소재 등록</button>
    {!open && error && <p role="alert">{error}</p>}
    <dialog ref={registrationDialog} aria-labelledby="sound-effect-registration-title" onClose={() => setOpen(false)} onCancel={event => { if (busy) event.preventDefault(); }} style={{ border: 0, padding: 0, background: "transparent", maxWidth: "calc(100vw - 32px)", maxHeight: "calc(100vh - 32px)" }}>
    {open && <SoundEffectRegistrationForm admin={admin} />}
    </dialog>
    <dialog ref={editingDialog} aria-labelledby="sound-effect-edit-title" onClose={() => setEditing(null)} onCancel={event => { if (busy) event.preventDefault(); }} style={{ border: 0, padding: 0, background: "transparent", maxWidth: "calc(100vw - 32px)", maxHeight: "calc(100vh - 32px)" }}>
    {/* AI작성: 등록 모달과 같은 입력 필드와 버튼 배치를 사용한다. */}
    {editing && <form key={editing.id} onSubmit={saveEdit} className="card modal sound-registration sound-registration-edit">

      <header className="sound-registration-header"><h2 id="sound-effect-edit-title">소재 정보 수정</h2><button type="button" className="sound-registration-close" aria-label="닫기" disabled={busy} onClick={() => { setEditing(null); setError(""); }}><X aria-hidden="true" size={20} /></button></header>
      <div className="sound-registration-fields">
        <label>소재 이름<input name="name" defaultValue={editing.name} maxLength={SOUND_NAME_MAX_LENGTH} required /></label>
        <label>카테고리<select name="categoryId" defaultValue={editing.categoryId}>{categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
        <label>태그 (쉼표로 구분)<input name="tags" defaultValue={editing.tags.join(", ")} /></label>
        <label>소재 이용 조건 (선택)<input name="usageTerms" defaultValue={editing.usageTerms || ""} maxLength={SOUND_TERMS_MAX_LENGTH} /></label>
      </div>
      {error && <p className="sound-registration-error" role="alert">{error}</p>}
      <div className="actions"><button type="button" disabled={busy} onClick={() => { setEditing(null); setError(""); }}>취소</button><button type="submit" className="primary" disabled={busy}>{busy ? "저장 중…" : "저장"}</button></div>
    </form>}
    </dialog>
  </section>;
}
