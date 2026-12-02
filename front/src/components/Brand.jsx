import { Link } from "react-router-dom";

// AI작성: 랜딩과 작업 화면에서 동일한 컷사이 로고를 표시한다.
export default function Brand({ to = "/", className = "" }) {
  return <Link className={`brand cutsai-brand ${className}`} to={to} aria-label="컷사이 홈"><svg className="brand-symbol" aria-hidden="true" viewBox="0 0 32 32" fill="none"><path d="M9 3h17a3 3 0 0 1 3 3l-2 15a4 4 0 0 1-4 3H12l-6 5 1-6a3 3 0 0 1-3-3L6 7a4 4 0 0 1 3-4Z" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round"/><path d="m17 8 1.2 3.8L22 13l-3.8 1.2L17 18l-1.2-3.8L12 13l3.8-1.2L17 8Z" fill="currentColor"/></svg><span>컷사이 <small>CUTSAI</small></span></Link>;
}
