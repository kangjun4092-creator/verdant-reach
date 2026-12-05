// morph.js — HTML 문자열을 기존 DOM에 '제자리 갱신'으로 반영(12/05 3차 QA: 장비 창이 틱마다 통째로 다시 만들어져 전투 중 클릭이 빗나감).
// 규칙: 같은 자리의 같은 태그면 속성·글자만 바꾸고 자식으로 내려간다. 태그가 다르면 그 자리만 교체. 그래서 사용자가 누르는 중인 버튼·스크롤·호버가 유지된다.
// 한계: 자식은 순서(인덱스)로 맞춘다(키 기반 아님) — 목록 중간에 칸이 생기면 뒤 칸들이 한 칸씩 갱신될 뿐 깨지지 않는다.
export function morphHtml(root, html) {
  const t = document.createElement('template'); t.innerHTML = html;
  morphKids(root, t.content);
}
function syncAttrs(a, b) {
  for (const n of [...a.attributes].map((x) => x.name)) if (!b.hasAttribute(n)) a.removeAttribute(n);
  for (const { name, value } of b.attributes) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
}
function morphKids(a, b) {
  const nb = b.childNodes.length;
  for (let i = 0; i < nb; i++) {
    const x = a.childNodes[i], y = b.childNodes[i];
    if (!x) { a.appendChild(y.cloneNode(true)); continue; }
    if (x.nodeType !== y.nodeType || (x.nodeType === 1 && x.tagName !== y.tagName)) { a.replaceChild(y.cloneNode(true), x); continue; }
    if (x.nodeType === 3 || x.nodeType === 8) { if (x.nodeValue !== y.nodeValue) x.nodeValue = y.nodeValue; continue; }
    syncAttrs(x, y); morphKids(x, y);
  }
  while (a.childNodes.length > nb) a.removeChild(a.lastChild);
}
