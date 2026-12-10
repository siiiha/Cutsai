import { createContext, useContext, useMemo, useRef, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { BookOpenText, ClipboardCheck, Copy, Eye, MessageCircleMore, PencilLine, Split, TextQuote } from "lucide-react";
import PageTitle from "../components/PageTitle.jsx";
import { checkDialogue } from "../api/dialogueApi.js";

const DialogueContext = createContext(null);

// AI작성: 대사와 점검 결과를 화면 전환 동안 메모리에만 보관한다.
export function DialogueProvider({ children }) {
  const [text, setText] = useState("");
  const [checked, setChecked] = useState(null);
  const [spellCheck, setSpellCheck] = useState({ status: "idle", source: "", result: null });
  const requestId = useRef(0);
  const lastSpellResult = useRef(null);

  // AI작성: 화면 이동 중에도 점검 상태를 보관하고 이전 요청의 늦은 응답은 무시한다.
  async function runSpellCheck(source) {
    const id = ++requestId.current;
    // AI작성: 이전에 성공한 동일 대사는 다시 전송하지 않고 검사 결과를 재사용한다.
    if (lastSpellResult.current?.source === source) {
      setSpellCheck({ status: "success", source, result: lastSpellResult.current.result });
      return;
    }
    setSpellCheck({ status: "loading", source, result: null });
    try {
      const result = await checkDialogue(source);
      if (result.origin !== source) throw new Error("원문이 일치하지 않습니다.");
      if (id === requestId.current) {
        lastSpellResult.current = { source, result };
        setSpellCheck({ status: "success", source, result });
      }
    } catch {
      if (id === requestId.current) setSpellCheck({ status: "error", source, result: null });
    }
  }

  return <DialogueContext.Provider value={{ text, setText, checked, setChecked, spellCheck, runSpellCheck }}>{children}</DialogueContext.Provider>;
}

// AI작성: 줄바꿈 길이와 말풍선 분할 기준을 한곳에서 관리한다.
const BUBBLE_MAX_LINES = 5;
const BUBBLE_PREFERRED_LINES = 4;
const MIN_SPLIT_PART_LENGTH = 8;
const LINE_TARGET_LENGTH = 8;
const LINE_MAX_LENGTH = 22;
const LINE_COMFORT_LENGTH = 10;
const LINE_LONG_TEXT_THRESHOLD = 15;

// AI작성: 줄바꿈 후보에 적용하는 가중치를 의미별로 구분한다.
const LINE_SCORE = Object.freeze({
  longLine: 5,
  shortLine: 5,
  shortEnding: 45,
  joinedPhrase: 60,
  edgeOverflow: 2,
  isolatedLastWord: 80,
  isolatedFirstWord: 60,
  punctuation: 5,
  naturalBreak: 25,
  lineCount: 24,
  preferredOverflow: 100,
  maximumOverflow: 15,
});

// AI작성: 어절 경계에서 둥근 말풍선 형태와 읽는 호흡을 함께 고려한다.
function suggestLines(value, preferFour = true) {
  const words = value.trim().split(/\s+/u).filter(Boolean);
  if (!words.length) return [];
  const n = words.length;
  // AI작성: 어절 길이와 경계 규칙을 한 번만 계산해 후보별 문자열 재생성을 피한다.
  const lengths = words.map((word) => [...word].length);
  const prefix = [0];
  for (const length of lengths) prefix.push(prefix[prefix.length - 1] + length);
  const total = prefix[n] + n - 1;
  const endings = words.map((word, index) => {
    const next = words[index + 1];
    const punctuation = /[.!?。！？,，]$/u.test(word);
    return {
      punctuation,
      short: next !== undefined && lengths[index] === 1 && !punctuation,
      natural: next !== undefined && /(?:고|뒤에)$/u.test(word),
      joined: next !== undefined && (/^(?:뒤에|후에|준|따라|보니[,，]?)$/u.test(next) || /^(?:작은|큰)$/u.test(word) || (word === "날" && /^(?:아침|저녁|밤)$/u.test(next)) || (/지$/u.test(word) && /^않/u.test(next))),
    };
  });
  const preferred = Math.max(total >= LINE_LONG_TEXT_THRESHOLD ? 3 : 1, Math.ceil(total / LINE_TARGET_LENGTH));
  let best = null;
  for (let count = 1; count <= Math.min(n, Math.max(BUBBLE_MAX_LINES, preferred + 1)); count++) {
    const dp = Array.from({ length: count + 1 }, () => Array(n + 1).fill(null));
    dp[0][0] = { score: 0, firstLength: 0, middleMax: 0 };
    for (let line = 0; line < count; line++) {
      const center = (count - 1) / 2;
      const shape = count === 1 ? 1 : 1.2 - 0.4 * Math.abs(line - center) / Math.max(center, 1);
      for (let start = 0; start < n; start++) {
        const prev = dp[line][start];
        if (!prev) continue;
        for (let end = start + 1; end <= n - (count - line - 1); end++) {
          const length = prefix[end] - prefix[start] + end - start - 1;
          if (length > LINE_MAX_LENGTH && end > start + 1) break;
          const ending = endings[end - 1];
          // AI작성: 앞선 줄의 길이만 보관해 기존 모양 점수를 동일하게 계산한다.
          const edgeOverflow = line === count - 1 && count >= 3 && line > 1
            ? Math.max(0, prev.firstLength - prev.middleMax, length - prev.middleMax)
            : 0;
          const isolatedLastWord = line === count - 1 && count >= 4 && end - start === 1 && length <= 4;
          const isolatedFirstWord = line === 0 && count >= 4 && end - start === 1 && length <= 2;
          const score = prev.score + (length - total / count * shape) ** 2
            + Math.max(0, length - LINE_COMFORT_LENGTH) ** 2 * LINE_SCORE.longLine
            + (length < 4 && count > 1 ? LINE_SCORE.shortLine : 0)
            + (ending.short ? LINE_SCORE.shortEnding : 0)
            + (ending.joined ? LINE_SCORE.joinedPhrase : 0)
            + edgeOverflow ** 2 * LINE_SCORE.edgeOverflow
            + (isolatedLastWord ? LINE_SCORE.isolatedLastWord : 0)
            + (isolatedFirstWord ? LINE_SCORE.isolatedFirstWord : 0)
            - (ending.punctuation && end < n ? LINE_SCORE.punctuation : 0)
            - (ending.natural ? LINE_SCORE.naturalBreak : 0);
          if (!dp[line + 1][end] || score < dp[line + 1][end].score) {
            dp[line + 1][end] = { score, prev, start, end, firstLength: line === 0 ? length : prev.firstLength, middleMax: line === 0 ? 0 : Math.max(prev.middleMax, length) };
          }
        }
      }
    }
    const candidate = dp[count][n];
    if (!candidate) continue;
    // AI작성: 읽기 어려울 만큼 길어지지 않는다면 네 줄 이하의 배치를 우선한다.
    const score = candidate.score + (count - preferred) ** 2 * LINE_SCORE.lineCount + (preferFour
      ? Math.max(0, count - BUBBLE_PREFERRED_LINES) * LINE_SCORE.preferredOverflow
      : Math.max(0, count - BUBBLE_MAX_LINES) * LINE_SCORE.maximumOverflow);
    if (!best || score < best.score) best = { score, candidate };
  }
  if (!best) return [value.trim()];
  // AI작성: 최종 선택된 경로만 실제 줄 문자열로 복원한다.
  const lines = [];
  for (let node = best.candidate; node?.prev; node = node.prev) lines.push(words.slice(node.start, node.end).join(" "));
  return lines.reverse();
}

// AI작성: 긴 대사는 연결 어미를 기준으로 앞뒤 길이가 비슷한 분할 지점을 찾는다.
function findBubbleBoundary(value) {
  const words = value.trim().split(/\s+/u).filter(Boolean);
  let best = null;
  for (let i = 1; i < words.length; i++) {
    if (!/(?:고|서|면)[,，]?$/u.test(words[i - 1])) continue;
    const before = words.slice(0, i).join(" ");
    const after = words.slice(i).join(" ");
    if ([...before].length < MIN_SPLIT_PART_LENGTH || [...after].length < MIN_SPLIT_PART_LENGTH) continue;
    const score = Math.abs([...before].length - [...after].length);
    if (!best || score < best.score) best = { before, after, score };
  }
  return best;
}

// AI작성: 공백만 바뀐 대사에서 기존 교정 위치를 찾고 원문이 정확히 일치할 때만 반환한다.
function findSpellingStart(source, current, block) {
  const start = block.origin?.beginOffset ?? block.origin?.begin_offset ?? 0;
  const original = block.origin?.content;
  if (!Number.isInteger(start) || start < 0 || typeof original !== "string" || !original || source.slice(start, start + original.length) !== original) return null;
  if (source === current) return start;
  if (source.replace(/\s/gu, "") !== current.replace(/\s/gu, "") || /\s/u.test(source[start])) return null;
  let sourceIndex = 0;
  let currentIndex = 0;
  while (sourceIndex < source.length && currentIndex < current.length) {
    if (/\s/u.test(source[sourceIndex])) { sourceIndex++; continue; }
    if (/\s/u.test(current[currentIndex])) { currentIndex++; continue; }
    if (sourceIndex === start) return current.slice(currentIndex, currentIndex + original.length) === original ? currentIndex : null;
    sourceIndex++;
    currentIndex++;
  }
  return null;
}

// AI작성: 문장 끝과 쉼표를 우선하고 긴 대사는 자연스러운 호흡에서 분리한다.
function suggestBubbles(value) {
  const bubbles = [];
  const lineCache = new Map();

  // AI작성: 같은 문장과 배치 기준의 줄바꿈을 분할 판단과 출력에 재사용한다.
  function cachedLines(text, preferFour = true) {
    const key = `${preferFour ? "preferred" : "original"}:${text.trim()}`;
    if (!lineCache.has(key)) lineCache.set(key, suggestLines(text, preferFour));
    return lineCache.get(key);
  }

  for (const paragraph of value.trim().split(/\n[ \t]*\n/u).filter(Boolean)) {
    const sentences = paragraph.match(/\S[\s\S]*?(?:[.!?。！？]+["'”’」』]*(?=\s|$)|$)/gu) || [];
    for (const sentence of sentences) {
      const lineCount = cachedLines(sentence, false).length;
      const clauses = sentence.split(/(?<=[,，])\s*/u).filter(Boolean);
      const parts = [];
      let pending = "";
      for (let i = 0; i < clauses.length; i++) {
        pending = pending ? `${pending} ${clauses[i]}` : clauses[i];
        const rest = clauses.slice(i + 1).join(" ");
        const naturalPause = /(?:니까|하고|보니)[,，]$/u.test(pending);
        // AI작성: 짧은 문장이나 지나치게 짧은 조각은 쉼표에서 나누지 않는다.
        if (rest && lineCount >= 3 && [...pending.trim()].length >= MIN_SPLIT_PART_LENGTH && [...rest.trim()].length >= MIN_SPLIT_PART_LENGTH && (naturalPause || lineCount > BUBBLE_MAX_LINES)) {
          parts.push(pending);
          pending = "";
        }
      }
      if (pending) parts.push(pending);
      for (const part of parts) {
        const remaining = [part];
        while (remaining.length) {
          const current = remaining.shift();
          const paragraphLines = current.trim().split(/\r?\n/u);
          const lines = paragraphLines.flatMap((line) => cachedLines(line));
          // AI작성: 분할 여부는 압축 전 줄 수로 판단해 기존 말풍선 경계를 유지한다.
          const originalLines = paragraphLines.flatMap((line) => cachedLines(line, false));
          if (originalLines.length <= BUBBLE_MAX_LINES && lines.length <= BUBBLE_MAX_LINES) {
            if (lines.length) bubbles.push(lines.join("\n"));
            continue;
          }
          const boundary = findBubbleBoundary(current);
          if (boundary) {
            remaining.unshift(boundary.before, boundary.after);
          } else {
            bubbles.push(lines.slice(0, BUBBLE_MAX_LINES).join("\n"));
            remaining.unshift(lines.slice(BUBBLE_MAX_LINES).join("\n"));
          }
        }
      }
    }
  }
  return bubbles;
}

// AI작성: 안내 확인 후 현재 입력을 기준으로 결과를 생성하고 원본을 최초 한 번만 보관한다.
export default function DialoguePage() {
  const state = useContext(DialogueContext);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { text, setText, checked, setChecked, spellCheck, runSpellCheck } = state;
  const [copyNotice, setCopyNotice] = useState("");
  const [splitApplied, setSplitApplied] = useState(false);
  const consent = pathname.endsWith("/consent");
  const result = pathname.endsWith("/results");
  // AI작성: 점검한 대사가 같으면 입력과 요청 상태가 바뀌어도 말풍선을 다시 계산하지 않는다.
  const bubbles = useMemo(() => suggestBubbles(checked || ""), [checked]);
  if (consent || (result && checked === null)) return <Navigate to="/dialogue" replace />;
  const stale = result && text !== checked;
  // AI작성: 가독성 점검을 잠시 제외하여 관련 계산을 보관한다.
  // const sentences = (checked || "").match(/[^.!?。！？\n]+[.!?。！？]*/gu) || [];
  // const longSentences = sentences.map((sentence) => sentence.trim()).filter((sentence) => [...sentence].length >= 28);
  const wrapped = bubbles.join("\n\n");

  // AI작성: 빈 입력은 점검하지 않고 현재 대사를 기준으로 통합 결과를 표시한다.
  function runCheck() { if (!text.trim()) return; setChecked(text); setCopyNotice(""); setSplitApplied(false); runSpellCheck(text); navigate("/dialogue/results"); }
  // AI작성: 선택한 제안만 현재 입력에 반영하고 이전 결과를 재적용하지 못하게 한다.
  function apply(value) { setText(value); setCopyNotice(""); }

  // AI작성: 검사 당시 원문의 위치와 내용이 일치할 때만 선택한 교정안을 반영한다.
  function applySpelling(block, replacement) {
    const start = findSpellingStart(spellCheck.source, text, block);
    if (text !== checked || start === null) return;
    apply(text.slice(0, start) + replacement + text.slice(start + block.origin.content.length));
  }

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
      .dialogue-pair{grid-template-columns:minmax(0, .85fr) minmax(0, 1.15fr);align-items:start}.dialogue-card{min-width:0;border-color:var(--studio-border);padding:24px}.dialogue-input-card{min-height:448px}.dialogue-card-title{display:flex;align-items:center;gap:9px;margin:0 0 20px;font-size:22px}.dialogue-card-title svg{color:#087744}.dialogue-help{margin:0 0 10px;font-size:13px}.dialogue-input{display:block;width:100%;min-height:220px;resize:none;border-color:#cbded3;background:#fcfefd;font:inherit}.dialogue-input-meta{display:flex;justify-content:flex-end;gap:12px;margin-top:8px}.dialogue-check{width:100%;height:44px;margin-top:18px;border-radius:9px;cursor:pointer}.dialogue-check:disabled{opacity:.5;cursor:not-allowed}
      .dialogue-results{display:grid;gap:10px}.dialogue-result{padding:15px 16px;border:1px solid #dbeae1;border-radius:11px;background:#fff}.dialogue-result h3{display:flex;align-items:center;gap:8px;margin:0;font-size:14px}.dialogue-result h3 svg{flex:none;color:#79609c}.dialogue-result p{margin:8px 0 0;font-size:13px;overflow-wrap:anywhere}.dialogue-result .dialogue-muted{color:#78897e}.dialogue-result .dialogue-prose{white-space:pre-wrap}.dialogue-result-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}.dialogue-result-actions button{height:28px;padding:0 9px;font-size:12px;cursor:pointer}.dialogue-bubble{width:fit-content;max-width:100%;margin:8px 0 0;padding:8px 16px;border:1px solid #cfe1d5;border-radius:22px;background:#f2f7f3;color:#263b2c;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.7;text-align:center}.dialogue-split-item{display:flex;align-items:flex-start;gap:10px;margin-top:10px}.dialogue-split-item strong{flex:none;padding:4px 8px;border-radius:8px;background:#e9f9ef;color:#087744;font-size:12px}.dialogue-split-item span{white-space:pre-wrap;overflow-wrap:anywhere;font-size:13px}.dialogue-copy-icon{vertical-align:middle;margin-right:5px}
      .dialogue-correction{align-items:center;flex-wrap:wrap}.dialogue-correction button{height:28px;padding:0 9px;font-size:12px;cursor:pointer} .dialogue-correction .dialogue-correction-revised{background:#fff1cf;color:#7a4b00}
      /* AI작성: 대사 입력 제목과 안내 문구 사이 간격을 줄인다. */
      .dialogue-input-card .dialogue-card-title{margin-bottom:8px}
      @media(max-width:700px){.dialogue-pair{grid-template-columns:1fr}.dialogue-card{padding:18px}.dialogue-input-card{min-height:0}.dialogue-input{min-height:180px}}
    `}</style>
    <div className="pair dialogue-pair"><section className="card dialogue-card dialogue-input-card"><h2 className="dialogue-card-title"><PencilLine aria-hidden="true" size={25} />대사 입력</h2>
      <p className="dialogue-help">점검하고 싶은 대사를 입력하세요.</p>
      {/* AI작성: 대사 입력을 500자로 제한하고 현재 글자 수와 제한을 함께 표시한다. */}
      <textarea aria-label="대사 입력" id="dialogue-text" className="textarea dialogue-input" maxLength={500} value={text} onChange={(event) => { setText(event.target.value); setCopyNotice(""); }} placeholder="점검할 대사를 입력하세요." />
      {/* AI작성: 입력 글자 수와 제한을 표시한다. */}
      <div className="dialogue-input-meta"><small>{text.length}자 / 500자</small></div>
      <button type="button" className="primary dialogue-check" disabled={!text.trim()} onClick={runCheck}>{result ? "다시 점검" : "대사 점검"}</button>
    </section><section className="card dialogue-card"><h2 className="dialogue-card-title"><ClipboardCheck aria-hidden="true" size={25} />점검 결과</h2>
      <div className="dialogue-results">
        {/* AI작성: 맞춤법 결과와 원문 위치를 함께 확인하고 사용자가 선택한 제안만 적용한다. */}
        <div className="dialogue-result"><h3><BookOpenText aria-hidden="true" size={19} />맞춤법·띄어쓰기</h3>{!result || stale || spellCheck.source.replace(/\s/gu, "") !== (checked || "").replace(/\s/gu, "") ? <p className="dialogue-muted">검사할 대사는 바른 서비스로 전송돼요.</p> : spellCheck.status === "loading" ? <p role="status">맞춤법을 확인하고 있어요.</p> : spellCheck.status === "error" ? <p role="status">맞춤법 검사를 불러오지 못했어요. 잠시 후 다시 점검해 주세요.</p> : spellCheck.status !== "success" ? <p className="dialogue-muted">대사를 점검해 주세요.</p> : spellCheck.result.revisedBlocks.length === 0 ? <>{spellCheck.result.revised !== spellCheck.source ? <><div className="dialogue-split-item dialogue-correction"><strong>원문</strong><span>{spellCheck.source}</span><span aria-hidden="true">→</span><strong className="dialogue-correction-revised">수정</strong><span>{spellCheck.result.revised}</span><button type="button" disabled={spellCheck.source !== checked} onClick={() => apply(spellCheck.result.revised)}>적용</button></div>{spellCheck.source !== checked && <p className="dialogue-muted">분할된 대사에 전체 교정을 적용하려면 다시 점검해 주세요.</p>}</> : <p>수정 제안이 없어요.</p>}</> : spellCheck.result.revisedBlocks.map((block, index) => {
          const original = block.origin?.content;
          const candidates = [...new Set([block.revised, ...(Array.isArray(block.revisions) ? block.revisions.map((item) => item.revised) : [])].filter((candidate) => typeof candidate === "string" && candidate !== original))];
          const canApply = findSpellingStart(spellCheck.source, checked, block) !== null;
          return <div key={index}>{candidates.length ? candidates.map((candidate, candidateIndex) => <div className="dialogue-split-item dialogue-correction" key={candidateIndex}><strong>원문</strong><span>{original || "(원문 확인 필요)"}</span><span aria-hidden="true">→</span><strong className="dialogue-correction-revised">수정</strong><span>{candidate || "(삭제)"}</span><button type="button" disabled={!canApply} onClick={() => applySpelling(block, candidate)}>적용</button></div>) : <div className="dialogue-split-item"><strong>원문</strong><span>{original || "(원문 확인 필요)"}</span></div>}{!canApply && <p className="dialogue-muted">원문 위치를 확인할 수 없어 직접 수정해 주세요.</p>}</div>;
        })}</div>
        {/* AI작성: 가독성 점검 화면을 잠시 제외한다.
        <div className="dialogue-result"><h3><Eye aria-hidden="true" size={19} />가독성 점검</h3>{!result || stale ? <p className="dialogue-muted">읽기 긴 문장이 있는지 확인해요.</p> : longSentences.length ? longSentences.map((sentence, index) => <div key={index}><p className="dialogue-prose">{sentence}</p><div className="dialogue-split-item"><strong>가독성</strong><span>28자 이상으로 한 호흡에 읽기 길 수 있어요.</span></div></div>) : <p>제안 없음</p>}</div>
        */}
        <div className="dialogue-result"><h3><Split aria-hidden="true" size={19} />말풍선 분할</h3>{!result || stale ? <p className="dialogue-muted">한 말풍선에 5줄을 목표로 대사를 나눠요.</p> : bubbles.length > 1 ? <><p>{splitApplied ? "분할을 적용했어요." : "기존 빈 줄과 문장부호를 고려해 말풍선을 나눴어요."}</p>{bubbles.map((bubble, index) => <div className="dialogue-split-item" key={index}><strong>말풍선 {index + 1}</strong><span>{bubble.replace(/\n/g, " ")}</span></div>)}{!splitApplied && <div className="dialogue-result-actions"><button type="button" onClick={applySplit}>분할 적용</button></div>}</> : <p>추가 분할 제안 없음</p>}</div>
        <div className="dialogue-result"><h3><TextQuote aria-hidden="true" size={19} />말풍선 안 줄바꿈</h3>{!result || stale ? <p className="dialogue-muted">어절과 호흡을 고려해 가운데가 넓은 형태로 나눠요.</p> : bubbles.length > 1 && !splitApplied ? <p className="dialogue-muted">말풍선 분할을 적용하면 각 말풍선에 맞춰 줄바꿈을 제안해요.</p> : <><p>둥근 말풍선 형태와 읽는 호흡을 고려해 제안해요. 문맥과 실제 말풍선 크기에 맞게 조정해 주세요.</p>{bubbles.map((bubble, index) => <div key={index}><div className="dialogue-split-item"><strong>말풍선 {index + 1}</strong></div><div className="dialogue-bubble">{bubble}</div></div>)}<div className="dialogue-result-actions"><button type="button" onClick={copyWrapped}><Copy className="dialogue-copy-icon" aria-hidden="true" size={14} />복사</button><button type="button" onClick={() => apply(wrapped)}>줄바꿈 적용</button></div>{copyNotice && <p role="status">{copyNotice}</p>}</>}</div>
      </div>
    </section></div>
  </main></div>;
}
