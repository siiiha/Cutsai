import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import PasswordInput from "../components/PasswordInput.jsx";
import ConfirmModal from "../components/ConfirmModal.jsx";
import { Link, useNavigate } from "react-router-dom";
import { deleteAccount } from "../api/accountApi.js";
import { useAuthStore } from "../stores/useAuthStore.js";
import Settings from "./SettingsPage.jsx";


// AI작성: 기존 탈퇴 경로에서도 설정 화면 위에 같은 탈퇴 모달을 표시한다.
export default function Withdrawal() {
  return <><Settings /><WithdrawalModal /></>;
}

// AI작성: 회원 탈퇴 안내 확인과 현재 비밀번호 입력을 처리한다.
export function WithdrawalModal({ onClose }) {
  const navigate = useNavigate();
  const [confirmed, setConfirmed] = useState(false);
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [completed, setCompleted] = useState(false);

  // AI작성: 완료 안내 중 다른 화면으로 이동해도 탈퇴한 계정의 인증 상태를 정리한다.
  useEffect(() => {
    if (!completed) return undefined;
    return () => useAuthStore.getState().clearAuth();
  }, [completed]);

  // AI작성: 안내 확인과 비밀번호를 검증하고 탈퇴 성공 시 인증 상태를 정리한다.
  async function submit(event) {
    event.preventDefault();
    if (submitting) return;
    if (!confirmed || !password) {
      setError("탈퇴 안내를 확인하고 현재 비밀번호를 입력해 주세요.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const response = await deleteAccount(password);
      if (response.status !== 204) throw new Error("탈퇴 결과를 확인하지 못했습니다.");
      // AI작성: 성공 안내를 확인한 뒤 로그아웃하고 메인으로 이동한다.
      setPassword("");
      setCompleted(true);
    } catch (requestError) {
      setError(requestError.response?.data?.error?.message || "회원 탈퇴를 처리하지 못했습니다.");
    } finally {
      setSubmitting(false);
    }
  }

  // AI작성: 보호 화면을 먼저 벗어나 로그인 화면으로 잘못 이동하지 않도록 한다.
  function finishWithdrawal() {
    flushSync(() => navigate("/", { replace: true }));
    useAuthStore.getState().clearAuth();
  }

  return (
    <>
      {completed ? <ConfirmModal title="탈퇴가 완료되었습니다." showCancel={false} onConfirm={finishWithdrawal} onClose={finishWithdrawal} /> : <div className="modalshade">
        {/* AI작성: 탈퇴 안내와 확인 항목을 모달 안에서 읽기 쉽게 정렬한다. */}
        <style>{`
          .withdrawal-modal{width:min(430px,calc(100vw - 32px));max-height:calc(100dvh - 32px);overflow-y:auto;padding:28px;border-radius:16px}
          .withdrawal-modal h2{margin:0 0 18px;font-size:22px;line-height:1.3;color:#000}
          /* AI작성: 탈퇴 안내 박스와 본문을 붉은 계열로 표시한다. */
          .withdrawal-modal .withdrawal-notice{padding:16px 18px;border:1px solid #f0ccd2;border-radius:12px;background:#fff4f5;color:#8e3040;font-size:13px;line-height:1.65}
          /* AI작성: 탈퇴 전 확인 제목을 붉은색으로 강조한다. */
          .withdrawal-modal .withdrawal-notice b{display:block;margin-bottom:6px;color:#a6253b;font-size:16px;text-align:center}
          /* AI작성: 탈퇴 안내 문장과 목록 기호를 가운데 정렬한다. */
          .withdrawal-modal .withdrawal-notice ul{margin:0;padding:0;text-align:center;list-style-position:inside}.withdrawal-modal .withdrawal-notice li+li{margin-top:5px}
          .withdrawal-modal .withdrawal-form{display:grid;gap:18px;margin-top:20px}
          /* AI작성: 탈퇴 안내 확인 항목을 가운데 정렬하고 문구를 강조한다. */
          .withdrawal-modal .withdrawal-confirm{display:flex;align-items:center;justify-content:center;gap:10px;min-height:24px;margin-top:14px;color:#a6253b;font-size:14px;font-weight:600;cursor:pointer}
          .withdrawal-modal .withdrawal-confirm input{flex:none;width:18px;height:18px;margin:0;accent-color:#a6253b;cursor:pointer}
          .withdrawal-modal .withdrawal-password{gap:8px;font-size:14px;font-weight:700}.withdrawal-modal .withdrawal-password input{width:100%}
          .withdrawal-modal .withdrawal-error{margin:0;color:#a6253b;font-size:13px}
          .withdrawal-modal .withdrawal-actions{display:flex;justify-content:flex-end;align-items:center;gap:8px;margin-top:4px}
          .withdrawal-modal .withdrawal-cancel{display:inline-flex;align-items:center;justify-content:center;height:38px;padding:0 16px;border:1px solid #d9e6df;border-radius:8px;color:#34463a;font-size:13px;font-weight:700;text-decoration:none}
          .withdrawal-modal .withdrawal-cancel:hover{background:#f1faf4}.withdrawal-modal :is(button,a,input):focus-visible{outline:2px solid #087744;outline-offset:2px}
          /* AI작성: 탈퇴 모달의 비밀번호 입력 포커스만 붉은색으로 표시한다. */
          .withdrawal-modal .withdrawal-password input:focus{border-color:#a6253b;outline:2px solid #a6253b;outline-offset:0}
          @media(max-width:480px){.withdrawal-modal{padding:22px}}
        `}</style>
        <div className="card modal withdrawal-modal" role="dialog" aria-modal="true" aria-labelledby="withdrawal-title">
          <h2 id="withdrawal-title">회원 탈퇴</h2>
          <div className="withdrawal-notice">
            <b>탈퇴 전 확인해 주세요</b>
            <ul>
              {/* AI작성: 탈퇴 후 복구 기간과 개인정보 처리 기준을 안내한다. */}
              <li>탈퇴 시 계정이 비활성화되며, 30일 이내 복구할 수 있습니다.</li>
              <li>30일 후 계정과 회차 일정이 영구 삭제됩니다.</li>
              <li>자세한 내용은 개인정보 처리방침을 확인해 주세요.</li>
            </ul>
            {/* AI작성: 안내 확인을 안내문 안에 배치하고 기존 체크 상태를 유지한다. */}
            <label className="withdrawal-confirm">
              <input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />
              탈퇴 안내를 확인했습니다.
            </label>
          </div>
          <form className="form withdrawal-form" onSubmit={submit}>
            <label className="field withdrawal-password">
              현재 비밀번호
              <PasswordInput autoComplete="current-password" value={password}
                onChange={(event) => setPassword(event.target.value)} required />
            </label>
            {error && <p className="withdrawal-error" role="alert">{error}</p>}
            <div className="actions withdrawal-actions">
              {onClose ? <button className="withdrawal-cancel" type="button" onClick={onClose} disabled={submitting}>취소</button> : <Link className="withdrawal-cancel" to="/settings">취소</Link>}
              <button className="danger" type="submit" disabled={!confirmed || !password || submitting}>
                {submitting ? "처리 중" : "탈퇴하기"}
              </button>
            </div>
          </form>
        </div>
      </div>}
    </>
  );
}
