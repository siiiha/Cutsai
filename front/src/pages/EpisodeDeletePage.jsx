import Episodes from "./EpisodesPage.jsx";
import ConfirmModal from "../components/ConfirmModal.jsx";

// AI작성: 삭제 전 대상 회차를 확인하고 사용자 확인 시에만 삭제한다.
export default function EpisodeDelete({ episode, onDelete, onClose, saving }) {
  if (!onDelete) return <Episodes initialMode="delete" />;
  return <ConfirmModal title="회차 삭제 확인" confirmLabel="삭제" onConfirm={onDelete} onClose={onClose} busy={saving} danger><p><b>{episode.episodeLabel}</b>의 일정 정보를 삭제합니다.</p></ConfirmModal>;
}
