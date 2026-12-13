import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Heart, Pencil, Settings2, UserRound } from "lucide-react";
import PageTitle from "../components/PageTitle.jsx";
import PasswordInput from "../components/PasswordInput.jsx";
import { getAccount, updatePassword } from "../api/accountApi.js";
import { getStudioProfile, saveStudioProfile, getStudioScenes, saveStudioScenes } from "../api/studioProfileApi.js";
import { useStudioImage } from "./studioProfileImages.js";
import { useAuthStore } from "../stores/useAuthStore.js";
import { validatePassword } from "./passwordValidation.js";
import { WithdrawalModal } from "./WithdrawalPage.jsx";

// AI작성: 이미지 선택과 검증에서 같은 허용 형식과 용량을 사용한다.
const IMAGE_TYPES = ["image/png", "image/jpeg"];
const IMAGE_MAX_BYTES = 5 * 1024 * 1024;
const IMAGE_MAX_PIXELS = 16_000_000;

// AI작성: 이미지 선택과 제거를 구분하여 저장 전 미리보기를 표시한다.
function ImagePicker({ kind, exists, selection, onChange, error, onError, label }) {
  const input = useRef(null);
  const selectionVersion = useRef(0);
  const image = useStudioImage(kind, exists, selection);
  const hasImage = selection !== false && (Boolean(selection) || exists);

  // AI작성: 취소나 화면 이동 후에는 진행 중인 이미지 검증 결과를 무시한다.
  useEffect(() => () => { selectionVersion.current++; }, []);

  // AI작성: 기존 이미지 형식과 용량 검증을 이미지별로 표시한다.
  function choose(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const version = ++selectionVersion.current;
    if (!IMAGE_TYPES.includes(file.type) || file.size > IMAGE_MAX_BYTES || !file.size) {
      onError("PNG 또는 JPEG 이미지(파일당 5MB, 1,600만 픽셀 이하)를 선택해 주세요.");
      return;
    }
    // AI작성: 이미지 크기를 확인하는 동안 저장을 막고 최신 선택만 반영한다.
    onError("이미지를 확인하는 중입니다.");
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      if (version !== selectionVersion.current) return;
      if (image.naturalWidth * image.naturalHeight > IMAGE_MAX_PIXELS) {
        onError("이미지는 1,600만 픽셀 이하여야 합니다.");
        return;
      }
      onError("");
      onChange(file);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      if (version === selectionVersion.current) onError("이미지를 읽을 수 없습니다. 다른 파일을 선택해 주세요.");
    };
    image.src = url;
  }

  return <div className="settings-image-column">
    <div className={`settings-image ${kind === "CHARACTER" ? "settings-character-image" : ""}`}>
      <button type="button" className="settings-image-select" onClick={() => input.current?.click()} aria-label={`${label} 선택`}>
        {/* AI작성: 프로필 기본 이미지는 헤더와 같은 보라색 사람 아이콘으로 표시한다. */}
        {image?.url ? <img src={image.url} alt="" /> : kind === "AVATAR" ? <span className="settings-default-avatar" aria-hidden="true"><UserRound size={64} strokeWidth={1.8} /></span> : <span aria-hidden="true">+</span>}
      </button>
      {/* AI작성: 썸네일을 눌러 이미지를 수정할 수 있음을 표시한다. */}
      <span className="settings-image-edit" aria-hidden="true"><Pencil size={18} /></span>
      <input ref={input} className="settings-file" type="file" accept={IMAGE_TYPES.join(",")} onChange={choose} tabIndex={-1} />
      {hasImage && <button type="button" className="settings-image-remove" aria-label={`${label} 제거`} onClick={() => { selectionVersion.current++; onChange(false); onError(""); }}>×</button>}
    </div>
    {(error || image?.error) && <small className="settings-error" role="alert">{error || "저장된 이미지를 불러오지 못했습니다."}</small>}
  </div>;
}

