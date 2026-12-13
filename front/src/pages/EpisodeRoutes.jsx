import Episodes from "./EpisodesPage.jsx";

// AI작성: 독립 등록 경로에서 회차 화면과 등록 모달을 연다.
export function EpisodeCreateRoute() {
  return <Episodes initialMode="create" />;
}

// AI작성: 독립 삭제 경로에서 회차 화면과 삭제 흐름을 연다.
export function EpisodeDeleteRoute() {
  return <Episodes initialMode="delete" />;
}
