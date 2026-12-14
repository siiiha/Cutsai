import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import { ChevronDown, GripVertical, Plus, X } from "lucide-react";
import { getStudioScenes, saveStudioScenes } from "../../api/studioProfileApi.js";
import defaultBackground from "../dashboard/dashboard-background.webp";
import defaultCharacter from "../dashboard/dashboard-default-character.webp";
import DashboardBanner from "../dashboard/DashboardBanner.jsx";
import DashboardStyles from "../dashboard/DashboardStyles.jsx";
import { DEFAULT_CHARACTER_NAME, getSceneDialogue } from "../dashboard/dashboardModel.js";
import { useDashboardData } from "../dashboard/useDashboardData.js";
import { useAuthStore } from "../../stores/useAuthStore.js";
import ImagePicker from "./SettingsImagePicker.jsx";
import { useStudioImage, useStudioSceneImages } from "./studioProfileImages.js";

// AI작성: 장면 입력과 업로드의 기존 제한을 화면과 저장 검증에 적용한다.
const SCENE_MAX_COUNT = 10;
const SCENE_DIALOGUE_MAX_LENGTH = 100;
const SCENE_NAME_MAX_LENGTH = 30;
const SCENE_UPLOAD_MAX_MB = 10;
const SCENE_UPLOAD_MAX_BYTES = SCENE_UPLOAD_MAX_MB * 1024 * 1024;

// AI작성: 저장된 장면이 없을 때만 화면에서 사용하는 빈 기본 장면을 만든다.
function emptyDefaultScene() {
  return { key: "default-placeholder", imageId: null, sceneName: "", dialogue: "", file: null, error: "", isPlaceholder: true };
}

// AI작성: 이미지와 대사가 없는 기본 장면은 저장 대상이 아니다.
function isUnfilledDefaultScene(scene) {
  return scene.isPlaceholder && !scene.imageId && !scene.file && !scene.dialogue.trim();
}

// AI작성: 실제 배너의 가로·세로 비율을 유지하며 설정 카드 너비에 맞춘다.
function ScaledDashboardPreview({ children }) {
  const frame = useRef(null);
  const content = useRef(null);
  const [size, setSize] = useState({ scale: 1, height: 0 });

  // AI작성: 카드 너비와 배너 내용이 바뀌어도 축소 비율과 높이를 함께 갱신한다.
  useLayoutEffect(() => {
    const resize = () => {
      const width = content.current?.offsetWidth;
      if (!width) return;
      const scale = Math.min(1, frame.current.clientWidth / width);
      const height = content.current.offsetHeight * scale;
      setSize(current => current.scale === scale && current.height === height ? current : { scale, height });
    };
    const observer = new ResizeObserver(resize);
    observer.observe(frame.current);
    observer.observe(content.current);
    resize();
    return () => observer.disconnect();
  }, []);

  return <div className="studio-preview-frame" ref={frame} style={{ height: size.height }}>
    <div ref={content} className="studio-preview-content dashboard-top" style={{ transform: `scale(${size.scale})` }}>{children}</div>
  </div>;
}

// AI작성: 저장된 이미지와 선택한 파일을 기존 이미지 훅으로 목록에 표시한다.
function SceneListItem({ scene, index, active, activePreview, storedImage, disabled, canRemove, canReorder, dragging, dropTarget, onSelect, onRemove, onDragStart, onDragOver, onDrop, onDragEnd, onKeyDown }) {
  const preview = useStudioImage(`SCENE:${scene.imageId || "new"}`, false, active ? null : scene.file);
  const image = active ? activePreview : scene.file ? preview : storedImage;
  return <div className={`studio-scene-item${active ? " is-active" : ""}${dragging ? " is-dragging" : ""}${dropTarget ? " is-drop-target" : ""}`} draggable={canReorder}
    onDragStart={onDragStart} onDragOver={onDragOver} onDrop={onDrop} onDragEnd={onDragEnd}>
    <GripVertical className="studio-scene-grip" size={15} aria-hidden="true" />
    <button type="button" className="studio-scene-select" aria-pressed={active} aria-label={`장면 ${index + 1} 선택. Alt와 위 또는 아래 방향키로 순서 변경`} disabled={disabled} onClick={onSelect} onKeyDown={onKeyDown}>
      <span className="studio-scene-thumbnail">{image?.url ? <img src={image.url} alt="" draggable="false" /> : <span aria-hidden="true">+</span>}</span>
      <span className="studio-scene-name">{scene.sceneName?.trim() || `장면 ${index + 1}`}</span>
    </button>
    <button type="button" className="studio-scene-remove" aria-label={`장면 ${index + 1} 삭제`} disabled={disabled || !canRemove} onClick={onRemove}><X size={15} aria-hidden="true" /></button>
  </div>;
}

