import { useRef, useState } from "react";
import { Palette, UserRound } from "lucide-react";
import { saveStudioProfile } from "../../api/studioProfileApi.js";
import { useAuthStore } from "../../stores/useAuthStore.js";
import ImagePicker from "./SettingsImagePicker.jsx";
import SceneEditor from "./SceneEditor.jsx";
import { validateNickname } from "../auth/nicknameValidation.js";

// AI작성: 한 줄 메시지 입력과 저장 검증에서 같은 길이 제한을 사용한다.
const STATUS_MESSAGE_MAX_LENGTH = 22;

// AI작성: 프로필과 캐릭터의 편집 상태를 비밀번호 모달과 독립적으로 유지한다.
export default function ProfileEditor({ profile, account, onSaved, onPassword, onWithdrawal }) {
  const [nickname, setNickname] = useState(profile.nickname || "");
  // AI작성: 닉네임과 별도로 설정하는 작업실 제목을 관리한다.
  const [studioTitle, setStudioTitle] = useState(profile.studioTitle || "");
  const [message, setMessage] = useState(profile.statusMessage || "");
  const [character, setCharacter] = useState(profile.characterName || "");
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarError, setAvatarError] = useState("");
  const [backgroundFile, setBackgroundFile] = useState(null);
  const [backgroundError, setBackgroundError] = useState("");
  const [imageRevision, setImageRevision] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [activeTab, setActiveTab] = useState("profile");
  const sceneEditor = useRef(null);
  const [sceneState, setSceneState] = useState({ dirty: false, invalid: false });
  // AI작성: 마지막 저장값과 입력값 또는 이미지 변경 여부를 비교한다.
  const hasChanges = nickname !== (profile.nickname || "")
    || studioTitle !== (profile.studioTitle || "")
    || message !== (profile.statusMessage || "")
    || character !== (profile.characterName || "")
    || Boolean(avatarFile) || (avatarFile === false && profile.hasAvatar)
    || Boolean(backgroundFile) || (backgroundFile === false && profile.hasBackground);

  // AI작성: 취소 시 마지막으로 조회하거나 저장한 값과 이미지를 복원한다.
  function cancel() {
    setNickname(profile.nickname || ""); setStudioTitle(profile.studioTitle || ""); setMessage(profile.statusMessage || "");
    setCharacter(profile.characterName || "");
    setAvatarFile(null); setAvatarError(""); setBackgroundFile(null); setBackgroundError(""); setError("");
    setImageRevision(value => value + 1);
    sceneEditor.current?.cancel();
  }

  // AI작성: 변경하지 않은 이미지는 생략하고 제거는 별도 플래그로 전송한다.
  async function save(event) {
    event.preventDefault();
    if (busy || (!hasChanges && !sceneState.dirty) || avatarError || backgroundError || sceneState.invalid) return;
    // AI작성: 프로필 저장 API도 기존 닉네임을 포함해 서버와 같은 규칙으로 검증한다.
    const nicknameError = hasChanges ? validateNickname(nickname) : "";
    if (nicknameError) { setActiveTab("profile"); setError(nicknameError); return; }
    // AI작성: 장면 입력 오류를 프로필 저장 요청 전에 확인한다.
    const sceneError = sceneState.dirty ? sceneEditor.current?.validate() : "";
    if (sceneError) { setActiveTab("studio"); setError(sceneError); return; }
    // AI작성: 기존 긴 메시지는 유지하되 새로 변경하는 메시지는 22자 이내로 검증한다.
    if (message !== (profile.statusMessage || "") && message.length > STATUS_MESSAGE_MAX_LENGTH) {
      setActiveTab("profile");
      setError(`한 줄 메시지는 ${STATUS_MESSAGE_MAX_LENGTH}자 이내로 입력해 주세요.`);
      return;
    }
    setBusy(true); setError("");
    let savedProfile = profile;
    let profileSaved = false;
    try {
      if (hasChanges) {
        // AI작성: 현재 화면에서 편집하지 않는 기존 캐릭터 대사와 이미지는 보존한다.
        const response = await saveStudioProfile({ nickname: nickname.trim(), studioTitle: studioTitle.trim(), statusMessage: message === (profile.statusMessage || "") ? profile.statusMessage : message.trim(), characterName: character.trim(), characterDialogue: (profile.characterDialogue || "").trim(), resetAvatar: avatarFile === false, resetCharacterImage: false, resetBackground: backgroundFile === false }, avatarFile, null, backgroundFile);
        savedProfile = response.data.data;
        profileSaved = true;
        const auth = useAuthStore.getState();
        if (auth.member) auth.setAuth({ accessToken: auth.accessToken, member: { ...auth.member, nickname: savedProfile.nickname } });
        // AI작성: 프로필만 먼저 저장됐어도 재시도 시 저장된 값을 기준으로 유지한다.
        setNickname(savedProfile.nickname || ""); setStudioTitle(savedProfile.studioTitle || ""); setMessage(savedProfile.statusMessage || "");
        setCharacter(savedProfile.characterName || "");
        setAvatarFile(null); setBackgroundFile(null); setImageRevision(value => value + 1);
        onSaved(savedProfile, false);
      }
      if (sceneState.dirty) await sceneEditor.current.save();
      onSaved(savedProfile, true);
    } catch (requestError) {
      const detail = requestError.response?.data?.error?.message || (profileSaved || !hasChanges ? requestError.message : "프로필을 저장하지 못했습니다. 다시 시도해 주세요.");
      setError(profileSaved ? `프로필은 저장됐지만 장면은 저장하지 못했습니다. ${detail}` : detail);
    } finally { setBusy(false); }
  }

  // AI작성: 방향키로 책갈피 탭 사이를 이동한다.
  function changeTab(event) {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    const next = activeTab === "profile" ? "studio" : "profile";
    setActiveTab(next);
    document.getElementById(`settings-tab-${next}`)?.focus();
  }

  // AI작성: 두 탭에서 같은 저장·취소 동작을 각 화면의 하단에 표시한다.
  const actions = <div className="row settings-actions"><button type="button" disabled={busy} onClick={cancel}>취소</button><button form="settings-profile-form" className="primary" type="submit" disabled={busy || (!hasChanges && !sceneState.dirty) || Boolean(avatarError || backgroundError || sceneState.invalid)}>{busy ? "저장 중" : "저장"}</button></div>;

  return <div className="settings-tab-shell">
    {/* AI작성: 카드 오른쪽의 책갈피에서 설정 영역을 전환한다. */}
    <div className="settings-bookmarks" role="tablist" aria-label="내 정보 설정 구분" aria-orientation="vertical" onKeyDown={changeTab}>
      <button id="settings-tab-profile" type="button" role="tab" aria-selected={activeTab === "profile"} aria-controls="settings-panel-profile" tabIndex={activeTab === "profile" ? 0 : -1} onClick={() => setActiveTab("profile")}>프로필 및 계정</button>
      <button id="settings-tab-studio" type="button" role="tab" aria-selected={activeTab === "studio"} aria-controls="settings-panel-studio" tabIndex={activeTab === "studio" ? 0 : -1} onClick={() => setActiveTab("studio")}>작업실 설정</button>
    </div>
    <section className="card settings-card settings-tab-card">
    <div id="settings-panel-profile" role="tabpanel" aria-labelledby="settings-tab-profile" hidden={activeTab !== "profile"}>
      <form id="settings-profile-form" onSubmit={save} className="settings-form" noValidate>
      <fieldset disabled={busy} className="settings-fieldset">
        {/* AI작성: 카드의 목적을 공통 아이콘으로 구분한다. */}
        <h2><UserRound aria-hidden="true" size={25} />프로필 및 계정</h2>
        <div className="settings-layout">
          <ImagePicker key={`avatar-${imageRevision}`} kind="AVATAR" label="프로필 사진" exists={profile.hasAvatar} selection={avatarFile} onChange={setAvatarFile} error={avatarError} onError={setAvatarError} />
          <div className="settings-fields">
            <label><span>닉네임</span><input value={nickname} maxLength={12} onChange={event => setNickname(event.target.value)} required /></label>
            {/* AI작성: 제목을 비우면 닉네임을 사용한 기본 작업실 제목으로 돌아간다. */}
            <label><span>작업실 제목</span><input value={studioTitle} maxLength={20} onChange={event => setStudioTitle(event.target.value)} placeholder="비워 두면 기본 제목 사용" /></label>
            {/* AI작성: 한 줄 메시지 입력을 22자로 제한한다. */}
            <label><span>한 줄 메시지</span><input value={message} maxLength={STATUS_MESSAGE_MAX_LENGTH} onChange={event => setMessage(event.target.value)} /></label>
            {/* AI작성: 계정 정보를 프로필 입력 아래에 이어서 표시한다. */}
            <div className="settings-account-row"><label htmlFor="settings-email">이메일</label><input id="settings-email" value={account.email || ""} readOnly /></div>
            {/* AI작성: 계정 항목 이름에 같은 글자 굵기를 적용한다. */}
            <div className="settings-account-row"><span>비밀번호</span><div><button type="button" onClick={onPassword}>비밀번호 변경</button></div></div>
            {/* AI작성: 탈퇴 진입을 계정 정보 아래에 배치한다. */}
            <div className="settings-account-row"><span>회원 탈퇴</span><div><button type="button" className="settings-withdrawal-button danger" onClick={onWithdrawal}>탈퇴</button></div></div>
          </div>
        </div>
      </fieldset>
      </form>
    </div>
    {/* AI작성: 다른 탭의 입력 상태를 유지하면서 작업실 설정만 전환해 보여준다. */}
    <div id="settings-panel-studio" className="settings-fieldset" role="tabpanel" aria-labelledby="settings-tab-studio" hidden={activeTab !== "studio"}>
      {/* AI작성: 프로필 제목과 동일한 크기와 아이콘 스타일을 적용한다. */}
      <h2><Palette aria-hidden="true" size={25} />작업실 설정</h2>
      <SceneEditor ref={sceneEditor} onDirtyChange={setSceneState} disabled={busy} character={character} onCharacterChange={setCharacter} hasBackground={profile.hasBackground} backgroundFile={backgroundFile} onBackgroundChange={setBackgroundFile} backgroundError={backgroundError} onBackgroundError={setBackgroundError} actions={activeTab === "studio" ? actions : null} />
    </div>
    {error && <p role="alert" className="settings-error">{error}</p>}
    {/* AI작성: 프로필 탭에서는 기존 카드 하단 위치를 유지한다. */}
    {activeTab === "profile" && actions}
    </section>
  </div>;
}

