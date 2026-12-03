import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { UserRound } from "lucide-react";
import PageTitle from "../components/PageTitle.jsx";
import { logout } from "../api/authApi.js";
import { getAccount, updatePassword } from "../api/accountApi.js";
import { getStudioProfile, saveStudioProfile } from "../api/studioProfileApi.js";
import { useStudioImage } from "./studioProfileImages.js";
import { useAuthStore } from "../stores/useAuthStore.js";

// AI작성: 비밀번호를 각 입력란에서 개별적으로 보이거나 숨긴다.
function PasswordInput(props) {
  const [visible, setVisible] = useState(false);
  return (
    <span style={{ position: "relative", display: "block" }}>
      <input {...props} type={visible ? "text" : "password"} style={{ paddingRight: 44 }} />
      <button type="button" aria-label={visible ? "비밀번호 숨기기" : "비밀번호 보기"}
        aria-pressed={visible} onClick={() => setVisible((value) => !value)}
        style={{ position: "absolute", right: 0, top: 0, width: 40, height: "100%", padding: 0, border: 0, background: "transparent", display: "grid", placeItems: "center", cursor: "pointer" }}>
        {/* AI작성: 표시 상태에 따라 열린 눈과 감긴 눈을 구분한다. */}
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none"
          stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          {visible ? (
            <><path d="M3 10c2.4 3 5.4 4.5 9 4.5s6.6-1.5 9-4.5" /><path d="m5 14-1.5 2M9 15.5l-.5 2M15 15.5l.5 2M19 14l1.5 2" /></>
          ) : (
            <><path d="M2.5 12s3.5-5.5 9.5-5.5 9.5 5.5 9.5 5.5-3.5 5.5-9.5 5.5S2.5 12 2.5 12Z" /><circle cx="12" cy="12" r="2.5" /></>
          )}
        </svg>
      </button>
    </span>
  );
}

