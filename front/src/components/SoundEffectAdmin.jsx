import { useEffect, useRef, useState } from "react";
import client from "../api/client.js";
import { restoreSession } from "../api/authApi.js";
import { useAuthStore } from "../stores/useAuthStore.js";

// AI작성: 관리자 확인과 소재 등록·수정·공개·삭제 상태를 공유한다.
export function useSoundEffectAdmin(onChanged) {
  const token = useAuthStore(state => state.accessToken);
  const initialized = useAuthStore(state => state.initialized);
  const [categories, setCategories] = useState(null);
  const [authorizedToken, setAuthorizedToken] = useState(null);
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(null);
  const registrationDialog = useRef(null);
  const editingDialog = useRef(null);

  // AI작성: 등록 상태에 맞춰 브라우저의 모달 대화상자를 열고 닫는다.
  useEffect(() => {
    const dialog = registrationDialog.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open, categories]);

  // AI작성: 카드에서 선택한 소재의 수정 모달을 열고 닫는다.
  useEffect(() => {
    const dialog = editingDialog.current;
    if (!dialog) return;
    if (editing && !dialog.open) dialog.showModal();
    if (!editing && dialog.open) dialog.close();
  }, [editing, categories]);

  // AI작성: 공개 화면에서도 기존 세션 복원을 한 번 시도한다.
  useEffect(() => { if (!initialized) restoreSession(); }, [initialized]);
  // AI작성: 관리자 권한이 확인되면 비공개 소재와 분류를 조회한다.
  useEffect(() => {
    setCategories(null); setItems([]); setAuthorizedToken(null); setOpen(false); setEditing(null); setError("");
    if (!token) return;
    const controller = new AbortController();
    Promise.all([
      client.get("/admin/sound-effects/categories", { signal: controller.signal }),
      client.get("/admin/sound-effects", { signal: controller.signal }),
    ]).then(([a, b]) => { setCategories(a.data); setItems(b.data.map(({ item, tags }) => ({ ...item, tags }))); setAuthorizedToken(token); })
      .catch(err => { if (!controller.signal.aborted && err.response?.status !== 403 && err.response?.status !== 401) setError("관리 목록을 불러오지 못했습니다."); });
    return () => controller.abort();
  }, [token]);

  // AI작성: 등록과 공개 상태 변경 후 관리자 목록과 공개 목록을 갱신한다.
  async function refresh() { const response = await client.get("/admin/sound-effects"); setItems(response.data.map(({ item, tags }) => ({ ...item, tags }))); onChanged(); }
  // AI작성: PNG 소재를 등록 즉시 공개한다.
  async function create(event) {
    event.preventDefault(); setError("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const file = form.get("file");
    if (!file || file.size > 10 * 1024 * 1024 || !file.name.toLowerCase().endsWith(".png")) { setError("10MB 이하 PNG 파일을 선택해 주세요."); return; }
    setBusy(true);
    try {
      await client.post("/admin/sound-effects", form);
      formElement.reset(); setOpen(false);
      try { await refresh(); } catch { setError("등록은 완료됐지만 목록을 불러오지 못했습니다. 새로고침해 주세요."); }
    }
    catch { setError("등록하지 못했습니다. 파일과 입력 정보를 확인해 주세요."); }
    finally { setBusy(false); }
  }
  // AI작성: 관리자가 선택한 소재의 공개 여부를 변경한다.
  async function toggle(item) {
    setBusy(true); setError("");
    try { await client.patch(`/admin/sound-effects/${item.id}/visibility`, { isPublic: !item.isPublic }); try { await refresh(); } catch { setError("공개 상태는 변경됐지만 목록 갱신에 실패했습니다. 새로고침해 주세요."); } }
    catch { setError("공개 상태를 변경하지 못했습니다."); }
    finally { setBusy(false); }
  }
  // AI작성: 사용자 확인 후 관리자 삭제 API를 호출한다.
  async function remove(item) {
    if (!window.confirm(`'${item.name}' 소재를 삭제할까요? 삭제 후 복구할 수 없습니다.`)) return;
    setBusy(true); setError("");
    try { await client.delete(`/admin/sound-effects/${item.id}`); try { await refresh(); } catch { setError("삭제는 완료됐지만 목록 갱신에 실패했습니다. 새로고침해 주세요."); } }
    catch { setError("소재를 삭제하지 못했습니다. 다시 시도해 주세요."); }
    finally { setBusy(false); }
  }
  // AI작성: 소재 정보를 수정하면 다시 비공개로 전환한다.
  async function saveEdit(event) {
    event.preventDefault(); setBusy(true); setError("");
    const form = new FormData(event.currentTarget);
    const values = Object.fromEntries(form.entries());
    values.categoryId = Number(values.categoryId);
    try { await client.patch(`/admin/sound-effects/${editing.id}`, values); setEditing(null); try { await refresh(); } catch { setError("수정은 완료됐지만 목록 갱신에 실패했습니다. 새로고침해 주세요."); } }
    catch { setError("수정하지 못했습니다. 입력 정보를 확인해 주세요."); }
    finally { setBusy(false); }
  }
  return { categories: authorizedToken === token ? categories : null, items: authorizedToken === token ? items : [], open, setOpen, error, setError, busy, editing, setEditing, registrationDialog, editingDialog, create, saveEdit, toggle, remove };
}

// AI작성: 관리자에게 등록 버튼과 등록·수정 모달을 제공한다.
export default function SoundEffectAdmin({ admin }) {
  const { categories, open, setOpen, error, setError, busy, editing, setEditing, registrationDialog, editingDialog, create, saveEdit } = admin;
  if (!categories) return error ? <p role="alert">{error}</p> : null;
  return <section style={{ marginBottom: 20 }}>
    <button type="button" onClick={() => { setError(""); setOpen(true); }}>소재 등록</button>
    {!open && error && <p role="alert">{error}</p>}
    <dialog ref={registrationDialog} aria-labelledby="sound-effect-registration-title" onClose={() => setOpen(false)} onCancel={event => { if (busy) event.preventDefault(); }} style={{ border: 0, padding: 0, background: "transparent", maxWidth: "calc(100vw - 32px)", maxHeight: "calc(100vh - 32px)" }}>
    <form onSubmit={create} className="card modal stack" style={{ width: "min(430px, calc(100vw - 32px))" }}>
      <h2 id="sound-effect-registration-title">효과음 소재 등록</h2>
      {open && error && <p role="alert">{error}</p>}
      <label>PNG 파일 (최대 10MB)<input type="file" name="file" accept="image/png,.png" required /></label>
      <label>소재 이름<input name="name" maxLength={100} required /></label>
      <label>카테고리<select name="categoryId" required>{categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
      <label>태그 (쉼표로 구분)<input name="tags" /></label>
      <label>소재 이용 조건 (선택)<input name="usageTerms" maxLength={4000} /></label>
      <p>등록한 소재는 바로 공개됩니다.</p>
      <div className="actions"><button type="button" disabled={busy} onClick={() => { setOpen(false); setError(""); }}>취소</button><button className="primary" disabled={busy}>등록</button></div>
    </form>
    </dialog>
    <dialog ref={editingDialog} aria-labelledby="sound-effect-edit-title" onClose={() => setEditing(null)} onCancel={event => { if (busy) event.preventDefault(); }} style={{ border: 0, padding: 0, background: "transparent", maxWidth: "calc(100vw - 32px)", maxHeight: "calc(100vh - 32px)" }}>
    {editing && <form key={editing.id} onSubmit={saveEdit} className="card modal stack" style={{ width: "min(430px, calc(100vw - 32px))" }}>
      <h2 id="sound-effect-edit-title">소재 정보 수정</h2>{error && <p role="alert">{error}</p>}<p>수정 후에는 비공개로 바뀌며 다시 공개할 수 있습니다.</p>
      <label>소재 이름<input name="name" defaultValue={editing.name} maxLength={100} required /></label>
      <label>카테고리<select name="categoryId" defaultValue={editing.categoryId}>{categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
      <label>태그 (쉼표로 구분)<input name="tags" defaultValue={editing.tags.join(", ")} /></label>
      <label>소재 이용 조건 (선택)<input name="usageTerms" defaultValue={editing.usageTerms || ""} maxLength={4000} /></label>
      <div className="row"><button className="primary" disabled={busy}>저장</button><button type="button" onClick={() => setEditing(null)}>취소</button></div>
    </form>}
    </dialog>
  </section>;
}

// AI작성: 관리자 권한으로 비공개 이미지를 불러오고 화면에서 제거하면 임시 URL을 해제한다.
export function PrivateSoundEffectThumb({ item, onPreview }) {
  const [url, setUrl] = useState(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    let objectUrl;
    client.get(`/admin/sound-effects/${item.id}/file`, { responseType: "blob", signal: controller.signal })
      .then(response => { if (!controller.signal.aborted) { objectUrl = URL.createObjectURL(response.data); setUrl(objectUrl); } })
      .catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => { controller.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [item.id]);
  if (!url) return <div className="sound-thumb">{error ? "이미지를 불러오지 못했습니다." : "이미지를 불러오는 중입니다."}</div>;
  return <button type="button" className="sound-thumb-button" aria-label={`${item.name} 미리보기`} onClick={() => onPreview({ ...item, previewUrl: url })}><img className="sound-thumb" src={url} alt="" /></button>;
}
