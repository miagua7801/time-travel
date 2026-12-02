// 짝 없는 따옴표 정리 (스토리보드 S10 '내 예측' 줄). 두 번째 여행의 고른 문장을 보여 줄 때만 쓴다: S7 지난 이야기, S10 수료증.
// 기기에 저장된 기록은 바꾸지 않는다.
// 짝이 없는 따옴표를 뺀다 (보여 줄 때만. 저장된 기록은 그대로).
// 앞 문장에서 이어진 말이면 닫는 따옴표만 붙어 있다. 짝이 맞는 따옴표와 낱말 속 아포스트로피(There’s)는 둔다.
export function tidyQuotes(text) {
  const s = String(text);
  const drop = new Set();
  const isLetter = (c) => Boolean(c) && /[A-Za-z0-9]/.test(c);
  const curly = (open, close, apostrophe) => {
    const stack = [];
    for (let i = 0; i < s.length; i++) {
      if (s[i] === open) stack.push(i);
      else if (s[i] === close) {
        if (apostrophe && isLetter(s[i - 1]) && isLetter(s[i + 1])) continue; // There’s, don’t
        if (stack.length) stack.pop(); else drop.add(i);
      }
    }
    stack.forEach((i) => drop.add(i));
  };
  curly('“', '”', false);
  curly('‘', '’', true);
  // 곧은 따옴표 "는 여는 것과 닫는 것이 같다: 개수가 홀수면, 낱말 앞에 붙은 것은 여는 것, 뒤에 붙은 것은 닫는 것으로 보고 짝 없는 하나를 뺀다
  const straight = [...s].map((c, i) => (c === '"' ? i : -1)).filter((i) => i >= 0);
  if (straight.length % 2 === 1) {
    const opens = straight.filter((i) => !s[i - 1] || /\s/.test(s[i - 1]));
    const lone = opens.length > straight.length - opens.length ? opens[opens.length - 1] : straight.find((i) => !opens.includes(i));
    drop.add(lone === undefined ? straight[straight.length - 1] : lone);
  }
  if (!drop.size) return s;
  return [...s].filter((_, i) => !drop.has(i)).join('').replace(/\s{2,}/g, ' ').trim();
}
