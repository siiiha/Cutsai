import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useNavigate } from "react-router-dom";
import PasswordInput from "../../components/PasswordInput.jsx";
import { updatePassword } from "../../api/accountApi.js";
import { useAuthStore } from "../../stores/useAuthStore.js";
import { validatePassword } from "../auth/passwordValidation.js";

// AI작성: 비밀번호만 별도로 검증하고 기존 변경 API에 제출한다.
export default function PasswordModal({ onClose }) {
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
      // AI작성: 인증 해제와 로그인 이동을 함께 반영해 보호 화면의 리다이렉트와 충돌하지 않게 한다.
      flushSync(() => {
        navigate("/login", { replace: true, state: { passwordChanged: true } });
        useAuthStore.getState().clearAuth();
      });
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

