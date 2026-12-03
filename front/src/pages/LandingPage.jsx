import { Link } from "react-router-dom";
import { ArrowRight, AudioLines, MessageCircleMore, MonitorPlay } from "lucide-react";
import WorkLayout from "../components/WorkLayout.jsx";
import heroImage from "./landing-hero.png";

// AI작성: 실제 비회원 기능 경로와 카드에 표시할 내용을 함께 관리한다.
const features = [
  { title: "원고 미리보기", description: "업로드한 원고를 회차별로 미리 확인하고,\n수정이 필요한 부분을 빠르게 체크해요.", to: "/manuscript/upload", Icon: MonitorPlay },
  { title: "대사 점검", description: "웹툰 대사를 맞춤법·가독성·줄바꿈까지\n한번에 점검하고 자연스럽게 다듬어요.", note: "맞춤법 검사는 준비 중이에요.", to: "/dialogue", Icon: MessageCircleMore },
  { title: "효과음 찾기", description: "상황에 어울리는 효과음과 의성어를 찾고,\n장면에 맞게 골라보세요.", to: "/sound-effects", Icon: AudioLines },
];

// AI작성: 비회원에게 제공 중인 기능과 실제 진입 경로를 소개한다.
export default function Landing() {
  return <>
    <WorkLayout />
    {/* AI작성: 소개 문구와 일러스트를 나란히 놓고 작은 화면에서는 순서대로 쌓는다. */}
    <style>{`
      .landing-home{width:min(100% - 64px,var(--content-width));margin:0 auto;padding:46px 0 56px}.landing-intro{display:grid;place-items:center;gap:20px;min-height:290px;padding:30px 20px 38px;text-align:center}.landing-intro.has-image{grid-template-columns:1fr 1fr;text-align:left;gap:32px}.landing-intro-content{min-width:0}.landing-intro h1{font-size:clamp(32px,4vw,48px);line-height:1.2;letter-spacing:-1.5px;overflow-wrap:anywhere}.landing-intro p{margin:18px 0 24px;font-size:17px;color:#58635d}.landing-intro-link{display:inline-flex;align-items:center;justify-content:center;gap:9px;min-height:48px;padding:0 22px;border-radius:9px;background:var(--studio-mint);color:#151a17;font-weight:700;font-size:16px;text-decoration:none}.landing-intro-image{width:100%;height:auto;max-height:300px;object-fit:contain}.landing-features{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}.landing-feature{display:flex;flex-direction:column;min-width:0;min-height:220px;padding:24px;border-color:var(--studio-border)}.landing-feature-heading{display:flex;align-items:center;gap:10px}.landing-feature-heading svg{flex:none;color:var(--studio-green)}.landing-feature h2{margin:0;font-size:20px}.landing-feature p{margin:16px 0 0;font-size:15px;overflow-wrap:anywhere}.landing-feature-note{margin-top:8px;color:#718177;font-size:12px}.landing-feature-link{display:inline-flex;align-items:center;gap:6px;align-self:flex-start;margin-top:auto;padding-top:18px;color:var(--studio-green);font-weight:700;text-decoration:none}.landing-feature-link:hover{text-decoration:underline}.landing-intro-link:focus-visible,.landing-feature-link:focus-visible{outline:2px solid #087744;outline-offset:3px}
      @media(max-width:700px){.landing-home{width:calc(100% - 32px);padding:24px 0 40px}.landing-intro,.landing-intro.has-image{grid-template-columns:1fr;min-height:0;padding:36px 4px;text-align:center}.landing-intro h1{font-size:32px}.landing-intro p{font-size:15px}.landing-features{grid-template-columns:1fr;gap:12px}.landing-feature{min-height:0;padding:20px}}
      /* AI작성: 원본 비율의 일러스트와 소개 글을 정렬하고 카드 링크를 같은 높이에 둔다. */
      .landing-home{padding-top:24px}.landing-intro.has-image{grid-template-columns:minmax(0,1fr) minmax(0,620px);align-items:center;justify-items:stretch;min-height:0;padding:16px 40px 24px;text-align:left}.landing-intro-image{display:block;width:100%;max-width:620px;max-height:none;height:auto;justify-self:end;border-radius:14px}.landing-feature{min-height:180px}.landing-feature p{margin-top:12px}.landing-feature-link{padding-top:12px}
      /* AI작성: 넓은 화면에서는 제목을 한 줄로 유지하며 이미지보다 앞에 표시한다. */
      .landing-intro-content{position:relative;z-index:1}.landing-intro h1{white-space:nowrap}
      /* AI작성: 기능 카드의 아이콘과 제목을 함께 강조한다. */
      .landing-feature-heading svg{width:34px;height:34px}.landing-feature h2{font-size:24px}
      /* AI작성: 제목의 첫 단어를 기준으로 붓선과 강조선을 배치한다. */
      .landing-title-word{position:relative;display:inline-block}.landing-title-brush{position:absolute;left:-.08em;top:100%;width:2.9em;height:.46em;overflow:visible;pointer-events:none}.landing-title-rays{position:absolute;right:calc(100% + .12em);bottom:70%;width:.7em;height:.85em;overflow:visible;pointer-events:none}
      @media(max-width:700px){.landing-intro.has-image{grid-template-columns:1fr;gap:24px;padding:20px 0 24px}.landing-intro-image{justify-self:center;max-width:500px}.landing-feature{min-height:0}}
      @media(max-width:700px){.landing-intro h1{white-space:normal}.landing-title-rays{display:none}.landing-title-brush{width:2.2em;height:.32em}}
    `}</style>
    <main className="landing-home">
      <section className={`landing-intro${heroImage ? " has-image" : ""}`}>
        <div className="landing-intro-content">
          {/* AI작성: 시각 장식은 보조 기술에 읽히지 않도록 제목 텍스트와 분리한다. */}
          <h1><span className="landing-title-word">웹툰을<svg className="landing-title-brush" aria-hidden="true" viewBox="0 0 200 28" preserveAspectRatio="none"><path d="M3 17 C31 8 70 2 101 4 C109 5 106 8 100 11 C95 14 86 18 85 20 C109 14 151 12 181 15 C189 16 195 17 198 19 C168 17 135 18 110 21 C93 23 80 26 77 23 C73 20 82 15 91 10 C66 9 31 15 6 21 C2 22 0 19 3 17Z" fill="#6af0a0" /></svg><svg className="landing-title-rays" aria-hidden="true" viewBox="0 0 30 36"><path d="M23 15 L20 3 M15 20 L6 11 M12 28 L1 25" fill="none" stroke="#8753b6" strokeWidth="4" strokeLinecap="round" /></svg></span> 만드는 사이마다</h1>
          <p>원고를 확인하고, 대사를 다듬고, 회차 마감을 관리해요.</p>
          <Link className="landing-intro-link" to="/manuscript/upload"><MonitorPlay aria-hidden="true" size={20} />원고 미리보기</Link>
        </div>
        {heroImage && <img className="landing-intro-image" src={heroImage} alt="" />}
      </section>
      <section className="landing-features" aria-label="비회원 이용 기능">
        {features.map(({ title, description, note, to, Icon }) => <article className="card landing-feature" key={to}>
          <div className="landing-feature-heading"><Icon aria-hidden="true" size={27} /><h2>{title}</h2></div>
          {/* AI작성: 설명에 지정한 줄바꿈을 화면에 반영한다. */}
          <p className="description-text">{description}</p>
          {note && <small className="landing-feature-note">{note}</small>}
          <Link className="landing-feature-link" to={to} aria-label={`${title} 이동`}>바로가기 <ArrowRight aria-hidden="true" size={16} /></Link>
        </article>)}
      </section>
    </main>
  </>;
}
