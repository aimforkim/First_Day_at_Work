// Draws a page from its <template>. setState() redraws it.
class DCLogic {
  props = {};
  setState(change) {
    Object.assign(this.state = { ...this.state }, typeof change === 'function' ? change(this.state) : change);
    draw();
  }
}
const root = document.querySelector('#screen');
const source = document.querySelector('#view');
let logic;
const get = (path, scope) => path.trim().split('.').reduce((v, k) => v?.[k], scope);
const fill = (text, scope) => text.replace(/\{\{(.*?)\}\}/g, (_, p) => get(p, scope) ?? '');
const hole = (text) => text.match(/^\{\{(.*?)\}\}$/)?.[1];
function build(node, scope, out) {
  if (node.nodeType === 3) { out.append(fill(node.data, scope)); return; }
  if (node.nodeType !== 1) return;
  const name = node.localName;
  if (name === 'sc-if') {
    if (get(hole(node.getAttribute('value')), scope)) node.childNodes.forEach((n) => build(n, scope, out));
    return;
  }
  if (name === 'sc-for') {
    for (const item of get(hole(node.getAttribute('list')), scope) ?? [])
      node.childNodes.forEach((n) => build(n, { ...scope, [node.getAttribute('as')]: item }, out));
    return;
  }
  const el = node.cloneNode(false);
  for (const { name: key, value } of [...node.attributes]) {
    if (key === 'onclick') { el.removeAttribute(key); el.onclick = get(hole(value), scope); }
    else if (value.includes('{{')) el.setAttribute(key, fill(value, scope));
  }
  node.childNodes.forEach((n) => build(n, scope, el));
  out.append(el);
}
function draw() {
  const before = [...root.querySelectorAll('button, a')].indexOf(document.activeElement);
  const next = document.createDocumentFragment();
  source.content.childNodes.forEach((n) => build(n, logic.renderVals(), next));
  root.replaceChildren(next);
  if (before >= 0) root.querySelectorAll('button, a')[before]?.focus({ preventScroll: true });
}
function start(Screen) { logic = new Screen(); draw(); }
