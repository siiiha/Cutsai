import Episodes from "./EpisodesPage.jsx";

// AI작성: 삭제 전 대상 회차를 확인하고 사용자 확인 시에만 삭제한다.
export default function EpisodeDelete({ episode, onDelete, onClose, saving }) {
  if (!onDelete) return <Episodes initialMode="delete" />;
  return <div className="modalshade"><div className="card modal" role="dialog" aria-modal="true" aria-labelledby="delete-title"><h2 id="delete-title">회차 삭제 확인</h2><p><b>{episode.episodeLabel}</b>의 일정 정보를 삭제합니다.</p><div className="actions"><button onClick={onClose} disabled={saving}>취소</button><button className="danger" onClick={onDelete} disabled={saving}>삭제</button></div></div></div>;
}