// AI작성: 장면 저장소는 프로필과 별도이므로 독립된 저장·취소 상태를 사용한다.
function SceneEditor() {
  const [drafts, setDrafts] = useState([]);
  const [saved, setSaved] = useState([]);
  // AI작성: 조회 성공 전에는 빈 목록으로 기존 장면을 덮어쓰지 못하게 한다.
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reload, setReload] = useState(0);
  const [imageRevision, setImageRevision] = useState(0);
  const alive = useRef(false);
  const nextKey = useRef(0);
  const dirty = drafts.length !== saved.length || drafts.some((scene, index) =>
    scene.key !== saved[index]?.key || scene.imageId !== saved[index]?.imageId
    || scene.dialogue !== saved[index]?.dialogue || Boolean(scene.file));
  const invalidImage = drafts.some(scene => scene.error);

  // AI작성: 저장 응답의 새 장면 번호로 편집 기준을 교체한다.
  function accept(scenes) {
    const next = scenes.map(scene => ({ ...scene, key: `saved-${scene.sceneId}`, dialogue: scene.dialogue || "", file: null, error: "" }));
    setLoaded(true); setSaved(next); setDrafts(next); setImageRevision(value => value + 1);
  }

  // AI작성: 조회 실패 시 저장을 막고 재시도하며 화면 이탈 시 요청을 취소한다.
  useEffect(() => {
    alive.current = true;
    const controller = new AbortController();
    setLoading(true); setLoaded(false); setError("");
    getStudioScenes(controller.signal).then(scenes => {
      if (!controller.signal.aborted) accept(scenes);
    }).catch(requestError => {
      if (!controller.signal.aborted) setError(requestError.response?.data?.error?.message || "장면을 불러오지 못했습니다.");
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => { alive.current = false; controller.abort(); };
  }, [reload]);

  // AI작성: 안정적인 편집 키로 비동기 이미지 검증 결과를 해당 장면에만 반영한다.
  function update(key, patch) {
    setNotice("");
    setDrafts(current => current.map(scene => scene.key === key ? { ...scene, ...patch } : scene));
  }

  // AI작성: 아직 저장하지 않은 장면도 최대 열 개까지만 추가한다.
  function add() {
    setNotice("");
    setDrafts(current => current.length >= 10 ? current : [...current,
      { key: `new-${nextKey.current++}`, imageId: null, dialogue: "", file: null, error: "" }]);
  }

  // AI작성: 이동 버튼으로 요청 배열의 순서를 바꾼다.
  function move(index, direction) {
    setNotice("");
    setDrafts(current => {
      const next = [...current];
      const target = index + direction;
      if (target < 0 || target >= next.length) return current;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  // AI작성: 취소 시 원본 목록과 이미지 검증 상태를 복원한다.
  function cancel() {
    setDrafts(saved); setError(""); setNotice(""); setImageRevision(value => value + 1);
  }

  // AI작성: 입력을 검사하고 전체 교체 응답으로 장면 번호와 미리보기를 갱신한다.
  async function save(event) {
    event.preventDefault();
    if (busy || loading || !loaded || !dirty || invalidImage) return;
    if (drafts.length > 10 || drafts.some(scene => scene.dialogue.length > 100
      || (!scene.imageId && !scene.file && !scene.dialogue.trim()))) {
      setError("장면은 최대 10개이며, 각 장면에 이미지 또는 100자 이하 대사가 필요합니다.");
      return;
    }
    // AI작성: 서버의 요청 전체 제한을 넘기기 전에 파일을 나누어 저장하도록 안내한다.
    if (drafts.reduce((sum, scene) => sum + (scene.file?.size || 0), 0) > 10 * 1024 * 1024) {
      setError("한 번에 업로드하는 이미지 합계는 10MB 이하로 선택해 주세요. 일부 장면을 먼저 저장한 뒤 나머지를 추가할 수 있습니다.");
      return;
    }
    setBusy(true); setError(""); setNotice("");
    try {
      const result = await saveStudioScenes(drafts);
      if (alive.current) { accept(result); setNotice("장면을 저장했습니다."); }
    } catch (requestError) {
      if (alive.current) setError(requestError.response?.data?.error?.message || "장면을 저장하지 못했습니다. 입력을 유지했으니 다시 시도해 주세요.");
    } finally { if (alive.current) setBusy(false); }
  }

  return <form className="settings-scene-editor" onSubmit={save}>
    {/* AI작성: 캐릭터 카드 안에서 장면을 별도로 저장한다. */}
    <h3>캐릭터 장면</h3>
    <p>이미지 또는 대사로 최대 10개의 장면을 만들 수 있어요. 장면 변경은 아래 ‘장면 저장’을 눌러 적용해 주세요.</p>
    {loading ? <p role="status">장면을 불러오는 중입니다.</p> : <>
      {error && <p className="settings-error" role="alert">{error}</p>}
      {!loaded && error && <button type="button" disabled={busy} onClick={() => setReload(value => value + 1)}>다시 불러오기</button>}
      <fieldset className="settings-fieldset" disabled={busy || !loaded}>
        {!drafts.length && <p>등록된 장면이 없습니다. 장면 추가로 시작해 주세요.</p>}
        {drafts.map((scene, index) => <section key={scene.key} className="settings-scene-row">
          <div className="row"><strong>장면 {index + 1}</strong>
            <button type="button" disabled={index === 0} aria-label={`장면 ${index + 1} 위로 이동`} onClick={() => move(index, -1)}>위로</button>
            <button type="button" disabled={index === drafts.length - 1} aria-label={`장면 ${index + 1} 아래로 이동`} onClick={() => move(index, 1)}>아래로</button>
            <button type="button" onClick={() => { setDrafts(current => current.filter(item => item.key !== scene.key)); setNotice(""); }}>장면 삭제</button>
          </div>
          <div className="settings-layout">
            <ImagePicker key={`${scene.key}-${imageRevision}`} kind={`SCENE:${scene.imageId || "new"}`} exists={Boolean(scene.imageId)}
              label={`장면 ${index + 1} 이미지`} selection={scene.file} error={scene.error}
              onError={value => update(scene.key, { error: value })}
              onChange={file => update(scene.key, file === false ? { imageId: null, file: null } : { file })} />
            <div className="settings-fields"><label><span>장면 대사</span><input value={scene.dialogue} maxLength={100}
              onChange={event => update(scene.key, { dialogue: event.target.value })} /></label>
              <small>{scene.dialogue.length}/100자</small></div>
          </div>
        </section>)}
        <button type="button" disabled={drafts.length >= 10} onClick={add}>장면 추가 ({drafts.length}/10)</button>
        <div className="row settings-actions"><button type="button" onClick={cancel} disabled={!dirty && !invalidImage}>장면 취소</button>
          <button type="submit" className="primary" disabled={!dirty || invalidImage}>{busy ? "장면 저장 중" : "장면 저장"}</button></div>
      </fieldset>
    </>}
    {notice && <p role="status">{notice}</p>}
  </form>;
}

// AI작성: 프로필과 캐릭터의 편집 상태를 비밀번호 모달과 독립적으로 유지한다.
function ProfileEditor({ profile, account, onSaved, onPassword, onWithdrawal }) {
  const [nickname, setNickname] = useState(profile.nickname || "");
  // AI작성: 닉네임과 별도로 설정하는 작업실 제목을 관리한다.
  const [studioTitle, setStudioTitle] = useState(profile.studioTitle || "");
  const [message, setMessage] = useState(profile.statusMessage || "");
  const [character, setCharacter] = useState(profile.characterName || "");
  const [dialogue, setDialogue] = useState(profile.characterDialogue || "");
  const [avatarFile, setAvatarFile] = useState(null);
  const [characterFile, setCharacterFile] = useState(null);
  const [avatarError, setAvatarError] = useState("");
  const [characterError, setCharacterError] = useState("");
  const [imageRevision, setImageRevision] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // AI작성: 마지막 저장값과 입력값 또는 이미지 변경 여부를 비교한다.
  const hasChanges = nickname !== (profile.nickname || "")
    || studioTitle !== (profile.studioTitle || "")
    || message !== (profile.statusMessage || "")
    || character !== (profile.characterName || "")
    || dialogue !== (profile.characterDialogue || "")
    || Boolean(avatarFile) || (avatarFile === false && profile.hasAvatar)
    || Boolean(characterFile) || (characterFile === false && profile.hasCharacterImage);

  // AI작성: 취소 시 마지막으로 조회하거나 저장한 값과 이미지를 복원한다.
  function cancel() {
    setNickname(profile.nickname || ""); setStudioTitle(profile.studioTitle || ""); setMessage(profile.statusMessage || "");
    setCharacter(profile.characterName || ""); setDialogue(profile.characterDialogue || "");
    setAvatarFile(null); setCharacterFile(null); setAvatarError(""); setCharacterError(""); setError("");
    setImageRevision(value => value + 1);
  }

  // AI작성: 변경하지 않은 이미지는 생략하고 제거는 별도 플래그로 전송한다.
  async function save(event) {
    event.preventDefault();
    if (busy || !hasChanges || avatarError || characterError) return;
    // AI작성: 기존 긴 메시지는 유지하되 새로 변경하는 메시지는 22자 이내로 검증한다.
    if (message !== (profile.statusMessage || "") && message.length > 22) {
      setError("한 줄 메시지는 22자 이내로 입력해 주세요.");
      return;
    }
    setBusy(true); setError("");
    try {
      const response = await saveStudioProfile({ nickname: nickname.trim(), studioTitle: studioTitle.trim(), statusMessage: message.trim(), characterName: character.trim(), characterDialogue: dialogue.trim(), resetAvatar: avatarFile === false, resetCharacterImage: characterFile === false }, avatarFile, characterFile);
      const saved = response.data.data;
      const auth = useAuthStore.getState();
      if (auth.member) auth.setAuth({ accessToken: auth.accessToken, member: { ...auth.member, nickname: saved.nickname } });
      // AI작성: 프로필 저장 후 이미지 선택을 초기화하면서 장면 편집 내용은 유지한다.
      setNickname(saved.nickname || ""); setStudioTitle(saved.studioTitle || ""); setMessage(saved.statusMessage || "");
      setCharacter(saved.characterName || ""); setDialogue(saved.characterDialogue || "");
      setAvatarFile(null); setCharacterFile(null); setImageRevision(value => value + 1);
      onSaved(saved);
    } catch (requestError) {
      setError(requestError.response?.data?.error?.message || "프로필을 저장하지 못했습니다. 다시 시도해 주세요.");
    } finally { setBusy(false); }
  }

  return <><form id="settings-profile-form" onSubmit={save} className="settings-form">
    <fieldset disabled={busy} className="settings-fieldset">
      <section className="card settings-card">
        {/* AI작성: 카드의 목적을 공통 아이콘으로 구분한다. */}
        <h2><UserRound aria-hidden="true" size={25} />프로필 및 계정</h2>
        <div className="settings-layout">
          <ImagePicker key={`avatar-${imageRevision}`} kind="AVATAR" label="프로필 사진" exists={profile.hasAvatar} selection={avatarFile} onChange={setAvatarFile} error={avatarError} onError={setAvatarError} />
          <div className="settings-fields">
            <label><span>닉네임</span><input value={nickname} maxLength={12} onChange={event => setNickname(event.target.value)} required /></label>
            {/* AI작성: 제목을 비우면 닉네임을 사용한 기본 작업실 제목으로 돌아간다. */}
            <label><span>작업실 제목</span><input value={studioTitle} maxLength={20} onChange={event => setStudioTitle(event.target.value)} placeholder="비워 두면 기본 제목 사용" /></label>
            {/* AI작성: 한 줄 메시지 입력을 22자로 제한한다. */}
            <label><span>한 줄 메시지</span><input value={message} maxLength={22} onChange={event => setMessage(event.target.value)} /></label>
            {/* AI작성: 계정 정보를 프로필 입력 아래에 이어서 표시한다. */}
            <div className="settings-account-row"><label htmlFor="settings-email">이메일</label><input id="settings-email" value={account.email || ""} readOnly /></div>
            {/* AI작성: 계정 항목 이름에 같은 글자 굵기를 적용한다. */}
            <div className="settings-account-row"><span>비밀번호</span><div><button type="button" onClick={onPassword}>비밀번호 변경</button></div></div>
            {/* AI작성: 탈퇴 진입을 계정 정보 아래에 배치한다. */}
            <div className="settings-account-row"><span>회원 탈퇴</span><div><button type="button" className="settings-withdrawal-button danger" onClick={onWithdrawal}>탈퇴</button></div></div>
          </div>
        </div>
      </section>
    </fieldset>
    {error && <p role="alert" className="settings-error">{error}</p>}
    <div className="row settings-actions"><button type="button" disabled={busy} onClick={cancel}>취소</button><button className="primary" type="submit" disabled={busy || !hasChanges || Boolean(avatarError || characterError)}>{busy ? "저장 중" : "저장"}</button></div>
  </form>
    {/* AI작성: 캐릭터 정보와 장면 편집을 하나의 카드에 표시한다. */}
    <section className="card settings-card">
      <h2><Heart aria-hidden="true" size={25} />작업실 캐릭터</h2>
      <div className="settings-layout">
        <div className="settings-fields">
          <label><span>캐릭터 이름</span><input form="settings-profile-form" disabled={busy} value={character} maxLength={30} onChange={event => setCharacter(event.target.value)} /></label>
        </div>
      </div>
      <SceneEditor />
    </section>
  </>;
}

// AI작성: 비밀번호만 별도로 검증하고 기존 변경 API에 제출한다.
function PasswordModal({ onClose }) {
  const navigate = useNavigate();
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [passwordTouched, setPasswordTouched] = useState(false);
  const [confirmTouched, setConfirmTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const dialog = useRef(null);
  // AI작성: 회원가입과 같이 입력란을 벗어난 뒤 수정에 따라 안내를 갱신한다.
  const passwordError = passwordTouched && password ? validatePassword(password) : "";
  const confirmError = confirmTouched && confirm && password !== confirm ? "비밀번호 확인이 일치하지 않습니다." : "";

  // AI작성: 모달을 열 때 포커스를 옮기고 Escape로 닫는다.
  useEffect(() => {
    const previous = document.activeElement;
    dialog.current?.focus();
    function keydown(event) {
      if (event.key === "Escape" && !busy) onClose();
      if (event.key === "Tab") {
        const controls = dialog.current?.querySelectorAll('input:not(:disabled), button:not(:disabled)');
        if (!controls?.length) return;
        const first = controls[0], last = controls[controls.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    }
    document.addEventListener("keydown", keydown);
    return () => { document.removeEventListener("keydown", keydown); previous?.focus(); };
  }, [busy, onClose]);

  // AI작성: 기존 비밀번호 규칙과 응답 상태를 확인한 뒤 인증을 정리한다.
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setError("");
    // AI작성: 다른 계정 화면과 같은 새 비밀번호 규칙을 적용한다.
    if (!current) { setError("현재 비밀번호를 입력해 주세요."); return; }
    if (validatePassword(password)) { setPasswordTouched(true); return; }
    if (password !== confirm) { setConfirmTouched(true); return; }
    setBusy(true);
    try {
      const response = await updatePassword(current, password);
      if (response.status !== 204) throw new Error();
      useAuthStore.getState().clearAuth();
      window.alert("비밀번호가 변경되었습니다. 새 비밀번호로 로그인해 주세요.");
      navigate("/login", { replace: true });
    } catch (requestError) { setError(requestError.response?.data?.error?.message || "비밀번호를 변경하지 못했습니다."); }
    finally { setBusy(false); }
  }

  // AI작성: 모달 버튼이 기존 화면 전환 처리로 전달되지 않도록 막는다.
  return <div className="settings-modal-backdrop" onClick={event => event.stopPropagation()}><div className="card settings-modal" role="dialog" aria-modal="true" aria-labelledby="password-title" ref={dialog} tabIndex={-1}>
    <div className="row spread"><h2 id="password-title">비밀번호 변경</h2><button type="button" aria-label="닫기" disabled={busy} onClick={onClose}>×</button></div>
    <form className="form" onSubmit={submit}>
      <label className="field">현재 비밀번호<PasswordInput placeholder="현재 비밀번호 입력" autoComplete="current-password" value={current} onChange={event => setCurrent(event.target.value)} required /></label>
      <label className="field">새 비밀번호<PasswordInput placeholder="영문, 숫자, 특수문자 각각 포함하여 8~16자로 입력" autoComplete="new-password" value={password} onChange={event => setPassword(event.target.value)} onBlur={() => setPasswordTouched(true)} aria-invalid={Boolean(passwordError)} aria-describedby={passwordError ? "password-error" : undefined} required /></label>
      {passwordError && <small id="password-error" className="settings-error" role="alert">{passwordError}</small>}
      <label className="field">새 비밀번호 확인<PasswordInput placeholder="비밀번호 다시 입력" autoComplete="new-password" value={confirm} onChange={event => setConfirm(event.target.value)} onBlur={() => setConfirmTouched(true)} aria-invalid={Boolean(confirmError)} aria-describedby={confirmError ? "password-mismatch" : undefined} required /></label>
      {confirmError && <small id="password-mismatch" className="settings-error" role="alert">{confirmError}</small>}
      <small>새 비밀번호는 8~16자이며 영문·숫자·특수문자를 각각 포함해야 합니다.</small>
      {error && <p className="settings-error" role="alert">{error}</p>}
      <div className="row settings-actions"><button type="button" disabled={busy} onClick={onClose}>취소</button><button className="primary" type="submit" disabled={busy}>{busy ? "변경 중" : "변경"}</button></div>
    </form>
  </div></div>;
}

// AI작성: 저장 성공을 모달로 알리고 닫으면 이전 위치로 포커스를 돌린다.
function SavedModal({ onClose }) {
  const dialog = useRef(null);

  // AI작성: 브라우저 모달로 배경 조작을 막고 닫힐 때 포커스를 복원한다.
  useEffect(() => {
    const previous = document.activeElement;
    const element = dialog.current;
    element.showModal();
    return () => { element.close(); previous?.focus(); };
  }, []);

  return <dialog ref={dialog} className="card settings-saved-modal" aria-labelledby="settings-saved-title" onCancel={onClose} onClick={event => event.stopPropagation()}>
    <h2 id="settings-saved-title">저장 완료</h2>
    <p>설정이 저장되었습니다.</p>
    <div className="row settings-actions"><button className="primary" type="button" onClick={onClose}>확인</button></div>
  </dialog>;
}

// AI작성: 계정과 작업실 설정을 조회하고 저장 결과를 편집 기준으로 갱신한다.
export default function Settings() {
  const [account, setAccount] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [savedModal, setSavedModal] = useState(false);
  const [reload, setReload] = useState(0);
  const [modal, setModal] = useState(false);
  const [withdrawalOpen, setWithdrawalOpen] = useState(false);

  // AI작성: 두 조회가 모두 성공한 경우에만 편집 화면을 표시한다.
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setLoading(true); setError("");
    Promise.all([getAccount(), getStudioProfile(controller.signal)]).then(([response, saved]) => {
      if (active) { setAccount(response.data.data); setProfile(saved); }
    }).catch(requestError => { if (active) setError(requestError.response?.data?.error?.message || "계정 정보를 불러오지 못했습니다."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; controller.abort(); };
  }, [reload]);

  return <div className="workspace page-workspace"><main className="main"><div className="settings-page stack">
    {/* AI작성: 기존 공통 색상과 카드에 맞춰 단일 열 및 좁은 화면 배치를 적용한다. */}
    <style>{`
      /* AI작성: 설정 카드 제목을 대사 점검 카드 제목과 같은 크기로 표시한다. */
      .settings-card h2{display:flex;align-items:center;gap:9px;font-size:22px}.settings-card h2 svg{color:var(--studio-green);flex:none}
      /* AI작성: 계정 항목의 글자 크기와 탈퇴 버튼을 기존 입력 행에 맞춘다. */
      .settings-fields label,.settings-account-row,.settings-account-row label{font-size:14px}.settings-withdrawal-button{display:inline-flex;align-items:center;justify-content:center;height:38px;padding:0 13px;border:1px solid #a6253b;border-radius:8px;font-weight:700;text-decoration:none}
      /* AI작성: 두 이미지의 너비를 맞추고 수정 아이콘을 오른쪽 아래에 표시한다. */
      .settings-image-edit{position:absolute;right:-6px;bottom:-6px;display:grid;place-items:center;width:32px;height:32px;border:2px solid white;border-radius:50%;background:#718177;color:white;pointer-events:none}
      /* AI작성: 기본 프로필에 헤더 계정 아이콘의 색상을 적용한다. */
      .settings-default-avatar{display:grid;place-items:center;width:100%;height:100%;background:#eee8fa;color:#6c538e}
      /* AI작성: 저장 완료 모달에 기존 카드와 배경 스타일을 적용한다. */
      .settings-saved-modal{width:min(100% - 40px,420px);margin:auto}.settings-saved-modal::backdrop{background:rgba(0,0,0,.45)}.settings-saved-modal h2{margin:0}
      .settings-page{max-width:760px;margin:0 auto}.settings-fieldset{border:0;margin:0;padding:0;min-width:0;display:grid;gap:14px}.settings-card h2{margin:0 0 18px}.settings-layout{display:grid;grid-template-columns:150px minmax(0,1fr);gap:22px}.settings-fields{display:grid;gap:12px;align-content:start}.settings-fields label,.settings-account-row{display:grid;grid-template-columns:130px minmax(0,1fr);align-items:center;gap:12px;font-weight:700}.settings-fields input,.settings-account-row input{width:100%;min-width:0}.settings-image-column{min-width:0}.settings-image{width:120px;height:120px;position:relative}.settings-character-image{width:150px;height:100px}.settings-image-select{width:100%;height:100%;padding:0;overflow:hidden;background:#e8f9ef;color:var(--studio-green);font-size:32px;cursor:pointer}.settings-image-select img{width:100%;height:100%;object-fit:cover}.settings-image-remove{position:absolute;right:5px;top:5px;width:25px;height:25px;padding:0;border-radius:50%;background:#25342b;color:white;border:1px solid white;font-size:20px;line-height:1;opacity:0;cursor:pointer}.settings-image:hover .settings-image-remove,.settings-image:focus-within .settings-image-remove{opacity:1}.settings-file{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}.settings-error{color:#a6253b;display:block}.settings-account-row input{background:#f0f2f0;color:#58635d}.settings-account-row div{text-align:left}.settings-actions{justify-content:flex-end;margin-top:16px}.settings-modal-backdrop{position:fixed;inset:0;z-index:1000;background:rgba(0,0,0,.45);display:grid;place-items:center;padding:20px}.settings-modal{width:min(100%,420px);max-height:calc(100vh - 40px);overflow:auto}.settings-modal h2{margin:0}.settings-modal>.row{margin-bottom:18px}.settings-modal>.row button{border:0;font-size:24px;padding:0;width:32px}.settings-modal .field{display:grid;gap:6px}.settings-modal .field input{width:100%}
      /* AI작성: 장면별 편집 영역을 기존 카드 간격과 좁은 화면에 맞춘다. */
      .settings-scene-row{display:grid;gap:16px;padding:18px 0;border-top:1px solid #dfe5e1}.settings-scene-row>.row{flex-wrap:wrap;gap:8px}.settings-scene-row>.row strong{margin-right:auto}.settings-scene-editor>p{line-height:1.6}
      /* AI작성: 캐릭터 이미지 영역을 프로필 사진과 같은 정사각형으로 표시한다. */
      .settings-character-image{width:120px;height:120px}
      /* AI작성: 이미지 추가 표시와 투명 이미지 뒤 배경을 기본 프로필 색상과 맞춘다. */
      .settings-image-select{background:#eee8fa;color:#6c538e}
      @media(hover:none){.settings-image-remove{opacity:1}}@media(max-width:600px){.settings-layout{grid-template-columns:1fr;gap:14px}.settings-fields label,.settings-account-row{grid-template-columns:1fr;gap:6px}.settings-account-row div{text-align:left}.settings-image,.settings-character-image{width:100px;height:100px}}
    `}</style>
    {/* AI작성: 페이지 설정과 프로필 카드를 서로 다른 아이콘으로 구분한다. */}
    <PageTitle icon={Settings2} title="내 정보 설정" />
    {loading && <p role="status">계정 정보를 불러오는 중입니다.</p>}
    {error && <p role="alert">{error} <button type="button" onClick={() => setReload(value => value + 1)}>다시 시도</button></p>}
    {!loading && account && profile && <ProfileEditor profile={profile} account={account} onPassword={() => setModal(true)} onWithdrawal={() => setWithdrawalOpen(true)} onSaved={saved => { setProfile(saved); setSavedModal(true); }} />}
    {/* AI작성: 설정 화면을 다시 불러오지 않고 탈퇴 모달을 표시한다. */}
    {withdrawalOpen && <WithdrawalModal onClose={() => setWithdrawalOpen(false)} />}
    {modal && <PasswordModal onClose={() => setModal(false)} />}
    {savedModal && <SavedModal onClose={() => setSavedModal(false)} />}
  </div></main></div>;
}
