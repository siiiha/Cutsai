import client from "./client.js";

// AI작성: 검색 조건으로 공개 효과음 목록을 조회한다.
export function getSoundEffects(params, signal) { return client.get("/sound-effects", { params, signal }); }
// AI작성: 공개 화면에서 사용할 효과음 분류를 조회한다.
export function getSoundCategories(signal) { return client.get("/sound-effects/categories", { signal }); }
// AI작성: 관리자가 사용할 효과음 분류를 조회한다.
export function getAdminSoundCategories(signal) { return client.get("/admin/sound-effects/categories", { signal }); }
// AI작성: 관리자가 사용할 효과음 목록을 조회한다.
export function getAdminSoundEffects(signal) { return client.get("/admin/sound-effects", { signal }); }
// AI작성: 효과음 소재를 등록한다.
export function createSoundEffect(form) { return client.post("/admin/sound-effects", form); }
// AI작성: 효과음 소재를 삭제한다.
export function deleteSoundEffect(id) { return client.delete(`/admin/sound-effects/${id}`); }
// AI작성: 효과음 소재 정보를 수정한다.
export function updateSoundEffect(id, values) { return client.patch(`/admin/sound-effects/${id}`, values); }
