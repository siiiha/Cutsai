import client from "./client.js";

// AI작성: 회원의 회차 목록을 조회한다.
export function getEpisodes(params) { return client.get("/episodes", { params }); }

// AI작성: 선택 범위에 속한 회차의 단계 필터 옵션을 조회한다.
export function getEpisodeStageOptions() { return client.get("/episodes/stage-options"); }

// AI작성: 새 회차를 등록한다.
export function createEpisode(values) { return client.post("/episodes", values); }

// AI작성: 회차명과 작업 단계, 마감일을 수정한다.
export function updateEpisode(episodeId, values) { return client.patch(`/episodes/${episodeId}`, values); }

// AI작성: 회차의 완료 상태를 변경한다.
export function updateEpisodeCompletion(episodeId, isCompleted) { return client.patch(`/episodes/${episodeId}/completion`, { isCompleted }); }

// AI작성: 지정한 회차를 삭제한다.
export function deleteEpisode(episodeId) { return client.delete(`/episodes/${episodeId}`); }

// AI작성: 현재 회원이 참여한 작업방을 조회한다.
export function getTeamWorkspaces() { return client.get("/team-workspaces"); }

// AI작성: 로그인 회원의 기본 작업방 설정을 조회한다.
export function getDefaultWorkspace() { return client.get("/members/me/default-workspace"); }

// AI작성: 로그인 회원의 기본 작업방을 지정하거나 null로 해제한다.
export function updateDefaultWorkspace(workspaceId) { return client.put("/members/me/default-workspace", { workspaceId }); }

// AI작성: 이름으로 작업방을 생성한다.
export function createTeamWorkspace(name, stages) { return client.post("/team-workspaces", { name, stages }); }

// AI작성: 방 생성 기본값과 기존 방의 단계 목록 및 버전을 조회하고 저장한다.
export function getDefaultWorkspaceStages() { return client.get("/team-workspaces/default-stages"); }
export function getWorkspaceStages(id) { return client.get(`/team-workspaces/${id}/stages`); }
export function updateWorkspaceStages(id, values) { return client.patch(`/team-workspaces/${id}/stages`, values); }

// AI작성: 선택한 작업방의 회차 API를 기존 회차 화면과 같은 계약으로 제공한다.
export function teamEpisodeApi(workspaceId) {
  const base = `/team-workspaces/${workspaceId}/episodes`;
  return {
    getEpisodes: params => client.get(base, { params }),
    getStageOptions: () => client.get(`${base}/stage-options`),
    createEpisode: values => client.post(base, values),
    updateEpisode: (id, values) => client.patch(`${base}/${id}`, values),
    updateEpisodeCompletion: (id, isCompleted) => client.patch(`${base}/${id}/completion`, { isCompleted }),
    deleteEpisode: id => client.delete(`${base}/${id}`),
  };
}

// AI작성: 초대 화면과 작업방 관리에 기존 API를 연결한다.
export function previewTeamInvitation(token) { return client.get(`/team-invitations/${encodeURIComponent(token)}`); }
export function joinTeamWorkspace(token) { return client.post(`/team-invitations/${encodeURIComponent(token)}/members`); }
export function getTeamInvitation(id) { return client.get(`/team-workspaces/${id}/invitation`); }
export function rotateTeamInvitation(id) { return client.post(`/team-workspaces/${id}/invitation`); }
export function getTeamMembers(id) { return client.get(`/team-workspaces/${id}/members`); }
export function removeTeamMember(id, memberId) { return client.delete(`/team-workspaces/${id}/members/${memberId}`); }

// AI작성: 방 생성자가 선택한 작업방을 삭제한다.
export function deleteTeamWorkspace(id) { return client.delete(`/team-workspaces/${id}`); }
