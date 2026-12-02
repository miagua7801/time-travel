// S10 수료증 (스토리보드 6장 S10 · 수료증 시안 B, docs/ARCHITECTURE.md 3.2·3.5·3.6)
// 위에 [본부] 문구. 왼쪽 이중 테두리 증서: 나비, TIME TRAVEL, 견습 가이드 수료증, 반·번호, 수료 문장, 장면 카드 3×2, 수료한 날짜.
// 오른쪽 '훈련 기록': 연회색 상자 3개 — 위 예측(두 번째 여행은 예측 자리에서 고른 문장), 아래 왼쪽 관찰 일지, 아래 오른쪽 ★ 도전.
// 기록이 없는 상자는 숨긴다. 여기서 엔딩을 본 것으로 저장하고 결과를 보낸다.
// 단추: 단서 수첩 보고 전에는 "되감기" 하나. 보고한 뒤에는 "수료증 저장"(주 단추)과 "길 지도"(S4).
// 보고 전(두 여행 모두): 1초 뒤 장비 점검 모양으로 "되감기"를 가리키며 [본부] 문구. 화면을 어둡게 덮지 않고,
// 수료증을 가리지 않게 단추 왼쪽 같은 높이에 둔다. "되감기"를 누를 때까지 남는다. 단추 테두리는 1초 빛난 뒤 강조색으로 남는다.
// 완료 상자의 "수료증 저장"으로 오면(opts.save) 바로 저장을 시작한다.
import { el, say, button, img, later, onLeave } from '../ui.js';
import { makeGuide } from '../parts/guide.js';
import { line } from '../text.js';
import { saveRecord, today } from '../state.js';
import { getScene, getStory } from '../content.js';
import { queueResult, queueCertificate } from '../send.js';
import { SCENES, MOODS, PREDICTS } from '../../data/scenes.js';
import { openCards } from '../parts/cardview.js';
import { saveCertificate } from '../parts/certimage.js';

function lineText(sceneNo, d) {
  const data = getScene(sceneNo);
  const ln = data && data.lines.find((x) => x.d === d);
  return ln ? ln.chunks.map((c) => c.text).join(' ') : '';
}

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

// 'YYYY-MM-DD' → '2026. 11. 24.'
function dateText(day) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day || '');
  return m ? `${m[1]}. ${Number(m[2])}. ${Number(m[3])}.` : '';
}

const label = (tag, id, values, className) => {
  const n = el(tag, { className: className || '', textContent: line(id, values) });
  n.dataset.copy = id;
  return n;
};