// AI작성: 저장된 프로필을 편집하고 한 번의 요청으로 변경 사항을 적용한다.
function ProfileEditor({ profile }) {
  const navigate = useNavigate();
  const [nickname, setNickname] = useState(profile.nickname);
  const [message, setMessage] = useState(profile.statusMessage ?? "");
  const [character, setCharacter] = useState(profile.characterName ?? "");
  const [dialogue, setDialogue] = useState(profile.characterDialogue ?? "");
  const [avatarFile, setAvatarFile] = useState(null);
  const [characterFile, setCharacterFile] = useState(null);
  const avatar = useStudioImage("AVATAR", profile.hasAvatar, avatarFile);
  const characterImage = useStudioImage("CHARACTER", profile.hasCharacterImage, characterFile);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [imageError, setImageError] = useState("");

  // AI작성: 실제 파일과 원본 유지·기본 이미지 복원 상태를 구분한다.
  function chooseImage(event, setter) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!["image/png", "image/jpeg"].includes(file.type) || file.size > 5 * 1024 * 1024 || !file.size) {
      setImageError("PNG 또는 JPEG 이미지(파일당 5MB, 1,600만 픽셀 이하)를 선택해 주세요.");
      return;
    }
    setter(file);
    setImageError("");
  }

  // AI작성: 복원은 미리보기에만 적용하고 저장 요청 시 확정한다.
  function resetImage(setter) {
    setter(false);
    setImageError("");
  }

  // AI작성: 저장에 실패하면 선택한 파일과 입력을 유지한다.
  async function save(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await saveStudioProfile({
        nickname: nickname.trim(),
        statusMessage: message.trim(),
        characterName: character.trim(),
        characterDialogue: dialogue.trim(),
        resetAvatar: avatarFile === false,
        resetCharacterImage: characterFile === false,
      }, avatarFile, characterFile);
      const auth = useAuthStore.getState();
      if (auth.member) auth.setAuth({ accessToken: auth.accessToken, member: { ...auth.member, nickname: response.data.data.nickname } });
      navigate("/dashboard");
    } catch (requestError) {
      setError(requestError.response?.data?.error?.message || "프로필을 저장하지 못했습니다. 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }
  return <form onSubmit={save}>
    {/* AI작성: 작업실의 기존 카드와 배너 스타일을 재사용하고 작은 화면에서 미리보기를 아래에 배치한다. */}
    <style>{`
      .profile-edit-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;align-items:start}
      .profile-edit-fields{display:grid;gap:14px}.profile-edit-card h2,.profile-preview h2{margin:0 0 6px}.profile-edit-card>p,.profile-preview>p{margin:0;color:#718177;font-size:13px}
      .profile-edit-layout{display:grid;grid-template-columns:150px minmax(0,1fr);gap:20px;margin-top:18px}.profile-photo{display:grid;align-content:start;justify-items:center;gap:8px;min-width:0}
      .profile-photo .dashboard-avatar{width:88px;height:88px;object-fit:cover}.profile-edit-fields label{display:grid;gap:6px;font-size:13px;font-weight:700}.profile-edit-fields input:not([type=file]){width:100%}
      .profile-file-input{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}.profile-file-label{display:inline-flex;align-items:center;justify-content:center;min-height:34px;padding:0 12px;border:1px solid #e0e7e2;border-radius:8px;background:white;font-size:13px;font-weight:700;cursor:pointer}.profile-file-label:has(input:focus-visible){outline:2px solid #087744;outline-offset:2px}
      .profile-file-actions{display:flex;align-items:center;flex-wrap:wrap;gap:8px}.profile-file-name{max-width:100%;overflow-wrap:anywhere;color:#718177;font-size:12px;font-weight:400}.profile-image-help{color:#718177;font-size:12px}.profile-field-error{color:#a6253b;font-size:12px}.profile-preview .dashboard-profile{margin-top:18px}.profile-preview .dashboard-profile h3{margin:0;font-size:19px;overflow-wrap:anywhere}.profile-preview .dashboard-profile p:last-child{margin:5px 0 0;color:#718177;font-size:13px;overflow-wrap:anywhere}.profile-preview .dashboard-avatar{object-fit:cover}.profile-preview .dashboard-hero{min-height:260px;justify-content:flex-end}.profile-preview .hero-art{overflow:hidden}.profile-preview .hero-art img{width:100%;height:100%;object-fit:cover}.profile-preview .hero-dialogue p{overflow-wrap:anywhere}
      @media(max-width:850px){.profile-edit-grid{grid-template-columns:1fr}}@media(max-width:480px){.profile-edit-layout{grid-template-columns:1fr}.profile-photo{justify-items:start}}
    `}</style>
    <fieldset disabled={busy} style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}><div className="profile-edit-grid">
      <div className="stack">
        <section className="card profile-edit-card">
          <h2>내 프로필</h2><p>작업실에 표시할 프로필을 설정하세요.</p>
          <div className="profile-edit-layout">
            <div className="profile-photo">
              {avatar?.url ? <img className="dashboard-avatar" src={avatar.url} alt="선택한 프로필" /> : <span className="dashboard-avatar" aria-label="기본 프로필">✦</span>}
              <label className="profile-file-label">사진 변경<input className="profile-file-input" type="file" accept="image/png,image/jpeg" onChange={event => chooseImage(event, setAvatarFile)} /></label>
              <button type="button" onClick={() => resetImage(setAvatarFile)}>기본 이미지</button>
              {avatarFile?.name && <span className="profile-file-name">{avatarFile?.name}</span>}
              <small className="profile-image-help">PNG/JPEG · 최대 5MB · 1,600만 픽셀 이하</small>
            </div>
            <div className="profile-edit-fields">
              <label>닉네임<input value={nickname} maxLength={12} onChange={event => { setNickname(event.target.value); setError(""); }} required /></label>

              <label>한 줄 상태 메시지<input maxLength={100} value={message} onChange={event => setMessage(event.target.value)} placeholder="상태 메시지를 입력하세요" /></label>
            </div>
          </div>
        </section>
        <section className="card profile-edit-card">
          <h2>작업실 캐릭터</h2><p>작업실을 안내하는 캐릭터를 미리 꾸며보세요.</p>
          <div className="profile-edit-fields" style={{ marginTop: 18 }}>
            <label>캐릭터 이름<input maxLength={30} value={character} onChange={event => setCharacter(event.target.value)} placeholder="캐릭터 이름" /></label>
            <div><b>캐릭터 이미지</b><div className="profile-file-actions"><label className="profile-file-label">이미지 선택<input className="profile-file-input" type="file" accept="image/png,image/jpeg" onChange={event => chooseImage(event, setCharacterFile)} /></label><button type="button" onClick={() => resetImage(setCharacterFile)}>기본 이미지</button><span className="profile-file-name">{characterFile?.name || "선택된 파일 없음"}</span></div><small className="profile-image-help">PNG/JPEG · 최대 5MB · 1,600만 픽셀 이하</small></div>
            <label>한 줄 대사<input maxLength={100} value={dialogue} onChange={event => setDialogue(event.target.value)} placeholder="캐릭터의 한 줄 대사" /></label>
          </div>
        </section>
        {imageError && <p role="alert" className="profile-field-error">{imageError}</p>}
      </div>
      <section className="card profile-preview">
        <h2>작업실 미리보기</h2><p>입력한 내용이 미리보기에 바로 반영됩니다.</p>
        <div className="card dashboard-profile"><div className="dashboard-profile-info">
          {avatar?.url ? <img className="dashboard-avatar" src={avatar.url} alt="" /> : <span className="dashboard-avatar" aria-hidden="true">✦</span>}
          <div><p className="dashboard-eyebrow">MY STUDIO</p><h3>{nickname.trim() ? `${nickname.trim()}의 작업실` : "내 작업실"}</h3><p>{message.trim() || "오늘도 나만의 작업을 이어가요."}</p></div>
        </div></div>
        <div className="dashboard-hero">
          <div className="hero-art" aria-hidden="true">{characterImage?.url ? <img src={characterImage.url} alt="" /> : <><span>✦</span><span>✧</span></>}</div>
          <div className="hero-dialogue"><span className="hero-name">✦ {character.trim() || "루카"}</span><div className="hero-dialogue-content"><p>{dialogue.trim() || "작가님, 오늘도 함께 작업해요!"}</p></div></div>
        </div>
      </section>
    </div>
    </fieldset>{error && <p role="alert" className="profile-field-error">{error}</p>}{(avatar?.error || characterImage?.error) && <p role="alert">저장된 이미지를 불러오지 못했습니다.</p>}<div className="row" style={{ justifyContent: "flex-end", marginTop: 16 }}><button type="button" disabled={busy} onClick={() => navigate("/dashboard")}>취소</button><button className="primary" type="submit" disabled={busy}>{busy ? "저장 중..." : "저장"}</button></div>
  </form>;
}

