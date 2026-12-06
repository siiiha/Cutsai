import { useNavigate } from "react-router-dom";
import { MonitorPlay } from "lucide-react";
import PageTitle from "../components/PageTitle.jsx";
import { useManuscript } from "./ManuscriptUploadPage.jsx";

// AI작성: 브라우저에 선택된 이미지를 모바일 폭에서 간격 없이 표시한다.
export default function ManuscriptPreview() {
  const { files, clearFiles } = useManuscript();
  const navigate = useNavigate();
  return <div className="workspace page-workspace"><main className="main">
    <div className="row spread manuscript-preview-head"><PageTitle icon={MonitorPlay} title="모바일 원고 미리보기" description="정한 순서대로 세로 스크롤로 확인하세요." />
      <div className="row"><button type="button" onClick={() => navigate("/manuscript/upload")}>← 파일과 순서 수정</button><button type="button" disabled={!files.length} onClick={clearFiles}>미리보기 비우기</button></div>
    </div>
    {files.length ? <div className="reader manuscript-reader" aria-label="원고 미리보기" tabIndex={0}>{files.map((item) => <img key={item.id} src={item.url} alt={item.file.name} />)}</div> : <div className="card manuscript-empty"><p>선택한 원고가 없습니다.</p><button type="button" onClick={() => navigate("/manuscript/upload")}>원고 선택하기</button></div>}
  </main></div>;
}
