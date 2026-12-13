import { useState } from "react";
import PasswordInput from "../../components/PasswordInput.jsx";
import Brand from "../../components/Brand.jsx";
import ConfirmModal from "../../components/ConfirmModal.jsx";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { login, recoverAccount } from "../../api/authApi.js";


// AI작성: 로그인 요청을 수행하고 성공 시 원래 요청했던 보호 화면으로 이동한다.
export default function Login() {
  // AI작성: 인증 성공 후에는 사용자가 처음 요청했던 보호 경로로 되돌아간다.
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [recoveryAvailable, setRecoveryAvailable] = useState(false);
  const [recoveryError, setRecoveryError] = useState("");

  // AI작성: 완료 안내를 닫을 때 해당 알림 상태만 지워 새로고침 시 반복 표시하지 않는다.
  function closePasswordChanged() {
    navigate(`${location.pathname}${location.search}${location.hash}`, { replace: true, state: { ...location.state, passwordChanged: false } });
  }

  // AI작성: 폼 기본 제출을 막고 로그인 성공·실패 상태를 화면에 반영한다.
  async function submit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await login(email, password);
      navigate(location.state?.from?.pathname || "/dashboard", { replace: true });
    } catch (requestError) {
      if (requestError.response?.status === 409
          && requestError.response?.data?.error?.code === "AUTH-ACCOUNT-RECOVERY-AVAILABLE") {
        setRecoveryError("");
        setRecoveryAvailable(true);
        setError("탈퇴 유예 중인 계정입니다. 복구를 진행할 수 있습니다.");
      } else {
        setError(requestError.response?.data?.error?.message || "로그인에 실패했습니다.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function confirmRecovery() {
    setSubmitting(true);
    setRecoveryError("");
    try {
      await recoverAccount(email, password);
      navigate(location.state?.from?.pathname || "/dashboard", { replace: true });
    } catch (requestError) {
      setRecoveryError(requestError.response?.data?.error?.message || "계정 복구에 실패했습니다. 다시 시도해 주세요.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <div className="auth"><div className="card">{/* AI작성: 공통 헤더와 같은 로고를 표시한다. */}<Brand /><h1>로그인</h1><form className="form" onSubmit={submit}><label className="field">이메일<input type="email" placeholder="writer@example.com" value={email} onChange={(event) => setEmail(event.target.value)} required /></label><label className="field">비밀번호<PasswordInput placeholder="비밀번호 입력" value={password} onChange={(event) => setPassword(event.target.value)} required /></label>{/* AI작성: 로그인 오류 안내를 다른 입력 오류와 동일하게 표시한다. */}{error && <small role="alert" className="auth-error">{error}</small>}<button className="primary" type="submit" disabled={submitting}>{submitting ? "로그인 중" : "로그인"}</button></form>{/* AI작성: 링크와 구분선 사이에 여유를 두어 각 메뉴를 구분한다. */}<div className="foot" style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: "20px" }}><Link to="/signup">회원가입</Link><span aria-hidden="true" style={{ color: "#b5bdb7" }}>|</span><Link to="/password/reset">비밀번호 재설정</Link></div></div></div>
      {/* AI작성: 인증을 해제한 로그인 화면에서 변경 완료 안내를 표시한다. */}
      {location.state?.passwordChanged && <ConfirmModal title="비밀번호 변경 완료" showCancel={false} onConfirm={closePasswordChanged} onClose={closePasswordChanged}><p>비밀번호가 변경되었습니다. 새 비밀번호로 로그인해 주세요.</p></ConfirmModal>}
      {recoveryAvailable && <div className="modalshade">
        <div className="card modal" role="dialog" aria-modal="true" aria-labelledby="recovery-title">
          <h2 id="recovery-title">계정 복구</h2>
          <p>탈퇴 후 30일 이내의 계정입니다. 계정과 회차 일정을 복구하고 로그인할까요?</p>
          {recoveryError && <p role="alert">{recoveryError}</p>}
          <div className="actions">
            <button type="button" onClick={() => setRecoveryAvailable(false)} disabled={submitting}>취소</button>
            <button className="primary" type="button" onClick={confirmRecovery} disabled={submitting}>
              {submitting ? "복구 중" : "복구하고 로그인"}
            </button>
          </div>
        </div>
      </div>}
    </>
  );
}
