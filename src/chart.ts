import { accuracy, combine } from './engine';
import { formatDate, formatPercent, t } from './i18n';
import type { SessionRecord } from './storage';

const SVG = 'http://www.w3.org/2000/svg';
const SHOWN = 60;
const PAD = { top: 14, right: 16, bottom: 28, left: 30 };

function svg(tag: string, attrs: Record<string, string | number>, text?: string): SVGElement {
  const el = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  if (text !== undefined) el.textContent = text;
  return el;
}

/** Step chart of N per session, with a crosshair tooltip. Fills its host element. */
export function drawChart(host: HTMLElement, history: SessionRecord[]): void {
  host.replaceChildren();
  const { clientWidth: width, clientHeight: height } = host;
  if (!width || !height || !history.length) return;

  const data = history.slice(-SHOWN);
  const first = history.length - data.length + 1;
  const top = Math.max(4, ...data.map((s) => s.n + 1));
  const innerW = width - PAD.left - PAD.right;
  const innerH = height - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (data.length === 1 ? innerW / 2 : (i / (data.length - 1)) * innerW);
  const y = (n: number) => PAD.top + innerH - ((n - 1) / (top - 1)) * innerH;

  const root = svg('svg', { width, height, role: 'img', 'aria-label': t('chartLabel', { count: data.length }) });
  for (let n = 1; n <= top; n++) {
    root.append(
      svg('line', { class: 'gridline', x1: PAD.left, x2: width - PAD.right, y1: y(n), y2: y(n) }),
      svg('text', { x: PAD.left - 12, y: y(n) + 4, 'text-anchor': 'end' }, String(n)),
    );
  }

  const ticks = Math.min(data.length, Math.max(2, Math.floor(innerW / 90)));
  const labelled = new Set(
    Array.from({ length: ticks }, (_, k) => (ticks === 1 ? 0 : Math.round((k * (data.length - 1)) / (ticks - 1)))),
  );
  for (const i of labelled) root.append(svg('text', { x: x(i), y: height - 6, 'text-anchor': 'middle' }, String(first + i)));

  const path = data.map((s, i) => (i ? `H${x(i)}V${y(s.n)}` : `M${x(0)} ${y(s.n)}`)).join('');
  root.append(svg('path', { class: 'line', d: path }));
  const last = data.length - 1;
  root.append(svg('circle', { class: 'dot', cx: x(last), cy: y(data[last]!.n), r: 5 }));

  const cross = svg('line', { class: 'cross', y1: PAD.top, y2: PAD.top + innerH, visibility: 'hidden' });
  const marker = svg('circle', { class: 'dot', r: 5, visibility: 'hidden' });
  root.append(cross, marker);

  const tip = document.createElement('div');
  tip.className = 'tip';
  tip.hidden = true;
  const tipValue = document.createElement('strong');
  const tipDetail = document.createElement('span');
  tip.append(tipValue, tipDetail);
  host.append(root, tip);

  host.onpointermove = (e) => {
    const px = e.clientX - host.getBoundingClientRect().left;
    const i = Math.max(0, Math.min(last, Math.round(((px - PAD.left) / innerW) * last)));
    const s = data[i]!;
    for (const [k, v] of [['x1', x(i)], ['x2', x(i)]] as const) cross.setAttribute(k, String(v));
    marker.setAttribute('cx', String(x(i)));
    marker.setAttribute('cy', String(y(s.n)));
    cross.setAttribute('visibility', 'visible');
    marker.setAttribute('visibility', 'visible');
    tipValue.textContent = `N = ${s.n}`;
    tipDetail.textContent = `${formatPercent(accuracy(combine(s.position, s.audio)))}, ${formatDate(s.at)}`;
    tip.hidden = false;
    const w = tip.offsetWidth;
    const left = x(i) + 12 + w > width ? x(i) - 12 - w : x(i) + 12;
    tip.style.left = `${Math.max(0, left)}px`;
  };
  host.onpointerleave = () => {
    tip.hidden = true;
    cross.setAttribute('visibility', 'hidden');
    marker.setAttribute('visibility', 'hidden');
  };
}
