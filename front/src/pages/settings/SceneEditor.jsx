import { useEffect, useRef, useState } from "react";
import { getStudioScenes, saveStudioScenes } from "../../api/studioProfileApi.js";
import ImagePicker from "./SettingsImagePicker.jsx";

// AI작성: 장면과 대사 제한을 입력 검증 및 안내에서 함께 사용한다.
const SCENE_MAX_COUNT = 10;
const SCENE_DIALOGUE_MAX_LENGTH = 100;
// AI작성: 장면 이미지 합계 제한을 저장 검증과 안내에 함께 사용한다.
const SCENE_UPLOAD_MAX_MB = 10;
const SCENE_UPLOAD_MAX_BYTES = SCENE_UPLOAD_MAX_MB * 1024 * 1024;

// AI작성: 장면 저장소는 프로필과 별도이므로 독립된 저장·취소 상태를 사용한다.
export default function SceneEditor() {
  const [drafts, setDrafts] = useState([]);
  const [saved, setSaved] = useState([]);
  // AI작성: 조회 성공 전에는 빈 목록으로 기존 장면을 덮어쓰지 못하게 한다.
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reload, setReload] = useState(0);
  const [imageRevision, setImageRevision] = useState(0);
  const alive = useRef(false);
  const nextKey = useRef(0);
  const dirty = drafts.length !== saved.length || drafts.some((scene, index) =>
    scene.key !== saved[index]?.key || scene.imageId !== saved[index]?.imageId
    || scene.dialogue !== saved[index]?.dialogue || Boolean(scene.file));
  const invalidImage = drafts.some(scene => scene.error);

  // AI작성: 저장 응답의 새 장면 번호로 편집 기준을 교체한다.
  function accept(scenes) {
    const next = scenes.map(scene => ({ ...scene, key: `saved-${scene.sceneId}`, dialogue: scene.dialogue || "", file: null, error: "" }));
    setLoaded(true); setSaved(next); setDrafts(next); setImageRevision(value => value + 1);
  }

  // AI작성: 조회 실패 시 저장을 막고 재시도하며 화면 이탈 시 요청을 취소한다.
  useEffect(() => {
    alive.current = true;
    const controller = new AbortController();
    setLoading(true); setLoaded(false); setError("");
    getStudioScenes(controller.signal).then(scenes => {
      if (!controller.signal.aborted) accept(scenes);
    }).catch(requestError => {
      if (!controller.signal.aborted) setError(requestError.response?.data?.error?.message || "장면을 불러오지 못했습니다.");
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => { alive.current = false; controller.abort(); };
  }, [reload]);

  // AI작성: 안정적인 편집 키로 비동기 이미지 검증 결과를 해당 장면에만 반영한다.
  function update(key, patch) {
    setNotice("");
    setDrafts(current => current.map(scene => scene.key === key ? { ...scene, ...patch } : scene));
  }

  // AI작성: 아직 저장하지 않은 장면도 최대 열 개까지만 추가한다.
  function add() {
    setNotice("");
    setDrafts(current => current.length >= SCENE_MAX_COUNT ? current : [...current,
      { key: `new-${nextKey.current++}`, imageId: null, dialogue: "", file: null, error: "" }]);
  }

  // AI작성: 이동 버튼으로 요청 배열의 순서를 바꾼다.
  function move(index, direction) {
    setNotice("");
    setDrafts(current => {
      const next = [...current];
      const target = index + direction;
      if (target < 0 || target >= next.length) return current;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  // AI작성: 취소 시 원본 목록과 이미지 검증 상태를 복원한다.
  function cancel() {
    setDrafts(saved); setError(""); setNotice(""); setImageRevision(value => value + 1);
  }

  // AI작성: 입력을 검사하고 전체 교체 응답으로 장면 번호와 미리보기를 갱신한다.
  async function save(event) {
    event.preventDefault();
    if (busy || loading || !loaded || !dirty || invalidImage) return;
    if (drafts.length > SCENE_MAX_COUNT || drafts.some(scene => scene.dialogue.length > SCENE_DIALOGUE_MAX_LENGTH
      || (!scene.imageId && !scene.file && !scene.dialogue.trim()))) {
      setError(`장면은 최대 ${SCENE_MAX_COUNT}개이며, 각 장면에 이미지 또는 ${SCENE_DIALOGUE_MAX_LENGTH}자 이하 대사가 필요합니다.`);
      return;
    }
    // AI작성: 서버의 요청 전체 제한을 넘기기 전에 파일을 나누어 저장하도록 안내한다.
    if (drafts.reduce((sum, scene) => sum + (scene.file?.size || 0), 0) > SCENE_UPLOAD_MAX_BYTES) {
      setError(`한 번에 업로드하는 이미지 합계는 ${SCENE_UPLOAD_MAX_MB}MB 이하로 선택해 주세요. 일부 장면을 먼저 저장한 뒤 나머지를 추가할 수 있습니다.`);
      return;
    }
    setBusy(true); setError(""); setNotice("");
    try {
      const result = await saveStudioScenes(drafts);
      if (alive.current) { accept(result); setNotice("장면을 저장했습니다."); }
    } catch (requestError) {
      if (alive.current) setError(requestError.response?.data?.error?.message || "장면을 저장하지 못했습니다. 입력을 유지했으니 다시 시도해 주세요.");
    } finally { if (alive.current) setBusy(false); }
  }

  return <form className="settings-scene-editor" onSubmit={save}>
    {/* AI작성: 캐릭터 카드 안에서 장면을 별도로 저장한다. */}
    <h3>캐릭터 장면</h3>
    <p>이미지 또는 대사로 최대 {SCENE_MAX_COUNT}개의 장면을 만들 수 있어요. 장면 변경은 아래 ‘장면 저장’을 눌러 적용해 주세요.</p>
    {loading ? <p role="status">장면을 불러오는 중입니다.</p> : <>
      {error && <p className="settings-error" role="alert">{error}</p>}
      {!loaded && error && <button type="button" disabled={busy} onClick={() => setReload(value => value + 1)}>다시 불러오기</button>}
      <fieldset className="settings-fieldset" disabled={busy || !loaded}>
        {!drafts.length && <p>등록된 장면이 없습니다. 장면 추가로 시작해 주세요.</p>}
        {drafts.map((scene, index) => <section key={scene.key} className="settings-scene-row">
          <div className="row"><strong>장면 {index + 1}</strong>
            <button type="button" disabled={index === 0} aria-label={`장면 ${index + 1} 위로 이동`} onClick={() => move(index, -1)}>위로</button>
            <button type="button" disabled={index === drafts.length - 1} aria-label={`장면 ${index + 1} 아래로 이동`} onClick={() => move(index, 1)}>아래로</button>
            <button type="button" onClick={() => { setDrafts(current => current.filter(item => item.key !== scene.key)); setNotice(""); }}>장면 삭제</button>
          </div>
          <div className="settings-layout">
            <ImagePicker key={`${scene.key}-${imageRevision}`} kind={`SCENE:${scene.imageId || "new"}`} exists={Boolean(scene.imageId)}
              label={`장면 ${index + 1} 이미지`} selection={scene.file} error={scene.error}
              onError={value => update(scene.key, { error: value })}
              onChange={file => update(scene.key, file === false ? { imageId: null, file: null } : { file })} />
            <div className="settings-fields"><label><span>장면 대사</span><input value={scene.dialogue} maxLength={SCENE_DIALOGUE_MAX_LENGTH}
              onChange={event => update(scene.key, { dialogue: event.target.value })} /></label>
              <small>{scene.dialogue.length}/{SCENE_DIALOGUE_MAX_LENGTH}자</small></div>
          </div>
        </section>)}
        <button type="button" disabled={drafts.length >= SCENE_MAX_COUNT} onClick={add}>장면 추가 ({drafts.length}/{SCENE_MAX_COUNT})</button>
        <div className="row settings-actions"><button type="button" onClick={cancel} disabled={!dirty && !invalidImage}>장면 취소</button>
          <button type="submit" className="primary" disabled={!dirty || invalidImage}>{busy ? "장면 저장 중" : "장면 저장"}</button></div>
      </fieldset>
    </>}
    {notice && <p role="status">{notice}</p>}
  </form>;
}

