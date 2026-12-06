import { createContext, useContext, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { BookOpenText, ClipboardCheck, Copy, Eye, MessageCircleMore, PencilLine, Split, TextQuote } from "lucide-react";
import PageTitle from "../components/PageTitle.jsx";

const DialogueContext = createContext(null);

// AI작성: 대사와 점검 결과를 화면 전환 동안 메모리에만 보관한다.
export function DialogueProvider({ children }) {
  const [text, setText] = useState("");
  const [checked, setChecked] = useState(null);
  return <DialogueContext.Provider value={{ text, setText, checked, setChecked }}>{children}</DialogueContext.Provider>;
}

// AI작성: 어절 경계에서 후보를 비교해 가운데가 긴 줄 배치와 읽는 호흡을 함께 고려한다.
function suggestLines(value) {
  const words = value.trim().split(/\s+/u).filter(Boolean);
  if (!words.length) return [];
  const n = words.length;
  const total = [...words.join(" ")].length;
  const preferred = Math.max(1, Math.ceil(total / 13));
  let best = null;
  for (let count = 1; count <= Math.min(n, Math.max(5, preferred + 1)); count++) {
    const dp = Array.from({ length: count + 1 }, () => Array(n + 1).fill(null));
    dp[0][0] = { score: 0, lines: [] };
    for (let line = 0; line < count; line++) {
      for (let start = 0; start < n; start++) {
        const prev = dp[line][start];
        if (!prev) continue;
        for (let end = start + 1; end <= n - (count - line - 1); end++) {
          const text = words.slice(start, end).join(" ");
          const length = [...text].length;
          if (length > 22 && end > start + 1) break;
          const center = (count - 1) / 2;
          const shape = count === 1 ? 1 : 1.2 - 0.4 * Math.abs(line - center) / Math.max(center, 1);
          const punctuation = /[.!?。！？,，]$/u.test(words[end - 1]);
          const score = prev.score + (length - total / count * shape) ** 2 + Math.max(0, length - 18) ** 2 * 3 + (length < 4 && count > 1 ? 18 : 0) - (punctuation && end < n ? 5 : 0);
          if (!dp[line + 1][end] || score < dp[line + 1][end].score) dp[line + 1][end] = { score, lines: [...prev.lines, text] };
        }
      }
    }
    const candidate = dp[count][n];
    if (!candidate) continue;
    const score = candidate.score + (count - preferred) ** 2 * 24 + Math.max(0, count - 5) * 15;
    if (!best || score < best.score) best = { score, lines: candidate.lines };
  }
  return best?.lines || [value.trim()];
}

// AI작성: 기존 줄바꿈을 유지하고 다섯 줄을 넘으면 문장부호가 있는 경계를 우선해 나눈다.
function suggestBubbles(value) {
  const bubbles = [];
  for (const paragraph of value.trim().split(/\n[ \t]*\n/u).filter(Boolean)) {
    let lines = paragraph.split(/\r?\n/u).flatMap(suggestLines);
    while (lines.length > 5) {
      let boundary = Math.min(5, lines.length - 2);
      for (let i = boundary; i >= 3; i--) {
        if (/[.!?。！？,，]["'”’」』]*$/u.test(lines[i - 1])) { boundary = i; break; }
      }
      bubbles.push(lines.slice(0, boundary).join("\n"));
      lines = lines.slice(boundary);
    }
    if (lines.length) bubbles.push(lines.join("\n"));
  }
  return bubbles;
}

// AI작성: 안내 확인 후 현재 입력을 기준으로 결과를 생성하고 원본을 최초 한 번만 보관한다.
export default function DialoguePage() {
  const state = useContext(DialogueContext);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { text, setText, checked, setChecked } = state;
  const [copyNotice, setCopyNotice] = useState("");
  const [splitApplied, setSplitApplied] = useState(false);
  const consent = pathname.endsWith("/consent");
  const result = pathname.endsWith("/results");
  if (consent || (result && checked === null)) return <Navigate to="/dialogue" replace />;
  const stale = result && text !== checked;
  const sentences = (checked || "").match(/[^.!?。！？\n]+[.!?。！？]*/gu) || [];
  const longSentences = sentences.map((sentence) => sentence.trim()).filter((sentence) => [...sentence].length >= 28);
  const bubbles = suggestBubbles(checked || "");
  const wrapped = bubbles.join("\n\n");

  // AI작성: 빈 입력은 점검하지 않고 현재 대사를 기준으로 통합 결과를 표시한다.
  function runCheck() { if (!text.trim()) return; setChecked(text); setCopyNotice(""); setSplitApplied(false); navigate("/dialogue/results"); }
  // AI작성: 선택한 제안만 현재 입력에 반영하고 이전 결과를 재적용하지 못하게 한다.
  function apply(value) { setText(value); setCopyNotice(""); }

  // AI작성: 분할을 먼저 반영한 뒤 각 말풍선을 기준으로 줄바꿈 제안을 다시 계산한다.
  function applySplit() {
    const divided = bubbles.map((bubble) => bubble.replace(/\n/g, " ")).join("\n\n");
    setText(divided);
    setChecked(divided);
    setSplitApplied(true);
    setCopyNotice("");
  }

  // AI작성: 줄바꿈 제안을 개행 그대로 복사하고 실패 시 안내한다.
  async function copyWrapped() {
    try { await navigator.clipboard.writeText(wrapped); setCopyNotice("복사했어요."); }
    catch { setCopyNotice("복사하지 못했어요. 텍스트를 직접 선택해 복사해 주세요."); }
  }

  return <div className="workspace page-workspace"><main className="main">
    <PageTitle icon={MessageCircleMore} title="대사 점검" description="웹툰 대사를 맞춤법·가독성·줄바꿈까지 한번에 점검하는 대사 리뷰 도구예요." />
    {/* AI작성: 실제 점검 결과와 미연동 상태를 구분하고 좁은 화면에서는 세로로 배치한다. */}
    <style>{`
      .dialogue-pair{grid-template-columns:minmax(0, .85fr) minmax(0, 1.15fr);align-items:start}.dialogue-card{min-width:0;border-color:var(--studio-border);padding:24px}.dialogue-input-card{min-height:448px}.dialogue-card-title{display:flex;align-items:center;gap:9px;margin:0 0 20px;font-size:22px}.dialogue-card-title svg{color:#087744}.dialogue-help{margin:0 0 10px;font-size:13px}.dialogue-input{display:block;width:100%;min-height:220px;resize:none;border-color:#cbded3;background:#fcfefd;font:inherit}.dialogue-input-meta{display:flex;justify-content:space-between;gap:12px;margin-top:8px}.dialogue-check{width:100%;height:44px;margin-top:18px;border-radius:9px;cursor:pointer}.dialogue-check:disabled{opacity:.5;cursor:not-allowed}
      .dialogue-results{display:grid;gap:10px}.dialogue-result{padding:15px 16px;border:1px solid #dbeae1;border-radius:11px;background:#fff}.dialogue-result h3{display:flex;align-items:center;gap:8px;margin:0;font-size:14px}.dialogue-result h3 svg{flex:none;color:#79609c}.dialogue-result p{margin:8px 0 0;font-size:13px;overflow-wrap:anywhere}.dialogue-result .dialogue-muted{color:#78897e}.dialogue-result .dialogue-prose{white-space:pre-wrap}.dialogue-result-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}.dialogue-result-actions button{height:34px;font-size:12px;cursor:pointer}.dialogue-bubble{position:relative;margin:12px 0 2px;padding:20px 24px;border:1px solid #d6c5ec;border-radius:22px;background:#faf6ff;color:#282033;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.7}.dialogue-split-item{display:flex;align-items:flex-start;gap:10px;margin-top:10px}.dialogue-split-item strong{flex:none;padding:4px 8px;border-radius:8px;background:#e9f9ef;color:#087744;font-size:12px}.dialogue-split-item span{white-space:pre-wrap;overflow-wrap:anywhere;font-size:13px}.dialogue-copy-icon{vertical-align:middle;margin-right:5px}
      @media(max-width:700px){.dialogue-pair{grid-template-columns:1fr}.dialogue-card{padding:18px}.dialogue-input-card{min-height:0}.dialogue-input{min-height:180px}}
    `}</style>
    <div className="pair dialogue-pair"><section className="card dialogue-card dialogue-input-card"><h2 className="dialogue-card-title"><PencilLine aria-hidden="true" size={25} />대사 입력</h2>
      <p className="dialogue-help">점검하고 싶은 대사를 입력하세요.</p>
      {/* AI작성: 대사 입력을 500자로 제한하고 현재 글자 수와 제한을 함께 표시한다. */}
      <textarea aria-label="대사 입력" id="dialogue-text" className="textarea dialogue-input" maxLength={500} value={text} onChange={(event) => { setText(event.target.value); setCopyNotice(""); }} placeholder="점검할 대사를 입력하세요." />
      <div className="dialogue-input-meta"><small>입력한 대사는 저장되지 않습니다.</small><small>{text.length}자 / 500자</small></div>
      <button type="button" className="primary dialogue-check" disabled={!text.trim()} onClick={runCheck}>{result ? "다시 점검" : "대사 점검"}</button>
    </section><section className="card dialogue-card"><h2 className="dialogue-card-title"><ClipboardCheck aria-hidden="true" size={25} />점검 결과</h2>
      <div className="dialogue-results">
        <div className="dialogue-result"><h3><BookOpenText aria-hidden="true" size={19} />맞춤법·띄어쓰기</h3><p className="dialogue-muted">맞춤법 검사는 아직 연동되지 않았어요.</p></div>
        <div className="dialogue-result"><h3><Eye aria-hidden="true" size={19} />가독성 점검</h3>{!result || stale ? <p className="dialogue-muted">읽기 긴 문장이 있는지 확인해요.</p> : longSentences.length ? longSentences.map((sentence, index) => <div key={index}><p className="dialogue-prose">{sentence}</p><div className="dialogue-split-item"><strong>가독성</strong><span>28자 이상으로 한 호흡에 읽기 길 수 있어요.</span></div></div>) : <p>제안 없음</p>}</div>
        <div className="dialogue-result"><h3><Split aria-hidden="true" size={19} />말풍선 분할</h3>{!result || stale ? <p className="dialogue-muted">한 말풍선에 5줄을 목표로 대사를 나눠요.</p> : bubbles.length > 1 ? <><p>{splitApplied ? "분할을 적용했어요." : "기존 빈 줄과 문장부호를 고려해 말풍선을 나눴어요."}</p>{bubbles.map((bubble, index) => <div className="dialogue-split-item" key={index}><strong>말풍선 {index + 1}</strong><span>{bubble.replace(/\n/g, " ")}</span></div>)}{!splitApplied && <div className="dialogue-result-actions"><button type="button" onClick={applySplit}>분할 적용</button></div>}</> : <p>추가 분할 제안 없음</p>}</div>
        <div className="dialogue-result"><h3><TextQuote aria-hidden="true" size={19} />말풍선 안 줄바꿈</h3>{!result || stale ? <p className="dialogue-muted">어절과 호흡을 고려해 가운데가 긴 형태로 나눠요.</p> : bubbles.length > 1 && !splitApplied ? <p className="dialogue-muted">말풍선 분할을 적용하면 각 말풍선에 맞춰 줄바꿈을 제안해요.</p> : <><p>가운데 줄이 길어지도록 제안해요. 문맥과 실제 말풍선 크기에 맞게 조정해 주세요.</p>{bubbles.map((bubble, index) => <div key={index}><div className="dialogue-split-item"><strong>말풍선 {index + 1}</strong></div><div className="dialogue-bubble" style={{ textAlign: "center" }}>{bubble}</div></div>)}<div className="dialogue-result-actions"><button type="button" onClick={copyWrapped}><Copy className="dialogue-copy-icon" aria-hidden="true" size={14} />복사</button><button type="button" onClick={() => apply(wrapped)}>줄바꿈 적용</button></div>{copyNotice && <p role="status">{copyNotice}</p>}</>}</div>
      </div>
    </section></div>
  </main></div>;
}
