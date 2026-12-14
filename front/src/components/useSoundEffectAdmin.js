import { useEffect, useRef, useState } from "react";
import { getAdminSoundCategories, getAdminSoundEffects, createSoundEffect, deleteSoundEffect, updateSoundEffect } from "../api/soundEffectApi.js";
import { restoreSession } from "../api/authApi.js";
import { useAuthStore } from "../stores/useAuthStore.js";
import { SOUND_IMAGE_MAX_MB, SOUND_IMAGE_MAX_BYTES } from "./soundEffectConstants.js";

// AI작성: 관리자 확인과 소재 등록·수정·삭제 상태를 공유한다.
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
  const creating = useRef(false);
  // AI작성: 삭제 확인을 연속으로 눌러도 요청을 한 번만 보낸다.
  const removing = useRef(false);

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
  // AI작성: 관리자 권한이 확인되면 소재와 분류를 조회한다.
  useEffect(() => {
    setCategories(null); setItems([]); setAuthorizedToken(null); setOpen(false); setEditing(null); setError("");
    if (!token) return;
    const controller = new AbortController();
    Promise.all([
      getAdminSoundCategories(controller.signal),
      getAdminSoundEffects(controller.signal),
    ]).then(([a, b]) => { setCategories(a.data); setItems(b.data.map(({ item, tags }) => ({ ...item, tags }))); setAuthorizedToken(token); })
      .catch(err => { if (!controller.signal.aborted && err.response?.status !== 403 && err.response?.status !== 401) setError("관리 목록을 불러오지 못했습니다."); });
    return () => controller.abort();
  }, [token]);

  // AI작성: 소재 변경 후 관리자 목록과 검색 목록을 갱신한다.
  async function refresh() { const response = await getAdminSoundEffects(); setItems(response.data.map(({ item, tags }) => ({ ...item, tags }))); onChanged(); }
  // AI작성: PNG 소재를 등록 즉시 공개한다.
  async function create(event) {
    event.preventDefault();
    if (creating.current) return;
    setError("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const file = form.get("file");
    if (!file || file.size > SOUND_IMAGE_MAX_BYTES || !file.name.toLowerCase().endsWith(".png")) { setError(`${SOUND_IMAGE_MAX_MB}MB 이하 PNG 파일을 선택해 주세요.`); return; }
    creating.current = true; setBusy(true);
    try {
      await createSoundEffect(form);
      formElement.reset(); setOpen(false);
      try { await refresh(); } catch { setError("등록은 완료됐지만 목록을 불러오지 못했습니다. 새로고침해 주세요."); }
    }
    catch { setError("등록하지 못했습니다. 파일과 입력 정보를 확인해 주세요."); }
    finally { creating.current = false; setBusy(false); }
  }
  // AI작성: 사용자 확인 후 관리자 삭제 API를 호출한다.
  async function remove(item) {
    if (removing.current) return;
    removing.current = true;
    setBusy(true); setError("");
    try { await deleteSoundEffect(item.id); try { await refresh(); } catch { setError("삭제는 완료됐지만 목록 갱신에 실패했습니다. 새로고침해 주세요."); } }
    catch { setError("소재를 삭제하지 못했습니다. 다시 시도해 주세요."); }
    finally { removing.current = false; setBusy(false); }
  }
  // AI작성: 소재 정보를 수정하고 검색 목록을 갱신한다.
  async function saveEdit(event) {
    event.preventDefault(); setBusy(true); setError("");
    const form = new FormData(event.currentTarget);
    const values = Object.fromEntries(form.entries());
    values.categoryId = Number(values.categoryId);
    try { await updateSoundEffect(editing.id, values); setEditing(null); try { await refresh(); } catch { setError("수정은 완료됐지만 목록 갱신에 실패했습니다. 새로고침해 주세요."); } }
    catch { setError("수정하지 못했습니다. 입력 정보를 확인해 주세요."); }
    finally { setBusy(false); }
  }
  return { categories: authorizedToken === token ? categories : null, items: authorizedToken === token ? items : [], open, setOpen, error, setError, busy, editing, setEditing, registrationDialog, editingDialog, create, saveEdit, remove };
}

