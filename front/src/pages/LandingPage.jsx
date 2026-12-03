import { Link } from "react-router-dom";
import { AudioLines, ArrowRight, MessageCircleMore, MonitorPlay } from "lucide-react";
import WorkLayout from "../components/WorkLayout.jsx";

// AI작성: 실제 비회원 기능 경로와 카드에 표시할 내용을 함께 관리한다.
const features = [
  { title: "원고 미리보기", description: "여러 장의 원고를 모바일 화면에서 이어서 확인해요.", to: "/manuscript/upload", Icon: MonitorPlay },
  { title: "대사 점검", description: "웹툰 대사의 맞춤법과 가독성, 말풍선 줄바꿈을 점검해요.", note: "맞춤법 검사는 준비 중이에요.", to: "/dialogue", Icon: MessageCircleMore },
  { title: "효과음 사전", description: "원고에 쓸 효과음 소재와 장면에 어울리는 표현을 찾아요.", to: "/sound-effects", Icon: AudioLines },
];

// AI작성: 비회원에게 제공 중인 기능과 실제 진입 경로를 소개한다.
export default function Landing() {
  // AI작성: 추후 이미지가 제공되면 이 값에 연결해 2열 소개 영역을 사용할 수 있다.
  const heroImage = null;

  return <>
    <WorkLayout />
    {/* AI작성: 이미지가 없는 현재는 단일 열로 표시하고 작은 화면에서는 카드를 세로로 배치한다. */}
    <style>{`
      .landing-home{width:min(100% - 64px,var(--content-width));margin:0 auto;padding:46px 0 56px}.landing-intro{display:grid;place-items:center;gap:20px;min-height:290px;padding:30px 20px 38px;text-align:center}.landing-intro.has-image{grid-template-columns:1fr 1fr;text-align:left;gap:32px}.landing-intro-content{min-width:0}.landing-intro h1{font-size:clamp(32px,4vw,48px);line-height:1.2;letter-spacing:-1.5px;overflow-wrap:anywhere}.landing-intro p{margin:18px 0 24px;font-size:17px;color:#58635d}.landing-intro-link{display:inline-flex;align-items:center;justify-content:center;gap:9px;min-height:48px;padding:0 22px;border-radius:9px;background:var(--studio-mint);color:#151a17;font-weight:700;font-size:16px;text-decoration:none}.landing-intro-image{width:100%;height:auto;max-height:300px;object-fit:contain}.landing-features{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}.landing-feature{display:flex;flex-direction:column;min-width:0;min-height:220px;padding:24px;border-color:var(--studio-border)}.landing-feature-heading{display:flex;align-items:center;gap:10px}.landing-feature-heading svg{flex:none;color:var(--studio-green)}.landing-feature h2{margin:0;font-size:20px}.landing-feature p{margin:16px 0 0;font-size:15px;overflow-wrap:anywhere}.landing-feature-note{margin-top:8px;color:#718177;font-size:12px}.landing-feature-link{display:inline-flex;align-items:center;gap:6px;align-self:flex-start;margin-top:auto;padding-top:18px;color:var(--studio-green);font-weight:700;text-decoration:none}.landing-feature-link:hover{text-decoration:underline}.landing-intro-link:focus-visible,.landing-feature-link:focus-visible{outline:2px solid #087744;outline-offset:3px}
      @media(max-width:700px){.landing-home{width:calc(100% - 32px);padding:24px 0 40px}.landing-intro,.landing-intro.has-image{grid-template-columns:1fr;min-height:0;padding:36px 4px;text-align:center}.landing-intro h1{font-size:32px}.landing-intro p{font-size:15px}.landing-features{grid-template-columns:1fr;gap:12px}.landing-feature{min-height:0;padding:20px}}
    `}</style>
    <main className="landing-home">
      <section className={`landing-intro${heroImage ? " has-image" : ""}`}>
        <div className="landing-intro-content">
          <h1>웹툰을 만드는 사이마다</h1>
          <p>원고를 확인하고, 대사를 다듬고, 회차 마감을 관리해요.</p>
          <Link className="landing-intro-link" to="/manuscript/upload"><MonitorPlay aria-hidden="true" size={20} />원고 미리보기</Link>
        </div>
        {heroImage && <img className="landing-intro-image" src={heroImage} alt="" />}
      </section>
      <section className="landing-features" aria-label="비회원 이용 기능">
        {features.map(({ title, description, note, to, Icon }) => <article className="card landing-feature" key={to}>
          <div className="landing-feature-heading"><Icon aria-hidden="true" size={27} /><h2>{title}</h2></div>
          <p>{description}</p>
          {note && <small className="landing-feature-note">{note}</small>}
          <Link className="landing-feature-link" to={to} aria-label={`${title} 이동`}>바로가기 <ArrowRight aria-hidden="true" size={16} /></Link>
        </article>)}
      </section>
    </main>
  </>;
}