// AI작성: 장면 편집과 미리보기를 연결하고 전체 저장·취소 상태를 제공한다.
const SceneEditor = forwardRef(function SceneEditor({ onDirtyChange, disabled, character, onCharacterChange, hasBackground, backgroundFile, onBackgroundChange, backgroundError, onBackgroundError, actions }, ref) {
  const [drafts, setDrafts] = useState([]);
  const [saved, setSaved] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const [imageRevision, setImageRevision] = useState(0);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [draggedKey, setDraggedKey] = useState(null);
  const [dropKey, setDropKey] = useState(null);
  const [scenesOpen, setScenesOpen] = useState(true);
  const [scenePreview, setScenePreview] = useState(null);
  const [backgroundPreview, setBackgroundPreview] = useState(null);
  const dashboard = useDashboardData();
  const accessToken = useAuthStore(state => state.accessToken);
  const sceneImages = useStudioSceneImages(drafts.map(scene => scene.imageId), accessToken);
  const alive = useRef(false);
  const nextKey = useRef(0);
  const sceneList = useRef(null);
  const selected = drafts[selectedIndex];
  // AI작성: 빈 기본 장면은 화면에서만 유지하고 실제 저장 목록에서 제외한다.
  const persistableDrafts = drafts.filter(scene => !isUnfilledDefaultScene(scene));
  const showNameNotice = selected && isUnfilledDefaultScene(selected) && Boolean(selected.sceneName.trim());
  const dirty = persistableDrafts.length !== saved.length || persistableDrafts.some((scene, index) =>
    scene.key !== saved[index]?.key || scene.imageId !== saved[index]?.imageId
    || scene.dialogue !== saved[index]?.dialogue || scene.sceneName !== saved[index]?.sceneName || Boolean(scene.file));
  const invalidImage = drafts.some(scene => scene.error);

  // AI작성: 하단 저장 버튼에 장면 변경과 이미지 검증 상태를 전달한다.
  useEffect(() => { onDirtyChange({ dirty, invalid: Boolean(invalidImage) }); }, [dirty, invalidImage, onDirtyChange]);

  // AI작성: 장면을 추가하거나 선택을 옮기면 목록 안에서 선택한 항목이 보이도록 한다.
  useEffect(() => {
    const list = sceneList.current;
    const active = list?.querySelector('[aria-pressed="true"]');
    if (!list || !active) return;
    const bounds = list.getBoundingClientRect();
    const item = active.getBoundingClientRect();
    if (item.bottom > bounds.bottom) list.scrollTop += item.bottom - bounds.bottom;
    else if (item.top < bounds.top) list.scrollTop -= bounds.top - item.top;
  }, [selectedIndex, drafts.length]);

  // AI작성: 조회·저장 응답을 새 편집 기준으로 반영한다.
  function accept(scenes) {
    const next = scenes.map(scene => ({ ...scene, key: `saved-${scene.sceneId}`, sceneName: scene.sceneName || "", dialogue: scene.dialogue || "", file: null, error: "" }));
    setLoaded(true); setSaved(next); setDrafts(next.length ? next : [emptyDefaultScene()]); setImageRevision(value => value + 1);
    setSelectedIndex(index => Math.min(index, Math.max(0, next.length - 1)));
  }

  // AI작성: 조회에 실패하면 기존 장면이 빈 목록으로 덮어써지지 않도록 저장을 막는다.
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

  // AI작성: 안정적인 장면 키로 이미지 검증과 입력값을 반영한다.
  function update(key, patch) {
    setError("");
    setDrafts(current => current.map(scene => scene.key === key ? { ...scene, ...patch } : scene));
  }

  // AI작성: 새 장면을 추가한 즉시 선택한다.
  function add() {
    if (drafts.length >= SCENE_MAX_COUNT) return;
    setError("");
    setSelectedIndex(drafts.length);
    setDrafts(current => [...current, { key: `new-${nextKey.current++}`, imageId: null, sceneName: "", dialogue: "", file: null, error: "" }]);
  }

  // AI작성: 이동 후에도 같은 장면을 선택한 상태로 유지한다.
  function move(from, target) {
    if (from < 0 || target < 0 || from >= drafts.length || target >= drafts.length || from === target) return;
    const next = [...drafts];
    const selectedKey = selected?.key;
    next.splice(target, 0, next.splice(from, 1)[0]);
    setDrafts(next); setSelectedIndex(next.findIndex(scene => scene.key === selectedKey)); setError("");
  }

  // AI작성: 삭제한 위치에 따라 기존 선택을 유지하거나 인접 장면을 선택한다.
  function remove(index) {
    setDrafts(current => {
      const remaining = current.filter((_, currentIndex) => currentIndex !== index);
      return remaining.length ? remaining : [emptyDefaultScene()];
    });
    setSelectedIndex(current => index < current ? current - 1 : index === current ? Math.max(0, Math.min(current, drafts.length - 2)) : current);
    setError("");
  }

  // AI작성: 드래그 표시를 취소와 완료 모두에서 초기화한다.
  function endDrag() { setDraggedKey(null); setDropKey(null); }

  // AI작성: 전체 취소 시 장면을 마지막 저장 상태로 되돌린다.
  function cancel() {
    setDrafts(saved.length ? saved : [emptyDefaultScene()]); setError(""); setImageRevision(value => value + 1);
    setSelectedIndex(index => Math.min(index, Math.max(0, saved.length - 1)));
  }

  // AI작성: 프로필 저장보다 먼저 장면의 빈 항목과 전체 업로드 크기를 검사한다.
  function validate() {
    if (!loaded || invalidImage || persistableDrafts.some(scene => !scene.imageId && !scene.file && !scene.dialogue.trim())) setScenesOpen(true);
    if (dirty && (!loaded || loading || busy || invalidImage)) return "장면을 저장할 수 없습니다. 장면을 다시 확인해 주세요.";
    if (drafts.length > SCENE_MAX_COUNT || persistableDrafts.some(scene => scene.dialogue.length > SCENE_DIALOGUE_MAX_LENGTH
      || (!scene.imageId && !scene.file && !scene.dialogue.trim()))) return `장면은 최대 ${SCENE_MAX_COUNT}개이며, 각 장면에 이미지 또는 ${SCENE_DIALOGUE_MAX_LENGTH}자 이하 대사가 필요합니다.`;
    if (drafts.reduce((sum, scene) => sum + (scene.file?.size || 0), 0) > SCENE_UPLOAD_MAX_BYTES) return `한 번에 업로드하는 이미지 합계는 ${SCENE_UPLOAD_MAX_MB}MB 이하여야 합니다. 일부 장면을 먼저 저장한 뒤 나머지를 추가해 주세요.`;
    return "";
  }

  // AI작성: 하단 저장에서 변경된 장면만 서버에 저장하고 실패를 상위 화면에 전달한다.
  async function save() {
    if (!dirty) return;
    const validationError = validate();
    if (validationError) throw new Error(validationError);
    setBusy(true); setError("");
    try {
      const result = await saveStudioScenes(persistableDrafts);
      if (alive.current) accept(result);
    } catch (requestError) {
      throw new Error(requestError.response?.data?.error?.message || "장면을 저장하지 못했습니다. 입력을 유지했으니 다시 시도해 주세요.");
    } finally { if (alive.current) setBusy(false); }
  }

  // AI작성: 설정 화면의 전체 저장과 취소가 장면 상태를 사용한다.
  useImperativeHandle(ref, () => ({ save, cancel, validate }), [drafts, saved, busy, loading, loaded, dirty, invalidImage]);

  return <div className="studio-workspace">
    {/* AI작성: 대시보드의 실제 배너에 저장 전 편집값을 전달한다. */}
    <aside className="studio-preview" aria-label="작업실 미리보기">
      <DashboardStyles />
      {dashboard.loading && <p role="status">작업 현황을 불러오는 중입니다.</p>}
      {dashboard.error && <p role="alert">{dashboard.error} <button type="button" onClick={dashboard.load}>다시 시도</button></p>}
      {!dashboard.loading && !dashboard.error && dashboard.view && <ScaledDashboardPreview><DashboardBanner preview view={dashboard.view} active={dashboard.active} backgroundUrl={backgroundPreview?.url || defaultBackground} characterUrl={scenePreview?.url || defaultCharacter} isDefaultCharacter={!scenePreview?.url} showCharacter characterName={character.trim() || DEFAULT_CHARACTER_NAME} characterDialogue={getSceneDialogue(selected)} dialogueReserve={drafts.map(getSceneDialogue)} /></ScaledDashboardPreview>}
    </aside>
    <div className="studio-editor">
      {/* AI작성: 기존 캐릭터 이름 입력을 장면 편집 영역에 유지한다. */}
      <label className="studio-field"><span>캐릭터 이름</span><input form="settings-profile-form" disabled={disabled} value={character} maxLength={30} onChange={event => onCharacterChange(event.target.value)} /></label>
      <section className="studio-section" aria-labelledby="studio-scenes-title">
        {/* AI작성: 장면 편집을 접어도 입력과 이미지 미리보기 상태는 유지한다. */}
        <div className="studio-section-heading"><h3 id="studio-scenes-title"><button type="button" className="studio-scene-toggle" aria-expanded={scenesOpen} aria-controls="studio-scenes-content" onClick={() => setScenesOpen(open => !open)}>캐릭터 장면 <ChevronDown size={17} aria-hidden="true" /></button></h3></div>
        <div id="studio-scenes-content" className="studio-scene-content" hidden={!scenesOpen}>
        {loading && <p role="status">장면을 불러오는 중입니다.</p>}
        {!loading && error && <p className="settings-error" role="alert">{error}</p>}
        {!loading && !loaded && error && <button type="button" disabled={busy || disabled} onClick={() => setReload(value => value + 1)}>다시 불러오기</button>}
        {loaded && <div className="studio-scene-layout">
          {/* AI작성: 장면 목록과 선택한 장면의 편집 폼을 나란히 배치한다. */}
          <div className="studio-scene-list" aria-label="캐릭터 장면 목록">
            <div className="studio-scene-heading"><h4>장면 목록</h4>
              {/* AI작성: 최대 개수에 도달하면 추가 아이콘을 숨기고 삭제 후 다시 표시한다. */}
              {drafts.length < SCENE_MAX_COUNT && <button type="button" className="studio-add-scene" aria-label="장면 추가" title="장면 추가" disabled={busy || disabled || Boolean(selected?.error)} onClick={add}><Plus size={14} aria-hidden="true" /></button>}
            </div>
            <div ref={sceneList} className="studio-scene-scroll">
            {drafts.map((scene, index) => <SceneListItem key={scene.key} scene={scene} index={index} active={index === selectedIndex} activePreview={scenePreview} storedImage={sceneImages.images.get(String(scene.imageId)) || null} disabled={busy || disabled} canRemove={!(drafts.length === 1 && isUnfilledDefaultScene(scene) && !scene.sceneName.trim() && !scene.error)} canReorder={!busy && !disabled && !selected?.error} dragging={draggedKey === scene.key} dropTarget={dropKey === scene.key && draggedKey !== scene.key}
              onSelect={() => { if (!selected?.error) setSelectedIndex(index); }} onRemove={() => remove(index)}
              onDragStart={event => { event.dataTransfer.effectAllowed = "move"; event.dataTransfer.setData("text/plain", scene.key); setDraggedKey(scene.key); }}
              onDragOver={event => { if (draggedKey) { event.preventDefault(); event.dataTransfer.dropEffect = "move"; setDropKey(scene.key); } }}
              onDrop={event => { event.preventDefault(); move(drafts.findIndex(item => item.key === draggedKey), index); endDrag(); }} onDragEnd={endDrag}
              onKeyDown={event => { if (event.altKey && !selected?.error && (event.key === "ArrowUp" || event.key === "ArrowDown")) { event.preventDefault(); move(index, index + (event.key === "ArrowUp" ? -1 : 1)); } }} />)}
            </div>
          </div>
          <div className="studio-scene-edit"><div className="studio-scene-heading"><h4>장면 편집</h4></div>
          {selected && <div className="studio-scene-fields">
            <ImagePicker key={`${selected.key}-${imageRevision}`} kind={`SCENE:${selected.imageId || "new"}`} exists={Boolean(selected.imageId)} storedImage={sceneImages.images.get(String(selected.imageId)) || null} onImageRetry={selected.imageId ? () => sceneImages.retry(selected.imageId) : undefined} label={`장면 ${selectedIndex + 1} 이미지`} disabled={busy || disabled} onPreviewChange={setScenePreview} selection={selected.file} error={selected.error} onError={value => update(selected.key, { error: value })} onChange={file => update(selected.key, file === false ? { imageId: null, file: null } : { file })} />
            {/* AI작성: 장면 이름과 대사는 선택한 장면에 함께 저장한다. */}
            <div className="studio-scene-text-fields">
            <label className="studio-field"><span>장면 이름</span><input value={selected.sceneName} maxLength={SCENE_NAME_MAX_LENGTH} placeholder={`장면 ${selectedIndex + 1}`} disabled={busy || disabled} aria-describedby={showNameNotice ? "studio-scene-name-notice" : undefined} onChange={event => update(selected.key, { sceneName: event.target.value })} />{showNameNotice && <small id="studio-scene-name-notice">이미지 또는 대사를 입력하면 장면 이름도 함께 저장돼요.</small>}</label>
            <label className="studio-field"><span>한 줄 대사</span><input value={selected.dialogue} maxLength={SCENE_DIALOGUE_MAX_LENGTH} disabled={busy || disabled} onChange={event => update(selected.key, { dialogue: event.target.value })} /><small className="studio-field-count">{selected.dialogue.length}/{SCENE_DIALOGUE_MAX_LENGTH}자</small></label>
            </div>
          </div>}
          </div>
        </div>}
        {/* AI작성: 배경 편집도 캐릭터 장면과 함께 접고 펼친다. */}
        <section className="studio-section" aria-labelledby="studio-background-title">
          <div className="studio-section-heading"><h3 id="studio-background-title">작업실 배경</h3></div>
          <div className="studio-background-row">
          <ImagePicker key={`background-${imageRevision}`} kind="BACKGROUND" exists={hasBackground} label="작업실 배경" changeLabel="배경 변경" disabled={busy || disabled} selection={backgroundFile} error={backgroundError} onChange={onBackgroundChange} onError={onBackgroundError} onPreviewChange={setBackgroundPreview} fallbackSrc={defaultBackground} />
          {actions}
          </div>
        </section>
        </div>
      </section>
      {/* AI작성: 장면 편집을 접어도 전체 저장과 취소는 사용할 수 있다. */}
      {!scenesOpen && actions}
    </div>
  </div>;
});

export default SceneEditor;
