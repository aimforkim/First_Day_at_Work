// Draws the page from its <template> and updates it in place on every setState().
// Same small template language as homepage-design/screen.js: {{ value }}, <sc-if>, <sc-for>.
class DCLogic {
  constructor(props) { this.props = props || {}; }
  setState(change) { this.state = { ...this.state, ...change }; draw(); }
}
const root = document.querySelector('#screen');
const source = document.querySelector('#view');
const events = { onpointerdown: 1, onpointermove: 1, onpointerup: 1, onpointercancel: 1, onclick: 1 };
let logic;
const get = (path, scope) => path.trim().split('.').reduce((v, k) => v?.[k], scope);
const fill = (text, scope) => text.replace(/\{\{(.*?)\}\}/g, (_, p) => get(p, scope) ?? '');
const hole = (text) => text.match(/^\{\{([^}]*)\}\}$/)?.[1];

// Lists what a parent should contain now. The key keeps each element the same between draws,
// so a finger held on a sink stays on that sink.
function wanted(parent, scope, prefix = '', out = []) {
  parent.childNodes.forEach((node, i) => {
    const key = prefix + i;
    if (node.nodeType === 3) { if (node.data.trim()) out.push({ key, node, scope }); return; }
    if (node.nodeType !== 1) return;
    if (node.localName === 'sc-if') {
      if (get(hole(node.getAttribute('value')), scope)) wanted(node, scope, key + '.', out);
    } else if (node.localName === 'sc-for') {
      (get(hole(node.getAttribute('list')), scope) ?? []).forEach((item, n) =>
        wanted(node, { ...scope, [node.getAttribute('as')]: item }, key + '.' + n + '.', out));
    } else out.push({ key, node, scope });
  });
  return out;
}
function update(el, parent, scope) {
  const old = el._kids ?? new Map(), now = new Map();
  let place = el.firstChild;
  for (const w of wanted(parent, scope)) {
    const text = w.node.nodeType === 3;
    let kid = old.get(w.key);
    if (!kid) kid = text ? document.createTextNode('') : document.createElement(w.node.localName);
    if (text) { const t = fill(w.node.data, w.scope); if (kid.data !== t) kid.data = t; }
    else {
      for (const { name, value } of w.node.attributes) {
        if (events[name]) { kid[name] = get(hole(value), w.scope); continue; }
        const v = fill(value, w.scope);
        if (kid.getAttribute(name) !== v) kid.setAttribute(name, v);
      }
      update(kid, w.node, w.scope);
    }
    now.set(w.key, kid);
    if (kid === place) place = place.nextSibling; else el.insertBefore(kid, place);
  }
  for (const [key, kid] of old) if (!now.has(key)) kid.remove();
  el._kids = now;
}
function draw() { update(root, source.content, logic.renderVals()); }
function start(Screen) { logic = new Screen(); draw(); }
function size() {
  const k = Math.min(innerWidth / 390, innerHeight / 844);
  root.style.transform = `translate(-50%, -50%) scale(${k})`;
}
addEventListener('resize', size);
size();
