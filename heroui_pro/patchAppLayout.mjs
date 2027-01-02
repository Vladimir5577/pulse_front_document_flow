import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const layout = new URL('./node_modules/@heroui-pro/react/dist/components/app-layout/app-layout.js', import.meta.url);
const originalHash = '6377617f331f8eeb6da1474b12c6ae12a906848cf17101d06ec81d8d2761dfca';
const patchedHash = '4c2eed1c235f9529ae944c3812dbca17261e904432baae37fd70cd94abd10e3e';

function hash(source) {
  return createHash('sha256').update(source).digest('hex');
}

function patchAside(source) {
  const syncWidth = [
    'if(!e||!m)return;',
    'const r=()=>{let n;try{n=Number(localStorage.getItem("app-layout:aside-width"))}catch{}',
    'try{e.resize(Number.isFinite(n)&&n>80?n+"px":Number.isFinite(n)&&n>0?n+"%":a+"%")}',
    'catch(e){if(!I(e))throw e}};',
    'r();const i=requestAnimationFrame(r);window.addEventListener("app-aside-width",r);',
    'return()=>{cancelAnimationFrame(i);window.removeEventListener("app-aside-width",r)}',
  ].join('');
  const panelStart = source.lastIndexOf('collapsible:', source.indexOf('className:"app-layout__aside-panel"'));
  const layoutHooks = source.slice(0, panelStart)
    .replace(/(,ve=u)&&!\w+/, '$1')
    .replace(/(const e=R\.current;).*?(?=},\[m,t,a,j\])/, '$1' + syncWidth);
  const panel = source.slice(panelStart)
    .replace('collapsible:!0', 'collapsible:!1')
    .replace(/className:("app-layout__aside-panel")/, 'className:m?$1:"app-layout__aside-panel app-layout__aside-panel--closed"')
    .replace(/(defaultSize|maxSize|minSize):(\w),/g, '$1:m?$2:0,')
    .replace(/id:("app-layout-aside")/, 'id:m?$1:"app-layout-aside-closed"')
    .replace(/disabled:\w,/, 'disabled:!m,');
  return layoutHooks + panel;
}

if (!existsSync(layout)) {
  throw new Error('HeroUI Pro не установлен. Выполните npx heroui-pro login или задайте HEROUI_AUTH_TOKEN в CI и повторите npm ci.');
}

const source = readFileSync(layout, 'utf8');
if (hash(source) !== patchedHash) {
  if (hash(source) !== originalHash) {
    throw new Error('Изменился AppLayout из HeroUI Pro 1.1.1. Проверьте патч боковой панели перед обновлением.');
  }
  const patched = patchAside(source);
  if (hash(patched) !== patchedHash) {
    throw new Error('Не удалось применить патч боковой панели к AppLayout. Файл остался без изменений.');
  }
  writeFileSync(layout, patched);
}
