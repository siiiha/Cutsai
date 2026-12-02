import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { UserRound } from "lucide-react";
import PageTitle from "../components/PageTitle.jsx";
import { logout } from "../api/authApi.js";
import { getAccount, updateNickname, updatePassword } from "../api/accountApi.js";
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

// AI작성: 서버 저장을 지원하는 닉네임과 임시 프로필 미리보기를 편집한다.
function ProfileEditor({ account }) {
  const navigate = useNavigate();
  const [nickname, setNickname] = useState(account.nickname);
  const [message, setMessage] = useState("");
  const [character, setCharacter] = useState("");
  const [dialogue, setDialogue] = useState("");
  const [avatar, setAvatar] = useState(null);
  const [characterImage, setCharacterImage] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { if (!avatar) return; return () => URL.revokeObjectURL(avatar); }, [avatar]);
  useEffect(() => { if (!characterImage) return; return () => URL.revokeObjectURL(characterImage); }, [characterImage]);

  // AI작성: 이미지 파일만 임시 미리보기에 표시하고 이전 선택은 교체한다.
  function chooseImage(event, setter) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/") || file.size > 10 * 1024 * 1024) { setError("10MB 이하의 이미지 파일을 선택해 주세요."); return; }
    setError(""); setter(URL.createObjectURL(file));
  }
  // AI작성: 닉네임만 서버에 저장하며 실패 시 입력을 유지한다.
  async function save(event) {
    event.preventDefault();
    const next = nickname.trim();
    if (next.length < 2 || next.length > 12) { setError("닉네임은 2~12자로 입력해 주세요."); return; }
    setBusy(true); setError("");
    try {
      const response = await updateNickname(next);
      const auth = useAuthStore.getState();
      if (auth.member) auth.setAuth({ accessToken: auth.accessToken, member: { ...auth.member, nickname: response.data.data.nickname } });
      navigate("/dashboard");
    } catch (requestError) { setError(requestError.response?.data?.error?.message || "닉네임을 저장하지 못했습니다. 다시 시도해 주세요."); }
    finally { setBusy(false); }
  }
  const imageStyle = { width: 88, height: 88, borderRadius: 12, objectFit: "cover", background: "#E8F9EF" };
  return <form onSubmit={save}>
    {/* AI작성: 화면 너비가 좁으면 입력 폼 뒤에 미리보기를 표시한다. */}
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 420px), 1fr))", gap: 16, alignItems: "stretch" }}>
      <div className="stack"><section className="card"><h2>내 프로필</h2><p>작업실에 표시할 프로필을 설정하세요.</p><div style={{ display: "flex", flexWrap: "wrap", gap: 18, marginTop: 16 }}><div style={{ display: "grid", gap: 8, justifyItems: "center" }}>{avatar ? <img src={avatar} alt="선택한 프로필 미리보기" style={imageStyle} /> : <span role="img" aria-label="기본 프로필" style={{ ...imageStyle, display: "grid", placeItems: "center", color: "#006B3A", fontSize: 34 }}>♙</span>}<label style={{ display: "block", cursor: "pointer", color: "#006B3A" }}>사진 변경<input type="file" accept="image/*" onChange={event => chooseImage(event, setAvatar)} style={{ position: "absolute", width: 1, height: 1, opacity: 0 }} /></label><button type="button" onClick={() => setAvatar(null)}>기본 이미지</button></div><div className="stack" style={{ flex: "1 1 220px" }}><label>닉네임<input value={nickname} maxLength={12} onChange={event => setNickname(event.target.value)} required /></label><label>한 줄 상태 메시지<input value={message} onChange={event => setMessage(event.target.value)} placeholder="상태 메시지를 입력하세요" /></label></div></div></section>
        <section className="card"><h2>작업실 캐릭터</h2><p>작업실을 안내하는 캐릭터를 미리 꾸며보세요.</p><div className="stack" style={{ marginTop: 16 }}><label>캐릭터 이름<input value={character} onChange={event => setCharacter(event.target.value)} placeholder="캐릭터 이름" /></label><label>캐릭터 이미지 변경<input type="file" accept="image/*" onChange={event => chooseImage(event, setCharacterImage)} style={{ height: "auto", padding: 8 }} /></label><button type="button" onClick={() => setCharacterImage(null)} style={{ justifySelf: "start" }}>기본 이미지</button><label>한 줄 대사<input value={dialogue} onChange={event => setDialogue(event.target.value)} placeholder="캐릭터의 한 줄 대사" /></label></div></section></div>
      <section className="card"><h2>작업실 미리보기</h2><p>입력한 내용이 미리보기에 바로 반영됩니다.</p><div style={{ border: "1px solid #E0E7E2", borderRadius: 12, padding: 14, display: "flex", gap: 14, alignItems: "center", marginTop: 16 }}>{avatar ? <img src={avatar} alt="" style={{ ...imageStyle, width: 64, height: 64 }} /> : <span aria-hidden="true" style={{ ...imageStyle, width: 64, height: 64, display: "grid", placeItems: "center", color: "#006B3A", fontSize: 26 }}>♙</span>}<div><h2 style={{ margin: 0 }}>{nickname.trim() ? `${nickname}의 작업실` : "내 작업실"}</h2><p style={{ marginTop: 4 }}>{message || "오늘도 나만의 작업을 이어가요."}</p></div></div><div style={{ minHeight: 260, marginTop: 14, padding: 16, borderRadius: 12, display: "flex", alignItems: "end", background: characterImage ? `linear-gradient(0deg, #14241c88, transparent), url("${characterImage}") center / cover` : "#E8F9EF" }}><div style={{ width: "100%", border: "1px solid #00DC64", borderRadius: 10, padding: 16, background: "#14241C" }}><b style={{ color: "#00DC64" }}>✦ {character || "작업 메이트"}</b><p style={{ color: "white", marginTop: 8 }}>{dialogue || "오늘도 한 장씩, 함께 작업해요!"}</p></div></div></section>
    </div><p style={{ color: "#805100", fontSize: 13, marginTop: 14 }}>현재 닉네임만 저장됩니다. 사진과 상태 메시지, 캐릭터 정보는 미리보기에서만 확인할 수 있습니다.</p>{error && <p role="alert" style={{ color: "#A6253B" }}>{error}</p>}<div className="row" style={{ justifyContent: "flex-end", marginTop: 16 }}><button type="button" disabled={busy} onClick={() => navigate("/dashboard")}>취소</button><button className="primary" type="submit" disabled={busy}>{busy ? "저장 중..." : "닉네임 저장"}</button></div>
  </form>;
}

// AI작성: 계정 정보를 조회하고 닉네임과 비밀번호 설정을 변경한다.
export default function Settings() {
  const navigate = useNavigate();
  const [account, setAccount] = useState(null);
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
    getAccount().then((response) => {
      if (!active) return;
      setAccount(response.data.data);
    }).catch((requestError) => {
      if (active) setError(requestError.response?.data?.error?.message || "계정 정보를 불러오지 못했습니다.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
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
            <ProfileEditor account={account} />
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
