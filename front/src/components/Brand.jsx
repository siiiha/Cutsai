import { Link } from "react-router-dom";
import logo from "./cutsai-logo.png";

// AI작성: 랜딩과 작업 화면에서 동일한 컷사이 로고를 표시한다.
export default function Brand({ to = "/", className = "" }) {
  // AI작성: 공통 헤더의 로고 심볼에 전달받은 이미지를 사용한다.
  return <Link className={`brand cutsai-brand ${className}`} to={to} aria-label="컷사이 홈"><img className="brand-symbol" src={logo} alt="" /><span>컷사이 <small>CUTSAI</small></span></Link>;
}
