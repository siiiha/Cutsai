import { useEffect, useRef, useState } from "react";
import { Settings2 } from "lucide-react";
import PageTitle from "../../components/PageTitle.jsx";
import { getAccount } from "../../api/accountApi.js";
import { getStudioProfile } from "../../api/studioProfileApi.js";
import ProfileEditor from "./SettingsProfileEditor.jsx";
import PasswordModal from "./SettingsPasswordModal.jsx";
import WithdrawalModal from "./WithdrawalModal.jsx";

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
      .settings-page{width:min(800px,calc(100% - 230px));margin:0 auto}.settings-fieldset{border:0;margin:0;padding:0;min-width:0;display:grid;gap:14px}.settings-card h2{margin:0 0 18px}.settings-layout{display:grid;grid-template-columns:150px minmax(0,1fr);gap:22px}.settings-fields{display:grid;gap:12px;align-content:start}.settings-fields label,.settings-account-row{display:grid;grid-template-columns:130px minmax(0,1fr);align-items:center;gap:12px;font-weight:700}.settings-fields input,.settings-account-row input{width:100%;min-width:0}.settings-image-column{min-width:0}.settings-image{width:120px;height:120px;position:relative}.settings-image-select{width:100%;height:100%;padding:0;overflow:hidden;font-size:32px;cursor:pointer}.settings-image-select img{width:100%;height:100%;object-fit:cover}.settings-image-remove{position:absolute;right:5px;top:5px;width:25px;height:25px;padding:0;border-radius:50%;background:#25342b;color:white;border:1px solid white;font-size:20px;line-height:1;opacity:0;cursor:pointer}.settings-image:hover .settings-image-remove,.settings-image:focus-within .settings-image-remove{opacity:1}.settings-file{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}.settings-error{color:#a6253b;display:block}.settings-account-row input{background:#f0f2f0;color:#58635d}.settings-account-row div{text-align:left}.settings-actions{justify-content:flex-end;margin-top:16px}.settings-modal-backdrop{position:fixed;inset:0;z-index:1000;background:rgba(0,0,0,.45);display:grid;place-items:center;padding:20px}.settings-modal{width:min(100%,420px);max-height:calc(100vh - 40px);overflow:auto}.settings-modal h2{margin:0}.settings-modal>.row{margin-bottom:18px}.settings-modal>.row button{border:0;font-size:24px;padding:0;width:32px}.settings-modal .field{display:grid;gap:6px}.settings-modal .field input{width:100%}
      /* AI작성: 텍스트 버튼 높이를 입력창과 맞추고 장면 항목을 다른 설정 행과 정렬한다. */
      .settings-page :where(button:not(.settings-image-select):not(.settings-image-remove)){height:38px}
      /* AI작성: 설정 카드 오른쪽에 가로 글자의 책갈피 탭을 고정한다. */
      .settings-tab-shell{position:relative}.settings-bookmarks{position:absolute;top:22px;left:100%;z-index:1;width:115px;display:grid;gap:6px}.settings-page .settings-bookmarks button{width:100%;height:42px;text-align:left;border-radius:0 10px 10px 0;background:#e3f9eb;border-color:var(--studio-border);color:var(--studio-green);font-size:13px}.settings-page .settings-bookmarks button[aria-selected="true"]{background:var(--studio-mint);border-color:var(--studio-mint);color:var(--studio-ink)}.settings-bookmarks button:focus-visible{outline:2px solid #087744;outline-offset:2px}.settings-tab-card{min-width:0}.settings-tab-card [hidden]{display:none}
      /* AI작성: 장면 하나만 편집하고 오른쪽 배너에 현재 선택을 미리 표시한다. */
      .studio-workspace{display:grid;gap:24px}.studio-editor{display:grid;gap:22px;min-width:0}.studio-section{display:grid;gap:10px;min-width:0}.studio-section-heading{display:flex;align-items:center;justify-content:space-between;gap:8px}.studio-section-heading h3{margin:0;font-size:14px;font-weight:700}.studio-section-heading small,.studio-section>small,.studio-field small{color:#718379;font-size:12px}.studio-field{display:grid;gap:6px;min-width:0;font-size:14px;font-weight:700}.studio-field input{width:100%;min-width:0}.studio-field small{font-weight:400}.studio-field-count{text-align:right}.studio-scene-content{display:grid;gap:10px}.studio-scene-content[hidden]{display:none}.settings-page .studio-scene-toggle{display:flex;align-items:center;gap:6px;height:auto;padding:0;border:0;background:none;color:inherit;font:inherit}.studio-scene-toggle svg{transition:transform .2s}.studio-scene-toggle[aria-expanded="false"] svg{transform:rotate(-90deg)}.studio-scene-layout{display:grid;grid-template-columns:180px minmax(0,1fr);gap:16px;padding:14px;border:1px solid #dfe8e2;border-radius:10px;background:#f8faf9}.studio-scene-list,.studio-scene-edit{display:grid;align-content:start;gap:6px;min-width:0}.studio-scene-list{padding-right:4px;border-right:1px solid #e2e9e4}.studio-scene-heading{display:flex;align-items:center;justify-content:space-between;gap:6px;height:31px;padding-bottom:4px;border-bottom:1px solid #e2e9e4}.studio-scene-heading h4{margin:0;font-size:14px;font-weight:700;line-height:1.2}.studio-scene-scroll{display:grid;align-content:start;gap:6px;height:144px;padding-right:4px;overflow-y:auto;overscroll-behavior:contain;scrollbar-gutter:stable;scrollbar-width:thin;scrollbar-color:#a7d8b9 transparent}.studio-scene-scroll::-webkit-scrollbar{width:6px}.studio-scene-scroll::-webkit-scrollbar-track{background:transparent}.studio-scene-scroll::-webkit-scrollbar-thumb{border:1px solid transparent;border-radius:999px;background:#a7d8b9;background-clip:padding-box}.studio-scene-scroll::-webkit-scrollbar-thumb:hover{background-color:#79bf92}.studio-scene-item{display:flex;align-items:center;min-width:0;border:1px solid transparent;border-bottom-color:#e2e9e4;border-radius:8px;background:transparent;cursor:grab}.studio-scene-item.is-active{background:#d9f5e3;border-color:#80dba3}.studio-scene-item.is-dragging{opacity:.45;cursor:grabbing}.studio-scene-item.is-drop-target{outline:2px solid var(--studio-green);outline-offset:2px}.studio-scene-grip{position:absolute;left:1px;flex:none;color:#718379;opacity:0}.studio-scene-item{position:relative}.studio-scene-item:hover .studio-scene-grip,.studio-scene-item:focus-within .studio-scene-grip,.studio-scene-item.is-dragging .studio-scene-grip{opacity:1}.settings-page .studio-scene-select{display:flex;align-items:center;gap:8px;flex:1;min-width:0;height:42px;padding:4px 4px;border:0;background:transparent;text-align:left;font-size:12px;white-space:nowrap}.settings-page .studio-scene-remove{display:grid;place-items:center;flex:none;width:24px;height:30px;padding:0;border:0;background:transparent;color:#718379}.settings-page .studio-scene-list .studio-add-scene{display:grid;place-items:center;flex:none;width:26px;height:26px;padding:0;border:0;background:transparent;color:var(--studio-green)}.studio-scene-thumbnail{display:grid;place-items:center;width:32px;height:32px;flex:none;overflow:hidden;border-radius:6px;background:#eee8fa;color:#6c538e}.studio-scene-thumbnail img{width:100%;height:100%;object-fit:cover}.studio-scene-fields{display:grid;grid-template-columns:auto minmax(0,1fr);gap:24px;align-items:start}.studio-scene-text-fields{display:grid;gap:12px;min-width:0}.studio-scene-name{overflow:hidden;text-overflow:ellipsis}.studio-scene-fields .settings-image-column,.studio-section>.settings-image-column{display:flex;align-items:center;flex-wrap:wrap;gap:10px}.studio-scene-fields .settings-image{width:140px;height:140px}.studio-scene-fields .settings-image-select img{object-fit:contain}.studio-section .settings-background-image{width:126px;height:68px}.studio-preview{min-width:0;display:grid;gap:10px}.studio-preview .dashboard-banner-heading h2{margin:0;font-size:21px}
      /* AI작성: 배너 원본을 카드 너비에 맞춰 축소하고 실제 높이만 차지한다. */
      .studio-preview-frame{position:relative;min-width:0;overflow:hidden}.studio-preview-content{position:absolute;top:0;left:0;width:var(--content-width);transform-origin:top left}
      /* AI작성: 배경 편집과 전체 저장 버튼의 아래쪽을 한 줄에 맞춘다. */
      .studio-background-row{display:flex;align-items:flex-end;justify-content:space-between;flex-wrap:wrap;gap:12px}.studio-background-row>.settings-image-column{display:flex;align-items:center;flex-wrap:wrap;gap:10px}.studio-background-row .settings-actions{margin:0 0 0 auto}
      /* AI작성: 좁은 화면에서는 책갈피를 유지하고 장면 편집을 세로로 표시한다. */
      @media(max-width:700px){.settings-page{width:100%}.settings-tab-shell{padding-right:96px}.settings-bookmarks{left:auto;right:0;width:97px}.settings-page .settings-bookmarks button{padding:0 5px;font-size:11px;white-space:normal;line-height:1.2}.studio-scene-layout{grid-template-columns:minmax(125px,35%) minmax(0,1fr);gap:10px;padding:10px}.studio-scene-fields{grid-template-columns:1fr}.settings-tab-card{padding:18px}}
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
    {!loading && account && profile && <ProfileEditor profile={profile} account={account} onPassword={() => setModal(true)} onWithdrawal={() => setWithdrawalOpen(true)} onSaved={(saved, showModal) => { setProfile(saved); if (showModal) setSavedModal(true); }} />}
    {/* AI작성: 설정 화면을 다시 불러오지 않고 탈퇴 모달을 표시한다. */}
    {withdrawalOpen && <WithdrawalModal onClose={() => setWithdrawalOpen(false)} />}
    {modal && <PasswordModal onClose={() => setModal(false)} />}
    {savedModal && <SavedModal onClose={() => setSavedModal(false)} />}
  </div></main></div>;
}