export function renderCertificate(root, { go, app, opts = {} }) {
  const rec = app.rec;
  const story = getStory();
  // 엔딩을 본 것으로 저장한다. 수료한 날짜는 처음 수료한 날로 한 번만 정한다(다시 열어도 같음).
  const firstEnd = !rec.flags.ended;
  if (!rec.flags.ended || !rec.endDay) {
    rec.flags.ended = true;
    if (!rec.endDay) rec.endDay = today();
    saveRecord(rec);
  }
  queueResult(rec);
  // 두 번째 여행은 엔딩 전에 단서 수첩을 보고할 수 있다. 그때는 처음 수료증이 열릴 때 교사용 복사본을 보낸다.
  if (firstEnd && rec.flags.reported) queueCertificate(rec);

  const head = say('s10.done', {}, 'h1');

  // ----- 왼쪽: 증서 -----
  const box = el('section', { className: 'cert' });
  // 장면 카드: 누르면 카드 보기 창에서 뒤집힌 카드(핵심 문장)가 크게 보인다
  const cards = el('ol', { className: 'cert-cards' }, ...SCENES.map((s) => {
    const b = el('button', { type: 'button', className: 'cert-card media' }, img(`assets/img/cards/${s.img}.webp`, '', line(`card.${s.card}`)));
    b.dataset.scene = String(s.n);
    b.addEventListener('click', () => openCards(box, SCENES.map((x) => x.n), { focusCard: s.n, onClose: () => { if (b.isConnected) b.focus(); } }));
    return el('li', {}, b);
  }));
  const paper = el('section', { className: 'cert-paper' },
    img('assets/img/butterfly_rest.webp', 'cert-butterfly media', ''),
    label('span', 's10.brand', {}, 'cert-brand'),
    label('h2', 's10.name', {}, 'cert-name'),
    el('p', { className: 'cert-who', textContent: line('s0.who', { cls: rec.cls, num: rec.num }) }),
    label('p', 's10.passed', {}, 'cert-passed'),
    cards,
    label('p', 's10.sign', { date: dateText(rec.endDay) }, 'cert-sign'));
  paper.querySelector('.cert-brand').lang = 'en';
  paper.setAttribute('aria-label', line('s10.name'));

  // ----- 오른쪽: 훈련 기록 -----
  // 첫 여행: 내 예측과 실제로 일어난 일 (맞았다 틀렸다는 표시하지 않는다).
  // 두 번째 여행: 결말을 알려 준 문장 — 장면 / 내가 고른 문장 / 내 이유 (장면 2·4·5). "없다"는 "없다", 비운 이유는 빈칸.
  // 기록이 없는 줄("장면 5부터"로 온 학생 등)은 숨긴다.
  const rows = [];
  for (const id of ['p1', 'p2', 'p3']) {
    if (rec.trip === 2) {
      const p = rec.picks[id];
      if (!p) continue;
      rows.push(el('tr', {},
        el('th', { scope: 'row', textContent: line('s10.sceneNo', { n: PREDICTS[id].scene }) }),
        el('td', { className: 'cert-mine', lang: p.d === null ? 'ko' : 'en', textContent: p.d === null ? line('btn.none') : tidyQuotes(lineText(PREDICTS[id].scene, p.d)) }),
        // 내 이유는 두 줄까지(저장 그림은 칸이 넓어 세 줄). 넘치면 아래 상자가 화면 밖으로 밀려나므로 줄임표로 줄인다
        el('td', { className: 'cert-why' }, el('span', { className: 'cert-why-text', textContent: String(p.why || '') }))));
      continue;
    }
    if (!rec.predict[id]) continue;
    rows.push(el('tr', {},
      el('th', { scope: 'row', textContent: line(`s10.${id}`) }),
      el('td', { className: 'cert-mine', textContent: line(`${id}.${rec.predict[id]}`) }),
      el('td', { className: 'cert-real', textContent: line(`s10.${id}Real`) })));
  }
  const heads = rec.trip === 2 ? ['s10.colScene', 's10.colPick', 's10.colWhy'] : ['s10.colQ', 's10.colMine', 's10.colReal'];
  const predictBox = rows.length ? el('section', { className: 'cert-box cert-predict-box' },
    label('h3', rec.trip === 2 ? 's10.endTitle' : 's10.predictTitle'),
    el('table', { className: 'cert-predicts' },
      el('thead', {}, el('tr', {}, ...heads.map((id) => { const th = label('th', id); th.scope = 'col'; return th; }))),
      el('tbody', {}, ...rows))) : null;

  // 관찰 일지: 정답 카드가 화살표로 이어진다. 처음에 다른 카드를 고른 기록(예전 방식 포함)이어도 정답 카드를 보인다.
  // 기록이 없는 칸("장면 5부터"로 온 학생의 ①②)은 숨긴다.
  const moods = [];
  for (const id of ['m1', 'm2', 'm3']) {
    if (!rec.mood[id]) continue;
    const key = MOODS[id].answer;
    if (moods.length) {
      const arrow = el('li', { className: 'cert-arrow', textContent: '→' });
      arrow.setAttribute('aria-hidden', 'true');
      moods.push(arrow);
    }
    moods.push(el('li', { className: 'cert-mood' },
      img(`assets/img/mood/mood_${key}.webp`, 'cert-mood-img', ''),
      el('span', { className: 'cert-mood-word', lang: 'en', textContent: key }),
      el('span', { className: 'cert-mood-ko', textContent: line(`mood.${key}`) }),
      el('span', { className: 'cert-mood-scene', textContent: line('s10.sceneNo', { n: MOODS[id].scene }) })));
  }
  const moodBox = moods.length ? el('section', { className: 'cert-box cert-mood-box' + (moods.length === 1 ? ' single-mood' : '') },
    label('h3', 's10.moodTitle'),
    el('ol', { className: 'cert-moods' }, ...moods)) : null;

  // ★ 도전: 쓴 답만. 제목 옆에 "(n)개 보고". 답은 두 줄까지(저장 그림은 세 줄), 넘치면 "…" — 수료증 화면에 스크롤이 생기지 않게
  const stars = SCENES.filter((s) => s.star && rec.star[s.star]).map((s) => el('div', { className: 'cert-star' },
    el('dt', { textContent: line('s10.sceneNo', { n: s.n }) }),
    el('dd', {}, el('span', { className: 'cert-clamp', textContent: rec.star[s.star] }))));
  const starBox = stars.length ? el('section', { className: 'cert-box cert-star-box' },
    el('h3', {}, label('span', 's10.starTitle'), ' ', label('span', 's10.starCount', { n: stars.length }, 'cert-star-count')),
    el('dl', { className: 'cert-stars' }, ...stars)) : null;

  const lowerBoxes = [moodBox, starBox].filter(Boolean);
  const lower = lowerBoxes.length ? el('div', { className: 'cert-lower' + (lowerBoxes.length === 1 ? ' single' : '') }, ...lowerBoxes) : null;
  // 답이 길면 이 칸 안에서만 굴러가고 아래 단추를 덮지 않는다
  const record = el('section', { className: 'cert-record' }, label('h2', 's10.record', {}, 'cert-record-title'), predictBox, lower);

  // 보고 전: "되감기" 하나. 길 지도로 가는 단추는 없다(되감기에 들어간 뒤 길 지도가 열린다).
  // 보고 뒤: "수료증 저장"(주 단추)과 "길 지도"(S4). 저장 결과 문구는 단추 줄 왼쪽에 나와 수료증을 가리지 않는다.
  const status = el('div', { className: 'status cert-status', role: 'status' });
  let buttons;
  let save = null;
  if (rec.flags.reported) {
    let busy = false;
    save = async () => {
      if (busy) return;
      busy = true;
      status.replaceChildren();
      queueCertificate(rec); // 교사용 복사본. 학생 화면에는 알리지 않는다
      try {
        await saveCertificate(rec);
        // 다운로드가 막혀도 앱이 알아채지 못할 수 있으므로, 저장 뒤 문구 아래에 작은 글씨로 항상 화면 찍기 안내를 함께 보인다
        if (status.isConnected) {
          const hint = say('s10.saveHint');
          hint.classList.add('cert-hint');
          status.replaceChildren(say('s10.saved'), hint);
        }
      } catch (e) {
        if (status.isConnected) status.replaceChildren(say('s10.saveFail'));
      } finally {
        busy = false;
      }
    };
    buttons = [button('btn.certSave', save, 'primary'), button('btn.map', () => go('s4'), '')];
  } else {
    buttons = [button('btn.rewind', () => go('s11'), 'primary')];
  }
  const rewind = rec.flags.reported ? null : buttons[0];

  box.append(head, el('div', { className: 'cert-body' }, paper, record), el('div', { className: 'btn-row cert-buttons' }, status, ...buttons));
  box.dataset.trip = String(rec.trip);
  root.append(box);
  if (!story) box.dataset.empty = 'true';
  if (save && opts.save) save();
  if (rewind) {
    later(1000, () => {
      rewind.classList.add('cue');
      const hint = makeGuide(box, { dim: false, steps: [{ no: 0, copy: 's10.goRewind', target: () => rewind, sides: ['left'], mid: true }] });
      hint.start();
      onLeave(() => hint.end());
    });
  }
  return head;
}
