import { useEffect, useRef } from "react";

// AI작성: 확인 및 취소가 필요한 모달과 확인만 필요한 안내 모달을 공통으로 표시한다.
export default function ConfirmModal({ title, children, confirmLabel = "확인", onConfirm, onClose, busy = false, danger = false, showCancel = true }) {
  const dialogRef = useRef(null);

  // AI작성: 브라우저 다이얼로그로 포커스와 Escape 닫기를 관리한다.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => { if (dialog?.open) dialog.close(); };
  }, []);

  return <dialog ref={dialogRef} className="card modal cutsai-confirm-modal" aria-labelledby="confirm-modal-title" onCancel={event => { event.preventDefault(); if (!busy) onClose(); }} style={{ border: "1px solid #E0E7E2", maxWidth: "calc(100% - 32px)" }}>
    {/* AI작성: 기존 안내 모달과 동일한 배경을 적용한다. */}
    <style>{`.cutsai-confirm-modal::backdrop{background:#15261d69}`}</style>
    <h2 id="confirm-modal-title">{title}</h2>
    {children}
    <div className="actions">{showCancel && <button type="button" onClick={onClose} disabled={busy}>취소</button>}<button type="button" className={danger ? "danger" : "primary"} onClick={onConfirm} disabled={busy}>{busy ? "처리 중..." : confirmLabel}</button></div>
  </dialog>;
}
