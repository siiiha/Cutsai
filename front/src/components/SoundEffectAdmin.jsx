import { useEffect, useState } from "react";
import client from "../api/client.js";
import { restoreSession } from "../api/authApi.js";
import { useAuthStore } from "../stores/useAuthStore.js";

// AI작성: 관리자만 소재를 등록하고 권리 정보를 검토한 뒤 공개한다.
export default function SoundEffectAdmin({ onChanged }) {
  const token = useAuthStore(state => state.accessToken);
  const initialized = useAuthStore(state => state.initialized);
  const [categories, setCategories] = useState(null);
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(null);

  // AI작성: 공개 화면에서도 기존 세션 복원을 한 번 시도한다.
  useEffect(() => { if (!initialized) restoreSession(); }, [initialized]);
  // AI작성: 관리자 권한이 확인되면 비공개 소재와 분류를 조회한다.
  useEffect(() => {
    if (!token) { setCategories(null); return; }
    const controller = new AbortController();
    Promise.all([
      client.get("/admin/sound-effects/categories", { signal: controller.signal }),
      client.get("/admin/sound-effects", { signal: controller.signal }),
    ]).then(([a, b]) => { setCategories(a.data); setItems(b.data.map(({ item, tags }) => ({ ...item, tags }))); })
      .catch(err => { if (!controller.signal.aborted && err.response?.status !== 403 && err.response?.status !== 401) setError("관리 목록을 불러오지 못했습니다."); });
    return () => controller.abort();
  }, [token]);

  // AI작성: 등록과 공개 상태 변경 후 관리자 목록과 공개 목록을 갱신한다.
  async function refresh() { const response = await client.get("/admin/sound-effects"); setItems(response.data.map(({ item, tags }) => ({ ...item, tags }))); onChanged(); }
  // AI작성: PNG와 권리 정보를 비공개 소재로 등록한다.
  async function create(event) {
    event.preventDefault(); setError("");
    const form = new FormData(event.currentTarget);
    const file = form.get("file");
    if (!file || file.size > 10 * 1024 * 1024 || !file.name.toLowerCase().endsWith(".png")) { setError("10MB 이하 PNG 파일을 선택해 주세요."); return; }
    setBusy(true);
    try { await client.post("/admin/sound-effects", form); event.target.reset(); await refresh(); }
    catch { setError("등록하지 못했습니다. 파일과 입력 정보를 확인해 주세요."); }
    finally { setBusy(false); }
  }
  // AI작성: 관리자가 선택한 소재의 공개 여부를 변경한다.
  async function toggle(item) {
    setBusy(true); setError("");
    try { await client.patch(`/admin/sound-effects/${item.id}/visibility`, { isPublic: !item.isPublic }); await refresh(); }
    catch { setError("공개 상태를 변경하지 못했습니다."); }
    finally { setBusy(false); }
  }
  // AI작성: 소재와 권리 정보를 수정하면 다시 비공개로 전환한다.
  async function saveEdit(event) {
    event.preventDefault(); setBusy(true); setError("");
    const form = new FormData(event.currentTarget);
    const values = Object.fromEntries(form.entries());
    values.categoryId = Number(values.categoryId);
    try { await client.patch(`/admin/sound-effects/${editing.id}`, values); setEditing(null); await refresh(); }
    catch { setError("수정하지 못했습니다. 입력 정보를 확인해 주세요."); }
    finally { setBusy(false); }
  }
  if (!categories) return error ? <p role="alert">{error}</p> : null;
  return <section className="card" style={{ marginBottom: 20 }}>
    <div className="row"><h2>소재 관리</h2><button type="button" onClick={() => setOpen(!open)}>{open ? "닫기" : "소재 등록"}</button></div>
    {error && <p role="alert">{error}</p>}
    {open && <form onSubmit={create} className="stack">
      <label>PNG 파일 (최대 10MB)<input type="file" name="file" accept="image/png,.png" required /></label>
      <label>소재 이름<input name="name" maxLength={100} required /></label>
      <label>카테고리<select name="categoryId" required>{categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
      <label>태그 (쉼표로 구분)<input name="tags" /></label>
      <label>제작자<input name="creator" maxLength={100} required /></label>
      <label>제작일<input name="createdOn" type="date" required /></label>
      <label>출처<input name="source" maxLength={500} required /></label>
      <label>사용 허가 근거<input name="permissionBasis" maxLength={4000} required /></label>
      <label>소재 이용 조건<input name="usageTerms" maxLength={4000} required /></label>
      <p>등록 직후에는 비공개입니다. 권리 정보를 확인한 후 공개해 주세요.</p>
      <button className="primary" disabled={busy}>비공개로 등록</button>
    </form>}
    {items.map(item => <div key={item.id} style={{ marginTop: 14 }}><strong>{item.name} · {item.category} · {item.isPublic ? "공개" : "비공개"}</strong>
      <p>제작자: {item.creator} / 제작일: {item.createdOn} / 출처: {item.source}</p><p>허가 근거: {item.permissionBasis} / 이용 조건: {item.usageTerms}</p>
      <button type="button" disabled={busy} onClick={() => setEditing(item)}>수정</button>{" "}
      <button type="button" disabled={busy} onClick={() => toggle(item)}>{item.isPublic ? "비공개 전환" : "공개하기"}</button>
    </div>)}
    {editing && <form key={editing.id} onSubmit={saveEdit} className="stack">
      <h2>소재 정보 수정</h2><p>수정 후에는 비공개로 바뀌며 다시 공개할 수 있습니다.</p>
      <label>소재 이름<input name="name" defaultValue={editing.name} maxLength={100} required /></label>
      <label>카테고리<select name="categoryId" defaultValue={editing.categoryId}>{categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
      <label>태그 (쉼표로 구분)<input name="tags" defaultValue={editing.tags.join(", ")} /></label>
      <label>제작자<input name="creator" defaultValue={editing.creator} maxLength={100} required /></label>
      <label>제작일<input name="createdOn" type="date" defaultValue={editing.createdOn} required /></label>
      <label>출처<input name="source" defaultValue={editing.source} maxLength={500} required /></label>
      <label>사용 허가 근거<input name="permissionBasis" defaultValue={editing.permissionBasis} maxLength={4000} required /></label>
      <label>소재 이용 조건<input name="usageTerms" defaultValue={editing.usageTerms} maxLength={4000} required /></label>
      <div className="row"><button className="primary" disabled={busy}>저장</button><button type="button" onClick={() => setEditing(null)}>취소</button></div>
    </form>}
  </section>;
}
