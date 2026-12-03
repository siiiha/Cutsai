import client from "./client.js";

// AI작성: 회원의 회차 목록을 조회한다.
export function getEpisodes() { return client.get("/episodes"); }

// AI작성: 새 회차를 등록한다.
export function createEpisode(values) { return client.post("/episodes", values); }

// AI작성: 회차명과 작업 단계, 마감일을 수정한다.
export function updateEpisode(episodeId, values) { return client.patch(`/episodes/${episodeId}`, values); }

// AI작성: 회차의 완료 상태를 변경한다.
export function updateEpisodeCompletion(episodeId, isCompleted) { return client.patch(`/episodes/${episodeId}/completion`, { isCompleted }); }

// AI작성: 지정한 회차를 삭제한다.
export function deleteEpisode(episodeId) { return client.delete(`/episodes/${episodeId}`); }
