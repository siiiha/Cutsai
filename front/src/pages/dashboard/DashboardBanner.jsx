import { Link } from "react-router-dom";
import { formatDDay } from "./dashboardModel.js";
import defaultBackground from "./dashboard-background.webp";
import { useEffect, useState } from "react";

// AI작성: 설정 미리보기에서는 화면 이동 없이 회차 링크 모양만 표시한다.
function EpisodeLink({ to, preview, children }) {
  return preview ? <span className="dashboard-preview-link">{children}</span> : <Link to={to}>{children}</Link>;
}

// AI작성: 대사를 글자 단위로 표시하며 움직임 최소화 설정을 존중한다.
function DialogueText({ text, animated, reserveTexts }) {
  const [length, setLength] = useState(animated ? 0 : Array.from(text).length);
  const characters = Array.from(text);

  // AI작성: 장면이 바뀌면 타이머를 정리하고 새 대사를 처음부터 표시한다.
  useEffect(() => {
    if (!animated || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setLength(characters.length);
      return undefined;
    }
    setLength(0);
    const timer = window.setInterval(() => setLength(current => {
      if (current + 1 >= characters.length) window.clearInterval(timer);
      return Math.min(current + 1, characters.length);
    }), 35);
    return () => window.clearInterval(timer);
  }, [text, animated]);

  if (!animated && !reserveTexts.length) return <span>{text}</span>;
  return <span className="dashboard-dialogue-text" aria-hidden={animated ? true : undefined}>
    {/* AI작성: 모든 장면 대사의 높이를 미리 확보해 출력과 장면 전환 중 크기를 유지한다. */}
    {[text, ...reserveTexts].map((line, index) => <span className="dashboard-dialogue-measure" key={index}>{line}</span>)}
    <span>{animated ? characters.slice(0, length).join("") : text}</span>
  </span>;
}

// AI작성: 회차 현황과 캐릭터 배너를 대시보드와 설정 미리보기에서 함께 표시한다.
export default function DashboardBanner({ view, active, backgroundUrl = defaultBackground, characterUrl, previousCharacterUrl, characterTransitionKey, characterTransitionMs, isDefaultCharacter, showCharacter, characterName, characterDialogue, onAdvance, dialogueKey, dialogueReserve = [], preview = false }) {
  return <section className="dashboard-hero has-character" style={{ backgroundImage: `url(${backgroundUrl})`, "--dashboard-character-transition": characterTransitionMs == null ? undefined : `${characterTransitionMs}ms` }} aria-label="캐릭터와 회차 작업 현황"><div className="dashboard-banner-list"><div className="dashboard-banner-heading"><h2>{view.workspaceName} 작업 현황</h2><EpisodeLink to="/episodes" preview={preview}>전체 보기 ›</EpisodeLink></div>{active.length ? <div>{active.slice(0, 7).map(item => <div className="dashboard-banner-row" key={item.episodeId}><strong>{item.episodeLabel}</strong><span className={item.dDay === null ? "deadline-unset" : item.dDay > 0 ? "deadline-upcoming" : item.dDay === 0 ? "deadline-today" : "deadline-overdue"}>{`${item.stage} · ${item.progress}%`} · {item.dDay === null ? "마감일 미정" : formatDDay(item.dDay)}</span></div>)}</div> : <div className="dashboard-banner-empty"><strong>{view.items.length ? "진행 중인 회차가 없어요" : "아직 등록된 회차가 없어요"}</strong><p>{view.items.length ? "회차 관리에서 작업 현황을 확인해 보세요." : "첫 회차를 등록하고 작업을 시작해 보세요."}</p><EpisodeLink to={view.items.length ? "/episodes" : "/episodes/create"} preview={preview}>{view.items.length ? "회차 관리로 이동" : "첫 회차 등록"} ›</EpisodeLink></div>}</div><div className="dashboard-character-area">{previousCharacterUrl && previousCharacterUrl !== characterUrl && <img className="dashboard-character-exit" src={previousCharacterUrl} alt="" />}{characterUrl && <img key={characterTransitionKey} className={`${isDefaultCharacter ? "dashboard-default-character " : ""}${previousCharacterUrl && previousCharacterUrl !== characterUrl ? "dashboard-character-enter" : ""}`} src={characterUrl} alt="" />}{showCharacter && <div className={`hero-dialogue${onAdvance ? " is-interactive" : ""}`} role={onAdvance ? "button" : undefined} tabIndex={onAdvance ? 0 : undefined} aria-label={onAdvance ? `${characterName}: ${characterDialogue}` : undefined} onClick={onAdvance} onKeyDown={onAdvance ? event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onAdvance(); } } : undefined}><span className="hero-name">✦ {characterName}</span><div className="hero-dialogue-content"><p aria-label={characterDialogue}><DialogueText key={dialogueKey} text={characterDialogue} animated={Boolean(onAdvance)} reserveTexts={dialogueReserve} /></p></div></div>}</div></section>;
}