// AI작성: 계정 정보를 조회하고 닉네임과 비밀번호 설정을 변경한다.
export default function Settings() {
  const navigate = useNavigate();
  const [account, setAccount] = useState(null);
  const [profile, setProfile] = useState(null);
  const [editingPassword, setEditingPassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reload, setReload] = useState(0);

  // AI작성: 화면에 표시할 현재 계정 정보를 불러온다.
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    const controller = new AbortController();
    Promise.all([getAccount(), getStudioProfile(controller.signal)]).then(([response, savedProfile]) => {
      if (!active) return;
      setAccount(response.data.data);
      setProfile(savedProfile);
    }).catch((requestError) => {
      if (active) setError(requestError.response?.data?.error?.message || "계정 정보를 불러오지 못했습니다.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; controller.abort(); };
  }, [reload]);

  // AI작성: 현재 비밀번호와 새 비밀번호를 확인하고 변경 성공 후 다시 로그인하도록 한다.
  async function savePassword(event) {
    event.preventDefault();
    if (busy) return;
    if (!currentPassword || newPassword.length < 8 || newPassword.length > 16
      || !/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword) || !/[\p{P}\p{S}]/u.test(newPassword)) {
      setError("현재 비밀번호와 영문·숫자·특수문자를 포함한 8~16자의 새 비밀번호를 확인해 주세요.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("새 비밀번호 확인이 일치하지 않습니다.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await updatePassword(currentPassword, newPassword);
      if (response.status !== 204) throw new Error("비밀번호 변경 결과를 확인하지 못했습니다.");
      useAuthStore.getState().clearAuth();
      navigate("/login", { replace: true });
    } catch (requestError) {
      setError(requestError.response?.data?.error?.message || "비밀번호를 변경하지 못했습니다.");
    } finally {
      setBusy(false);
    }
  }

  // AI작성: 로그아웃 요청이 성공하면 인증 상태를 정리하고 첫 화면으로 이동한다.
  async function handleLogout(event) {
    event.stopPropagation();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await logout();
      navigate("/", { replace: true });
    } catch (requestError) {
      setError(requestError.response?.data?.error?.message || "로그아웃을 처리하지 못했습니다.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="workspace page-workspace">
      <main className="main">
        <div className="setting stack">
          {/* AI작성: 카드 사이의 공통 간격을 포함해 제목 아래 여백을 25px로 맞춘다. */}
          <style>{`.setting.stack > .page-title{margin-bottom:11px}`}</style>
          <PageTitle icon={UserRound} title="프로필 편집" description="내 프로필과 작업실 캐릭터 정보를 설정하세요." />
          {loading && <p role="status">계정 정보를 불러오는 중입니다.</p>}
          {error && <p role="alert">{error}</p>}
          {notice && <p role="status">{notice}</p>}
          {!loading && !account && <button type="button" onClick={() => setReload((value) => value + 1)}>다시 시도</button>}
          {account && <>
            <ProfileEditor profile={profile} />
            <div className="card">
              <h2>계정 설정</h2>
              <div className="row spread"><b>이메일 아이디</b><span>{account.email}</span><span className="badge">변경 불가</span></div>
              {!editingPassword ? (
                <div className="row spread">
                  <b>비밀번호</b>
                  {/* AI작성: 시안의 공통 화면 전환을 막고 현재 비밀번호 입력란을 연다. */}
                  <button type="button" onClick={(event) => { event.stopPropagation(); setError(""); setEditingPassword(true); }}>변경</button>
                </div>
              ) : (
                <form className="form" onSubmit={savePassword}>
                  <label className="field">현재 비밀번호<PasswordInput autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} required /></label>
                  <label className="field">새 비밀번호<PasswordInput autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} required /></label>
                  <label className="field">새 비밀번호 확인<PasswordInput autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required /></label>
                  <small>새 비밀번호는 8~16자이며 영문·숫자·특수문자를 각각 포함해야 합니다.</small>
                  <div className="actions">
                    <button type="button" disabled={busy} onClick={() => { setEditingPassword(false); setCurrentPassword(""); setNewPassword(""); setConfirmPassword(""); setError(""); }}>취소</button>
                    <button type="submit" disabled={busy}>비밀번호 저장</button>
                  </div>
                </form>
              )}
            </div>
            <div className="card">
              <h2>기타</h2>
              <div className="row">
                <button type="button" disabled={busy} onClick={handleLogout}>로그아웃</button>
                <Link className="danger" to="/withdrawal">회원 탈퇴</Link>
              </div>
            </div>
          </>}
        </div>
      </main>
    </div>
  );
}
