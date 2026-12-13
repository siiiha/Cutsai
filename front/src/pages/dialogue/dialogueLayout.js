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
export function suggestLines(value, preferFour = true) {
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

// AI작성: 문장 끝과 쉼표를 우선하고 긴 대사는 자연스러운 호흡에서 분리한다.
export function suggestBubbles(value) {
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

