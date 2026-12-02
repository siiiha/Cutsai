import { createContext, useContext, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { MonitorPlay } from "lucide-react";
import PageTitle from "../components/PageTitle.jsx";

const ManuscriptContext = createContext(null);
const naturalOrder = new Intl.Collator("ko", { numeric: true, sensitivity: "base" });

// AI작성: 파일을 브라우저에서 실제 이미지로 읽을 수 있는지 확인한다.
function readImage(file) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => resolve({ file, url, id: crypto.randomUUID() });
    image.onerror = () => { URL.revokeObjectURL(url); resolve(null); };
    image.src = url;
  });
}

// AI작성: 두 화면에서만 원고를 공유하고 화면 이탈 시 임시 주소를 해제한다.
export function ManuscriptProvider({ children }) {
  const [files, setFiles] = useState([]);
  const [errors, setErrors] = useState([]);
  const [loading, setLoading] = useState(false);
  const urls = useRef(new Set());
  const active = useRef(true);
  const generation = useRef(0);

  useEffect(() => {
    active.current = true;
    return () => { active.current = false; generation.current += 1; urls.current.forEach((url) => URL.revokeObjectURL(url)); urls.current.clear(); };
  }, []);

  // AI작성: 지원 형식과 이미지 디코딩 결과를 확인한 뒤 파일명 자연수 순으로 추가한다.
  async function addFiles(selection) {
    const batch = Array.from(selection);
    if (!batch.length || loading) return;
    setLoading(true);
    const currentGeneration = generation.current;
    const results = await Promise.all(batch.map(async (file) => {
      if (!/\.(png|jpe?g)$/i.test(file.name) || (file.type && !["image/png", "image/jpeg"].includes(file.type))) return { name: file.name, reason: "지원하지 않는 파일 형식" };
      try {
        const item = await readImage(file);
        return item || { name: file.name, reason: "이미지를 읽을 수 없음" };
      } catch { return { name: file.name, reason: "이미지를 읽을 수 없음" }; }
    }));
    if (!active.current || generation.current !== currentGeneration) {
      results.forEach((item) => { if (item.url) URL.revokeObjectURL(item.url); });
      return;
    }
    const accepted = results.filter((item) => item.url);
    accepted.forEach((item) => urls.current.add(item.url));
    setFiles((previous) => [...previous, ...accepted].sort((a, b) => naturalOrder.compare(a.file.name, b.file.name)));
    setErrors((previous) => [...previous, ...results.filter((item) => !item.url)]);
    setLoading(false);
  }

  // AI작성: 선택한 파일의 임시 주소와 목록 항목을 제거한다.
  function removeFile(id) {
    setFiles((previous) => {
      const item = previous.find((entry) => entry.id === id);
      if (item) { URL.revokeObjectURL(item.url); urls.current.delete(item.url); }
      return previous.filter (entry => entry.id !== id);
    });
  }

  // AI작성: 전체 파일과 오류 안내를 비우고 진행 중인 읽기 결과를 무효화한다.
  function clearFiles() {
    generation.current += 1;
    urls.current.forEach((url) => URL.revokeObjectURL(url));
    urls.current.clear();
    setFiles([]); setErrors([]); setLoading(false);
  }

  // AI작성: 사용자가 지정한 위치로 파일을 이동한다.
  function moveFile(from, to) {
    setFiles((previous) => {
      if (to < 0 || to >= previous.length || from === to) return previous;
      const next = [...previous];
      next.splice(to, 0, next.splice(from, 1)[0]);
      return next;
    });
  }

  return <ManuscriptContext.Provider value={{ files, errors, loading, addFiles, removeFile, clearFiles, moveFile }}>{children}</ManuscriptContext.Provider>;
}

// AI작성: 원고 선택과 미리보기 화면에서 공유 상태를 사용한다.
export function useManuscript() { return useContext(ManuscriptContext); }

// AI작성: 원고를 추가하고 읽는 순서를 정리하는 화면이다.
export default function ManuscriptUpload() {
  const { files, errors, loading, addFiles, removeFile, clearFiles, moveFile } = useManuscript();
  const input = useRef(null);
  const dragged = useRef(null);
  const navigate = useNavigate();

  return <div className="workspace page-workspace"><main className="main">
    <PageTitle icon={MonitorPlay} title="원고 미리보기" description="여러 원고 이미지를 추가한 뒤 읽는 순서대로 정리하세요. 파일은 브라우저에서만 처리됩니다." />
    <div className="pair manuscript-pair">
      <div className="card"><h2>원고 이미지 추가</h2>
        <div className="drop" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); addFiles(event.dataTransfer.files); }}>
          <h2>이미지 파일을 끌어다 놓으세요</h2><p>PNG, JPG 여러 장을 선택할 수 있습니다.</p>
          <input ref={input} type="file" accept="image/png,image/jpeg,.png,.jpg,.jpeg" multiple hidden onChange={(event) => { addFiles(event.target.files); event.target.value = ""; }} />
          <button type="button" disabled={loading} onClick={() => input.current.click()}>파일 선택</button>
        </div>
        {loading && <p role="status">이미지를 확인하고 있습니다.</p>}
        {errors.length > 0 && <div className="manuscript-errors" role="alert"><b>건너뛴 파일</b><ul>{errors.map((error, index) => <li key={index}>{error.name}: {error.reason}</li>)}</ul></div>}
      </div>
      <div className="card"><div className="row spread"><h2>페이지 순서 ({files.length})</h2><button type="button" disabled={!files.length && !errors.length && !loading} onClick={clearFiles}>모두 비우기</button></div>
        <small>파일명 순으로 정렬됩니다. 끌어서 이동하거나 화살표로 순서를 바꾸세요.</small>
        {files.length === 0 && <p>추가된 이미지가 없습니다.</p>}
        {files.map((item, index) => <div className="row file manuscript-file" key={item.id} draggable onDragStart={() => { dragged.current = index; }} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); event.stopPropagation(); if (dragged.current !== null) moveFile(dragged.current, index); dragged.current = null; }} onDragEnd={() => { dragged.current = null; }}>
          <b aria-hidden="true">⠿ {index + 1}</b><span title={item.file.name}>{item.file.name}</span>
          <button type="button" aria-label={`${item.file.name} 위로 이동`} disabled={index === 0} onClick={() => moveFile(index, index - 1)}>↑</button>
          <button type="button" aria-label={`${item.file.name} 아래로 이동`} disabled={index === files.length - 1} onClick={() => moveFile(index, index + 1)}>↓</button>
          <button type="button" aria-label={`${item.file.name} 제거`} onClick={() => removeFile(item.id)}>×</button>
        </div>)}
      </div>
    </div><div className="row manuscript-actions"><button type="button" className="primary" disabled={!files.length || loading} onClick={() => navigate("/manuscript/preview")}>모바일로 미리보기 →</button></div>
  </main></div>;
}
