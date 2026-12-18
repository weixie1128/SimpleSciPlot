'use strict';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ===== 全站渐变与纹理填充 =====
 * 颜色参数保持同一个键：纯色仍是 #rrggbb；渐变色写作 grad:<presetId>，
 * 自定义渐变写作 grad:custom:<角度>:<色1>,<色2>[,<色3>]，
 * 双色纹理写作 pattern:<类型>:<底色>:<纹理色>。
 * 渲染时在执行 innerHTML 之前，把 fill/stroke 上的 grad:/pattern: 说明替换成
 * SVG <linearGradient>/<pattern> 引用，因此所有模块共用同一套实现，
 * 导出的 PNG/SVG 也自动带上渐变或纹理。
 */
const PAINT_PRESETS = [
  {id:'viridis',name:'Viridis 翠绿黄',angle:0,stops:['#440154','#414487','#2a788e','#22a884','#7ad151','#fde725']},
  {id:'plasma',name:'Plasma 紫粉黄',angle:0,stops:['#0d0887','#6a00a8','#b12a90','#e16462','#fca636','#f0f921']},
  {id:'inferno',name:'Inferno 黑红黄',angle:0,stops:['#000004','#420a68','#932667','#dd513a','#fca50a','#fcffa4']},
  {id:'magma',name:'Magma 黑紫粉',angle:0,stops:['#000004','#3b0f70','#8c2981','#de4968','#fe9f6d','#fcfdbf']},
  {id:'cividis',name:'Cividis 蓝灰黄',angle:0,stops:['#00204c','#414d6b','#7c7b78','#b9ac70','#ffea46']},
  {id:'blues',name:'Blues 单色蓝',angle:0,stops:['#f7fbff','#c6dbef','#6baed6','#2171b5','#08306b']},
  {id:'greens',name:'Greens 单色绿',angle:0,stops:['#f7fcf5','#c7e9c0','#74c476','#238b45','#00441b']},
  {id:'reds',name:'Reds 单色红',angle:0,stops:['#fff5f0','#fcbba1','#fb6a4a','#cb181d','#67000d']},
  {id:'ylgnbu',name:'YlGnBu 黄绿蓝',angle:0,stops:['#ffffd9','#c7e9b4','#41b6c4','#225ea8','#081d58']},
  {id:'ylorrd',name:'YlOrRd 黄橙红',angle:0,stops:['#ffffb2','#fed976','#fd8d3c','#e31a1c','#800026']},
  {id:'orrd',name:'OrRd 橙红',angle:0,stops:['#fff7ec','#fdd49e','#fc8d59','#d7301f','#7f0000']},
  {id:'bupu',name:'BuPu 蓝紫',angle:0,stops:['#f7fcfd','#bfd3e6','#8c96c6','#88419d','#4d004b']},
  {id:'gnbu',name:'GnBu 绿蓝',angle:0,stops:['#f7fcf0','#ccebc5','#7bccc4','#2b8cbe','#084081']},
  {id:'rdbu',name:'RdBu 红蓝双向',angle:0,stops:['#b2182b','#ef8a62','#f7f7f7','#67a9cf','#2166ac']},
  {id:'rdylbu',name:'RdYlBu 红黄蓝双向',angle:0,stops:['#d73027','#fdae61','#ffffbf','#abd9e9','#4575b4']},
  {id:'spectral',name:'Spectral 光谱双向',angle:0,stops:['#d53e4f','#fc8d59','#fee08b','#e6f598','#99d594','#3288bd']},
  {id:'coolwarm',name:'Coolwarm 冷暖双向',angle:0,stops:['#3b4cc0','#8f9fe0','#dddddd','#f0a08a','#b40426']},
  {id:'puor',name:'PuOr 紫橙双向',angle:0,stops:['#7f3b08','#fdb863','#f7f7f7','#b2abd2','#542788']},
  {id:'brbg',name:'BrBG 棕绿双向',angle:0,stops:['#8c510a','#d8b365','#f5f5f5','#80cdc1','#01665e']},
  {id:'naturesci',name:'Nature 深蓝-青',angle:45,stops:['#3C5488','#4DBBD5','#00A087']},
  {id:'sciencesun',name:'Science 珊瑚金',angle:45,stops:['#E64B35','#F39B7F','#FDB462']},
  {id:'ocean',name:'深海青蓝',angle:0,stops:['#0B4F6C','#01BAEF']},
  {id:'forest',name:'森林绿',angle:0,stops:['#1B4332','#40916C','#95D5B2']},
  {id:'sunset',name:'落日橙红',angle:0,stops:['#F4A261','#E76F51','#9B2226']},
  {id:'royalpurple',name:'皇家紫',angle:45,stops:['#3A0CA3','#7209B7','#B5179E']},
  {id:'monoink',name:'墨色单色',angle:0,stops:['#111111','#888888','#e6e6e6']}
];
const PAINT_PRESET_MAP = new Map(PAINT_PRESETS.map(p => [p.id, p]));
const PATTERN_PRESETS = [
  {id:'diagonal',name:'斜线'},
  {id:'diagonalBack',name:'反斜线'},
  {id:'crosshatch',name:'交叉线'},
  {id:'dots',name:'点阵'},
  {id:'grid',name:'网格'},
  {id:'horizontal',name:'水平线'},
  {id:'vertical',name:'垂直线'},
  {id:'checker',name:'棋盘'},
  {id:'waves',name:'波浪'},
  {id:'diamonds',name:'菱形'}
];
const PATTERN_PRESET_MAP = new Map(PATTERN_PRESETS.map(p => [p.id, p]));
function isGradientPaint(v){return typeof v==='string'&&v.slice(0,5)==='grad:'}
function isPatternPaint(v){return typeof v==='string'&&v.slice(0,8)==='pattern:'}
function isPaintValue(v){return typeof v==='string'&&(/^#/.test(v)||isGradientPaint(v)||isPatternPaint(v))}
function patternColor(v,fallback){return /^#[0-9a-f]{6}$/i.test(String(v||''))?v:fallback}
function patternInk(bg){const n=parseInt(String(bg||'#ffffff').slice(1),16),r=(n>>16)&255,g=(n>>8)&255,b=n&255;return .299*r+.587*g+.114*b<150?'#ffffff':'#000000'}
function patternSolidColor(v){const p=parsePatternPaint(v),n=parseInt(String(p.bg||'#ffffff').slice(1),16),r=(n>>16)&255,g=(n>>8)&255,b=n&255;return .299*r+.587*g+.114*b<150?p.bg:p.fg}
function makePattern(type,bg,fg){return `pattern:${PATTERN_PRESET_MAP.has(type)?type:'diagonal'}:${patternColor(bg,'#ffffff')}:${patternColor(fg,'#000000')}`}
function parsePatternPaint(v){
  const parts=String(v||'').split(':'),type=PATTERN_PRESET_MAP.has(parts[1])?parts[1]:'diagonal';
  return {type,bg:patternColor(parts[2],'#ffffff'),fg:patternColor(parts[3],'#000000')};
}
function patternTile(spec){
  const p=parsePatternPaint(spec),fg=p.fg,bg=p.bg,stroke=`fill="none" stroke="${fg}" stroke-width="1.25"`;
  let body='';
  if(p.type==='diagonal')body=`<path d="M-3 3L3-3 M0 12L12 0 M9 15L15 9" ${stroke}/>`;
  else if(p.type==='diagonalBack')body=`<path d="M-3 9L3 15 M0 0L12 12 M9-3L15 3" ${stroke}/>`;
  else if(p.type==='crosshatch')body=`<path d="M-3 3L3-3 M0 12L12 0 M9 15L15 9 M-3 9L3 15 M0 0L12 12 M9-3L15 3" ${stroke}/>`;
  else if(p.type==='dots')body=`<circle cx="3" cy="3" r="1.25" fill="${fg}"/><circle cx="9" cy="9" r="1.25" fill="${fg}"/>`;
  else if(p.type==='grid')body=`<path d="M0 0H12 M0 0V12" ${stroke}/>`;
  else if(p.type==='horizontal')body=`<path d="M0 3H12 M0 9H12" ${stroke}/>`;
  else if(p.type==='vertical')body=`<path d="M3 0V12 M9 0V12" ${stroke}/>`;
  else if(p.type==='checker')body=`<path d="M0 0H6V6H0Z M6 6H12V12H6Z" fill="${fg}"/>`;
  else if(p.type==='waves')body=`<path d="M-6 3Q-3 0 0 3T6 3T12 3T18 3 M-6 9Q-3 6 0 9T6 9T12 9T18 9" ${stroke}/>`;
  else if(p.type==='diamonds')body=`<path d="M6 1L11 6L6 11L1 6Z" ${stroke}/>`;
  return `<rect width="12" height="12" fill="${bg}"/>${body}`;
}
function patternCss(v){
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 12 12">${patternTile(v)}</svg>`;
  return `url(data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)})`;
}
function parseGradientPaint(v){
  const raw=String(v||'').slice(5);
  if(raw.startsWith('custom:')){
    const parts=raw.split(':'),angle=Number(parts[1]),stops=String(parts[2]||'').split(',').filter(Boolean);
    return {angle:Number.isFinite(angle)?angle:0,stops:stops.length?stops:['#3C5488','#00A087']};
  }
  const p=PAINT_PRESET_MAP.get(raw)||PAINT_PRESETS[0];
  return {angle:Number.isFinite(Number(p.angle))?Number(p.angle):90,stops:p.stops.slice()};
}
function paintLabel(v){
  if(isPatternPaint(v)){const p=parsePatternPaint(v);return `纹理 · ${PATTERN_PRESET_MAP.get(p.type).name}`}
  if(!isGradientPaint(v))return v;
  const raw=String(v).slice(5);
  const p=PAINT_PRESET_MAP.get(raw);
  return p?`渐变 · ${p.name}`:'渐变 · 自定义';
}
function gradientCss(v){
  const g=parseGradientPaint(v),n=Math.max(1,g.stops.length-1);
  return `linear-gradient(${g.angle}deg,${g.stops.map((c,i)=>`${c} ${(i/n*100).toFixed(1)}%`).join(',')})`;
}
function paintCss(v){return isGradientPaint(v)?gradientCss(v):(isPatternPaint(v)?patternCss(v):(v||'#ffffff'))}
// 3D 侧面、文字对比度和颜色插值使用代表纯色；实际 SVG 填充仍保留渐变或纹理。
function paintSolid(v){
  if(isPatternPaint(v))return parsePatternPaint(v).bg;
  if(!isGradientPaint(v))return v;
  const g=parseGradientPaint(v);return g.stops[Math.min(g.stops.length-1,Math.floor(g.stops.length/2))]||'#888888';
}
function gradientVector(angle){
  const a=(Number(angle)||0)*Math.PI/180,dx=Math.sin(a),dy=-Math.cos(a);
  const f=n=>Number(n.toFixed(4));
  return {x1:f(.5-dx/2),y1:f(.5-dy/2),x2:f(.5+dx/2),y2:f(.5+dy/2)};
}
let sspGradSeq=0;
function fixDegenerateGradients(root){
  const host=(root&&root.querySelectorAll)?root:document;
  host.querySelectorAll('[fill^="url(#sspGrad"],[stroke^="url(#sspGrad"]').forEach(el=>{
    if(!el.isConnected)return;
    let bb;try{bb=el.getBBox()}catch(_e){return}
    if(bb.width>0&&bb.height>0)return;
    ['fill','stroke'].forEach(attr=>{
      const ref=el.getAttribute(attr);
      if(!ref||ref.indexOf('url(#sspGrad')!==0)return;
      const grad=document.getElementById(ref.slice(5,-1));
      if(!grad)return;
      const angle0=parseGradientPaint(grad.getAttribute('data-paint')||'').angle;
      const norm=((angle0%180)+180)%180;
      const angle=norm<1?90:(Math.abs(norm-90)<1?0:angle0); // 竖渐变落到水平线 → 横向；横渐变落到竖线 → 竖向
      const v=gradientVector(angle),w=Math.max(bb.width,.01),h=Math.max(bb.height,.01);
      const clone=grad.cloneNode(true),nid='sspGradFix'+(++sspGradSeq);
      clone.id=nid;
      clone.setAttribute('gradientUnits','userSpaceOnUse');
      clone.setAttribute('x1',(bb.x+v.x1*w).toFixed(1));clone.setAttribute('y1',(bb.y+v.y1*h).toFixed(1));
      clone.setAttribute('x2',(bb.x+v.x2*w).toFixed(1));clone.setAttribute('y2',(bb.y+v.y2*h).toFixed(1));
      grad.parentNode.appendChild(clone);
      el.setAttribute(attr,`url(#${nid})`);
    });
  });
}
function materializeSvgGradients(svg){
  if(typeof svg!=='string'||(svg.indexOf('grad:')===-1&&svg.indexOf('pattern:')===-1))return svg;
  const map=new Map();let defs='';
  const idFor=spec=>{
    if(map.has(spec))return map.get(spec);
    const pattern=isPatternPaint(spec),id=(pattern?'sspPattern':'sspGrad')+(++sspGradSeq);map.set(spec,id);
    if(pattern)defs+=`<pattern id="${id}" data-paint="${spec}" width="12" height="12" patternUnits="userSpaceOnUse">${patternTile(spec)}</pattern>`;
    else{
      const g=parseGradientPaint(spec),v=gradientVector(g.angle),n=Math.max(1,g.stops.length-1);
      const stops=g.stops.map((c,i)=>`<stop offset="${(i/n*100).toFixed(2)}%" stop-color="${c}"/>`).join('');
      defs+=`<linearGradient id="${id}" data-paint="${spec}" x1="${v.x1}" y1="${v.y1}" x2="${v.x2}" y2="${v.y2}">${stops}</linearGradient>`;
    }
    return id;
  };
  let out=svg.replace(/(\b(?:fill|stroke))=(['"])((?:grad|pattern):[^'"]*)\2/g,(m,attr,q,spec)=>`${attr}="url(#${idFor(spec)})"`);
  out=out.replace(/((?:^|[;"'\s])(?:fill|stroke)\s*:\s*)((?:grad|pattern):[^;"'}]+)/g,(m,pre,spec)=>pre+`url(#${idFor(spec)})`);
  if(!defs)return out;
  return out.replace(/<svg\b[^>]*>/,m=>m+`<defs>${defs}</defs>`);
}
function paintifyHtml(html){
  if(html.indexOf('type="color"')!==-1||html.indexOf("type='color'")!==-1){
    html=html.replace(/<input\b[^>]*>/gi,m=>{
      if(!/\btype=(['"])color\1/i.test(m))return m;
      let out=m.replace(/\btype=(['"])color\1/i,'type="text"');
      if(!/\bdata-paint-native\b/.test(out))out=out.replace(/>$/, ' data-paint-native="1">');
      return out;
    });
  }
  if(html.indexOf('grad:')!==-1||html.indexOf('pattern:')!==-1){
    html=html.replace(/(background\s*:\s*)((?:grad|pattern):[^;"'}>]+)/g,(m,p,spec)=>p+paintCss(spec));
  }
  return html;
}
function refreshPaintChip(input){
  const wrap=input.closest('.paint-ctl');if(!wrap)return;
  const chip=wrap.querySelector('.paint-chip');if(!chip)return;
  const grad=isGradientPaint(input.value),pattern=isPatternPaint(input.value);
  chip.style.background=paintCss(input.value);
  chip.classList.toggle('is-gradient',grad);
  chip.classList.toggle('is-pattern',pattern);
  chip.dataset.paintValue=input.value;
  chip.title=(grad||pattern)?`${paintLabel(input.value)}（点击修改）`:`${input.value||'颜色'}（点击修改，可改渐变或纹理）`;
  wrap.classList.toggle('is-gradient',grad);
  wrap.classList.toggle('is-pattern',pattern);
}
function enhancePaintControls(root){
  if(!root||!root.querySelectorAll)return;
  root.querySelectorAll('input[data-paint-native]').forEach(inp=>{
    if(inp.dataset.paintReady==='1')return;
    inp.dataset.paintReady='1';
    const wrap=document.createElement('span');wrap.className='paint-ctl';
    inp.parentNode.insertBefore(wrap,inp);
    wrap.appendChild(inp);
    const chip=document.createElement('button');
    chip.type='button';chip.className='paint-chip';chip.setAttribute('aria-label','选择纯色、渐变色或纹理填充');
    wrap.appendChild(chip);
    chip.addEventListener('click',ev=>{ev.preventDefault();ev.stopPropagation();openPaintPopover(inp,chip)});
    inp.addEventListener('input',()=>refreshPaintChip(inp));
    inp.addEventListener('change',()=>refreshPaintChip(inp));
    refreshPaintChip(inp);
  });
}
let paintPop=null,paintPopTarget=null;
function injectPaintStyles(){
  if(document.getElementById('paint-ui-styles'))return;
  const st=document.createElement('style');st.id='paint-ui-styles';
  st.textContent='.paint-ctl{display:inline-flex;align-items:center;width:100%;min-width:0}'
    +'.paint-ctl input.paint-native{display:none!important}'
    +'.paint-chip{width:100%;min-width:28px;height:30px;border:1px solid #cbd8d3;border-radius:7px;padding:2px;cursor:pointer;background:#fff;position:relative;overflow:hidden;box-shadow:inset 0 0 0 1px rgba(0,0,0,.06)}'
    +'.paint-chip:hover{border-color:#4f9c86;box-shadow:inset 0 0 0 1px rgba(0,0,0,.06),0 0 0 2px rgba(79,156,134,.15)}'
    +'.paint-chip.is-gradient:after,.paint-chip.is-pattern:after{content:"";position:absolute;right:2px;bottom:2px;width:9px;height:9px;border-radius:2px;background:#fff;box-shadow:0 0 0 1px rgba(0,0,0,.18);opacity:.9}'
    +'.paint-pop{position:fixed;z-index:10000;width:330px;max-height:72vh;overflow:auto;background:#fff;border:1px solid #cbd8d3;border-radius:12px;box-shadow:0 18px 44px rgba(16,42,34,.2);padding:12px;display:none}'
    +'.paint-pop.open{display:block}'
    +'.paint-pop-head{display:flex;align-items:center;justify-content:space-between;font-size:13px;color:#1d3b33;margin-bottom:8px}'
    +'.paint-pop-close{border:none;background:#f1f5f3;width:24px;height:24px;border-radius:6px;cursor:pointer;font-size:15px;line-height:1;color:#4b625a}'
    +'.paint-pop-sec{border-top:1px solid #edf2f0;padding-top:9px;margin-top:9px}'
    +'.paint-sec-title{display:block;font-size:12px;font-weight:700;color:#3d574f;margin-bottom:7px}'
    +'.paint-solid{display:flex;gap:8px;align-items:center}'
    +'.paint-solid input[type=color]{width:52px;height:34px;padding:2px;border:1px solid #cbd8d3;border-radius:7px;background:#fff}'
    +'.paint-solid input[type=text]{flex:1;min-width:0;border:1px solid #cbd8d3;border-radius:7px;padding:7px 9px;font-size:12px;color:#223b34}'
    +'.paint-presets{display:grid;grid-template-columns:1fr 1fr;gap:6px}'
    +'.paint-preset{position:relative;height:34px;border:1px solid #d6e0dc;border-radius:8px;cursor:pointer;overflow:hidden;padding:0}'
    +'.paint-preset span{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:700;color:#fff;text-shadow:0 1px 2px rgba(0,0,0,.55),0 0 6px rgba(0,0,0,.35);letter-spacing:.2px}'
    +'.paint-preset:hover{box-shadow:0 0 0 2px rgba(79,156,134,.35)}'
    +'.popover-grads{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;margin:4px 0 7px}'
    +'.popover-grads button{height:22px;border:1px solid rgba(0,0,0,.12);border-radius:4px;cursor:pointer;padding:0}'
    +'.popover-grads button:hover{box-shadow:0 0 0 2px rgba(79,156,134,.4)}'
    +'.paint-custom{display:flex;gap:8px;align-items:center;margin-bottom:8px}'
    +'.paint-custom input[type=color]{width:48px;height:32px;padding:2px;border:1px solid #cbd8d3;border-radius:7px;background:#fff}'
    +'.paint-custom select{flex:1;min-width:0;border:1px solid #cbd8d3;border-radius:7px;padding:6px 8px;font-size:12px;background:#fff;color:#223b34}'
    +'.paint-apply{width:100%;height:32px;border:1px solid #2f7a63;border-radius:8px;background:#2f7a63;color:#fff;font-size:12px;font-weight:700;cursor:pointer}'
    +'.paint-apply:hover{background:#276a56}'
    +'.paint-patterns{display:grid;grid-template-columns:repeat(5,1fr);gap:6px;margin-bottom:9px}'
    +'.paint-pattern{height:48px;border:1px solid #d6e0dc;border-radius:7px;cursor:pointer;padding:0;background-color:#fff;position:relative;overflow:hidden}'
    +'.paint-pattern span{position:absolute;left:1px;right:1px;bottom:1px;padding:2px 0;background:rgba(255,255,255,.88);color:#263b34;font-size:9px;font-weight:700;text-align:center}'
    +'.paint-pattern:hover,.paint-pattern.active{box-shadow:0 0 0 2px rgba(79,156,134,.42);border-color:#4f9c86}'
    +'.paint-pattern-colors{display:flex;gap:10px;align-items:center;margin:7px 0}'
    +'.paint-pattern-colors label{flex:1;display:flex;align-items:center;gap:6px;font-size:11px;color:#3d574f}'
    +'.paint-pattern-colors input{width:42px;height:30px;padding:2px;border:1px solid #cbd8d3;border-radius:6px;background:#fff}'
    +'.paint-pattern-note{font-size:10px;line-height:1.45;color:#6c7d76;margin:4px 0 0}';
  document.head.appendChild(st);
}
function ensurePaintPopover(){
  if(paintPop)return paintPop;
  injectPaintStyles();
  paintPop=document.createElement('div');paintPop.className='paint-pop';paintPop.id='paintPop';
  paintPop.insertAdjacentHTML('beforeend',
    '<div class="paint-pop-head"><b>颜色 / 渐变 / 纹理</b><button type="button" class="paint-pop-close" data-paint-close aria-label="关闭">×</button></div>'
    +'<div class="paint-pop-sec"><span class="paint-sec-title">纯色</span><div class="paint-solid"><input type="color" data-paint-solid><input type="text" data-paint-hex maxlength="9" spellcheck="false" placeholder="#000000"></div></div>'
    +'<details class="paint-grad-box" data-paint-gradbox style="border:1px solid #dde4e9;border-radius:8px;margin:0 0 8px"><summary style="cursor:pointer;padding:7px 9px;font-size:12px;font-weight:600;color:#2f5d4f;background:#f4f8f6;border-radius:8px">渐变色（点击展开）</summary><div style="padding:8px 9px 10px">'
    +'<div class="paint-pop-sec"><span class="paint-sec-title">论文常用渐变色（点击应用）</span><div class="paint-presets" data-paint-presets>'
    +PAINT_PRESETS.map(p=>`<button type="button" class="paint-preset" data-paint-grad="grad:${p.id}" title="${p.name}" style="background:${paintCss('grad:'+p.id)}"><span>${p.name}</span></button>`).join('')
    +'</div></div>'
    +'<div class="paint-pop-sec"><span class="paint-sec-title">自定义渐变</span><div class="paint-custom"><input type="color" data-paint-c1 value="#3C5488" title="起点颜色"><input type="color" data-paint-c2 value="#00A087" title="终点颜色"><select data-paint-angle title="渐变方向">'
    +[0,45,90,135,180,225,270,315].map(a=>`<option value="${a}" ${a===0?'selected':''}>${a}°${a===0?'（竖向）':a===90?'（横向）':''}</option>`).join('')
    +'</select></div><button type="button" class="paint-apply" data-paint-apply-custom>应用自定义渐变</button></div>'
    +'</div></details>'
    +'<details class="paint-pattern-box" data-paint-patternbox style="border:1px solid #dde4e9;border-radius:8px;margin:0 0 8px"><summary style="cursor:pointer;padding:7px 9px;font-size:12px;font-weight:600;color:#2f5d4f;background:#f4f8f6;border-radius:8px">纹理填充（点击展开）</summary><div style="padding:8px 9px 10px">'
    +'<div class="paint-patterns">'+PATTERN_PRESETS.map(p=>`<button type="button" class="paint-pattern" data-paint-pattern="${p.id}" title="${p.name}" style="background:${paintCss(makePattern(p.id,'#ffffff','#3C5488'))}"><span>${p.name}</span></button>`).join('')+'</div>'
    +'<div class="paint-pattern-colors"><label>底色<input type="color" data-paint-pattern-bg value="#ffffff"></label><label>纹理色<input type="color" data-paint-pattern-fg value="#3C5488"></label></div>'
    +'<p class="paint-pattern-note">点击纹理即可应用并保持弹层打开，再分别调整底色和纹理颜色。SVG、PNG 及图片参数会保留相同纹理。</p></div></details>');
  document.body.appendChild(paintPop);
  paintPop.addEventListener('click',ev=>{
    if(ev.target.closest('[data-paint-close]')){closePaintPopover();return}
    const preset=ev.target.closest('[data-paint-grad]');
    if(preset){commitPaintValue(paintPopTarget,preset.dataset.paintGrad);closePaintPopover();return}
    const patternBtn=ev.target.closest('[data-paint-pattern]');
    if(patternBtn){
      paintPop.dataset.patternType=patternBtn.dataset.paintPattern;
      commitPaintValue(paintPopTarget,makePattern(paintPop.dataset.patternType,paintPop.querySelector('[data-paint-pattern-bg]').value,paintPop.querySelector('[data-paint-pattern-fg]').value));
      syncPaintPatternPopover();return;
    }
    if(ev.target.closest('[data-paint-apply-custom]')){
      const c1=paintPop.querySelector('[data-paint-c1]').value
        ,c2=paintPop.querySelector('[data-paint-c2]').value
        ,angle=paintPop.querySelector('[data-paint-angle]').value;
      commitPaintValue(paintPopTarget,`grad:custom:${angle}:${c1},${c2}`);closePaintPopover();
    }
  });
  const solid=paintPop.querySelector('[data-paint-solid]'),hexBox=paintPop.querySelector('[data-paint-hex]');
  solid.addEventListener('input',()=>{hexBox.value=solid.value;commitPaintValue(paintPopTarget,solid.value)});
  hexBox.addEventListener('change',()=>{
    let v=String(hexBox.value||'').trim();
    if(/^[0-9a-f]{6}$/i.test(v))v='#'+v;
    if(!/^#[0-9a-f]{6}$/i.test(v)){v=solid.value||'#000000'}
    hexBox.value=v;solid.value=v;commitPaintValue(paintPopTarget,v);
  });
  ['bg','fg'].forEach(part=>paintPop.querySelector(`[data-paint-pattern-${part}]`).addEventListener('input',()=>{
    commitPaintValue(paintPopTarget,makePattern(paintPop.dataset.patternType||'diagonal',paintPop.querySelector('[data-paint-pattern-bg]').value,paintPop.querySelector('[data-paint-pattern-fg]').value));
    syncPaintPatternPopover();
  }));
  document.addEventListener('mousedown',ev=>{
    if(!paintPop.classList.contains('open'))return;
    if(paintPop.contains(ev.target)||ev.target.closest('.paint-chip'))return;
    closePaintPopover();
  });
  document.addEventListener('keydown',ev=>{if(ev.key==='Escape')closePaintPopover()});
  return paintPop;
}
function syncPaintPatternPopover(){
  if(!paintPop)return;
  const type=paintPop.dataset.patternType||'diagonal',bg=paintPop.querySelector('[data-paint-pattern-bg]').value,fg=paintPop.querySelector('[data-paint-pattern-fg]').value;
  paintPop.querySelectorAll('[data-paint-pattern]').forEach(btn=>{
    btn.classList.toggle('active',btn.dataset.paintPattern===type);
    btn.style.background=paintCss(makePattern(btn.dataset.paintPattern,bg,fg));
  });
}
function openPaintPopover(input,anchor){
  if(!input||!anchor||!anchor.isConnected)return;
  ensurePaintPopover();
  paintPopTarget=input;
  const _gb=paintPop.querySelector('[data-paint-gradbox]');if(_gb)_gb.open=false;
  const cur=input.value||'#ffffff';
  const g=isGradientPaint(cur)?parseGradientPaint(cur):null,p=isPatternPaint(cur)?parsePatternPaint(cur):null;
  const hexFor=r=>/^#[0-9a-f]{6}$/i.test(r)?r:'#ffffff';
  const first=g?hexFor(g.stops[0]):(p?p.bg:hexFor(cur));
  paintPop.querySelector('[data-paint-solid]').value=first;
  paintPop.querySelector('[data-paint-hex]').value=first;
  if(g){paintPop.querySelector('[data-paint-c1]').value=hexFor(g.stops[0]);paintPop.querySelector('[data-paint-c2]').value=hexFor(g.stops[g.stops.length-1]);paintPop.querySelector('[data-paint-angle]').value=String(g.angle)}
  paintPop.dataset.patternType=p?p.type:'diagonal';
  paintPop.querySelector('[data-paint-pattern-bg]').value=p?p.bg:first;
  paintPop.querySelector('[data-paint-pattern-fg]').value=p?p.fg:patternInk(first);
  const _pb=paintPop.querySelector('[data-paint-patternbox]');if(_pb)_pb.open=!!p;
  syncPaintPatternPopover();
  paintPop.classList.add('open');
  paintPop.style.visibility='hidden';
  const r=anchor.getBoundingClientRect(),pr=paintPop.getBoundingClientRect();
  let left=Math.min(Math.max(8,r.left),Math.max(8,innerWidth-pr.width-8));
  let top=r.bottom+8;
  if(top+pr.height>innerHeight-8)top=Math.max(8,r.top-pr.height-8);
  paintPop.style.left=left+'px';paintPop.style.top=top+'px';paintPop.style.visibility='';
}
function closePaintPopover(){if(paintPop)paintPop.classList.remove('open');paintPopTarget=null}
function commitPaintValue(input,value){
  if(!input)return;
  input.value=value;
  input.dispatchEvent(new Event('input',{bubbles:true}));
  input.dispatchEvent(new Event('change',{bubbles:true}));
  refreshPaintChip(input);
  if(!input.isConnected)closePaintPopover();
}
(function installPaintHooks(){
  if(typeof Element==='undefined')return;
  const desc=Object.getOwnPropertyDescriptor(Element.prototype,'innerHTML');
  if(!desc||!desc.set||desc.set.__sspPaintHook)return;
  const patched=function(html){
    try{
      if(typeof html==='string'&&html.length<8e6&&(html.indexOf('type="color"')!==-1||html.indexOf('grad:')!==-1||html.indexOf('pattern:')!==-1)){
        html=paintifyHtml(html);
        if((html.indexOf('grad:')!==-1||html.indexOf('pattern:')!==-1)&&html.indexOf('<svg')!==-1)html=materializeSvgGradients(html);
      }
    }catch(_e){}
    desc.set.call(this,html);
    try{
      if(typeof html==='string'&&html.indexOf('data-paint-native')!==-1)enhancePaintControls(this);
    }catch(_e){}
    try{
      if(typeof html==='string'&&html.indexOf('sspGrad')!==-1){
        const host=this;
        requestAnimationFrame(()=>{try{fixDegenerateGradients(host&&host.isConnected?host:document)}catch(_e){}});
      }
    }catch(_e){}
  };
  patched.__sspPaintHook=true;
  Object.defineProperty(Element.prototype,'innerHTML',{configurable:true,enumerable:desc.enumerable,get:desc.get,set:patched});
})();


// v0.8.1 性能层：大数据图表只建立一次索引，避免每次绘图重复进行 O(n²) 查找。
let chartDataVersion=0;
let chartModelCache=null;
let xAxisConfigMemo={key:'',value:null};
let chartEntryJob=0;
function invalidateChartModel(){chartDataVersion++;chartModelCache=null;xAxisConfigMemo={key:'',value:null}}
function getChartModel(){
  if(chartModelCache&&chartModelCache.version===chartDataVersion)return chartModelCache;
  const xvals=[],groups=[],xSeen=new Set(),gSeen=new Set(),byKey=new Map(),byGroup=new Map();
  state.chartData.forEach(row=>{
    const xKey=String(row.x),gKey=String(row.group);
    if(!xSeen.has(xKey)){xSeen.add(xKey);xvals.push(row.x)}
    if(!gSeen.has(gKey)){gSeen.add(gKey);groups.push(row.group);byGroup.set(gKey,[])}
    byKey.set(`${xKey}${gKey}`,row);byGroup.get(gKey).push(row);
  });
  const xIndex=new Map(xvals.map((x,i)=>[String(x),i]));
  chartModelCache={version:chartDataVersion,xvals,groups,xIndex,byKey,byGroup};
  return chartModelCache;
}
function clearHeavyStatisticsDom(){
  const table=$('#descriptiveTable');
  if(table&&table.querySelectorAll('tr').length>350)table.innerHTML='<tbody><tr><td class="empty-row">大数据统计表已从页面内存释放；返回“初步分析”时会重新生成。</td></tr></tbody>';
}
function setChartBusy(active,text='正在建立绘图索引并生成图形…'){
  const stage=$('#chartStage');if(!stage)return;
  stage.classList.toggle('is-rendering',active);
  if(active)stage.innerHTML=`<div class="chart-render-loading"><span class="loading-spinner"></span><b>${esc(text)}</b><small>大数据只在首次进入时建立索引，之后编辑会明显更快。</small></div>`;
}
function scheduleChartEntryRender(){
  const job=++chartEntryJob;clearHeavyStatisticsDom();setChartBusy(true);
  requestAnimationFrame(()=>setTimeout(()=>{
    if(job!==chartEntryJob||state.view!=='chart')return;
    try{
      state.chart.mode=state.workflow.mode;
      if(state.workflow.mode==='experiment')prepareChartData();else{state.gallery.type=state.workflow.chartType;if(state.gallery.type==='radar')state.gallery.selected='radar-grid';analyzeGalleryData()}
      renderChartStudio();
    }catch(err){console.error(err);const stage=$('#chartStage');if(stage)stage.innerHTML=`<div class="gallery-empty"><b>图形生成失败</b><span>${esc(err?.message||'未知错误')}</span></div>`;toast('图形生成失败，请检查数据或刷新页面')}
    finally{setChartBusy(false)}
  },0));
}

const templates = {
  foodchem: {fontEnglish:'Arial',fontChinese:'Microsoft YaHei',axis:1.35,colors:['#2f6b2f','#d98222','#526d70','#4c78a8','#a65d4e','#7b6aa8','#4f8f8b','#b07aa1','#d3a03b','#6d904f','#8c6d5a','#5f7f9e']},
  meatsci:  {fontEnglish:'Arial',fontChinese:'Microsoft YaHei',axis:1.25,colors:['#9fcd84','#70b865','#3e8c54','#83b9db','#1986bd','#546e7a','#c8b07a','#c9826b','#8f74a8','#6aa6a6','#b5a4d6','#8f8f8f']},
  nature:   {fontEnglish:'Arial',fontChinese:'Microsoft YaHei',axis:1.25,colors:['#3C5488','#E64B35','#00A087','#4DBBD5','#F39B7F','#8491B4','#91D1C2','#DC0000','#7E6148','#B09C85','#00A1D5','#6A3D9A']},
  mono:     {fontEnglish:'Times New Roman',fontChinese:'SimSun',axis:1.40,colors:['#111111','#333333','#555555','#777777','#999999','#bbbbbb','#222222','#444444','#666666','#888888','#aaaaaa','#cccccc']}
};

const defaultDesign = {
  experimentName:'肉品储藏品质研究', metricName:'Moisture content', metricUnit:'%', designType:'two',
  factorAName:'Storage time (d)', factorALevels:['0','2','4','6','8','10'], factorALevelMode:'auto',
  factorBName:'Temperature', factorBLevels:['4 °C','-1 °C','-18 °C'],
  parallelSamples:3, technicalRepeats:1, technicalAggregation:'mean', selectedTechnical:1, errorType:'sd'
};

/* ===== v0.18.0 project name =====
 * applyImportedConfig() replaces state.design wholesale from the workbook's
 * 项目配置（勿改） sheet. A workbook generated while the name box still held the
 * built-in default therefore carried 肉品储藏品质研究 and overwrote whatever the
 * user had typed — that is why the name kept snapping back. The built-in names
 * are listed here so a name the user actually wrote is never replaced by them.
 */
const BUILTIN_PROJECT_NAMES=new Set(['','未命名项目','未命名实验',defaultDesign.experimentName]);
function isCustomProjectName(name){return !BUILTIN_PROJECT_NAMES.has(String(name??'').trim())}
function syncProjectNameUi(){
  const input=$('#experimentName'),side=$('#sidebarProjectName');
  const name=(input&&input.value.trim())||state.design.experimentName||'未命名项目';
  if(side)side.textContent=name;
  persistProjectName(name);
}
/* The name is the one piece of project information a user types by hand on
 * every visit, so it is remembered in the browser. Nothing else is persisted —
 * the rest still comes from the imported workbook. */
const PROJECT_NAME_KEY='foodlab-project-name';
function persistProjectName(name){try{localStorage.setItem(PROJECT_NAME_KEY,String(name||''))}catch(_err){}}
function restoreProjectName(){try{const saved=localStorage.getItem(PROJECT_NAME_KEY);if(saved&&String(saved).trim())state.design.experimentName=String(saved)}catch(_err){}}

const defaultChartSettings = {
  title:'Moisture content', titleVisible:true, titleX:490, titleY:39, titleSize:17, titleWeight:600, titleColor:'#14212a',
  subtitle:'', subtitleEnabled:false, subtitleX:490, subtitleY:60, subtitleSize:11, subtitleWeight:400, subtitleColor:'#687783',
  xTitle:'Storage time (d)', xTitleVisible:true, xTitleX:490, xTitleY:626, xTitleSize:15, xTitleWeight:400, xTitleColor:'#20262b',
  yTitle:'Moisture content (%)', yTitleVisible:true, yTitleX:31, yTitleY:332, yTitleSize:15, yTitleWeight:400, yTitleColor:'#20262b',
  fontEnglish:'Arial', fontChinese:'Microsoft YaHei', globalFontWeight:400, legendWeight:400,
  canvasWidth:980, canvasHeight:660, panelPreset:'normal', pngDpi:300, tightExport:true, exportPadding:8,
  axisColor:'#20262b', axisWidth:1.35, frameMode:'box', frameWidth:1.15, frameColor:'#20262b',
  xTickSize:12, yTickSize:12, xTickWeight:400, yTickWeight:400, xTickColor:'#20262b', yTickColor:'#20262b', tickLength:6, xTickRotation:0, xTickAutoRotate:true, xTickStagger:false, showXTicks:true, showYTicks:true,
  xUnitSource:'auto', xUnitTarget:'auto', xScaleMode:'auto', xAxisMin:null, xAxisMax:null, xAxisSegments:10, xTickDecimals:'auto', xTickRound:true, xScale:'linear', xTickStep:null,
  lineWidth:2.1, markerSize:4.7, markerShape:'circle', markerFill:'white', lineMode:'straight', lineOffset:0,
  barGap:3, categoryWidth:.72, barOpacity:.96, barBorderWidth:.55, barBorderColorMode:'auto', barBorderColor:'#000000', barLineMode:false,barLineWidth:1.8,barLineMarker:true,
  seriesSubEnabled:false, seriesSubGap:10, seriesSubAutoSize:6,
  errorBarVisible:true, errorWidth:1.15, errorCap:10, errorColorMode:'series', errorXOffset:0, errorCustomValue:0.3, customPointErrors:{},
  legendSize:12, legendVisible:true, legendOrientation:'horizontal', legendColumns:3, legendSymbol:'auto', legendSwatchRatio:1.6, legendSwatchBorder:false, legendColor:'#263238',
  legendFrameStyle:'solid', legendFrameWidth:1, legendFrameColor:'#7d898f', legendFrameRadius:2, legendFrameFill:'#ffffff',
  legendShadow:true, legendShadowX:2, legendShadowY:3, legendShadowBlur:3, legendShadowOpacity:.28,
  letters:true, letterScheme:'within', postHoc:'duncan', letterSize:11, letterWeight:400, letterOffset:10,
  yMin:null, yMax:null, yTickStep:null, yAxisSegments:6, yTickDecimals:'auto', yTickRound:false, yScale:'linear',
  lowerMin:0, lowerMax:20, upperMin:70, upperMax:82, breakGap:12, lowerRatio:.23, breakMarkSlope:1,
  wfLayerDx:64, wfLayerDy:80, wfFill:true, wfFillOpacity:.55, wfZLabels:true, wfLineEndLabels:false, wfZLabelSize:11, wfZAxisTitle:'', zTitleSize:12, wfWallColor:'#f7f6f1', wfGridColor:'#d9d7ce', wfGridWidth:.8, wfLegend:true, wfLegendSize:11, wfViewDir:'right', wfLegendStyle:'block', wfWallOpacity:1, wfColorMode:'palette', wfPeakLabels:false, wfPeakMinProminence:0, wfPeakLabelDecimals:1, wfHighlightSelected:false, wfShowMarkers:false,
  // v1.8.7：3D 柱状图专属——方位角（-72–-6°，MATLAB 默认左前视角）、仰角、柱体纵深厚度、按数值渐变、色带、图例自由位置
  b3Azim:-34,b3Elev:26,b3BarDepth:.7,b3ColorMode:'series',b3Cmap:'plasma',b3LegendX:null,b3LegendY:null,b3BarShape:'box',b3CbLength:118,b3CbWidth:14,b3CbFontSize:12,b3CbOrientation:'vertical',b3ShowValues:false,b3ValueDecimals:1,b3ValueSize:12,wfGridDash:'solid',wfWallBorderWidthBack:0,wfWallBorderColorBack:'#000000',wfWallBorderWidthSide:0,wfWallBorderColorSide:'#000000',wfWallBorderWidthBottom:0,wfWallBorderColorBottom:'#000000',
  b3ViewDir:'right',b3LayerDx:0,b3LayerDy:0,b3YAxisEdge:'auto',b3ZAxisEdge:'auto',b3XAxisEdge:'front',
  // v1.9.6：Z 轴独立完整设置
  wfZTitleVisible:true,wfZTitleSize:12,wfZTitleColor:'',wfZTitleWeight:400,
  wfZLabelColor:'',wfZLabelWeight:400,wfZShowTicks:true,wfZTickLength:7,wfZAxisWidth:1.35,wfZLabelGap:3,
  wfAzim:-39,wfElev:26,
  background:'#ffffff'
};


const defaultGallerySettings = {
  title:'',titleVisible:true,titleX:null,titleY:38,titleSize:17,titleWeight:600,titleColor:'#14212a',
  subtitle:'',subtitleEnabled:false,subtitleX:null,subtitleY:58,subtitleSize:11,subtitleWeight:400,subtitleColor:'#687783',
  xTitle:'',xTitleVisible:true,xTitleX:null,xTitleY:null,xTitleSize:15,xTitleWeight:400,xTitleColor:'#20262b',
  yTitle:'Value',yTitleVisible:true,yTitleX:28,yTitleY:null,yTitleSize:15,yTitleWeight:400,yTitleColor:'#20262b',
  width:980,height:660,dpi:300,panelPreset:'normal',
  fontEnglish:'Arial',fontChinese:'Microsoft YaHei',globalFontWeight:400,xTickSize:12,yTickSize:12,xTickWeight:400,yTickWeight:400,xTickColor:'#20262b',yTickColor:'#20262b',
  axisWidth:1.35,axisColor:'#20262b',tickLength:6,showXTicks:true,showYTicks:true,
  frameMode:'box',frameWidth:1.15,frameColor:'#20262b',background:'#ffffff',
  plotBgVisible:false,plotBg:'#f5f7f8',gridEnabled:false,gridVertical:false,gridColor:'#e3e7eb',gridWidth:1,
  legend:true,legendX:120,legendY:62,legendFontSize:12,legendWeight:400,legendOrientation:'horizontal',legendColumns:3,legendSymbol:'auto',legendSwatchRatio:1.6,legendColor:'#263238',
  legendFrameStyle:'none',legendFrameX:108,legendFrameY:50,legendFrameWidthBox:260,legendFrameHeightBox:62,legendFrameAutoSize:true,
  legendFrameWidth:1,legendFrameColor:'#7d898f',legendFrameFill:'#ffffff',legendFrameRadius:3,
  legendShadow:true,legendShadowX:2,legendShadowY:3,legendShadowBlur:3,legendShadowOpacity:.25,
  bins:10,bandwidth:0,opacity:.72,pointSize:4,lineWidth:2,markerShape:'circle',markerFill:'series',annotationSize:12,scatterStatsColor:'#263238',scatterStatsWeight:400,pieLabelSize:12,pieLabelColor:'#ffffff',pieLabelWeight:600,radarLabelSize:12,
  showPoints:true,showMean:true,showMedian:true,showWhiskerLine:true,showOutliers:true,boxWidth:.48,whiskerWidth:1.1,medianWidth:1.5,violinShowBox:true,violinLayout:'overlay',violinBoxCaps:false,
  boxQuartileMethod:'linear7',boxWhiskerMethod:'iqr15',boxWhiskerPercentile:5,statMethod:'anovaLsd',correlationMethod:'pearson',methodNoteVisible:true,methodNoteX:null,methodNoteY:null,methodNoteSize:10,methodNoteColor:'#5f6d75',methodNoteWeight:400,
  significanceEnabled:true,significanceDisplay:'brackets',significancePairMode:'significant',significanceLabelMode:'stars',significanceFontSize:11,significanceFontWeight:'auto',significanceLineWidth:1,significanceColor:'#20262b',significanceOffset:10,significanceStep:18,
  orientation:'vertical',donut:false,normalize:false,showRegression:true,showCorrelation:true,scatterFitBand:true,scatterBandOpacity:.18,
  heatmapPalette:'greenMagenta',heatmapShowValues:true,heatmapCellGap:1,heatmapLowColor:'#CE5FA5',heatmapMidColor:'#D9D4C1',heatmapHighColor:'#58B66D',heatmapDiagonalColor:'#236B51',heatmapValueSize:10,heatmapXLabelSize:11,heatmapYLabelSize:11,heatmapColorBar:true,heatmapColorBarOrientation:'horizontal',heatmapCluster:'none',heatmapShowDendrogram:false,heatmapGridStroke:'#ffffff',heatmapGridStrokeWidth:.8,
  radarGridWidth:1,radarPointSize:3,radarFill:true,radarShowMarkers:true,radarLevels:4,radarMin:'auto',radarMax:'auto',radarLabelOffset:30,radarShowTickLabels:true,radarTickDecimals:'auto',radarTickLabelSize:11,radarTickLabelPosition:'top',radarTickLabelOffset:10,radarTheme:'rose',radarGradientMode:'radial',radarGridColor:'#c8aebc',radarSpokeColor:'#9e8794',radarGridWidth:.9,radarSpokeWidth:1.15,radarBandMode:'theme-gradient',radarSmartHighlight:true,radarHighlightThreshold:0,radarHighlightStrength:.24,
  stackedShowError:false,stackedShowValue:false,stackedValueSize:12,stackedValueWeight:600,stackedValueColorMode:'auto',stackedValueColor:'#ffffff',stackedValueDecimals:1,stackedErrorWidth:1,stackedErrorCapWidth:2.4,stackedErrorColor:'#263238',stackAxisGap:0,stackConnector:false,stackConnectorColor:'#333333',stackConnectorWidth:1,
  stackParallelMode:'merge',stackErrorMode:'sd',stackManualErrors:{},
  radarLabelColor:'#000000',radarLabelWeight:400,radarTickLabelColor:'#20262b',radarTickLabelWeight:400,
  heatmapValueWeight:400,heatmapValueColorMode:'auto',heatmapValueColor:'#222222',heatmapStarWeight:'auto',heatmapStarColorMode:'auto',heatmapStarColor:'#333333',heatmapStarNoteColor:'#666666',heatmapStarNoteWeight:400,heatmapColorBarTextColor:'#000000',heatmapColorBarTextWeight:400,heatmapGroupLabelSize:10,heatmapGroupLabelWeight:600,heatmapGroupLabelColorMode:'series',heatmapGroupLabelColor:'#333333',
  // v1.9.168 桑基图：节点宽度/间距、连线配色与透明度、标签与层标题
  sankeyNodeWidth:16,sankeyNodePadding:16,sankeyCurvature:.5,sankeyLinkOpacity:.35,sankeyLinkColorMode:'source',sankeyLinkColor:'#8fa3ad',sankeyNodeOrder:'input',
  sankeyNodeFillMode:'layer',sankeyNodeColor:'#4f9c86',sankeyNodeBorderWidth:0,sankeyNodeBorderColor:'#ffffff',
  sankeyShowNodeName:true,sankeyShowNodeValue:false,sankeyNodeValueMode:'value',sankeyNodeNameSize:12,sankeyNodeNameWeight:600,sankeyNodeNameColor:'#20262b',
  sankeyNodeValueSize:10,sankeyNodeValueWeight:400,sankeyNodeValueColor:'#5f6d75',
  sankeyShowLinkValue:false,sankeyLinkValueSize:10,sankeyLinkValueWeight:400,sankeyLinkValueColor:'#5f6d75',sankeyLinkValueDecimals:1,
  sankeyShowLayerTitles:true,sankeyLayerTitles:'',sankeyLayerTitleSize:13,sankeyLayerTitleWeight:600,sankeyLayerTitleColor:'#20262b',
  colorScheme:'foodchem'
};

/* v1.9.100：导入数据后的默认外观
 * 参数取自用户「图片参数库」的 8 份样式导出。只套用视觉参数：
 * 不套用示例标题、坐标轴标题，也不套用图例坐标。
 * 核密度原文件的灰紫色改为彩色曲线；3D 柱状图首色由 #999999 改为 NPG 红。 */
const SSP_GALLERY_PRESET_BASE = {
  fontEnglish:'Times New Roman',fontChinese:'Microsoft YaHei',globalFontWeight:400,
  titleVisible:false,titleSize:17,titleWeight:600,titleColor:'#14212a',
  subtitleEnabled:false,subtitleSize:11,subtitleWeight:400,subtitleColor:'#687783',
  xTitleVisible:true,xTitleSize:21,xTitleWeight:400,xTitleColor:'#20262b',
  yTitleVisible:true,yTitleSize:21,yTitleWeight:400,yTitleColor:'#20262b',
  xTickSize:15,yTickSize:15,xTickWeight:400,yTickWeight:400,xTickColor:'#20262b',yTickColor:'#20262b',
  axisWidth:1.5,axisColor:'#20262b',tickLength:6,showXTicks:true,showYTicks:true,
  frameMode:'lb',frameWidth:1.5,frameColor:'#20262b',background:'#ffffff',
  plotBgVisible:false,plotBg:'#f5f7f8',gridEnabled:false,gridVertical:false,gridColor:'#e3e7eb',gridWidth:1,
  width:500,height:540,dpi:300,panelPreset:'small',
  legend:true,legendFontSize:11,legendWeight:400,legendOrientation:'vertical',legendColumns:1,legendSymbol:'auto',legendSwatchRatio:1.2,legendSwatchBorder:false,
  legendFrameStyle:'none',legendFrameWidth:1,legendFrameColor:'#7d898f',legendFrameRadius:3,legendFrameFill:'#ffffff',
  legendShadow:true,legendShadowX:2,legendShadowY:3,legendShadowBlur:3,legendShadowOpacity:.25,
  lineWidth:2,markerShape:'circle',markerFill:'series',opacity:.65,pointSize:4,annotationSize:12,
  pieLabelSize:12,radarLabelSize:12,showPoints:true,showMean:true,showMedian:true,showWhiskerLine:false,showOutliers:true,
  boxWidth:.37,whiskerWidth:1.1,medianWidth:1.5,violinShowBox:true,
  boxQuartileMethod:'linear7',boxWhiskerMethod:'iqr15',boxWhiskerPercentile:5,
  statMethod:'anovaLsd',correlationMethod:'pearson',
  methodNoteVisible:false,methodNoteSize:10,methodNoteColor:'#5f6d75',
  significanceEnabled:true,significanceDisplay:'brackets',significancePairMode:'significant',significanceLabelMode:'stars',significanceFontSize:11,significanceLineWidth:1,significanceColor:'#20262b',significanceOffset:10,significanceStep:18,
  orientation:'vertical',donut:false,normalize:false,showRegression:true,showCorrelation:true
};
const SSP_GALLERY_STYLE_PRESETS = {
  box:{
    palette:["#E64B35","#4DBBD5","#00A087"],
    settings:{bandwidth:0,bins:10,colorScheme:"npg",heatmapAutoColLabelFit:false,heatmapAutoRowLabelFit:false,heatmapCellGap:1,heatmapCellStyle:"circle",heatmapCluster:"none",heatmapColDendrogramSize:38,heatmapColorBar:true,heatmapColorBarLength:150,heatmapColorBarOrientation:"horizontal",heatmapColorBarStep:0.2,heatmapColorBarThickness:12,heatmapColumnLabelAngle:45,heatmapColumnLabelSide:"bottom",heatmapCorrelationGroup:"__all__",heatmapDendrogramColor:"#3f474b",heatmapDendrogramLabelGap:10,heatmapDendrogramLineWidth:0.85,heatmapDendrogramScale:"sqrt",heatmapDendrogramSize:82,heatmapDiagonalColor:"#8B0000",heatmapDistance:"correlation",heatmapGridStroke:"#ffffff",heatmapGridStrokeWidth:0.8,heatmapHighColor:"#B2182B",heatmapLinkage:"average",heatmapLowColor:"#2166AC",heatmapLowerCircleNumber:false,heatmapMidColor:"#F7F7F7",heatmapMode:"correlation",heatmapPalette:"blueWhiteRed",heatmapRowDendrogramSize:112,heatmapRowLabelSide:"left",heatmapScaleCenter:0,heatmapScaleMax:2,heatmapScaleMin:-2,heatmapScaleMode:"auto",heatmapShowDendrogram:false,heatmapShowGrid:true,heatmapShowGroupAnnotation:false,heatmapShowGroupNames:false,heatmapShowStars:true,heatmapShowValues:true,heatmapStandardize:"rowZ",heatmapStarNote:true,heatmapStarNoteSize:9,heatmapStarPosition:"below",heatmapStarSize:9.5,heatmapTriangle:"full",heatmapUpperNumberStar:false,heatmapValueMode:"auto",heatmapValueSize:10,heatmapXLabelSize:11,heatmapYLabelSize:11,histAutoBins:true,histAxisMode:"auto",histDisplayMode:"facet",histFacetGap:14,histHighlight:false,histHighlightColor:"#E8A13C",histHlMax:null,histHlMin:null,histManualXMax:null,histManualXMin:null,histMirror:false,histXPaddingPct:6,histXRangePreset:"standard",histogramScale:"frequency",kdeBandwidthMode:"auto",kdeBandwidthScale:1,kdeDisplayMode:"curve",kdeFacetGap:22,kdeFillEnabled:false,kdeFillOpacity:0.4,kdeHistAutoBins:true,kdeHistBins:8,kdeHistColor:"#b8b8b8",kdeHistColorMode:"series",kdeHistEnabled:false,kdeHistOpacity:0.35,kdeLineOpacity:1,kdeLineStyle:"solid",kdeLineWidth:1.5,kdeRidgeHeight:0.78,kdeRidgeOverlap:0.55,kdeRugHeight:8,kdeShowRug:false,legendFrameAutoSize:true,legendFrameHeightBox:62,legendFrameWidthBox:260,legendFrameX:83.75510204081633,legendFrameY:40.909090909090914,legendX:397.77571728764747,legendY:78.49872658469462,methodNoteX:741.3877551020408,methodNoteY:531.8181818181819,plotRangeType:"box",plotXMax:null,plotXMin:null,plotXRangeMode:"auto",plotXScale:"linear",plotXTickStep:null,plotYMax:null,plotYMin:null,plotYRangeMode:"auto",plotYScale:"linear",plotYTickStep:null,radarBandMode:"theme-gradient",radarFill:false,radarGradientMode:"radial",radarGridColor:"#c8aebc",radarGridWidth:0.9,radarHighlightStrength:0.24,radarHighlightThreshold:0,radarLabelOffset:30,radarLevels:4,radarMax:"auto",radarMin:"auto",radarPointSize:3,radarShowMarkers:true,radarShowTickLabels:true,radarSmartHighlight:true,radarSpokeColor:"#9e8794",radarSpokeWidth:1.15,radarTheme:"rose",radarTickDecimals:0,radarTickLabelOffset:10,radarTickLabelPosition:"top",radarTickLabelSize:11,scatterFitMode:"group",scatterRegressionLineStyle:"solid",scatterRegressionLineWidth:1.35,scatterStatsColorMode:"neutral",scatterStatsContent:"r-r2",scatterStatsFrame:false,scatterStatsPosition:"auto",scatterStatsX:120,scatterStatsY:90,stackedErrorCapWidth:2.4,stackedErrorColor:"#263238",stackedErrorWidth:1,stackedShowError:false,stackedShowValue:false,stackedValueDecimals:1,stackedValueSize:12,subtitleX:380,subtitleY:47.45454545454546,titleX:380,titleY:31.090909090909093,xTitleX:380,xTitleY:520.3636363636364,yTitleX:50.257119042532786,yTitleY:269.22857666015625},
    series:[{"color":"#E64B35","opacity":0.65,"lineWidth":1.2,"borderWidth":1.2,"pointSize":2.5,"markerShape":"circle","markerFill":"series","borderColor":"#060505"},{"color":"#4DBBD5","opacity":0.65,"lineWidth":1.2,"borderWidth":1.2,"pointSize":2.5,"markerShape":"circle","markerFill":"series","borderColor":"#000000"},{"color":"#00A087","opacity":0.65,"lineWidth":1.2,"borderWidth":1.2,"pointSize":2.5,"markerShape":"circle","markerFill":"series","borderColor":"#020303"}]
  },
  violin:{
    palette:["#e73a23","#00abd1","#00A087"],
    settings:{bandwidth:0,bins:10,boxWidth:0.26,colorScheme:"npg",heatmapAutoColLabelFit:false,heatmapAutoRowLabelFit:false,heatmapCellGap:1,heatmapCellStyle:"circle",heatmapCluster:"none",heatmapColDendrogramSize:38,heatmapColorBar:true,heatmapColorBarLength:150,heatmapColorBarOrientation:"horizontal",heatmapColorBarStep:0.2,heatmapColorBarThickness:12,heatmapColumnLabelAngle:45,heatmapColumnLabelSide:"bottom",heatmapCorrelationGroup:"__all__",heatmapDendrogramColor:"#3f474b",heatmapDendrogramLabelGap:10,heatmapDendrogramLineWidth:0.85,heatmapDendrogramScale:"sqrt",heatmapDendrogramSize:82,heatmapDiagonalColor:"#8B0000",heatmapDistance:"correlation",heatmapGridStroke:"#ffffff",heatmapGridStrokeWidth:0.8,heatmapHighColor:"#B2182B",heatmapLinkage:"average",heatmapLowColor:"#2166AC",heatmapLowerCircleNumber:false,heatmapMidColor:"#F7F7F7",heatmapMode:"correlation",heatmapPalette:"blueWhiteRed",heatmapRowDendrogramSize:112,heatmapRowLabelSide:"left",heatmapScaleCenter:0,heatmapScaleMax:2,heatmapScaleMin:-2,heatmapScaleMode:"auto",heatmapShowDendrogram:false,heatmapShowGrid:true,heatmapShowGroupAnnotation:false,heatmapShowGroupNames:false,heatmapShowStars:true,heatmapShowValues:true,heatmapStandardize:"rowZ",heatmapStarNote:true,heatmapStarNoteSize:9,heatmapStarPosition:"below",heatmapStarSize:9.5,heatmapTriangle:"full",heatmapUpperNumberStar:false,heatmapValueMode:"auto",heatmapValueSize:10,heatmapXLabelSize:11,heatmapYLabelSize:11,histAutoBins:true,histAxisMode:"auto",histDisplayMode:"facet",histFacetGap:14,histHighlight:false,histHighlightColor:"#E8A13C",histHlMax:null,histHlMin:null,histManualXMax:null,histManualXMin:null,histMirror:false,histXPaddingPct:6,histXRangePreset:"standard",histogramScale:"frequency",kdeBandwidthMode:"auto",kdeBandwidthScale:1,kdeDisplayMode:"curve",kdeFacetGap:22,kdeFillEnabled:false,kdeFillOpacity:0.4,kdeHistAutoBins:true,kdeHistBins:8,kdeHistColor:"#b8b8b8",kdeHistColorMode:"series",kdeHistEnabled:false,kdeHistOpacity:0.35,kdeLineOpacity:1,kdeLineStyle:"solid",kdeLineWidth:1.5,kdeRidgeHeight:0.78,kdeRidgeOverlap:0.55,kdeRugHeight:8,kdeShowRug:false,legendFontSize:16,legendFrameAutoSize:true,legendFrameHeightBox:62,legendFrameWidthBox:260,legendFrameX:83.75510204081633,legendFrameY:40.909090909090914,legendSwatchRatio:1.1,legendX:486.5707001978037,legendY:53.48898384787822,methodNoteX:741.3877551020408,methodNoteY:531.8181818181819,opacity:0.72,plotRangeType:"violin",plotXMax:null,plotXMin:null,plotXRangeMode:"auto",plotXScale:"linear",plotXTickStep:null,plotYMax:null,plotYMin:null,plotYRangeMode:"auto",plotYScale:"linear",plotYTickStep:null,radarBandMode:"theme-gradient",radarFill:false,radarGradientMode:"radial",radarGridColor:"#c8aebc",radarGridWidth:0.9,radarHighlightStrength:0.24,radarHighlightThreshold:0,radarLabelOffset:30,radarLevels:4,radarMax:"auto",radarMin:"auto",radarPointSize:3,radarShowMarkers:true,radarShowTickLabels:true,radarSmartHighlight:true,radarSpokeColor:"#9e8794",radarSpokeWidth:1.15,radarTheme:"rose",radarTickDecimals:0,radarTickLabelOffset:10,radarTickLabelPosition:"top",radarTickLabelSize:11,scatterFitMode:"group",scatterRegressionLineStyle:"solid",scatterRegressionLineWidth:1.35,scatterStatsColorMode:"neutral",scatterStatsContent:"r-r2",scatterStatsFrame:false,scatterStatsPosition:"auto",scatterStatsX:120,scatterStatsY:90,showMean:false,significanceFontSize:12,stackedErrorCapWidth:2.4,stackedErrorColor:"#263238",stackedErrorWidth:1,stackedShowError:false,stackedShowValue:false,stackedValueDecimals:1,stackedValueSize:12,subtitleX:380,subtitleY:47.45454545454546,titleX:381.5780944824219,titleY:31.090909090909093,violinBoxCaps:false,violinLayout:"overlay",width:610,xTickSize:18,xTitleX:380,xTitleY:520.3636363636364,yTickSize:18,yTitleX:46.11134801592146,yTitleY:258.02423095703125},
    series:[{"color":"#e73a23","opacity":0.72,"lineWidth":2,"borderWidth":0,"pointSize":2.5,"markerShape":"circle","markerFill":"series","whiskerLineStyle":"solid","boxFill":"#ffffff","boxBorderColor":"#222222","boxBorderWidth":1.1,"markerColor":"#db8f85"},{"color":"#00abd1","opacity":0.72,"lineWidth":2,"borderWidth":0,"pointSize":2.5,"markerShape":"circle","markerFill":"series","whiskerLineStyle":"solid","boxFill":"#ffffff","boxBorderColor":"#222222","boxBorderWidth":1.1,"markerColor":"#a2deec"},{"color":"#00A087","opacity":0.72,"lineWidth":2,"borderWidth":0,"pointSize":2.5,"markerShape":"circle","markerFill":"series","whiskerLineStyle":"solid","boxFill":"#ffffff","boxBorderColor":"#222222","boxBorderWidth":1.1,"markerColor":"#95c6bf"}]
  },
  kde:{
    palette:["#728128","#735ace","#9d437f"],
    settings:{bandwidth:0,bins:10,boxWidth:0.48,colorScheme:"npg",heatmapAutoColLabelFit:false,heatmapAutoRowLabelFit:false,heatmapCellGap:1,heatmapCellStyle:"circle",heatmapCluster:"none",heatmapColDendrogramSize:38,heatmapColorBar:true,heatmapColorBarLength:150,heatmapColorBarOrientation:"horizontal",heatmapColorBarStep:0.2,heatmapColorBarThickness:12,heatmapColumnLabelAngle:45,heatmapColumnLabelSide:"bottom",heatmapCorrelationGroup:"__all__",heatmapDendrogramColor:"#3f474b",heatmapDendrogramLabelGap:10,heatmapDendrogramLineWidth:0.85,heatmapDendrogramScale:"sqrt",heatmapDendrogramSize:82,heatmapDiagonalColor:"#8B0000",heatmapDistance:"correlation",heatmapGridStroke:"#ffffff",heatmapGridStrokeWidth:0.8,heatmapHighColor:"#B2182B",heatmapLinkage:"average",heatmapLowColor:"#2166AC",heatmapLowerCircleNumber:false,heatmapMidColor:"#F7F7F7",heatmapMode:"correlation",heatmapPalette:"blueWhiteRed",heatmapRowDendrogramSize:112,heatmapRowLabelSide:"left",heatmapScaleCenter:0,heatmapScaleMax:2,heatmapScaleMin:-2,heatmapScaleMode:"auto",heatmapShowDendrogram:false,heatmapShowGrid:true,heatmapShowGroupAnnotation:false,heatmapShowGroupNames:false,heatmapShowStars:true,heatmapShowValues:true,heatmapStandardize:"rowZ",heatmapStarNote:true,heatmapStarNoteSize:9,heatmapStarPosition:"below",heatmapStarSize:9.5,heatmapTriangle:"full",heatmapUpperNumberStar:false,heatmapValueMode:"auto",heatmapValueSize:10,heatmapXLabelSize:11,heatmapYLabelSize:11,histAutoBins:true,histAxisMode:"auto",histDisplayMode:"facet",histFacetGap:14,histHighlight:false,histHighlightColor:"#E8A13C",histHlMax:null,histHlMin:null,histManualXMax:null,histManualXMin:null,histMirror:false,histXPaddingPct:6,histXRangePreset:"standard",histogramScale:"frequency",kdeBandwidthMode:"manual",kdeBandwidthScale:1,kdeDisplayMode:"curve",kdeFacetGap:22,kdeFillEnabled:true,kdeFillOpacity:0.73,kdeHistAutoBins:true,kdeHistBins:8,kdeHistColor:"#b8b8b8",kdeHistColorMode:"series",kdeHistEnabled:false,kdeHistOpacity:0.24,kdeLineOpacity:0.8,kdeLineStyle:"solid",kdeLineWidth:1.8,kdeRidgeHeight:0.78,kdeRidgeOverlap:0.55,kdeRugHeight:8,kdeShowRug:false,legendFontSize:14,legendFrameAutoSize:true,legendFrameHeightBox:62,legendFrameWidthBox:260,legendFrameX:83.75510204081633,legendFrameY:40.909090909090914,legendSwatchRatio:1.4,legendSymbol:"swatch",legendX:112.81308606206154,legendY:77.80969307639383,lineWidth:0,methodNoteX:741.3877551020408,methodNoteY:531.8181818181819,opacity:0.72,plotRangeType:"kde",plotXMax:null,plotXMin:null,plotXRangeMode:"auto",plotXScale:"linear",plotXTickStep:null,plotYMax:null,plotYMin:null,plotYRangeMode:"auto",plotYScale:"linear",plotYTickStep:null,radarBandMode:"theme-gradient",radarFill:false,radarGradientMode:"radial",radarGridColor:"#c8aebc",radarGridWidth:0.9,radarHighlightStrength:0.24,radarHighlightThreshold:0,radarLabelOffset:30,radarLevels:4,radarMax:"auto",radarMin:"auto",radarPointSize:3,radarShowMarkers:true,radarShowTickLabels:true,radarSmartHighlight:true,radarSpokeColor:"#9e8794",radarSpokeWidth:1.15,radarTheme:"rose",radarTickDecimals:0,radarTickLabelOffset:10,radarTickLabelPosition:"top",radarTickLabelSize:11,scatterFitMode:"group",scatterRegressionLineStyle:"solid",scatterRegressionLineWidth:1.35,scatterStatsColorMode:"neutral",scatterStatsContent:"r-r2",scatterStatsFrame:false,scatterStatsPosition:"auto",scatterStatsX:120,scatterStatsY:90,stackedErrorCapWidth:2.4,stackedErrorColor:"#263238",stackedErrorWidth:1,stackedShowError:false,stackedShowValue:false,stackedValueDecimals:1,stackedValueSize:12,subtitleX:380,subtitleY:47.45454545454546,titleX:380,titleY:31.090909090909093,width:620,xTickSize:18,xTitleX:347.4960021972656,xTitleY:496.9210399280895,yTickSize:18,yTitleX:59.35991130556379,yTitleY:265.95294189453125},
    series:[{"color":"#5f5359","opacity":0.72,"lineWidth":0,"pointSize":4,"markerShape":"circle","markerFill":"series","fillColor":"#728128"},{"color":"#5f535b","opacity":0.72,"lineWidth":0,"pointSize":4,"markerShape":"circle","markerFill":"series","fillColor":"#735ace"},{"color":"#5f535b","opacity":0.72,"lineWidth":0,"pointSize":4,"markerShape":"circle","markerFill":"series","fillColor":"#9d437f"}]
  },
  hist:{
    palette:["#BC3C29","#0072B5","#E18727","#20854E","#7876B1","#6F99AD","#FFDC91","#EE4C97"],
    settings:{bandwidth:0,bins:10,boxWidth:0.48,colorScheme:"nejm",frameMode:"box",heatmapAutoColLabelFit:false,heatmapAutoRowLabelFit:false,heatmapCellGap:1,heatmapCellStyle:"circle",heatmapCluster:"none",heatmapColDendrogramSize:38,heatmapColorBar:true,heatmapColorBarLength:150,heatmapColorBarOrientation:"horizontal",heatmapColorBarStep:0.2,heatmapColorBarThickness:12,heatmapColumnLabelAngle:45,heatmapColumnLabelSide:"bottom",heatmapCorrelationGroup:"__all__",heatmapDendrogramColor:"#3f474b",heatmapDendrogramLabelGap:10,heatmapDendrogramLineWidth:0.85,heatmapDendrogramScale:"sqrt",heatmapDendrogramSize:82,heatmapDiagonalColor:"#8B0000",heatmapDistance:"correlation",heatmapGridStroke:"#ffffff",heatmapGridStrokeWidth:0.8,heatmapHighColor:"#B2182B",heatmapLinkage:"average",heatmapLowColor:"#2166AC",heatmapLowerCircleNumber:false,heatmapMidColor:"#F7F7F7",heatmapMode:"correlation",heatmapPalette:"blueWhiteRed",heatmapRowDendrogramSize:112,heatmapRowLabelSide:"left",heatmapScaleCenter:0,heatmapScaleMax:2,heatmapScaleMin:-2,heatmapScaleMode:"auto",heatmapShowDendrogram:false,heatmapShowGrid:true,heatmapShowGroupAnnotation:false,heatmapShowGroupNames:false,heatmapShowStars:true,heatmapShowValues:true,heatmapStandardize:"rowZ",heatmapStarNote:true,heatmapStarNoteSize:9,heatmapStarPosition:"below",heatmapStarSize:9.5,heatmapTriangle:"full",heatmapUpperNumberStar:false,heatmapValueMode:"auto",heatmapValueSize:10,heatmapXLabelSize:11,heatmapYLabelSize:11,height:700,histAutoBins:true,histAxisMode:"auto",histDisplayMode:"facet",histFacetGap:14,histHighlight:false,histHighlightColor:"#E8A13C",histHlMax:null,histHlMin:null,histManualXMax:null,histManualXMin:null,histMirror:false,histXPaddingPct:6,histXRangePreset:"standard",histogramScale:"frequency",kdeBandwidthMode:"auto",kdeBandwidthScale:1,kdeDisplayMode:"curve",kdeFacetGap:22,kdeFillEnabled:false,kdeFillOpacity:0.14,kdeHistAutoBins:true,kdeHistBins:8,kdeHistOpacity:0.24,kdeLineOpacity:1,kdeLineStyle:"solid",kdeLineWidth:1.5,kdeRidgeHeight:0.78,kdeRidgeOverlap:0.55,kdeRugHeight:8,kdeShowRug:false,legendColumns:3,legendFontSize:16,legendFrameAutoSize:true,legendFrameHeightBox:62,legendFrameWidthBox:260,legendFrameX:77.14285714285714,legendFrameY:53.03030303030303,legendOrientation:"horizontal",legendX:89.71422467912947,legendY:84.75758720166755,lineWidth:0,methodNoteX:682.8571428571429,methodNoteY:689.3939393939394,opacity:0.72,panelPreset:"square",plotRangeType:"hist",plotXMax:null,plotXMin:null,plotXRangeMode:"auto",plotXScale:"linear",plotXTickStep:null,plotYMax:null,plotYMin:null,plotYRangeMode:"auto",plotYScale:"linear",plotYTickStep:null,radarBandMode:"theme-gradient",radarFill:false,radarGradientMode:"radial",radarGridColor:"#c8aebc",radarGridWidth:0.9,radarHighlightStrength:0.24,radarHighlightThreshold:0,radarLabelOffset:30,radarLevels:4,radarMax:"auto",radarMin:"auto",radarPointSize:3,radarShowMarkers:true,radarShowTickLabels:true,radarSmartHighlight:true,radarSpokeColor:"#9e8794",radarSpokeWidth:1.15,radarTheme:"rose",radarTickDecimals:0,radarTickLabelOffset:10,radarTickLabelPosition:"top",radarTickLabelSize:11,scatterFitMode:"group",scatterRegressionLineStyle:"solid",scatterRegressionLineWidth:1.35,scatterStatsColorMode:"neutral",scatterStatsContent:"r-r2",scatterStatsFrame:false,scatterStatsPosition:"auto",scatterStatsX:120,scatterStatsY:90,stackedErrorCapWidth:2.4,stackedErrorColor:"#263238",stackedErrorWidth:1,stackedShowError:false,stackedShowValue:false,stackedValueDecimals:1,stackedValueSize:12,subtitleX:350,subtitleY:61.515151515151516,titleX:350,titleY:40.3030303030303,width:640,xTickSize:18,xTitleX:350,xTitleY:674.5454545454545,yTickSize:18,yTitleX:29.999998092651367,yTitleY:346.0000305175781}
  },
  scatter:{
    palette:["#E64B35","#4DBBD5","#00A087"],
    settings:{bandwidth:0,bins:10,boxWidth:0.26,colorScheme:"npg",heatmapAutoColLabelFit:false,heatmapAutoRowLabelFit:false,heatmapCellGap:1,heatmapCellStyle:"circle",heatmapCluster:"none",heatmapColDendrogramSize:38,heatmapColorBar:true,heatmapColorBarLength:150,heatmapColorBarOrientation:"horizontal",heatmapColorBarStep:0.2,heatmapColorBarTextColor:"#000000",heatmapColorBarTextWeight:400,heatmapColorBarThickness:12,heatmapColumnLabelAngle:45,heatmapColumnLabelSide:"bottom",heatmapCorrelationGroup:"__all__",heatmapDendrogramColor:"#3f474b",heatmapDendrogramLabelGap:10,heatmapDendrogramLineWidth:0.85,heatmapDendrogramScale:"sqrt",heatmapDendrogramSize:82,heatmapDiagonalColor:"#8B0000",heatmapDistance:"correlation",heatmapGridStroke:"#ffffff",heatmapGridStrokeWidth:0.8,heatmapGroupLabelColor:"#333333",heatmapGroupLabelColorMode:"series",heatmapGroupLabelSize:10,heatmapGroupLabelWeight:600,heatmapHighColor:"#B2182B",heatmapLinkage:"average",heatmapLowColor:"#2166AC",heatmapLowerCircleNumber:false,heatmapMidColor:"#F7F7F7",heatmapMode:"correlation",heatmapPalette:"blueWhiteRed",heatmapRowDendrogramSize:112,heatmapRowLabelSide:"left",heatmapScaleCenter:0,heatmapScaleMax:2,heatmapScaleMin:-2,heatmapScaleMode:"auto",heatmapShowDendrogram:false,heatmapShowGrid:true,heatmapShowGroupAnnotation:false,heatmapShowGroupNames:false,heatmapShowStars:true,heatmapShowValues:true,heatmapStandardize:"rowZ",heatmapStarColor:"#333333",heatmapStarColorMode:"auto",heatmapStarNote:true,heatmapStarNoteColor:"#666666",heatmapStarNoteSize:9,heatmapStarNoteWeight:400,heatmapStarPosition:"below",heatmapStarSize:9.5,heatmapStarWeight:"auto",heatmapTriangle:"full",heatmapUpperNumberStar:false,heatmapValueColor:"#222222",heatmapValueColorMode:"auto",heatmapValueMode:"auto",heatmapValueSize:10,heatmapValueWeight:400,heatmapXLabelSize:11,heatmapYLabelSize:11,histAutoBins:true,histAxisMode:"auto",histDisplayMode:"facet",histFacetGap:14,histHighlight:false,histHighlightColor:"#E8A13C",histHlMax:null,histHlMin:null,histManualXMax:null,histManualXMin:null,histMirror:false,histXPaddingPct:6,histXRangePreset:"standard",histogramScale:"frequency",kdeBandwidthMode:"manual",kdeBandwidthScale:1,kdeDisplayMode:"curve",kdeFacetGap:22,kdeFillEnabled:true,kdeFillOpacity:0.73,kdeHistAutoBins:true,kdeHistBins:8,kdeHistColor:"#b8b8b8",kdeHistColorMode:"series",kdeHistEnabled:false,kdeHistOpacity:0.24,kdeLineOpacity:0.8,kdeLineStyle:"solid",kdeLineWidth:1.8,kdeRidgeHeight:0.78,kdeRidgeOverlap:0.55,kdeRugHeight:8,kdeShowRug:false,legendColor:"#263238",legendFontSize:16,legendFrameAutoSize:true,legendFrameHeightBox:62,legendFrameWidthBox:260,legendFrameX:108,legendFrameY:50,legendSwatchRatio:1.1,legendSymbol:"marker-line",legendX:434.4129333496094,legendY:75.19752502441406,methodNoteWeight:400,methodNoteX:616,methodNoteY:690,opacity:0.72,pieLabelColor:"#ffffff",pieLabelWeight:600,plotRangeType:"scatter",plotXMax:null,plotXMin:null,plotXRangeMode:"auto",plotXScale:"linear",plotXTickStep:null,plotYMax:null,plotYMin:null,plotYRangeMode:"auto",plotYScale:"linear",plotYTickStep:null,radarBandMode:"theme-gradient",radarFill:false,radarGradientMode:"radial",radarGridColor:"#c8aebc",radarGridWidth:0.9,radarHighlightStrength:0.24,radarHighlightThreshold:0,radarLabelColor:"#000000",radarLabelOffset:30,radarLabelWeight:400,radarLevels:4,radarMax:"auto",radarMin:"auto",radarPointSize:3,radarShowMarkers:true,radarShowTickLabels:true,radarSmartHighlight:true,radarSpokeColor:"#9e8794",radarSpokeWidth:1.15,radarTheme:"rose",radarTickDecimals:0,radarTickLabelColor:"#20262b",radarTickLabelOffset:10,radarTickLabelPosition:"top",radarTickLabelSize:11,radarTickLabelWeight:400,scatterBandOpacity:0.18,scatterFitBand:true,scatterFitMode:"group",scatterRegressionLineStyle:"solid",scatterRegressionLineWidth:1.8,scatterStatsColor:"#263238",scatterStatsColorMode:"neutral",scatterStatsContent:"equation-r2-p",scatterStatsFrame:false,scatterStatsPosition:"auto",scatterStatsWeight:400,scatterStatsX:120,scatterStatsY:90,showMean:false,significanceFontSize:12,significanceFontWeight:"auto",stackedErrorCapWidth:2.4,stackedErrorColor:"#263238",stackedErrorWidth:1,stackedShowError:false,stackedShowValue:false,stackedValueColor:"#ffffff",stackedValueColorMode:"auto",stackedValueDecimals:1,stackedValueSize:12,stackedValueWeight:600,subtitleX:320,subtitleY:58,titleX:320,titleY:38,violinBoxCaps:false,violinLayout:"overlay",width:610,xTickSize:18,xTitleX:320,xTitleY:676,yTickSize:18,yTitleX:45.8554573059082,yTitleY:273.9198913574219},
    series:[{"color":"#E64B35","opacity":0.72,"lineWidth":2,"borderWidth":1.2,"pointSize":3,"markerShape":"circle","markerFill":"series","whiskerLineStyle":"solid","boxFill":"#ffffff","boxBorderColor":"#222222","boxBorderWidth":1.1,"statsColor":"#bb3a3a","fitLineWidth":2},{"color":"#4DBBD5","opacity":0.72,"lineWidth":1.8,"borderWidth":1.2,"pointSize":3,"markerShape":"circle","markerFill":"series","whiskerLineStyle":"solid","boxFill":"#ffffff","boxBorderColor":"#222222","boxBorderWidth":1.1,"statsColor":"#3aa8df","fitLineWidth":1.8},{"color":"#00A087","opacity":0.72,"lineWidth":2,"borderWidth":1.2,"pointSize":3,"markerShape":"circle","markerFill":"series","whiskerLineStyle":"solid","boxFill":"#ffffff","boxBorderColor":"#222222","boxBorderWidth":1.1,"statsColor":"#74d89a","fitLineWidth":2}]
  },
  volcano:{
    palette:["#E64B35","#4DBBD5","#C4C4C4"],
    settings:{colorScheme:"npg",width:700,height:520,dpi:300,panelPreset:"square",frameMode:"box",xTitle:"log₂(FC)",yTitle:"−log₁₀(P)",xTitleVisible:true,yTitleVisible:true,xTitleSize:19,yTitleSize:19,xTickSize:14,yTickSize:14,xTickAutoRotate:false,volcanoFcThreshold:1,volcanoPThreshold:.05,volcanoShowThreshold:true,volcanoThresholdColor:"#9aa5ab",volcanoThresholdWidth:1,volcanoBgGradient:true,volcanoBgDirection:"vertical",volcanoBgOpacity:.9,volcanoPointSize:3.5,volcanoPointOpacity:.9,volcanoShowLabels:true,volcanoTopN:12,volcanoLabelOnlySig:true,volcanoLabelSize:11,volcanoLabelWeight:400,volcanoLabelColor:"#263238",legend:true,legendFontSize:11,legendOrientation:"horizontal",legendColumns:3,legendX:180,legendY:10,legendFrameAutoSize:true,methodNoteVisible:false},
    series:[{color:"#E64B35",opacity:.9,lineWidth:0,pointSize:3.5,markerShape:"circle",markerFill:"series"},{color:"#4DBBD5",opacity:.9,lineWidth:0,pointSize:3.5,markerShape:"circle",markerFill:"series"},{color:"#C4C4C4",opacity:.65,lineWidth:0,pointSize:3.5,markerShape:"circle",markerFill:"series"}]
  }
};;
const SSP_CHART_PRESET_BASE = {
  fontEnglish:'Times New Roman',fontChinese:'Microsoft YaHei',globalFontWeight:400,
  titleVisible:false,titleSize:17,titleWeight:600,titleColor:'#14212a',
  subtitleEnabled:false,subtitleSize:11,subtitleWeight:400,subtitleColor:'#687783',
  xTitleVisible:true,xTitleSize:21,xTitleWeight:400,xTitleColor:'#20262b',
  yTitleVisible:true,yTitleSize:21,yTitleWeight:400,yTitleColor:'#20262b',
  xTickSize:18,yTickSize:18,xTickWeight:400,yTickWeight:400,xTickColor:'#20262b',yTickColor:'#20262b',
  axisWidth:1.5,axisColor:'#20262b',tickLength:6,showXTicks:true,showYTicks:true,
  frameMode:'box',frameWidth:1.5,frameColor:'#20262b',background:'#ffffff',
  gridEnabled:false,gridVertical:false,gridColor:'#e3e7eb',gridWidth:1,
  canvasWidth:590,canvasHeight:540,pngDpi:300,panelPreset:'custom',tightExport:true,exportPadding:8,
  legendVisible:true,legendSize:16,legendWeight:400,legendOrientation:'horizontal',legendColumns:3,
  legendFrameStyle:'none',legendFrameWidth:1,legendFrameColor:'#7d898f',legendFrameRadius:2,legendFrameFill:'#ffffff',
  legendShadow:true,legendShadowX:2,legendShadowY:3,legendShadowBlur:3,legendShadowOpacity:.28,
  lineWidth:2.1,markerSize:4.7,markerShape:'circle',markerFill:'white',lineMode:'straight',
  barGap:0,categoryWidth:.59,barOpacity:.96,barBorderWidth:0,barBorderColorMode:'auto',barBorderColor:'#000000',barLineMode:false,barLineWidth:1.8,barLineMarker:true,
  errorBarVisible:true,errorWidth:1.3,errorCap:10,errorColorMode:'black',errorXOffset:0,
  letters:true,letterScheme:'within',postHoc:'duncan',letterSize:15,letterWeight:400,letterOffset:8
};
const SSP_CHART_STYLE_PRESETS = {
  bar:{
    palette:["#E64B35","#4DBBD5","#00A087","#3C5488","#F39B7F","#8491B4","#91D1C2","#DC0000","#7E6148","#B09C85"],
    settings:{b3Azim:-34,b3BarDepth:0.7,b3Cmap:"plasma",b3ColorMode:"series",b3Elev:26,b3LayerDx:0,b3LayerDy:0,b3LegendX:null,b3LegendY:null,b3ViewDir:"right",breakGap:12,customPointErrors:{},errorCustomValue:0.3,lineOffset:0,lowerMax:20,lowerMin:0,lowerRatio:0.23,seriesSubAutoSize:6,seriesSubEnabled:false,seriesSubGap:30,subtitleX:295,subtitleY:49.09090909090909,titleX:295,titleY:31.90909090909091,upperMax:82,upperMin:70,wfColorMode:"palette",wfFill:true,wfFillOpacity:0.55,wfGridColor:"#d9d7ce",wfGridWidth:0.8,wfHighlightSelected:false,wfLayerDx:64,wfLayerDy:80,wfLegend:true,wfLegendSize:11,wfLegendStyle:"block",wfLegendX:null,wfLegendY:null,wfLineEndLabels:false,wfPeakLabelDecimals:1,wfPeakLabels:false,wfPeakMinProminence:0,wfShowMarkers:false,wfViewDir:"right",wfWallColor:"#f7f6f1",wfWallOpacity:1,wfZAxisTitle:"",wfZLabelColor:"",wfZLabelSize:11,wfZLabelWeight:400,wfZLabels:true,wfZShowTicks:true,wfZTickLength:7,wfZTitleColor:"",wfZTitleSize:12,wfZTitleVisible:true,wfZTitleWeight:400,xAxisMax:null,xAxisMin:null,xAxisSegments:10,xScale:"linear",xScaleMode:"auto",xTickAutoRotate:true,xTickDecimals:"auto",xTickRotation:0,xTickRound:true,xTickStagger:false,xTickStep:null,xTitleX:314.9857502736545,xTitleY:483.928583318537,xUnitSource:"auto",xUnitTarget:"auto",yAxisSegments:6,yMax:null,yMin:null,yScale:"linear",yTickDecimals:"auto",yTickRound:false,yTickStep:null,yTitleX:59.37495144673502,yTitleY:251.63019908558238,zTitleSize:12},
    series:[{"lineWidth":2.1,"markerSize":4.7,"markerShape":"circle","markerFill":"white","barLine":true},{"lineWidth":2.1,"markerSize":4.7,"markerShape":"square","markerFill":"white","barLine":true},{"lineWidth":2.1,"markerSize":4.7,"markerShape":"triangle","markerFill":"white","barLine":true}],
    legend:{"x":116.6322486254634,"y":101.55770041725853},
    legendFrame:{"x":100.32489087835167,"y":97.19044494628906,"width":260,"height":62,"autoSize":true}
  },
  line:{
    palette:["#E64B35","#4DBBD5","#00A087","#3C5488","#F39B7F","#8491B4","#91D1C2","#DC0000","#7E6148","#B09C85"],
    settings:{b3Azim:-34,b3BarDepth:0.7,b3Cmap:"plasma",b3ColorMode:"series",b3Elev:26,b3LayerDx:0,b3LayerDy:0,b3LegendX:null,b3LegendY:null,b3ViewDir:"right",barGap:3,breakGap:12,canvasWidth:670,categoryWidth:0.72,customPointErrors:{},errorCap:9,errorColorMode:"series",errorCustomValue:0.3,errorWidth:1.6,legendColumns:1,legendOrientation:"vertical",letterOffset:4,letterWeight:"500",lineMode:"smooth",lineOffset:0,lineWidth:2.5,lowerMax:20,lowerMin:0,lowerRatio:0.23,markerSize:2.8,seriesSubAutoSize:6,seriesSubEnabled:false,seriesSubGap:10,subtitleX:335,subtitleY:49.09090909090909,titleX:335,titleY:31.90909090909091,upperMax:82,upperMin:70,wfColorMode:"palette",wfFill:true,wfFillOpacity:0.55,wfGridColor:"#d9d7ce",wfGridWidth:0.8,wfHighlightSelected:false,wfLayerDx:64,wfLayerDy:80,wfLegend:true,wfLegendSize:11,wfLegendStyle:"block",wfLegendX:null,wfLegendY:null,wfLineEndLabels:false,wfPeakLabelDecimals:1,wfPeakLabels:false,wfPeakMinProminence:0,wfShowMarkers:false,wfViewDir:"right",wfWallColor:"#f7f6f1",wfWallOpacity:1,wfZAxisTitle:"",wfZLabelColor:"",wfZLabelSize:11,wfZLabelWeight:400,wfZLabels:true,wfZShowTicks:true,wfZTickLength:7,wfZTitleColor:"",wfZTitleSize:12,wfZTitleVisible:true,wfZTitleWeight:400,xAxisMax:null,xAxisMin:null,xAxisSegments:10,xScale:"linear",xScaleMode:"auto",xTickAutoRotate:true,xTickDecimals:"auto",xTickRotation:-25,xTickRound:true,xTickStagger:true,xTickStep:null,xTitleX:356.3172996922544,xTitleY:495.3952886408026,xUnitSource:"auto",xUnitTarget:"auto",yAxisSegments:6,yMax:null,yMin:null,yScale:"linear",yTickDecimals:"auto",yTickRound:false,yTickStep:null,yTitleX:56.154089944831284,yTitleY:248.99555553089488,zTitleSize:12},
    series:[{"lineWidth":2.5,"markerSize":3.4,"markerShape":"circle","markerFill":"series","barLine":true},{"lineWidth":2.5,"markerSize":3.4,"markerShape":"square","markerFill":"series","barLine":true},{"lineWidth":2.5,"markerSize":3.4,"markerShape":"triangle","markerFill":"series","barLine":true},{"lineWidth":2.5,"markerSize":2.8,"markerShape":"circle","markerFill":"series","barLine":true},{"lineWidth":2.5,"markerSize":2.8,"markerShape":"square","markerFill":"series","barLine":true},{"lineWidth":2.5,"markerSize":2.8,"markerShape":"triangle","markerFill":"series","barLine":true},{"lineWidth":2.5,"markerSize":2.8,"markerShape":"triangleDown","markerFill":"series","barLine":true}],
    legend:{"x":106.44598591084377,"y":70.15211417458275},
    legendFrame:{"x":109.66488772432226,"y":107.42273850874469,"width":260,"height":62,"autoSize":true}
  },
  bar3d:{
    palette:["#E64B35","#4DBBD5","#00A087","#3C5488","#F39B7F","#8491B4","#91D1C2","#DC0000","#7E6148","#B09C85"],
    settings:{b3Azim:59,b3BarDepth:0.35,b3BarShape:"box",b3CbFontSize:19,b3CbLength:259,b3CbOrientation:"vertical",b3CbWidth:19,b3Cmap:"plasma",b3ColorMode:"value",b3Elev:18,b3LayerDx:44,b3LayerDy:0,b3LegendX:null,b3LegendY:null,b3ShowValues:false,b3ValueDecimals:1,b3ValueSize:14,b3ViewDir:"right",b3XAxisEdge:"front",b3YAxisEdge:"lb",b3ZAxisEdge:"left",barGap:16,barOpacity:1,breakGap:12,canvasHeight:660,canvasWidth:980,categoryWidth:0.63,customPointErrors:{},errorColorMode:"series",errorCustomValue:0.3,errorWidth:1.15,legendFrameStyle:"solid",legendSize:17,letterOffset:10,letterSize:11,lineOffset:0,lowerMax:20,lowerMin:0,lowerRatio:0.23,panelPreset:"normal",seriesSubAutoSize:6,seriesSubEnabled:false,seriesSubGap:10,subtitleX:490,subtitleY:60,titleX:490,titleY:39,upperMax:82,upperMin:70,wfAzim:-39,wfColorMode:"palette",wfElev:26,wfFill:true,wfFillOpacity:0.55,wfGridColor:"#d9d7ce",wfGridDash:"solid",wfGridWidth:1.2,wfHighlightSelected:false,wfLayerDx:64,wfLayerDy:80,wfLegend:true,wfLegendSize:11,wfLegendStyle:"block",wfLineEndLabels:false,wfPeakLabelDecimals:1,wfPeakLabels:false,wfPeakMinProminence:0,wfShowMarkers:false,wfViewDir:"right",wfWallBorderColorBack:"#000000",wfWallBorderColorBottom:"#000000",wfWallBorderColorSide:"#000000",wfWallBorderWidthBack:0.9,wfWallBorderWidthBottom:0,wfWallBorderWidthSide:0.9,wfWallColor:"#ffffff",wfWallOpacity:1,wfXTitleX:696.5528076171875,wfXTitleY:541.463916015625,wfYTitleX:253.50550842285156,wfYTitleY:329.45277709960936,wfZAxisTitle:"z",wfZLabelColor:"",wfZLabelSize:18,wfZLabelWeight:400,wfZLabels:true,wfZShowTicks:true,wfZTickLength:7,wfZTitleColor:"",wfZTitleSize:24,wfZTitleVisible:true,wfZTitleWeight:400,xAxisMax:null,xAxisMin:null,xAxisSegments:10,xScale:"linear",xScaleMode:"auto",xTickAutoRotate:true,xTickDecimals:"auto",xTickRotation:0,xTickRound:true,xTickStagger:false,xTickStep:null,xTitleSize:24,xTitleX:490,xTitleY:626,xUnitSource:"auto",xUnitTarget:"auto",yAxisSegments:6,yMax:null,yMin:null,yScale:"linear",yTickDecimals:"auto",yTickRound:false,yTickStep:null,yTitleSize:24,yTitleX:31,yTitleY:332,zTitleSize:12},
    series:[{"lineWidth":2.1,"markerSize":4.7,"markerShape":"circle","markerFill":"white","barLine":true},{"lineWidth":2.1,"markerSize":4.7,"markerShape":"square","markerFill":"white","barLine":true},{"lineWidth":2.1,"markerSize":4.7,"markerShape":"triangle","markerFill":"white","barLine":true}],
    legend:{"x":816.7218017578125,"y":181.0023193359375},
    legendFrame:{"x":118,"y":58,"width":260,"height":62,"autoSize":true}
  },
  waterfall:{
    palette:["grad:ylorrd","grad:greens","grad:blues","#3C5488","#F39B7F","#8491B4","#91D1C2","#DC0000","#7E6148","#B09C85"],
    settings:{b3Azim:50,b3BarDepth:0.35,b3BarShape:"box",b3CbFontSize:19,b3CbLength:259,b3CbOrientation:"vertical",b3CbWidth:19,b3Cmap:"plasma",b3ColorMode:"value",b3Elev:23,b3LayerDx:40,b3LayerDy:200,b3LegendX:null,b3LegendY:null,b3ShowValues:false,b3ValueDecimals:1,b3ValueSize:14,b3ViewDir:"right",b3XAxisEdge:"front",b3YAxisEdge:"lb",b3ZAxisEdge:"left",barGap:16,barOpacity:1,breakGap:12,canvasHeight:660,canvasWidth:980,categoryWidth:0.63,customPointErrors:{},errorColorMode:"series",errorCustomValue:0.3,errorWidth:1.15,legendSize:17,legendVisible:false,letterOffset:10,letterSize:11,lineOffset:0,lowerMax:20,lowerMin:0,lowerRatio:0.23,panelPreset:"normal",seriesSubAutoSize:6,seriesSubEnabled:false,seriesSubGap:10,subtitleX:490,subtitleY:60,titleX:490,titleY:39,upperMax:82,upperMin:70,wfAzim:-25,wfColorMode:"palette",wfElev:19,wfFill:true,wfFillOpacity:0.55,wfGridColor:"#d9d7ce",wfGridDash:"solid",wfGridWidth:1.2,wfHighlightSelected:false,wfLayerDx:72,wfLayerDy:103,wfLegend:true,wfLegendSize:11,wfLegendStyle:"block",wfLineEndLabels:false,wfPeakLabelDecimals:1,wfPeakLabels:false,wfPeakMinProminence:0,wfShowMarkers:false,wfTitlesReady:true,wfViewDir:"right",wfWallBorderColorBack:"#000000",wfWallBorderColorBottom:"#000000",wfWallBorderColorSide:"#000000",wfWallBorderWidthBack:0.9,wfWallBorderWidthBottom:0,wfWallBorderWidthSide:0.9,wfWallColor:"#ffffff",wfWallOpacity:1,wfXTitleX:399.7625366210938,wfXTitleY:642.5242919921875,wfYTitleX:43.905416870117186,wfYTitleY:398.1498596191406,wfZAxisTitle:"z",wfZLabelColor:"",wfZLabelSize:18,wfZLabelWeight:400,wfZLabels:true,wfZShowTicks:true,wfZTickLength:7,wfZTitleColor:"",wfZTitleSize:24,wfZTitleVisible:true,wfZTitleWeight:400,wfZTitleX:860.085791015625,wfZTitleY:513.666552734375,xAxisMax:null,xAxisMin:null,xAxisSegments:10,xScale:"linear",xScaleMode:"auto",xTickAutoRotate:true,xTickDecimals:"auto",xTickRotation:0,xTickRound:true,xTickStagger:false,xTickStep:null,xTitleSize:24,xTitleX:490,xTitleY:626,xUnitSource:"auto",xUnitTarget:"auto",yAxisSegments:6,yMax:null,yMin:null,yScale:"linear",yTickDecimals:"auto",yTickRound:false,yTickStep:null,yTitleSize:24,yTitleX:31,yTitleY:332,zTitleSize:12},
    series:[{"lineWidth":2.1,"markerSize":4.7,"markerShape":"circle","markerFill":"white","barLine":true},{"lineWidth":2.1,"markerSize":4.7,"markerShape":"square","markerFill":"white","barLine":true},{"lineWidth":2.1,"markerSize":4.7,"markerShape":"triangle","markerFill":"white","barLine":true},{"lineWidth":2.5,"markerSize":4.7,"markerShape":"hexagon","markerFill":"white","barLine":true},{"lineWidth":2.5,"markerSize":4.7,"markerShape":"square","markerFill":"white","barLine":true},{"lineWidth":2.5,"markerSize":4.7,"markerShape":"triangle","markerFill":"white","barLine":true}],
    legend:{"x":816.7218017578125,"y":181.0023193359375},
    legendFrame:{"x":177.86651611328125,"y":18.089052200317383,"width":260,"height":62,"autoSize":true}
  }
};

// v1.9.122：用户「图片参数库」导出的默认图参数（由 preset-library.js 在 app.js 之前注入）。
if(window.FOODLAB_PRESET_LIB){
  if(window.FOODLAB_PRESET_LIB.gallery)Object.assign(SSP_GALLERY_STYLE_PRESETS,window.FOODLAB_PRESET_LIB.gallery);
  if(window.FOODLAB_PRESET_LIB.chart)Object.assign(SSP_CHART_STYLE_PRESETS,window.FOODLAB_PRESET_LIB.chart);
}

function applyGalleryStylePreset(type=state.gallery.type){
  const preset=SSP_GALLERY_STYLE_PRESETS[type];
  if(!preset)return false;
  Object.assign(state.gallery.settings,SSP_GALLERY_PRESET_BASE,preset.settings||{});
  state.gallery.palette=(preset.palette||[]).slice();
  state.gallery.seriesStyles={};
  (preset.series||[]).forEach((st,i)=>{state.gallery.seriesStyles[String(i)]={...st}});
  return true;
}
function applyChartStylePreset(type=state.chart.type){
  const preset=SSP_CHART_STYLE_PRESETS[type==='curve'?'line':type];
  if(!preset)return false;
  Object.assign(state.chart.settings,SSP_CHART_PRESET_BASE,preset.settings||{});
  if(preset.legend&&state.chart.legend)Object.assign(state.chart.legend,preset.legend);
  if(preset.legendFrame&&state.chart.legendFrame)Object.assign(state.chart.legendFrame,preset.legendFrame);
  if(preset.palette&&preset.palette.length){
    state.chart.palette=preset.palette.slice();
    try{if(typeof ensurePalette==='function')ensurePalette(chartGroups().length)}catch(_e){}
  }
  if(preset.series&&preset.series.length){
    state.chart.seriesStyles={};
    let groups=[];
    try{groups=chartGroups()}catch(_e){}
    preset.series.forEach((st,i)=>{state.chart.seriesStyles[groups[i]??`Series ${i+1}`]={...st}});
  }
  return true;
}

const HEATMAP_PALETTES={
  greenMagenta:{name:'绿–米灰–品红（参考风格）',low:'#CE5FA5',mid:'#D9D4C1',high:'#58B66D',diagonal:'#236B51'},
  blueRed:{name:'蓝–白–红',low:'#3C5488',mid:'#F7F7F7',high:'#B40426',diagonal:'#7A0019'},
  purpleGreen:{name:'紫–白–绿',low:'#7E57C2',mid:'#FAFAFA',high:'#2E8B57',diagonal:'#1F6440'},
  tealOrange:{name:'青蓝–浅灰–橙红',low:'#2B8CBE',mid:'#F2F2F2',high:'#E34A33',diagonal:'#A62F1F'},
  mono:{name:'灰度',low:'#222222',mid:'#F5F5F5',high:'#777777',diagonal:'#111111'},
  custom:{name:'自定义',low:null,mid:null,high:null,diagonal:null}
};

const RADAR_THEMES={
  journal:{name:'学术灰',grid:'#aeb8bf',spoke:'#7f8b92',inner:'#fbfcfd',outer:'#e6ebee'},
  amber:{name:'柔和琥珀',grid:'#c5b89d',spoke:'#9f8f70',inner:'#fffaf0',outer:'#f3ddb0'},
  rose:{name:'柔和玫瑰',grid:'#c8aebc',spoke:'#9e8794',inner:'#fff8fb',outer:'#f2c4db'},
  blue:{name:'柔和蓝',grid:'#aabcca',spoke:'#7e95a5',inner:'#f8fcff',outer:'#d3e5f2'},
  green:{name:'柔和绿',grid:'#adbdad',spoke:'#809680',inner:'#f9fcf9',outer:'#d9ead9'},
  lavender:{name:'柔和紫',grid:'#b8b0c8',spoke:'#8f86a3',inner:'#fbf9fe',outer:'#e2d9f0'},
  teal:{name:'青碧',grid:'#a6c2bc',spoke:'#7c9892',inner:'#f7fdfc',outer:'#c8e6e0'},
  sky:{name:'晴空蓝',grid:'#a9c1d6',spoke:'#7f97ac',inner:'#f7fbff',outer:'#cfe3f7'},
  mint:{name:'薄荷绿',grid:'#a8c9a8',spoke:'#7e9b7e',inner:'#f8fdf9',outer:'#ccedcc'},
  sand:{name:'暖沙',grid:'#c9bb9d',spoke:'#a09176',inner:'#fffdf6',outer:'#ecdfc3'},
  peach:{name:'蜜桃',grid:'#d3b7a4',spoke:'#a88b78',inner:'#fff9f4',outer:'#fbdcc6'},
  coral:{name:'珊瑚',grid:'#d3aaa4',spoke:'#a87f79',inner:'#fff8f7',outer:'#f8cdc7'},
  wine:{name:'酒红',grid:'#c4a1a9',spoke:'#98767e',inner:'#fdf7f8',outer:'#e6c3cb'},
  plum:{name:'梅子',grid:'#b8a7c3',spoke:'#8b7a97',inner:'#fbf8fd',outer:'#ddcce8'},
  indigo:{name:'靛蓝',grid:'#a9b0cb',spoke:'#7c839e',inner:'#f8f9ff',outer:'#ccd3ee'},
  ocean:{name:'深海',grid:'#9fbac5',spoke:'#748f9a',inner:'#f6fbfd',outer:'#c2dde8'},
  olive:{name:'橄榄',grid:'#bbbf9f',spoke:'#8e9275',inner:'#fbfcf6',outer:'#dfe3c3'},
  moss:{name:'苔绿',grid:'#aebba4',spoke:'#828f78',inner:'#f9fcf7',outer:'#d3e0c8'},
  copper:{name:'铜棕',grid:'#c6ae98',spoke:'#9a826c',inner:'#fffaf6',outer:'#ecd3bd'},
  slate:{name:'石板',grid:'#b3bcc2',spoke:'#889298',inner:'#f8fafb',outer:'#d5dde2'},
  ice:{name:'冰蓝',grid:'#a9c8d1',spoke:'#7e9aa3',inner:'#f7fdfe',outer:'#cdebf4'},
  dusk:{name:'暮紫',grid:'#b6abc6',spoke:'#8a7f9b',inner:'#f9f7fd',outer:'#dcd2ea'},
  forest:{name:'森林',grid:'#a9bfb0',spoke:'#7d9486',inner:'#f7fbf8',outer:'#cfe4d6'},
  clay:{name:'陶土',grid:'#c9b2a6',spoke:'#9d8579',inner:'#fffaf7',outer:'#ebd5c8'}
};

// 彩色分区环状雷达图的外环配色（每种 12 色，按指标顺序循环）。
const RADAR_RING_PALETTES={
  macaron:['#F6BDC0','#F5D6A8','#F2E394','#CDE7B0','#A8DADC','#B8D8E8','#C3C0E8','#D8B4E2','#F1B7D6','#F7C8B4','#E8D6B3','#BFE3D0'],
  morandi:['#C9ADA7','#D8C3A5','#E3D5CA','#B7B7A4','#A5A58D','#9CAEA9','#B8C0C8','#C4B7CB','#D6B8B8','#CBBBA0','#AFC2B7','#D3C4BC'],
  rainbow:['#E64B35','#F39B7F','#F9C74F','#90BE6D','#43AA8B','#4D908E','#577590','#7B6D8D','#B56576','#E56B6F','#D08C60','#8AB17D']
};

const EXPERIMENT_CHARTS=['bar','line','curve','waterfall','bar3d'];
const WORKFLOW_GOAL_DEFAULTS={compare:'bar',trend:'line',dist:'box',relation:'scatter',multi:'radar',composition:'stacked',diff:'volcano'};
function isExperimentChart(type){return EXPERIMENT_CHARTS.includes(type)}
function setWorkflowChart(type,{keepData=false}={}){
  const nextMode=isExperimentChart(type)?'experiment':'gallery';
  // 重复点击同一个图形时不重建、不清空数据：否则频繁点击会反复重绘并丢掉已导入的数据。
  const unchanged=state.workflow.chartType===type&&state.workflow.mode===nextMode;
  state.workflow.chartType=type;
  state.workflow.mode=nextMode;
  state.chart.mode=state.workflow.mode;
  if(state.workflow.mode==='experiment'){state.chart.type=type;if(type==='bar3d'&&!keepData&&!unchanged&&typeof applyChartStylePreset==='function')applyChartStylePreset('bar3d');if((type==='line'||type==='curve')&&!keepData&&!unchanged)state.design.factorALevelMode='auto';}
  else{state.gallery.type=type;if(!unchanged)resetGallerySettings()}
  if(!keepData&&!unchanged){
    if(state.workflow.mode==='experiment'){state.rawData=[];state.analysisRows=[];state.descriptive=[];state.analysis=null}
    else{state.gallery.rows=[];state.gallery.analysis=null;state.gallery.sourceName=''}
  }
  syncWorkflowControls();
}
function workflowChartLabel(type){
  // v1.5.3：thermal / spectrum 已在 PLAN_CHART_META 注册，但此处缺少中文名，
  // 导致图形选择页卡片标题回退成原始 id（显示为英文 thermal / spectrum）。
  const map={bar:'分组柱状图',line:'带误差棒折线图',curve:'平滑曲线图',waterfall:'光谱瀑布图（3D堆叠）',bar3d:'3D 柱状图（纵深）',hist:'直方图',kde:'核密度图 KDE',box:'箱线图',violin:'小提琴图',scatter:'回归散点图',stacked:'堆叠条形图',pie:'饼图 / 圆环图',heatmap:'相关性热力图',radar:'雷达图',volcano:'火山图',sankey:'桑基图',spectrum:'光谱图',thermal:'热分析图（DSC/TGA）'};
  return map[type]||type;
}
function workflowChartEnglishLabel(type){
  const map={bar:'Grouped bar chart',line:'Line chart with error bars',curve:'Smooth curve chart',waterfall:'Spectra waterfall (3D stacked)',bar3d:'3D bar chart (depth)',hist:'Histogram',kde:'Kernel density plot',box:'Boxplot',violin:'Violin plot',scatter:'Scatter plot',stacked:'Stacked bar chart',pie:'Pie or donut chart',heatmap:'Correlation heatmap',radar:'Radar chart',volcano:'Volcano plot',sankey:'Sankey diagram'};
  return map[type]||String(type||'Chart');
}
function gallerySchemaEnglishName(key){return({univariate:'Univariate data',xy:'XY data',composition:'Composition data',matrix:'Multivariable matrix',radar:'Radar wide table',volcano:'Differential analysis data',sankey:'Flow data'}[key]||'Chart data')}
function currentWorkflowSchema(){return state.workflow.mode==='experiment'?{name:'中文矩阵表（行=变量1，列=平行）',description:'第一列填变量1（组别/时间/浓度），列名带编号即独立平行（平行1、处理A-1）；同名列重复出现自动合并为重复测定。'}:GALLERY_SCHEMAS[(GALLERY_CHARTS.find(x=>x.id===state.workflow.chartType)||{}).schema]}

const state = {
  view:'plan',
  workflow:{goal:'compare',chartType:'bar',mode:'experiment',search:''},
  design:structuredClone(defaultDesign),
  rawData:[],
  analysisRows:[],
  descriptive:[],
  analysis:null,
  chartData:[],
  chart:{
    mode:'experiment', type:'bar', breakAxis:false, selected:'axis-y', selectedSeries:0, xFactor:'A',
    settings:structuredClone(defaultChartSettings), palette:[...templates.foodchem.colors], legend:{x:132,y:70}, legendFrame:{x:118,y:58,width:260,height:62,autoSize:true}, seriesStyles:{}, annotations:[], selectedAnnotation:null
  },
  gallery:{
    type:'box', rows:[], sourceName:'', analysis:null,
    settings:structuredClone(defaultGallerySettings),
    palette:[...templates.foodchem.colors], goal:'compare', showAll:false, selected:'title', selectedSeries:0, seriesStyles:{}, annotations:[], selectedAnnotation:null
  },
  figureBoard:{
    items:[],columns:2,rows:2,width:1600,height:1200,gap:24,padding:34,dpi:300,background:'#ffffff',trimWhitespace:true,
    labelEnabled:true,labelFont:'Arial',labelSize:32,labelWeight:700,labelColor:'#111111',labelPosition:'top-left',labelInsetX:8,labelInsetY:10,
    auxGrid:true,auxGridSize:50,freeLayout:false,selected:0,annotations:[],selectedAnnotation:null
  }
};


function normalizeTextSettings(){
  const c=state.chart.settings,g=state.gallery.settings;
  c.titleVisible=c.titleVisible!==false;c.xTitleVisible=c.xTitleVisible!==false;c.yTitleVisible=c.yTitleVisible!==false;
  c.xTitleWeight=c.xTitleWeight??c.axisTitleWeight??400;c.yTitleWeight=c.yTitleWeight??c.axisTitleWeight??400;c.xTitleColor=c.xTitleColor||c.axisColor;c.yTitleColor=c.yTitleColor||c.axisColor;
  c.xTickSize=c.xTickSize??c.tickSize??12;c.yTickSize=c.yTickSize??c.tickSize??12;c.xTickWeight=c.xTickWeight??c.tickWeight??400;c.yTickWeight=c.yTickWeight??c.tickWeight??400;c.xTickColor=c.xTickColor||c.axisColor;c.yTickColor=c.yTickColor||c.axisColor;c.xTickAutoRotate=c.xTickAutoRotate!==false;c.xUnitSource=c.xUnitSource||'auto';c.xUnitTarget=c.xUnitTarget||'auto';
  g.titleVisible=g.titleVisible!==false;g.xTitleVisible=g.xTitleVisible!==false;g.yTitleVisible=g.yTitleVisible!==false;
  g.xTickSize=g.xTickSize??g.tickSize??12;g.yTickSize=g.yTickSize??g.tickSize??12;g.xTickWeight=g.xTickWeight??g.tickWeight??400;g.yTickWeight=g.yTickWeight??g.tickWeight??400;g.xTickColor=g.xTickColor||g.axisColor;g.yTickColor=g.yTickColor||g.axisColor;
  g.heatmapPalette=g.heatmapPalette||'greenMagenta';g.heatmapDiagonalColor=g.heatmapDiagonalColor||'#236B51';g.heatmapCluster=g.heatmapCluster||'none';g.heatmapGridStroke=g.heatmapGridStroke||'#ffffff';g.heatmapGridStrokeWidth=Number(g.heatmapGridStrokeWidth??.8);
  g.significanceEnabled=g.significanceEnabled!==false;g.significanceDisplay=g.significanceDisplay||'brackets';g.significancePairMode=g.significancePairMode||'significant';g.significanceLabelMode=g.significanceLabelMode||'stars';
  g.boxQuartileMethod=g.boxQuartileMethod||'linear7';g.boxWhiskerMethod=g.boxWhiskerMethod||'iqr15';g.boxWhiskerPercentile=Number(g.boxWhiskerPercentile)||5;g.statMethod=g.statMethod||'anovaLsd';g.correlationMethod=g.correlationMethod||'pearson';g.methodNoteVisible=g.methodNoteVisible!==false;g.methodNoteSize=g.methodNoteSize||10;g.methodNoteColor=g.methodNoteColor||'#5f6d75';
  // v1.9.120：雷达图数据多边形默认半透明填充、数据点默认实心同系列色。
  // 旧项目没有 radarDefaultsV120 标记，迁移一次；之后保留用户自己的开关与填充选择。
  if(g.radarDefaultsV120!==true){g.radarFill=true;if(state.gallery.seriesStyles&&typeof state.gallery.seriesStyles==='object')Object.values(state.gallery.seriesStyles).forEach(st=>{if(st&&st.markerFill!=='series')st.markerFill='series'});g.radarDefaultsV120=true}else g.radarFill=g.radarFill!==false;
  g.radarShowMarkers=g.radarShowMarkers!==false;g.radarLevels=Math.max(2,Number(g.radarLevels)||4);g.radarLabelOffset=Number(g.radarLabelOffset??30);g.radarShowTickLabels=g.radarShowTickLabels!==false;g.radarTickDecimals=(g.radarTickDecimals==null||g.radarTickDecimals===''||String(g.radarTickDecimals).toLowerCase()==='auto')?'auto':(Number.isFinite(Number(g.radarTickDecimals))?Number(g.radarTickDecimals):'auto');g.radarTickLabelSize=Number(g.radarTickLabelSize??11);g.radarTickLabelPosition=g.radarTickLabelPosition||'top';g.radarTickLabelOffset=Number(g.radarTickLabelOffset??10);g.radarTheme=g.radarTheme||'rose';g.radarGradientMode=g.radarGradientMode||'radial';g.radarBgOpacity=Math.max(.1,Math.min(1,Number(g.radarBgOpacity)||1));g.radarGridColor=g.radarGridColor||'#c8aebc';g.radarSpokeColor=g.radarSpokeColor||'#9e8794';g.radarGridWidth=Number(g.radarGridWidth??.9);g.radarSpokeWidth=Number(g.radarSpokeWidth??1.15);g.radarBandMode='theme-gradient';g.radarSmartHighlight=g.radarSmartHighlight!==false;g.radarHighlightThreshold=0;g.radarHighlightStrength=Number(g.radarHighlightStrength??.24);
  // v1.9.139：彩色分区环状雷达图（美化）默认参数。
  g.radarBeautyStyle=g.radarBeautyStyle||'classic';g.radarRingWidth=Math.max(10,Math.min(60,Number(g.radarRingWidth)||28));g.radarRingPalette=g.radarRingPalette||'macaron';g.radarRingOpacity=Math.max(.15,Math.min(1,Number(g.radarRingOpacity)||.9));g.radarGridShape=g.radarGridShape||'auto';g.radarCircleMarkers=g.radarCircleMarkers!==false;g.radarRingGridTone=g.radarRingGridTone||'neutral';g.radarRingLabelPos=g.radarRingLabelPos||'outside';
  // v1.9.119：旧项目里雷达图可能存着 lineWidth=0（从饼图继承），渲染出来整条多边形线不可见，
  // 这里把 0 修正为一个可见的最小值。
  if(state.gallery.type==='radar'&&state.gallery.seriesStyles&&typeof state.gallery.seriesStyles==='object')Object.keys(state.gallery.seriesStyles).forEach(k=>{const st=state.gallery.seriesStyles[k];if(st&&!(Number(st.lineWidth)>0))st.lineWidth=1.2});
  g.methodNoteWeight=Number(g.methodNoteWeight??g.globalFontWeight??400);g.pieLabelColor=g.pieLabelColor||'#ffffff';g.pieLabelWeight=Number(g.pieLabelWeight??600);g.significanceFontWeight=g.significanceFontWeight??'auto';
  // v1.9.114：饼图标签支持「扇区内 / 外部引线 / 不显示」，并新增 3D 立体饼图。
  if(!['inside','outside','none'].includes(g.pieLabelMode))g.pieLabelMode=g.showCorrelation===false?'none':'inside';
  g.pieOutsideShowName=g.pieOutsideShowName!==false;g.pieOutsideShowPercent=g.pieOutsideShowPercent===true;g.pieOutsideSize=Number(g.pieOutsideSize)||12;g.pieOutsideColor=g.pieOutsideColor||'#20262b';g.pieOutsideWeight=Number(g.pieOutsideWeight??400);
  g.pieLeaderColor=g.pieLeaderColor||'#9aa5ab';g.pieLeaderWidth=Number(g.pieLeaderWidth??1);g.pieLeaderLength=Number(g.pieLeaderLength??18);
  g.pie3d=g.pie3d===true;g.pie3dDepth=Number(g.pie3dDepth??28);g.pie3dTilt=Number(g.pie3dTilt??.55);
  g.pieBorderWidth=Number(g.pieBorderWidth??0); // v1.9.117：全局一键改所有扇区边框粗细
  g.pieBorderColor=g.pieBorderColor||''; // v1.9.117：全局一键改所有扇区边框颜色（空=跟随扇区色）
  // 饼图标签拖动偏移单独存放，避免换配色/模板时 seriesStyles 被清空导致标签弹回原位。
  if(!state.gallery.pieLabelPos||typeof state.gallery.pieLabelPos!=='object')state.gallery.pieLabelPos={};
  if(!state.gallery.pieOutLabelPos||typeof state.gallery.pieOutLabelPos!=='object')state.gallery.pieOutLabelPos={};
  g.stackedValueWeight=Number(g.stackedValueWeight??600);g.stackedValueColorMode=g.stackedValueColorMode||'auto';g.stackedValueColor=g.stackedValueColor||'#ffffff';
  g.radarLabelColor=g.radarLabelColor||'#000000';g.radarLabelWeight=Number(g.radarLabelWeight??g.xTickWeight??400);g.radarTickLabelColor=g.radarTickLabelColor||g.yTickColor||'#20262b';g.radarTickLabelWeight=Number(g.radarTickLabelWeight??g.yTickWeight??400);
  g.heatmapValueWeight=Number(g.heatmapValueWeight??400);g.heatmapValueColorMode=g.heatmapValueColorMode||'auto';g.heatmapValueColor=g.heatmapValueColor||'#222222';g.heatmapStarWeight=g.heatmapStarWeight??'auto';g.heatmapStarColorMode=g.heatmapStarColorMode||'auto';g.heatmapStarColor=g.heatmapStarColor||'#333333';g.heatmapStarNoteColor=g.heatmapStarNoteColor||'#666666';g.heatmapStarNoteWeight=Number(g.heatmapStarNoteWeight??400);g.heatmapColorBarTextColor=g.heatmapColorBarTextColor||'#000000';g.heatmapColorBarTextWeight=Number(g.heatmapColorBarTextWeight??400);g.heatmapGroupLabelSize=Number(g.heatmapGroupLabelSize??10);g.heatmapGroupLabelWeight=Number(g.heatmapGroupLabelWeight??600);g.heatmapGroupLabelColorMode=g.heatmapGroupLabelColorMode||'series';g.heatmapGroupLabelColor=g.heatmapGroupLabelColor||'#333333';
}

// v1.9.74：版本号只保留左下角这一个角标，避免页脚再显示第二个版本号。
// 角标版本读取 index.html 的 <meta name="foodlab-build">，所以显示的一定是当前真正加载的版本；
// 页脚标签由 boot-guard 写入，浏览器缓存或补丁包覆盖不全时可能还是旧版本号，因此这里直接隐藏。
function showBuildVersion(){
  const v=(document.querySelector('meta[name="foodlab-build"]')||{}).content||'unknown';
  let b=document.getElementById('build-version-badge');
  if(!b){
    b=document.createElement('div');
    b.id='build-version-badge';
    b.style.cssText='position:fixed;left:8px;bottom:8px;z-index:99999;font:11px/1.4 Arial,sans-serif;color:#5f6d75;background:rgba(255,255,255,.85);border:1px solid #cbd8d3;border-radius:6px;padding:2px 8px;pointer-events:none;box-shadow:0 1px 4px rgba(16,42,34,.12)';
    document.body.appendChild(b);
  }
  b.textContent='v'+v;
  const foot=document.querySelector('.sidebar-foot');
  if(foot) foot.style.display='none';
}
function init(){
  showBuildVersion();
  restoreProjectName();
  applyLastPalette();
  normalizeTextSettings();
  bindNavigation();
  bindWorkflow();
  bindDesign();
  bindData();
  bindStatistics();
  bindNamingControls();
  bindChartUi();
  setPropertiesPanelCollapsed(false);
  bindGallery();
  bindCompose();
  fillDesignForm();
  renderDesignPreview();
  renderDataPreview();
  showView('plan');
  ensureTourFab();
  if('serviceWorker' in navigator) navigator.serviceWorker.register('./service-worker.js?v='+(window.FOODLAB_BUILD||'0.96.0')).catch(()=>{});
}

function bindNavigation(){
  $$('#mainNav .nav-item, #workflowProgress [data-view]').forEach(btn=>btn.addEventListener('click',()=>showView(btn.dataset.view)));
  $$('[data-open]').forEach(btn=>btn.addEventListener('click',()=>showView(btn.dataset.open)));
  $('#nextStepBtn').addEventListener('click',()=>showView(nextViewFor(state.view)));
  $('#saveProjectBtn').addEventListener('click',saveProject);
}

function nextViewFor(view){
  return ({plan:'design',design:'data',data:'statistics',statistics:'chart',chart:'chart',compose:'compose'})[view] || 'plan';
}

function showView(view){
  state.view=view;
  $$('.view').forEach(el=>el.classList.toggle('active',el.id===`view-${view}`));
  $$('.nav-item').forEach(el=>el.classList.toggle('active',el.dataset.view===view));
  const map={
    plan:['研究目的与图形','先选择研究问题，再从同一图形库中选择合适的图。','填写基本实验信息'],
    design:['基本实验信息','填写实验名称、指标、因素水平与重复设计。','进入模板与导入'],
    data:['数据模板与导入','下载当前图形匹配的模板，再导入原始数据。','进入初步分析'],
    statistics:['初步分析','查看与当前图形和数据结构匹配的统计摘要。','进入 Chart Studio'],
    chart:['Chart Studio','统一编辑坐标轴、标题、图例、误差棒与图形专属属性。','留在 Chart Studio'],
    compose:['论文拼图','组合多张已完成图，自动添加 A、B、C、D 面板标签。','留在论文拼图']
  };
  const m=map[view]||map.plan;
  $('#pageTitle').textContent=m[0]; $('#pageSubtitle').textContent=m[1]; $('#nextStepBtn').textContent=m[2];
  const stepMap={plan:1,design:2,data:3,statistics:4,chart:5};
  const step=stepMap[view]||null;
  const stepLabel=$('#pageStepLabel');if(stepLabel)stepLabel.textContent=step?`步骤 ${step} / 5`:'论文输出';
  $$('[data-view]').forEach(el=>{if(el.closest('#mainNav')||el.closest('#workflowProgress'))el.classList.toggle('active',el.dataset.view===view)});
  const topChart=$('#topCurrentChart');if(topChart)topChart.textContent=workflowChartLabel(state.workflow.chartType);
  const sideChart=$('#sidebarChartName');if(sideChart)sideChart.textContent=workflowChartLabel(state.workflow.chartType);
  const sideProject=$('#sidebarProjectName');if(sideProject)sideProject.textContent=state.design.experimentName||'未命名项目';
  if(view==='plan'){syncWorkflowControls();renderPlanSelector()}
  if(view==='design'){syncWorkflowControls();renderDesignPreview();syncStepLabels()}
  if(view==='data'){syncWorkflowControls();renderDataPreview()}
  if(view==='statistics') renderStatistics();
  if(view==='chart')scheduleChartEntryRender();
  if(view==='compose')renderComposeWorkspace();
}

function bindWorkflow(){
  const goal=$('#workflowGoal'),chart=$('#workflowChartType');
  goal?.addEventListener('change',()=>{
    state.workflow.goal=goal.value;
    const next=WORKFLOW_GOAL_DEFAULTS[goal.value]||'bar';
    setWorkflowChart(next);
    renderPlanSelector();renderDesignPreview();renderDataPreview();
  });
  chart?.addEventListener('change',()=>{
    setWorkflowChart(chart.value);
    renderPlanSelector();renderDesignPreview();renderDataPreview();
  });
  $('#chartSearch')?.addEventListener('input',e=>{state.workflow.search=e.target.value.trim().toLowerCase();renderPlanSelector()});
  $('#downloadCurrentXlsx')?.addEventListener('click',()=>state.workflow.mode==='experiment'?downloadTemplateXlsx():downloadGalleryXlsx());
  $('#downloadCurrentCsv')?.addEventListener('click',()=>state.workflow.mode==='experiment'?downloadTemplateCsv():downloadGalleryCsv());
  $('#studioChartTypeSelect')?.addEventListener('change',e=>{
    const type=e.target.value;
    const mode=isExperimentChart(type)?'experiment':'gallery';
    const hasData=mode==='experiment'?state.rawData.length:state.gallery.rows.length;
    state.workflow.chartType=type;state.workflow.mode=mode;state.chart.mode=mode;
    if(mode==='experiment')state.chart.type=type;else state.gallery.type=type;
    syncWorkflowControls();
    if(!hasData){toast('当前图形需要对应数据模板，请先在数据导入步骤加载数据。');showView('data');return}
    renderChartStudio();
  });
  $('#exportBundle')?.addEventListener('click',()=>{exportBundle().catch(err=>{console.error(err);toast('综合导出失败，请重试')})});
  syncWorkflowControls();
}
function syncWorkflowControls(){
  const goal=$('#workflowGoal'),chart=$('#workflowChartType'),studio=$('#studioChartTypeSelect');
  if(goal)goal.value=state.workflow.goal;
  if(chart)chart.value=state.workflow.chartType;
  if(studio)studio.value=state.workflow.chartType;
  const hint=$('#workflowGoalHint');if(hint){const g=GALLERY_GOALS?.find?.(x=>x.id===state.workflow.goal);hint.textContent=g?.desc||'选择研究目的后会自动匹配图形和模板。'}
  const chartHint=$('#workflowChartHint');if(chartHint)chartHint.textContent=`${workflowChartLabel(state.workflow.chartType)}将贯穿模板、初步分析和 Chart Studio。`;
  const schema=currentWorkflowSchema();
  const n=$('#currentTemplateName'),d=$('#currentTemplateDescription');if(n)n.textContent=schema?.name||'当前数据模板';if(d)d.textContent=schema?.description||'';
  renderSchemaMini(schema);
  $$('.experiment-only').forEach(el=>el.classList.toggle('hidden',state.workflow.mode!=='experiment'));toggleFactorB();toggleTechnicalAggregation();syncFactorLevelMode();syncStepLabels();
  const top=$('#topCurrentChart');if(top)top.textContent=workflowChartLabel(state.workflow.chartType);
  const side=$('#sidebarChartName');if(side)side.textContent=workflowChartLabel(state.workflow.chartType);
}
// v1.5.0-preview5：模板卡里的「格式速览」迷你表格，替代纯文字说明。
// 表头与示例严格对齐各图形真实模板（template-fixes.js previewTemplate / index.html 内联模板），不再用 schema.columns 猜。
function renderSchemaMini(schema){
  const box=$('#schemaMini');if(!box)return;
  const type=state.workflow.chartType,mode=state.workflow.mode;
  let headers,rows,legend;
  if(mode==='experiment'){
    if(type==='bar'){headers=['组别','平行1','平行2','平行3'];rows=[['组A','10','11','10.5'],['组B','14','13.5','14.2']];legend=[['k','第一列＝组别'],['p','带编号列＝独立平行'],['r','同名列＝重复测定合并']]}
    else if(type==='line'||type==='curve'){headers=['时间/浓度','平行1','平行2','平行3'];rows=[['0天','10','11','10.5'],['5天','14','13.5','14.2']];legend=[['k','第一列＝时间/浓度'],['p','带编号列＝独立平行'],['r','同名列＝重复测定合并']]}
    else{headers=['X','Y1','Y2','Y3'];rows=[['1','5.42','5.74','5.63'],['2','5.55','5.81','5.70']];legend=[['k','第一列＝X'],['p','每列一个平行测定值']]}
  }else{
    const map={
      hist:{h:['A','B','C','D'],r:[[5.42,5.74,5.63,5.58],[5.55,5.81,5.70,5.66]],l:[['k','表头＝组名（可直接改成你的组名）'],['p','每列一组，往下填原始数值']]},
      kde:{h:['A','B','C','D'],r:[[5.42,5.74,5.63,5.58],[5.55,5.81,5.70,5.66]],l:[['k','表头＝组名'],['p','每列一组，往下填原始数值']]},
      box:{h:['A','B','C','D'],r:[[5.42,5.74,5.63,5.58],[5.55,5.81,5.70,5.66]],l:[['k','表头＝组名'],['p','每列一组，往下填原始数值']]},
      violin:{h:['A','B','C','D'],r:[[5.42,5.74,5.63,5.58],[5.55,5.81,5.70,5.66]],l:[['k','表头＝组名'],['p','每列一组，往下填原始数值']]},
      scatter:{h:['序号','A X','A Y','B X','B Y'],r:[[1,1.00,1.96,4.60,5.04],[2,1.45,2.48,5.05,5.02]],l:[['k','第一列＝序号'],['p','每 Group 一对 XY 列']]},
      stacked:{h:['类别','A','B','C'],r:[['Moisture',72.4,70.1,68.8],['Protein',18.6,19.1,19.7]],l:[['k','第一列＝组分/类别'],['p','每 Group 一列']]},
      pie:{h:['类别','A','B','C'],r:[['Moisture',72.4,70.1,68.8],['Protein',18.6,19.1,19.7]],l:[['k','第一列＝组分/类别'],['p','每 Group 一列']]},
      radar:{h:['指标','A','B','C'],r:[['Color',7.2,7.8,6.9],['Texture',6.8,7.6,6.5]],l:[['k','第一列＝指标'],['p','每 Group 一列']]}
    };
    if(type==='heatmap'){
      const clustered=state.gallery?.settings?.heatmapMode==='clustered';
      if(clustered){headers=['Feature','A-1','A-2','B-1','B-2'];rows=[['Feature 1',12.6,11.8,5.1,4.8],['Feature 2',3.8,4.1,15.2,14.6]];legend=[['k','第一列＝Feature/指标'],['p','每列一个独立样本'],['r','列名建议 组名-编号']]}
      else{headers=['Group（可选）','Variable 1','Variable 2','Variable 3'];rows=[['A',72.0,5.55,0.21],['B',69.9,5.76,0.48]];legend=[['k','第一列＝Group（可选）'],['p','每列一个连续变量']]}
    }else if(map[type]){const m=map[type];headers=m.h;rows=m.r;legend=m.l}
    else if(['plsda','oplsda','pca','hca','plsr','oplsr'].includes(type)){
      headers=['因素:处理','变量:pH','变量:TBARS','变量:Color a'];rows=[['A',5.42,0.21,34.0],['B',5.76,0.48,44.8]];legend=[['k','因素: 列＝分组/着色'],['p','变量: 列＝进入矩阵'],['r','因变量: 列＝预测目标（回归）']]
    }else if(['waterfall','spectrum','thermal'].includes(type)){
      headers=['X_RF','RF','X_SMF','SMF'];rows=[['400','0.12','400','0.08'],['410','0.15','410','0.11']];legend=[['k','成对 XY 块'],['p','每对＝一条曲线']]
    }else{box.hidden=true;box.innerHTML='';return}
  }
  const maxCols=5,more=headers.length>maxCols;
  const hShow=more?headers.slice(0,maxCols-1).concat(['…']):headers;
  const rShow=rows.map(r=>more?r.slice(0,maxCols-1).concat(['…']):r);
  box.innerHTML=`<div class="schema-mini-table"><table><thead><tr>${hShow.map((h,i)=>`<th${i===0?' class="is-key"':''}>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rShow.map(r=>`<tr>${r.map((c,i)=>`<td${i===0?' class="is-key"':''}>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div><div class="schema-mini-legend">${legend.map(([cls,txt])=>`<span><i class="${cls}"></i>${txt}</span>`).join('')}</div>`;
  box.hidden=false;
}


const PLAN_CHART_META={
  bar:{group:'趋势与组间差异',icon:'▥',purpose:'比较不同处理组或不同时间点的均值差异',analysis:'描述统计、单/双因素 ANOVA、显著性字母',advice:'适合 Mean ± SD/SE 的常规食品实验论文图',schema:'中文矩阵表'},
  line:{group:'趋势与组间差异',icon:'⌁',purpose:'展示储藏时间、温度或浓度变化趋势',analysis:'描述统计、ANOVA、误差棒和显著性字母',advice:'食品品质随时间变化的优先图形',schema:'中文矩阵表'},
  waterfall:{group:'3维',icon:'≋',purpose:'多层光谱/曲线沿纵深堆叠，展示随时间或条件的演化',analysis:'每层一条曲线，层间自动错开，无需重复',advice:'紫外/荧光光谱随时间变化的论文常用图：第一列填波长/横轴，其余每列一个时间点',schema:'光谱宽表（第一列波长）'},
  bar3d:{group:'3维',icon:'▦',purpose:'双因素均值比较：横轴为因素1水平，因素2各水平沿纵深分层排成立体柱',analysis:'描述统计、双因素 ANOVA、显著性字母与误差棒（同分组柱状图）',advice:'想让双因素分组柱状图更有立体感时使用；数据表与分组柱状图完全通用',schema:'中文矩阵表'},
  curve:{group:'趋势与组间差异',icon:'∿',purpose:'展示数据点较密集的连续变化趋势',analysis:'趋势摘要与连续数据检查',advice:'仅平滑连线，不擅自修改原始数值；默认不显示误差棒',schema:'中文矩阵表'},
  hist:{group:'单变量分布',icon:'▥',purpose:'查看连续数值的频数分布、偏态和集中区间',analysis:'n、Mean、SD、Median、范围与分箱频数',advice:'适合判断分布形态，可与 KDE 配合',schema:'单变量长表'},
  kde:{group:'单变量分布',icon:'∿',purpose:'平滑展示一组或多组数据的密度形态',analysis:'n、Mean、SD、Median、带宽与密度估计',advice:'用于观察偏态、多峰和组间分布差异',schema:'单变量长表'},
  box:{group:'单变量分布',icon:'▣',purpose:'比较中位数、四分位数、离散程度和异常值',analysis:'n、Mean、SD、Median、Q1、Q3、IQR异常值',advice:'食品实验高频使用，通常优先于只显示均值的柱状图',schema:'单变量长表'},
  violin:{group:'单变量分布',icon:'◖◗',purpose:'同时展示分位数与数据密度分布',analysis:'箱线统计、KDE 密度与异常值摘要',advice:'样本量较多时比箱线图提供更多分布信息',schema:'单变量长表'},
  scatter:{group:'变量关系',icon:'⠿',purpose:'分析两个连续变量之间的相关和回归关系',analysis:'Pearson r、线性回归、斜率、截距与 R²',advice:'两个连续变量关系的首选图',schema:'XY 关系长表'},
  heatmap:{group:'变量关系',icon:'▦',purpose:'查看多个理化指标之间的相关矩阵',analysis:'Pearson 相关矩阵与指标数量摘要',advice:'相关不等于因果，正式论文应结合显著性和样本量',schema:'多指标矩阵'},
  stacked:{group:'组成与综合评价',icon:'▤',purpose:'比较不同类别内部的组分构成',analysis:'类别总量、组分值与百分比',advice:'组分构成优先使用堆叠或百分比堆叠柱状图',schema:'组成数据长表'},
  pie:{group:'组成与综合评价',icon:'◔',purpose:'展示少量类别在总体中的构成占比',analysis:'总量与各组分百分比',advice:'学术论文谨慎使用；精确比较优先选条形图',schema:'组成数据长表'},
  radar:{group:'组成与综合评价',icon:'✦',purpose:'同步比较多个感官或理化指标的综合表现',analysis:'组别、指标数、组均值和可选 0–1 归一化',advice:'不同量纲指标必须先标准化再比较形状',schema:'雷达图长表'},
  volcano:{group:'差异分析',icon:'✧',purpose:'用变化幅度与显著性快速筛选组间差异特征',analysis:'显著上调 / 下调 / 不显著计数与阈值判定',advice:'适合转录组、蛋白组、代谢组的差异分析结果；直接导入 logFC 与 P/FDR 表即可',schema:'差异分析长表'},
  sankey:{group:'组成与综合评价',icon:'⇉',purpose:'展示物质、能量或数量的多级流向、分流与损耗',analysis:'节点数、流向数、层级数、总流量与各流向占比',advice:'适合原料→加工→成品的过程分析；每行一条流向，Layer 可留空自动分层',schema:'流向长表'}
};
// v1.5.0-preview：选图卡片与已选面板改用真实图形 mini 缩略图（替代 ▥ 字符图标），
// 既提升信息密度与专业观感，又让用户在点选前就能预判图形长相。全部用 currentColor，由 CSS 控制色调。
const CHART_THUMB={
bar:`<svg viewBox="0 0 40 32" aria-hidden="true"><path d="M2 28.5h36" stroke="currentColor" stroke-opacity=".3" stroke-width="1.4"/><g fill="currentColor"><rect x="4" y="15" width="6" height="13.5" rx="1.6"/><rect x="13" y="8" width="6" height="20.5" rx="1.6" opacity=".68"/><rect x="22" y="19" width="6" height="9.5" rx="1.6" opacity=".5"/><rect x="31" y="11.5" width="6" height="17" rx="1.6" opacity=".68"/></g></svg>`,
line:`<svg viewBox="0 0 40 32" aria-hidden="true"><path d="M2 28.5h36" stroke="currentColor" stroke-opacity=".3" stroke-width="1.4" fill="none"/><path d="M3 25.5L12.5 15.5L21 20L30 8.5L37 13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><g fill="currentColor"><circle cx="12.5" cy="15.5" r="2"/><circle cx="21" cy="20" r="2"/><circle cx="30" cy="8.5" r="2"/></g></svg>`,
curve:`<svg viewBox="0 0 40 32" aria-hidden="true"><path d="M2 28.5h36" stroke="currentColor" stroke-opacity=".3" stroke-width="1.4" fill="none"/><path d="M3 25q7-14 17-13t17-8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
waterfall:`<svg viewBox="0 0 40 32" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M3 11q8-7 16 0t17 0"/><path d="M3 19q8-7 16 0t17 0" opacity=".6"/><path d="M3 27q8-7 16 0t17 0" opacity=".34"/></g></svg>`,
	bar3d:`<svg viewBox="0 0 40 32" aria-hidden="true"><g fill="currentColor" stroke="currentColor" stroke-width=".8"><path d="M4 28L10 24V14L4 18Z" fill-opacity=".45"/><path d="M10 24L18 22V12L10 14Z" fill-opacity=".32"/><path d="M18 22L28 21V11L18 12Z" fill-opacity=".2"/><rect x="10" y="14" width="8" height="10" fill-opacity=".72"/><rect x="4" y="18" width="6" height="10" fill-opacity=".85"/><rect x="18" y="12" width="10" height="10" fill-opacity=".55"/></g></svg>`,
hist:`<svg viewBox="0 0 40 32" aria-hidden="true"><path d="M2 28.5h36" stroke="currentColor" stroke-opacity=".3" stroke-width="1.4" fill="none"/><g fill="currentColor"><rect x="3.5" y="21" width="4.7" height="7"/><rect x="8.2" y="16" width="4.7" height="12" opacity=".82"/><rect x="12.9" y="11" width="4.7" height="17" opacity=".82"/><rect x="17.6" y="8" width="4.7" height="20"/><rect x="22.3" y="13" width="4.7" height="15" opacity=".82"/><rect x="27" y="18" width="4.7" height="10" opacity=".82"/><rect x="31.7" y="23" width="4.7" height="5" opacity=".66"/></g></svg>`,
kde:`<svg viewBox="0 0 40 32" aria-hidden="true"><path d="M3 27.5q8-25 17-25t17 25" fill="currentColor" fill-opacity=".2"/><path d="M3 27.5q8-25 17-25t17 25" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>`,
box:`<svg viewBox="0 0 40 32" aria-hidden="true"><g stroke="currentColor" fill="none" stroke-width="1.7" stroke-linecap="round"><path d="M20 3.5v5M20 21.5v6"/><path d="M16 3.5h8M16 27.5h8"/></g><rect x="12.5" y="8.5" width="15" height="13" rx="1.8" fill="currentColor" fill-opacity=".18" stroke="currentColor" stroke-width="1.7"/><path d="M12.5 15h15" stroke="currentColor" stroke-width="2"/></svg>`,
violin:`<svg viewBox="0 0 40 32" aria-hidden="true"><path d="M20 3.5c-6.5 2-9.5 7.5-9.5 12.5S13.5 26.5 20 28.5c6.5-2 9.5-7.5 9.5-12.5S26.5 5.5 20 3.5z" fill="currentColor" fill-opacity=".18" stroke="currentColor" stroke-width="1.6"/><path d="M20 6.5v19" stroke="currentColor" stroke-width="1.4" stroke-opacity=".55"/><circle cx="20" cy="16" r="2.2" fill="currentColor"/></svg>`,
scatter:`<svg viewBox="0 0 40 32" aria-hidden="true"><path d="M2 28.5h36" stroke="currentColor" stroke-opacity=".3" stroke-width="1.4" fill="none"/><g fill="currentColor"><circle cx="6" cy="24" r="2"/><circle cx="11" cy="19.5" r="2"/><circle cx="15.5" cy="21.5" r="2"/><circle cx="20" cy="14" r="2"/><circle cx="24.5" cy="16.5" r="2"/><circle cx="28" cy="9.5" r="2"/><circle cx="33" cy="12" r="2"/><circle cx="36.5" cy="6" r="2"/></g><path d="M3 27.5L37 5" stroke="currentColor" stroke-width="1.5" stroke-dasharray="3 2.5" stroke-opacity=".5" fill="none"/></svg>`,
heatmap:`<svg viewBox="0 0 40 32" aria-hidden="true"><g fill="currentColor" fill-opacity=".15"><rect x="3.5" y="7" width="7.5" height="6.5" rx="1.2"/><rect x="12" y="7" width="7.5" height="6.5" rx="1.2"/><rect x="20.5" y="7" width="7.5" height="6.5" rx="1.2"/><rect x="29" y="7" width="7.5" height="6.5" rx="1.2"/><rect x="3.5" y="15" width="7.5" height="6.5" rx="1.2"/><rect x="20.5" y="15" width="7.5" height="6.5" rx="1.2"/><rect x="29" y="15" width="7.5" height="6.5" rx="1.2"/><rect x="3.5" y="23" width="7.5" height="6.5" rx="1.2"/><rect x="12" y="23" width="7.5" height="6.5" rx="1.2"/><rect x="29" y="23" width="7.5" height="6.5" rx="1.2"/></g><g fill="currentColor"><rect x="12" y="15" width="7.5" height="6.5" rx="1.2" opacity=".85"/><rect x="20.5" y="23" width="7.5" height="6.5" rx="1.2" opacity=".62"/><rect x="29" y="7" width="7.5" height="6.5" rx="1.2" opacity=".45"/></g></svg>`,
stacked:`<svg viewBox="0 0 40 32" aria-hidden="true"><path d="M2 28.5h36" stroke="currentColor" stroke-opacity=".3" stroke-width="1.4" fill="none"/><g fill="currentColor"><rect x="5" y="7.5" width="12" height="6.5" rx="1.4"/><rect x="5" y="14" width="12" height="7" rx="1.4" opacity=".7"/><rect x="5" y="21" width="12" height="7.5" rx="1.4" opacity=".45"/><rect x="23" y="11.5" width="12" height="5.5" rx="1.4"/><rect x="23" y="17" width="12" height="6" rx="1.4" opacity=".7"/><rect x="23" y="23" width="12" height="5.5" rx="1.4" opacity=".45"/></g></svg>`,
pie:`<svg viewBox="0 0 40 32" aria-hidden="true"><circle cx="20" cy="16" r="11" fill="currentColor" fill-opacity=".16"/><path d="M20 16V5a11 11 0 0 1 8.6 17.9z" fill="currentColor"/><circle cx="20" cy="16" r="11" fill="none" stroke="currentColor" stroke-width="1.5" stroke-opacity=".45"/></svg>`,
radar:`<svg viewBox="0 0 40 32" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.3" stroke-opacity=".32"><path d="M20 5L31.4 13.3L27.1 26.7L12.9 26.7L8.6 13.3z"/><path d="M20 11L25.7 14.1L23.5 20.4L16.5 20.4L14.3 14.1z"/><path d="M20 16v-11M20 16l11.4-2.7M20 16l7.1 10.7M20 16l-7.1 10.7M20 16l-11.4-2.7"/></g><path d="M20 8L28.5 14.6L23.8 22.6L15.2 23.6L11.5 14.8z" fill="currentColor" fill-opacity=".2" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>`,
volcano:`<svg viewBox="0 0 40 32" aria-hidden="true"><path d="M20 3.5v25" stroke="currentColor" stroke-opacity=".3" stroke-width="1" stroke-dasharray="2 2"/><path d="M2.5 24.5h35" stroke="currentColor" stroke-opacity=".3" stroke-width="1" stroke-dasharray="2 2"/><g fill="currentColor"><circle cx="7" cy="10" r="1.7"/><circle cx="11" cy="17" r="1.7"/><circle cx="31.5" cy="6.5" r="1.7"/><circle cx="27.5" cy="13" r="1.7"/><circle cx="35" cy="15" r="1.7"/></g><g fill="currentColor" fill-opacity=".3"><circle cx="17" cy="25" r="1.5"/><circle cx="20" cy="27" r="1.5"/><circle cx="23.5" cy="22.5" r="1.5"/><circle cx="24" cy="26" r="1.5"/></g></svg>`,
sankey:`<svg viewBox="0 0 40 32" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="butt"><path d="M8 7c8 0 9 7 19 7" stroke-opacity=".42"/><path d="M8 14c8 0 9 10 19 10" stroke-opacity=".28"/></g><g fill="currentColor"><rect x="4" y="4.5" width="4" height="11" rx="1"/><rect x="23" y="16.5" width="4" height="9" rx="1"/><rect x="32" y="3" width="4" height="10" rx="1"/><rect x="32" y="17.5" width="4" height="10" rx="1"/></g></svg>`
};
function chartThumb(id){return CHART_THUMB[id]||''}
const PLAN_GROUP_ORDER=['趋势与组间差异','3维','单变量分布','变量关系','组成与综合评价','差异分析'];
function goalRecommendedIds(goal){
  const map={compare:['box','bar','violin','line'],trend:['line','curve','bar'],dist:['box','violin','hist','kde'],relation:['scatter','heatmap'],multi:['radar','heatmap'],composition:['stacked','sankey','pie']};
  return map[goal]||[];
}
function syncStepLabels(){
  const label=workflowChartLabel(state.workflow.chartType),schema=currentWorkflowSchema();
  const a=$('#designCurrentChart');if(a)a.textContent=label;
  const b=$('#designSchemaName');if(b)b.textContent=schema?.name||'当前模板';
  const c=$('#designSchemaDescription');if(c)c.textContent=schema?.description||'';
  const d=$('#studioContextTitle');if(d)d.textContent=`Chart Studio · ${label}`;
}
function renderPlanSelector(){
  const holder=$('#planChartGroups');if(!holder)return;
  const goals=[
    ['compare','比较处理组'],['trend','时间 / 浓度趋势'],['dist','数据分布'],['relation','变量关系'],['multi','综合评价'],['composition','组分构成'],['diff','差异分析']
  ];
  const tabs=$('#goalTabs');
  if(tabs){
    tabs.innerHTML=goals.map(([id,name])=>`<button class="goal-tab ${state.workflow.goal===id?'active':''}" data-goal-tab="${id}">${name}</button>`).join('');
    $$('[data-goal-tab]').forEach(btn=>btn.addEventListener('click',()=>{
      state.workflow.goal=btn.dataset.goalTab;
      const next=WORKFLOW_GOAL_DEFAULTS[state.workflow.goal]||'bar';
      setWorkflowChart(next);
      renderPlanSelector();renderDesignPreview();renderDataPreview();
    }));
  }
  const q=state.workflow.search||'';
  holder.innerHTML=PLAN_GROUP_ORDER.map(group=>{
    const ids=Object.keys(PLAN_CHART_META).filter(id=>{
      if(PLAN_CHART_META[id].group!==group)return false;
      if(!q)return true;
      const hay=[workflowChartLabel(id),PLAN_CHART_META[id].purpose,PLAN_CHART_META[id].schema,group].join(' ').toLowerCase();
      return hay.includes(q);
    });
    if(!ids.length)return'';
    return `<div class="plan-chart-section"><div class="plan-chart-section-head"><b>${esc(group)}</b><span>${ids.length} 种</span></div><div class="plan-chart-grid">${ids.map(id=>{
      const m=PLAN_CHART_META[id],active=state.workflow.chartType===id;
      return `<button class="plan-chart-card ${active?'active':''}" data-plan-chart="${id}"><span class="chart-card-icon">${chartThumb(id)||m.icon}</span><span class="chart-card-copy"><b>${esc(workflowChartLabel(id))}</b><small>${esc(m.purpose)}</small></span><i>${esc(m.schema)}</i></button>`;
    }).join('')}</div></div>`;
  }).join('')||'<div class="empty-state">没有找到匹配图形</div>';
  $$('[data-plan-chart]').forEach(btn=>btn.addEventListener('click',()=>{
    const type=btn.dataset.planChart;
    setWorkflowChart(type);
    // 只切换高亮，不重建整个图形网格：重建会让高频点击时反复重排，
    // 还会因为卡片被替换导致后续点击落空（表现为"卡住、点其他图形没反应"）。
    $$('[data-plan-chart]').forEach(b=>b.classList.toggle('active',b.dataset.planChart===type));
    updatePlanChartDetail();
    schedulePlanSideRender();
  }));
  updatePlanChartDetail();
  const count=$('#planSupportedCount');if(count)count.textContent=`${Object.keys(PLAN_CHART_META).length} 种图`;
  const search=$('#chartSearch');if(search&&document.activeElement!==search)search.value=state.workflow.search||'';
}
function updatePlanChartDetail(){
  const meta=PLAN_CHART_META[state.workflow.chartType]||PLAN_CHART_META.bar;
  const set=(id,value)=>{const el=$(id);if(el)el.textContent=value};
  const icon=$('#planChartIcon');if(icon)icon.innerHTML=chartThumb(state.workflow.chartType)||esc(meta.icon);
  set('#planChartTitle',workflowChartLabel(state.workflow.chartType));set('#planPurposeText',meta.purpose);set('#planSchemaText',meta.schema);set('#planAnalysisText',meta.analysis);set('#planAdviceText',meta.advice);
  set('#topCurrentChart',workflowChartLabel(state.workflow.chartType));set('#sidebarChartName',workflowChartLabel(state.workflow.chartType));
}
// 把相邻的多次点击合并到同一帧渲染，避免连点时把重绘任务层层堆叠。
let planSideRenderPending=false;
function schedulePlanSideRender(){
  if(planSideRenderPending)return;planSideRenderPending=true;
  const run=()=>{planSideRenderPending=false;renderDesignPreview();renderDataPreview();syncStepLabels()};
  if(typeof requestAnimationFrame==='function')requestAnimationFrame(run);else setTimeout(run,0);
}

function bindDesign(){
  // v0.18.0: 高级实验设计面板已移除，这里只保留步骤 1 的项目名称输入。
  const nameInput=$('#experimentName');
  if(nameInput){
    const apply=()=>{state.design.experimentName=nameInput.value.trim();renderDesignPreview();syncProjectNameUi();};
    nameInput.addEventListener('input',apply);
    nameInput.addEventListener('change',apply);
  }
  $('#applyDesign')?.addEventListener('click',()=>toast('项目名称已保存'));
  $('#loadDesignDemo')?.addEventListener('click',()=>{state.design=structuredClone(defaultDesign);fillDesignForm();renderDesignPreview();toast('已载入示例信息')});
  $('#downloadXlsx')?.addEventListener('click',()=>state.workflow.mode==='experiment'?downloadTemplateXlsx():downloadGalleryXlsx());
  $('#downloadCsv')?.addEventListener('click',()=>state.workflow.mode==='experiment'?downloadTemplateCsv():downloadGalleryCsv());
}

function fillDesignForm(){
  // v0.18.0: 面板已移除，只同步项目名称；因素水平、平行样本数等结构来自默认值或导入识别。
  const input=$('#experimentName');
  if(input&&document.activeElement!==input)input.value=state.design.experimentName||'';
  syncProjectNameUi();
}

function splitLevels(text){ return [...new Set(String(text).split(/[,，;；\n]+/).map(x=>x.trim()).filter(Boolean))]; }

function readDesignForm(showErrors=true){
  // v0.18.0: 面板已移除。实验结构（因素水平、平行样本数、误差棒类型）全部由导入数据
  // 自动识别，因此这里只同步项目名称，不再做表单校验。
  const input=$('#experimentName');
  if(input)state.design.experimentName=input.value.trim();
  return true;
}

function toggleFactorB(){ const typeEl=$('#designType'); const on=state.workflow.mode==='experiment'&&(typeEl?typeEl.value==='two':state.design.designType==='two'); $$('.factor-b').forEach(el=>el.classList.toggle('hidden',!on)); }
function autoXCapable(type=state.workflow.chartType,designType=$('#designType')?.value||state.design.designType){return type==='line'||type==='curve'||(type==='bar'&&designType==='two')}
function usesAutomaticXLevels(d=state.design,type=state.workflow.chartType){return (d.factorALevelMode||'manual')==='auto'&&autoXCapable(type,d.designType)}
function syncFactorLevelMode(){
  const select=$('#factorALevelMode'),manual=$('#factorALevelsField'),auto=$('#factorAAutoField');if(!select)return;
  const capable=autoXCapable(),isAuto=capable&&select.value==='auto';
  if(!capable){select.value='manual';select.disabled=true;if($('#factorALevels')&&!$('#factorALevels').value)$('#factorALevels').value=(state.design.factorALevels||[]).join(', ')}else select.disabled=false;
  manual?.classList.toggle('hidden',isAuto);auto?.classList.toggle('hidden',!isAuto);
  const status=$('#factorAAutoStatus');if(status){const levels=state.design.factorALevels||[];status.textContent=levels.length?`已识别 ${levels.length} 个水平：${levels.slice(0,3).join('、')}${levels.length>3?' … '+levels.at(-1):''}`:'等待导入，第一列可包含任意数量数据点'}
}
function toggleTechnicalAggregation(){ const el=$('#selectedTechnicalField'); if(!el)return; el.classList.toggle('hidden',$('#technicalAggregation')?.value!=='selected'); const max=Math.max(1,Number($('#technicalRepeats')?.value)||1); if($('#selectedTechnical')){$('#selectedTechnical').max=max; if(Number($('#selectedTechnical').value)>max)$('#selectedTechnical').value=max;} }

function aggregationLabel(d=state.design){
  if((d.technicalRepeats||1)<=1)return '无技术重复，直接使用独立平行值';
  if(d.technicalAggregation==='median')return '技术重复取中位数';
  if(d.technicalAggregation==='selected')return `统一使用 T${d.selectedTechnical||1}`;
  return '技术重复取平均值';
}
function parallelLabel(i){return `R${i}`}
function technicalLabel(i){return `T${i}`}
function xlsxColumnName(index){let n=index+1,s='';while(n){n--;s=String.fromCharCode(65+n%26)+s;n=Math.floor(n/26)}return s}

function experimentTemplateSpec(){
  const d=state.design,type=state.workflow.chartType;
  if(type==='waterfall'){const layers=['系列A','系列B','系列C'];const headers=['横轴＼层',...layers];const w=headers.length;const br=Array.from({length:12},()=>Array(w).fill(''));return {mode:'matrix-template',name:'光谱瀑布图 · 矩阵模板',description:'光谱瀑布图矩阵模板：第一列填横轴点（波长/浓度等连续值），后面每一列是一个层（时间点/条件），单元格填数值；列名即右侧 Z 轴层名。想加层就再加列，想多加横轴点就往下粘贴。',groups:layers,xLevels:[],xHeader:'横轴＼层',pCount:1,tCount:1,headerDepth:1,columns:[],width:w,matrix:[headers,...br],merges:[],flatHeaders:headers.slice(),flatRows:Array.from({length:12},()=>Array(w).fill('')),summary:null,autoX:false};}
  const chartLabel=type==='bar'?'柱状图':type==='line'?'折线图':'曲线图';
  const groups=['A组','B组','C组','D组'];
  const headers=['x',...groups];
  const width=headers.length;
  const blankRows=Array.from({length:12},()=>Array(width).fill(''));
  const name=chartLabel+' · 矩阵模板';
  const description=chartLabel+'矩阵模板：第一列 x 填横轴值，后面 A组、B组、C组、D组 是组别列；样品在哪组测定，就在哪列填数值，其他列留空。同一个名字出现多次自动合并为重复测定。';
  return {mode:'matrix-template',name,description,groups,xLevels:[],xHeader:'x',pCount:3,tCount:1,headerDepth:1,columns:[],width,matrix:[headers,...blankRows],merges:[],flatHeaders:headers.slice(),flatRows:Array.from({length:12},()=>Array(width).fill('')),summary:null,autoX:false};
}
function templateRows(){return experimentTemplateSpec().flatRows}

function renderExperimentHeaderHtml(spec){
  let html='<thead><tr>';
  (spec.matrix[0]||[]).forEach((h,i)=>html+='<th'+(i===0||i===spec.width-1?' rowspan="1"':'')+'>'+esc(h)+'</th>');
  return html+'</tr></thead>';
}

function renderDesignPreview(){
  // v0.18.0: 高级实验设计面板已移除；保留此函数，既有补丁仍会调用它（它们都自行判空）。
  if(!$('#designPreviewTable'))return;
  const d=state.design;
  if(state.workflow.mode==='gallery'){
    const schema=currentWorkflowSchema(),rows=galleryTemplateRows(state.workflow.chartType),preview=rows.slice(0,12),headers=schema.columns;
    $('#designSummaryText').textContent=`${workflowChartLabel(state.workflow.chartType)} · ${schema.name} · 按图形模板导入`;
    $('#templateRowCount').textContent=`${schema.name} · ${rows.length} 行示例`;
    let html=`<thead><tr>${headers.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>`;
    preview.forEach(r=>html+=`<tr>${headers.map(h=>`<td>${esc(r[h]??'待填写')}</td>`).join('')}</tr>`);
    if(rows.length>preview.length)html+=`<tr><td colspan="${headers.length}" class="empty-row">……其余 ${rows.length-preview.length} 行将在模板中完整生成</td></tr>`;
    $('#designPreviewTable').innerHTML=html+'</tbody>';syncWorkflowControls();return;
  }
  const spec=experimentTemplateSpec(),preview=spec.autoX?['在第一列粘贴第 1 个 X 值','在第一列粘贴第 2 个 X 值','……可继续粘贴至上千行']:spec.xLevels.slice(0,10);
  const independentCount=spec.autoX?'导入后自动统计':spec.xLevels.length*spec.groups.length*spec.pCount;
  $('#designSummaryText').textContent=`${workflowChartLabel(state.workflow.chartType)} · ${spec.name} · 每个条件 ${spec.pCount} 个独立平行${spec.tCount>1?` × ${spec.tCount} 次技术测定`:''}`;
  $('#templateRowCount').textContent=spec.autoX?`${spec.groups.length} 个条件 · X 水平自动识别 · ${aggregationLabel(d)}`:`${spec.groups.length} 个条件 · ${independentCount} 个独立样品 · ${aggregationLabel(d)}`;
  let html=renderExperimentHeaderHtml(spec)+'<tbody>';
  preview.forEach(x=>{html+=`<tr><td>${esc(x)}</td>${spec.columns.map(()=>'<td class="muted-cell">待填写</td>').join('')}<td></td></tr>`});
  if(spec.autoX)html+=`<tr><td colspan="${spec.width}" class="empty-row">模板不限制行数；导入时从第一列自动读取全部 X 水平和顺序</td></tr>`;else if(spec.xLevels.length>preview.length)html+=`<tr><td colspan="${spec.width}" class="empty-row">……其余 ${spec.xLevels.length-preview.length} 行将在模板中完整生成</td></tr>`;
  $('#designPreviewTable').innerHTML=html+'</tbody>';syncWorkflowControls();
}

function designConfigRows(){
  const d=state.design,spec=state.workflow.mode==='experiment'?experimentTemplateSpec():null; return [
    ['Configuration','Value'],['SimpleSciPlot Template Version','1.8.7'],['Experiment name',d.experimentName],['Research goal',state.workflow.goal],['Planned chart',workflowChartEnglishLabel(state.workflow.chartType)],['Measured variable',d.metricName],['Unit',d.metricUnit],
    ['Experimental design',d.designType==='two'?'Two-factor':'One-factor'],['Factor A',d.factorAName],['Factor A level source',d.factorALevelMode||'manual'],['Factor A levels',usesAutomaticXLevels(d)?'Read automatically from the first column':d.factorALevels.join('|')],['Factor B',d.factorBName],['Factor B levels',d.factorBLevels.join('|')],
    ['Independent replicates',d.parallelSamples],['Technical measurements per replicate',d.technicalRepeats],['Technical measurement aggregation',d.technicalAggregation||'mean'],['Selected technical measurement',d.selectedTechnical||1],['Error bar',d.errorType],['Data layout','中文矩阵表（行=变量1，列=平行或组名-编号）'],['Data layout description','第一列填变量1（组别/时间），后面列名带编号为独立平行（平行1、处理A-1）；同名列重复出现自动合并为重复测定。']
  ];
}

function setFormulaCell(ws,r,c,formula){const address=XLSX.utils.encode_cell({r,c});if(!ws[address])ws[address]={t:'n'};ws[address].f=formula}
function applyTemplateSheetLayout(ws,spec){
  ws['!merges']=spec.merges;ws['!cols']=Array.from({length:spec.width},(_,i)=>({wch:i===0?Math.max(15,String(spec.xHeader).length+5):i===spec.width-1?18:11}));
  ws['!rows']=Array.from({length:spec.headerDepth},()=>({hpt:23}));
  ws['!freeze']={xSplit:1,ySplit:spec.headerDepth,topLeftCell:`B${spec.headerDepth+1}`,activePane:'bottomRight',state:'frozen'};
}

function downloadTemplateXlsx(){
  if(!readDesignForm(true))return;
  if(!window.XLSX){downloadTemplateCsv();toast('Excel 组件未加载，已改为下载 CSV 模板');return;}
  const wb=XLSX.utils.book_new(),spec=experimentTemplateSpec();
  const ws=XLSX.utils.aoa_to_sheet(spec.matrix);applyTemplateSheetLayout(ws,spec);
  XLSX.utils.book_append_sheet(wb,ws,'Data');
  if(spec.summary){
    const sws=XLSX.utils.aoa_to_sheet(spec.summary.matrix);sws['!merges']=spec.summary.merges;
    sws['!cols']=Array.from({length:spec.summary.width},(_,i)=>({wch:i===0?Math.max(15,String(spec.xHeader).length+5):i===spec.summary.width-1?18:11}));
    sws['!freeze']={xSplit:1,ySplit:2,topLeftCell:'B3',activePane:'bottomRight',state:'frozen'};
    spec.summary.formulaCells.forEach(x=>setFormulaCell(sws,x.r,x.c,x.formula));
    XLSX.utils.book_append_sheet(wb,sws,'Replicate Summary (Auto)');
  }
  const guide=XLSX.utils.aoa_to_sheet([
    ['SimpleSciPlot 实验图中文矩阵模板'],
    ['当前格式','中文矩阵表（最常见的表格形式）'],
    ['填写说明',state.workflow.chartType==='waterfall'?'光谱瀑布图：第一列填横轴点（波长/时间等连续值），后面每一列是一个层（时间点/条件），单元格填数值，列名即右侧 Z 轴层名；想加层就再加列，想加点就往下粘。':'第一列填变量1（组别/时间/浓度等），后面每列填变量2的一个测定值'],
    ['平行识别','列名带编号即独立平行：如“平行1、平行2、平行3”是同一指标的3个独立平行；多组时列名写“组名-编号”，如 处理A-1、处理A-2'],
    ['重复识别','同一个列名重复出现（如“处理A-1”出现两次）自动合并为重复测定，不增加样本量'],
    ['示例','第一行：组别 平行1 平行2 平行3；数据行：0天 10 11 10.5 / 5天 14 13.5 14.2'],
    ['缺值处理','留空即可，不要填 0、横线或文字'],
    ['导入','填写完成后直接导入即可，无需修改任何设置']
  ]);guide['!cols']=[{wch:18},{wch:100}];
  XLSX.utils.book_append_sheet(wb,guide,'Instructions');
  downloadWorkbook(wb,`${safeFile(state.design.experimentName)}_${safeFile(state.workflow.chartType)}_matrix_template.xlsx`);toast(spec.autoX?'自动识别变量1的 Excel 模板已生成':'中文矩阵 Excel 模板已生成');
}

function downloadTemplateCsv(){
  if(!readDesignForm(true))return;
  const spec=experimentTemplateSpec(),csv='\ufeff'+[spec.flatHeaders,...spec.flatRows].map(row=>row.map(csvCell).join(',')).join('\r\n');
  download(new Blob([csv],{type:'text/csv;charset=utf-8'}),`${safeFile(state.design.experimentName)}_${safeFile(state.workflow.chartType)}_matrix_template.csv`);toast(spec.autoX?'CSV 只生成表头；第一列可粘贴任意数量变量1的值':'CSV 使用中文矩阵表头（行=变量1，列=平行/组名-编号）');
}

function bindData(){
  $('#chooseFile').addEventListener('click',()=>$('#fileInput').click());
  $('#fileInput').addEventListener('change',e=>{if(e.target.files[0])handleUnifiedFile(e.target.files[0])});
  const dz=$('#dropZone');
  ['dragenter','dragover'].forEach(name=>dz.addEventListener(name,e=>{e.preventDefault();dz.classList.add('dragover')}));
  ['dragleave','drop'].forEach(name=>dz.addEventListener(name,e=>{e.preventDefault();dz.classList.remove('dragover')}));
  dz.addEventListener('drop',e=>{const f=e.dataTransfer.files[0];if(f)handleUnifiedFile(f)});
  $('#loadRawDemo').addEventListener('click',()=>{if(state.workflow.mode==='experiment')loadRawDemo();else{state.gallery.type=state.workflow.chartType;loadGalleryDemo();renderDataPreview();showValidation('success','已载入图形示例数据',`${workflowChartLabel(state.workflow.chartType)} · ${state.gallery.rows.length} 行`)}});
  $('#pasteToggle').addEventListener('click',()=>$('#pasteBox').classList.toggle('hidden'));
  $('#parsePasted').addEventListener('click',()=>{const rows=parseDelimited($('#dataText').value);if(state.workflow.mode==='experiment')processImported(rows,'粘贴数据');else processGalleryImported(rows,'粘贴数据')});
  $('#clearData').addEventListener('click',()=>{state.rawData=[];state.analysisRows=[];state.descriptive=[];state.analysis=null;state.gallery.rows=[];state.gallery.analysis=null;state.gallery.sourceName='';renderDataPreview();showValidation('neutral','数据已清空','请导入当前项目模板。')});
  // v0.21.0: in-page spreadsheet editor.
  $('#inlineEditToggle').addEventListener('click',()=>{const box=$('#inlineEditBox');box.classList.toggle('hidden');if(!box.classList.contains('hidden'))renderInlineEditor()});
  $('#inlineAddRow').addEventListener('click',addInlineEditorRow);
  $('#inlineAddCol').addEventListener('click',addInlineEditorCol);
  $('#inlineApply').addEventListener('click',applyInlineEditor);
  $('#inlineCancel').addEventListener('click',()=>$('#inlineEditBox').classList.add('hidden'));
  bindInlineEditor();
  $('#goStatistics').addEventListener('click',()=>{if(state.workflow.mode==='experiment')analyzeData();else analyzeGalleryData();showView('statistics')});
}

async function handleUnifiedFile(file){
  if(state.workflow.mode==='experiment')return handleFile(file);
  try{
    let rows;
    if(/\.(csv|tsv)$/i.test(file.name))rows=parseDelimited(await file.text());
    else{
      if(!window.XLSX)throw new Error('Excel 组件未加载，请刷新页面或使用 CSV 模板。');
      const wb=XLSX.read(await file.arrayBuffer(),{type:'array'}),name=wb.SheetNames.includes('Data')?'Data':wb.SheetNames[0];
      rows=XLSX.utils.sheet_to_json(wb.Sheets[name],{defval:''});
    }
    processGalleryImported(rows,file.name);
  }catch(err){showValidation('error','导入失败',err.message||'无法读取文件');toast(err.message||'导入失败')}
}
function processGalleryImported(rows,source){
  state.gallery.type=state.workflow.chartType;
  const normalized=normalizeGalleryRows(rows,galleryDef().schema);
  if(!normalized.length){showValidation('error','没有读取到有效数据',`当前需要 ${currentWorkflowSchema().name}。请使用平台生成的模板。`);return}
  state.gallery.rows=normalized;state.gallery.sourceName=source;applyGalleryStylePreset(state.gallery.type);analyzeGalleryData();renderDataPreview();
  showValidation('success',`导入成功：${normalized.length} 行`,`${workflowChartLabel(state.workflow.chartType)} · ${currentWorkflowSchema().name} · ${source}`);toast('数据已导入并完成初步分析');
}

/* ---------- v0.21.0: in-page spreadsheet editor (no download needed) ---------- */
function inlineEditorHeaders(){
  if(state.inlineCols&&state.inlineCols.length)return state.inlineCols;
  state.inlineCols=inlineEditorColumns();
  return state.inlineCols;
}
function renderInlineEditor(){
  const box=$('#inlineEditTable');if(!box)return;
  try{
    // Reset to the current chart's template columns every time the editor
    // opens, so columns always match the active chart type.
    state.inlineCols=inlineEditorColumns();
    const headers=state.inlineCols;
    let html=`<thead><tr><th class="inline-del-head"></th>${headers.map((h,hi)=>`<th data-col="${esc(h)}">${hi===0?'':`<button type="button" class="inline-col-del" title="删除此列">✕</button>`}<span class="inline-col-name">${esc(h)}</span></th>`).join('')}</tr></thead><tbody>`;
    inlineEditorSeedRows(headers).forEach((row,i)=>{
      html+=`<tr><td class="inline-del"><button type="button" class="inline-del-btn" title="删除此行">✕</button></td>${headers.map(h=>`<td><input class="inline-cell" data-col="${esc(h)}" data-row="${i}" value="${esc(row[h]??'')}" spellcheck="false"></td>`).join('')}</tr>`;
    });
    box.innerHTML=html+'</tbody>';
  }catch(err){console.error('[inline editor]',err)}
}
function inlineEditorSeedRows(headers){
  const rows=state.gallery.rows;
  if(!rows.length)return [Object.fromEntries(headers.map(h=>[h,'']))];
  if(state.workflow.chartType==='stacked'){
    const cats=[...new Set(rows.map(r=>r.Category))];
    return cats.map(c=>{
      const row={Category:c};
      headers.slice(1).forEach(cp=>{const r=rows.find(x=>x.Category===c&&x.Component===cp);row[cp]=r?r.Value:''});
      return row;
    });
  }
  return rows.slice(0,Math.min(rows.length,30)).map(r=>{
    const row={};headers.forEach(h=>{row[h]=r[h]??''});return row;
  });
}
function addInlineEditorRow(){
  const table=$('#inlineEditTable');if(!table)return;
  const headers=inlineEditorHeaders(),tb=table.querySelector('tbody');
  const tr=document.createElement('tr');
  tr.innerHTML=`<td class="inline-del"><button type="button" class="inline-del-btn" title="删除此行">✕</button></td>${headers.map(h=>`<td><input class="inline-cell" data-col="${esc(h)}" data-row="${tb.children.length}" value="" spellcheck="false"></td>`).join('')}`;
  tb.appendChild(tr);
}
// v0.22.1: add a column to the live table. Component charts (stacked/pie)
// auto-name it "Component N", anything else "Column N". The first column is
// the category/group key and can never be deleted or renamed.
function addInlineEditorCol(){
  const table=$('#inlineEditTable');if(!table)return;
  const headers=inlineEditorHeaders(),tb=table.querySelector('tbody');
  let name='Column '+(headers.length);
  const compNums=headers.slice(1).map(c=>{const m=String(c).match(/^Component (\d+)$/);return m?Number(m[1]):null}).filter(n=>n!==null);
  if(compNums.length){let next=1;while(compNums.includes(next))next++;name='Component '+next;}
  if(headers.includes(name)){let n=2;while(headers.includes(name+' ('+n+')'))n++;name=name+' ('+n+')';}
  state.inlineCols=[...headers,name];
  const th=document.createElement('th');
  th.dataset.col=name;
  th.innerHTML=`<button type="button" class="inline-col-del" title="删除此列">✕</button><span class="inline-col-name">${esc(name)}</span>`;
  table.querySelector('thead tr').appendChild(th);
  tb.querySelectorAll('tr').forEach(tr=>{
    const td=document.createElement('td');
    td.innerHTML=`<input class="inline-cell" data-col="${esc(name)}" value="" spellcheck="false">`;
    tr.appendChild(td);
  });
}
function applyInlineEditor(){
  if(state.workflow.mode!=='gallery')return;
  const table=$('#inlineEditTable');if(!table)return;
  const headers=inlineEditorHeaders(),raw=[];
  table.querySelectorAll('tbody tr').forEach(tr=>{
    const row={};tr.querySelectorAll('input.inline-cell').forEach(inp=>{row[inp.dataset.col]=inp.value.trim()});
    if(headers.every(h=>String(row[h]??'')===''))return;
    raw.push(row);
  });
  if(!raw.length){showValidation('error','表格为空','请先填写至少一行数据，再点击"应用数据到图表"。');return}
  const normalized=normalizeGalleryRows(raw,galleryDef().schema);
  if(!normalized.length){showValidation('error','没有读取到有效数据','请检查数值列是否填写了数字。');return}
  state.gallery.rows=normalized;state.gallery.sourceName='在线填写';
  analyzeGalleryData();renderDataPreview();
  try{renderGallery()}catch(_e){}
  showValidation('success',`已应用在线数据：${normalized.length} 行`,`${workflowChartLabel(state.workflow.chartType)} · ${currentWorkflowSchema().name}`);toast('在线数据已应用');
}
/* v0.22.0: spreadsheet-like behaviours — click to select, Excel-style multi
   cell paste, Enter moves down, ✕ removes a row. v0.22.1 adds column add /
   remove and double-click rename. Bound once via delegation so it survives
   re-renders. */
function bindInlineEditor(){
  const table=$('#inlineEditTable');if(!table)return;
  table.addEventListener('click',e=>{
    const del=e.target.closest('.inline-del-btn');
    if(del){const tr=del.closest('tr');if(tr)tr.remove();return;}
    const colDel=e.target.closest('.inline-col-del');
    if(colDel){
      const th=colDel.closest('th');
      const idx=th?[...th.parentElement.children].indexOf(th):-1;
      if(idx<=1){toast('第一列是分类/组别列，不能删除');return;}
      const col=th.dataset.col;
      state.inlineCols=(state.inlineCols||[]).filter(c=>c!==col);
      th.remove();
      table.querySelectorAll('tbody tr').forEach(tr=>{const cell=tr.children[idx];if(cell)cell.remove()});
      return;
    }
    const input=e.target.closest('input.inline-cell');
    if(input){table.querySelectorAll('input.inline-cell.selected').forEach(x=>x.classList.remove('selected'));input.classList.add('selected');}
  });
  table.addEventListener('dblclick',e=>{
    const th=e.target.closest('th');
    if(!th||!th.dataset.col)return;
    const idx=[...th.parentElement.children].indexOf(th);
    if(idx<=1){toast('第一列是分类/组别列，不能改名');return;}
    const old=th.dataset.col;
    const name=(prompt('输入新列名：',old)||'').trim();
    if(!name||name===old)return;
    if((state.inlineCols||[]).includes(name)){toast('该列名已存在');return;}
    state.inlineCols=(state.inlineCols||[]).map(c=>c===old?name:c);
    th.dataset.col=name;
    const label=th.querySelector('.inline-col-name');if(label)label.textContent=name;
    table.querySelectorAll('tbody tr').forEach(tr=>{const cell=tr.children[idx];if(cell){const inp=cell.querySelector('input.inline-cell');if(inp)inp.dataset.col=name;}});
  });
  table.addEventListener('keydown',e=>{
    if(e.key!=='Enter'||!(e.target instanceof HTMLInputElement)||!e.target.classList.contains('inline-cell'))return;
    e.preventDefault();
    const inputs=[...table.querySelectorAll('input.inline-cell')],idx=inputs.indexOf(e.target);
    if(idx<0)return;
    const colCount=inputs.length/Math.max(1,table.querySelectorAll('tbody tr').length);
    const next=idx+colCount;
    if(next>=inputs.length)addInlineEditorRow();
    const target=[...table.querySelectorAll('input.inline-cell')][next]||[...table.querySelectorAll('input.inline-cell')].pop();
    if(target){target.focus();target.select();}
  });
  table.addEventListener('paste',e=>{
    const el=document.activeElement;
    if(!el||!(el instanceof HTMLInputElement)||!el.classList.contains('inline-cell'))return;
    const text=(e.clipboardData||window.clipboardData)?.getData('text');
    if(!text)return;
    e.preventDefault();
    const grid=text.replace(/\r\n/g,'\n').split('\n').map(l=>l.split('\t'));
    const inputs=[...table.querySelectorAll('input.inline-cell')],start=inputs.indexOf(el);
    if(start<0)return;
    const tbody=table.querySelector('tbody'),colCount=Math.max(1,Math.round(inputs.length/tbody.children.length));
    const startRow=Math.floor(start/colCount),startCol=start%colCount;
    while(tbody.children.length<startRow+grid.length)addInlineEditorRow();
    grid.forEach((rowVals,ri)=>{
      rowVals.forEach((val,ci)=>{
        const targetRow=tbody.children[startRow+ri];
        if(!targetRow)return;
        const cellInputs=targetRow.querySelectorAll('input.inline-cell');
        const t=cellInputs[startCol+ci];
        if(t)t.value=val;
      });
    });
  });
}

async function handleFile(file){
  try{
    const lower=file.name.toLowerCase();
    if(lower.endsWith('.csv')||lower.endsWith('.tsv')){processImported(parseDelimited(await file.text()),file.name);return}
    if(!window.XLSX)throw new Error('Excel 组件未加载，请刷新页面或使用 CSV 模板。');
    const wb=XLSX.read(await file.arrayBuffer(),{type:'array'});
    let config=null;
    if(wb.SheetNames.includes('项目配置（勿改）'))config=XLSX.utils.sheet_to_json(wb.Sheets['项目配置（勿改）'],{header:1,defval:''});
    if(config)applyImportedConfig(config);
    const dataName=wb.SheetNames.includes('Data')?'Data':wb.SheetNames[0],ws=wb.Sheets[dataName];
    const matrix=XLSX.utils.sheet_to_json(ws,{header:1,defval:'',raw:true,blankrows:false});
    const structured=parseStructuredExperimentMatrix(matrix);
    if(structured&&structured.parsed.length){finalizeImportedExperiment(structured.parsed,structured.errors,file.name,structured.layout,structured.inferred);return}
    const rows=XLSX.utils.sheet_to_json(ws,{defval:'',raw:true,blankrows:false});
    processImported(rows,file.name);
  }catch(err){showValidation('error','导入失败',err.message);toast(err.message)}
}

function applyImportedConfig(rows){
  const map={}; rows.slice(1).forEach(r=>{if(r[0])map[String(r[0])]=r[1]});
  if(!map['SimpleSciPlot模板版本'])return;
  // v0.18.0: 模板里带着生成当时的名称。若用户已经自己填过名称，导入不得覆盖它，
  // 否则就会出现“改了项目名称、一导入又变回默认值”的问题。
  const templateName0180=String(map['实验名称']||'').trim();
  const keepName0180=isCustomProjectName(state.design?.experimentName)?String(state.design.experimentName).trim():null;
  state.design={
    experimentName:keepName0180||templateName0180||'未命名实验', metricName:String(map['测定指标']||'指标值'), metricUnit:String(map['单位']||''),
    designType:String(map['实验类型']||'one'), factorAName:String(map['因素A名称']||'因素 A'), factorALevelMode:String(map['因素A水平来源']||'auto'), factorALevels:String(map['因素A水平']||'').split('|').filter(Boolean),
    factorBName:String(map['因素B名称']||''), factorBLevels:String(map['因素B水平']||'').split('|'),
    parallelSamples:Number(map['平行样本数']||map['独立平行样本数']||map['重复数']||3),
    technicalRepeats:Number(map['每个平行样本测定重复数']||map['测定重复数']||1), technicalAggregation:String(map['技术重复汇总方式']||'mean'), selectedTechnical:Number(map['固定测定轮次']||1), errorType:String(map['误差棒']||'sd')
  };
  if(state.design.designType==='one')state.design.factorBLevels=[''];
  if(map['计划图形']){state.workflow.goal=String(map['研究目的']||'compare');setWorkflowChart(String(map['计划图形']),{keepData:true})}
  fillDesignForm();renderDesignPreview();
  if(keepName0180&&templateName0180&&templateName0180!==keepName0180)toast(`已保留项目名称「${keepName0180}」；模板里写的是「${templateName0180}」`);
}

function normalizeHeader(h){return String(h??'').trim().toLowerCase().replace(/[\s_()（）%]/g,'')}
function findKey(obj, aliases){const keys=Object.keys(obj);return keys.find(k=>aliases.includes(normalizeHeader(k)))}

function findNamedKey(obj,name){
  const target=normalizeHeader(name);return Object.keys(obj).find(k=>normalizeHeader(k)===target);
}
function metadataKeySet(first){
  return new Set([
    findKey(first,['平行样本编号','平行编号','独立重复编号','parallel','parallelreplicate','biologicalreplicate']),
    findKey(first,['测定重复编号','技术重复编号','测量重复编号','technicalrepeat','measurementrepeat']),
    findKey(first,['备注','note','notes'])
  ].filter(Boolean));
}
function pushParsedValue(parsed,errors,seen,{a,b='',parallel=1,technical=1,value,rowNumber}){
  if(String(value??'').trim()==='')return;
  const n=Number(value);if(!Number.isFinite(n)){errors.push(`第 ${rowNumber} 行“${b||a}”不是数字`);return}
  a=String(a??'').trim();b=String(b??'').trim();parallel=Number(parallel);technical=Number(technical);
  if(!a){errors.push(`第 ${rowNumber} 行缺少因素 A 水平`);return}
  if(!Number.isFinite(parallel)||parallel<1){errors.push(`第 ${rowNumber} 行平行样本编号无效`);return}
  if(!Number.isFinite(technical)||technical<1){errors.push(`第 ${rowNumber} 行测定重复编号无效`);return}
  const key=`${a}\u0001${b}\u0001${parallel}\u0001${technical}`;if(seen.has(key)){errors.push(`第 ${rowNumber} 行与前面存在重复的实验组合、平行编号和技术重复编号`);return}seen.add(key);
  parsed.push({sampleId:`${a}-${b||'G'}-P${parallel}`,a,b,parallel,technical,rep:parallel,value:n});
}
function parseLongExperimentRows(rows){
  const first=rows[0],ka=findKey(first,['因素a水平','factora','a','x']),kb=findKey(first,['因素b水平','factorb','b','group']),
    kp=findKey(first,['平行样本编号','平行编号','独立重复编号','parallel','parallelreplicate','biologicalreplicate']),kt=findKey(first,['测定重复编号','技术重复编号','测量重复编号','technicalrepeat','measurementrepeat']),
    kr=findKey(first,['重复编号','replicate','rep','重复']),kv=findKey(first,['测定值','value','result','数值']),ks=findKey(first,['样品编号','sampleid','sample']);
  if(!ka||!kv)return null;
  const parsed=[],errors=[],seen=new Set();
  rows.forEach((row,i)=>{
    const parallel=Number(kp?row[kp]:(kr?row[kr]:1)),technical=Number(kt?row[kt]:1),a=String(row[ka]??'').trim(),b=kb?String(row[kb]??'').trim():'';
    const before=parsed.length;pushParsedValue(parsed,errors,seen,{a,b,parallel,technical,value:row[kv],rowNumber:i+2});
    if(parsed.length>before&&ks){const sample=String(row[ks]??'').trim();if(sample)parsed.at(-1).sampleId=sample}
  });
  return {parsed,errors,layout:'long'};
}
function parseSampleName(name){
  const s=String(name??'').trim();if(!s)return null;
  const m=s.match(/^(.*?)[-_](\d+)$/);
  if(m&&m[1].trim())return{base:m[1].trim(),num:Number(m[2])};
  return{base:s,num:null};
}
function parseNameBasedRows(rows){
  const first=rows[0],kv=findKey(first,['测定值','数值','值','value','result','measurement','测定结果','数据']),
    ks=findKey(first,['样品名','样品','样品编号','样品id','样本','样本编号','sample','samplename','sampleid','平行样品','生物重复','名称','指标']),
    ka=findKey(first,['组别','组名','条件','处理','处理组','因素a','因素a水平','factora','group','groups','时间','浓度','时间/浓度','水平','x']);
  if(!kv||!ks)return null;
  const baseSet=new Set();
  rows.forEach(row=>{const raw=String(row[ks]??'').trim();const pn=raw?parseSampleName(raw):null;if(pn)baseSet.add(pn.base)});
  const multiBase=baseSet.size>1;
  const parsed=[],errors=[],seen=new Set(),baseSlots=new Map(),numSlots=new Map(),techCount=new Map();let slot=0;
  rows.forEach((row,i)=>{
    const raw=String(row[ks]??'').trim();
    if(!raw)return;
    const pn=parseSampleName(raw);
    if(!pn)return;
    const kaVal=ka?String(row[ka]??'').trim():'';
    let aVal,bVal;
    if(ka&&kaVal&&multiBase){aVal=kaVal;bVal=pn.base;}
    else if(ka&&kaVal){aVal=kaVal;bVal='';}
    else{aVal=pn.base;bVal='';}
    let parallel;
    if(pn.num==null){
      if(!baseSlots.has(pn.base))baseSlots.set(pn.base,++slot);
      parallel=baseSlots.get(pn.base);
    }else{
      const key=pn.base+'#'+pn.num;
      if(!numSlots.has(key))numSlots.set(key,++slot);
      parallel=numSlots.get(key);
    }
    techCount.set(raw,(techCount.get(raw)||0)+1);
    pushParsedValue(parsed,errors,seen,{a:aVal,b:bVal,parallel,technical:techCount.get(raw),value:row[kv],rowNumber:i+2});
  });
  return {parsed,errors,layout:'name-based',inferred:{factorALevelMode:'auto',factorAName:ka?String(first[ka]??'').trim()||'变量1':(multiBase?'组名':'样品名')}};
}
function parseWideExperimentRows(rows){
  const d=state.design,type=state.workflow.chartType,first=rows[0],parsed=[],errors=[],seen=new Set();
  const kp=findKey(first,['平行样本编号','平行编号','独立重复编号','parallel','parallelreplicate','biologicalreplicate','replicate','rep','重复编号']),
    kt=findKey(first,['测定重复编号','技术重复编号','测量重复编号','technicalrepeat','measurementrepeat']),meta=metadataKeySet(first);
  if(!kp)return null;
  if(d.designType==='two'){
    const xKey=findNamedKey(first,d.factorAName)||findKey(first,['因素a水平','factora','a','x']);if(!xKey)return null;
    const seriesKeys=d.factorBLevels.map(level=>[level,findNamedKey(first,level)]).filter(x=>x[1]);if(!seriesKeys.length)return null;
    rows.forEach((row,i)=>seriesKeys.forEach(([level,key])=>pushParsedValue(parsed,errors,seen,{a:row[xKey],b:level,parallel:row[kp],technical:kt?row[kt]:1,value:row[key],rowNumber:i+2})));
    return {parsed,errors,layout:'wide-two'};
  }
  if(type==='bar'){
    const groupKeys=d.factorALevels.map(level=>[level,findNamedKey(first,level)]).filter(x=>x[1]);if(!groupKeys.length)return null;
    rows.forEach((row,i)=>groupKeys.forEach(([level,key])=>pushParsedValue(parsed,errors,seen,{a:level,b:'',parallel:row[kp],technical:kt?row[kt]:1,value:row[key],rowNumber:i+2})));
    return {parsed,errors,layout:'wide-one-bar'};
  }
  const xKey=findNamedKey(first,d.factorAName)||findKey(first,['因素a水平','factora','a','x']);if(!xKey)return null;
  meta.add(xKey);const metricTarget=normalizeHeader(d.metricName),valueKey=Object.keys(first).find(k=>normalizeHeader(k)===metricTarget||normalizeHeader(k).startsWith(metricTarget))||Object.keys(first).find(k=>!meta.has(k));if(!valueKey)return null;
  rows.forEach((row,i)=>pushParsedValue(parsed,errors,seen,{a:row[xKey],b:'',parallel:row[kp],technical:kt?row[kt]:1,value:row[valueKey],rowNumber:i+2}));
  return {parsed,errors,layout:'wide-one-trend'};
}
function parseIndexLabel(value,prefix){
  const s=String(value??'').trim(),m=s.match(new RegExp(`${prefix}\\s*(\\d+)`,'i'))||s.match(/(\d+)/);return m?Number(m[1]):null;
}
function parseStructuredExperimentMatrix(matrix){
  if(!Array.isArray(matrix)||matrix.length<2)return null;
  const top=matrix[0]||[],second=matrix[1]||[],third=matrix[2]||[];
  const noteIndex=top.findIndex(v=>['备注','note','notes'].includes(normalizeHeader(v)));
  const end=noteIndex>0?noteIndex:Math.max(top.length,second.length,third.length);
  const hasTechnical=third.slice(1,end).some(v=>/^t\s*\d+$/i.test(String(v).trim())||/技术|测定/.test(String(v)));
  const headerDepth=hasTechnical?3:2,xHeader=String(top[0]??'').trim()||state.design.factorAName||'X';
  const segments=[];let current=null;
  for(let c=1;c<end;c++){
    const raw=String(top[c]??'').trim();
    if(raw){
      if(!current||normalizeHeader(current.group)!==normalizeHeader(raw)){current={group:raw,start:c,end:c};segments.push(current)}else current.end=c;
    }else if(current)current.end=c;
  }
  if(!segments.length)return null;
  // v0.89.0 单层宽表守卫：第二行若是实验数值（而非每组连续的平行编号/标签），
  // 说明首行即唯一表头、次行即数据（如 x | A-1 A-1 A-1 A-2 ...），不是双层表头，
  // 交回对象路径按列名识别“组 / 平行 / 技术重复”。
  const headerSerial=row=>{const nums=[];for(let c=1;c<end;c++){const cv=(row||[])[c];const cs=String(cv==null?"":cv).trim();if(cs==="")continue;const cm=cs.match(/^[rRtT]?\s*0*(\d+)$/);if(cm)nums.push(Number(cm[1]));else if(Number.isFinite(Number(cs)))return false}if(!nums.length)return true;const set=[...new Set(nums)].sort((p,q)=>p-q);for(let k=0;k<set.length;k++)if(set[k]!==k+1)return false;return true};
  if(!headerSerial(matrix[1])||(hasTechnical&&!headerSerial(matrix[2])))return null;
  const columns=[];
  segments.forEach(seg=>{
    let parallel=0,previousTechnical=0;
    for(let c=seg.start;c<=seg.end;c++){
      if(hasTechnical){
        const secondLabel=String(second[c]??'').trim(),technical=parseIndexLabel(third[c],'T')||((previousTechnical||0)+1);
        if(secondLabel||parallel===0||technical<=previousTechnical)parallel++;
        columns.push({c,group:seg.group,parallel,technical,label:secondLabel||`R${parallel}`});previousTechnical=technical;
      }else{
        parallel++;
        columns.push({c,group:seg.group,parallel,technical:1,label:String(second[c]??'').trim()||`R${parallel}`});
      }
    }
  });
  const dataRows=[];
  for(let r=headerDepth;r<matrix.length;r++){
    const row=matrix[r]||[],x=String(row[0]??'').trim();
    if(!x&&columns.every(col=>String(row[col.c]??'').trim()===''))continue;
    dataRows.push({r,row,x});
  }
  if(!dataRows.length)return null;
  const groups=[...new Set(columns.map(c=>c.group))],xLevels=[...new Set(dataRows.map(x=>x.x).filter(Boolean))],type=state.workflow.chartType;
  const usesX=type==='line'||type==='curve'||(type==='bar'&&(dataRows.length>1||groups.length===1));
  const isTwo=usesX&&groups.length>1,parsed=[],errors=[],seen=new Set();
  dataRows.forEach(item=>columns.forEach(col=>{
    const a=usesX?item.x:col.group,b=isTwo?col.group:'';
    pushParsedValue(parsed,errors,seen,{a,b,parallel:col.parallel,technical:col.technical,value:item.row[col.c],rowNumber:item.r+1});
  }));
  const maxParallel=Math.max(1,...columns.map(c=>c.parallel)),maxTechnical=Math.max(1,...columns.map(c=>c.technical));
  const inferred=usesX?{
    factorALevelMode:'auto',factorAName:xHeader,factorALevels:xLevels,designType:isTwo?'two':'one',
    factorBName:isTwo?(state.design.factorBName||'组别'):'',factorBLevels:isTwo?groups:[''],parallelSamples:maxParallel,technicalRepeats:maxTechnical
  }:{
    factorALevelMode:'manual',factorAName:state.design.factorAName||'处理组',factorALevels:groups,designType:'one',factorBName:'',factorBLevels:[''],parallelSamples:maxParallel,technicalRepeats:maxTechnical
  };
  return {parsed,errors,layout:'grouped-parallel-auto-xlsx',inferred};
}
function parseFlatColumnName(key){
  const s=String(key??'').trim();if(!s)return null;
  let m=s.match(/^(.*?)[-_](\d+)[-_](?:R)?(\d+)$/);
  if(m&&m[1].trim())return{base:m[1].trim(),num:Number(m[2])};
  m=s.match(/^(.*)__(?:R)?(\d+)$/i);
  if(m&&m[1].trim())return{base:m[1].trim(),num:Number(m[2])};
  m=s.match(/^(.*?)[-_](?:R)?(\d+)$/i);
  if(m&&m[1].trim())return{base:m[1].trim(),num:Number(m[2])};
  m=s.match(/^(.*?)(\d+)$/);
  if(m&&m[1].trim()&&!/^\d+$/.test(m[1]))return{base:m[1].trim(),num:Number(m[2])};
  return{base:s,num:1};
}
function parseGroupColumnMatrixRows(rows){
  if(!rows?.length)return null;
  const first=rows[0],keys=Object.keys(first),d=state.design;
  const xKey=findNamedKey(first,d.factorAName)||findKey(first,['样品名','样品','时间','浓度','x','组别','指标'])||keys[0];
  if(!xKey)return null;
  const groupCols=keys.filter(k=>k!==xKey&&!['备注','note','notes'].includes(normalizeHeader(k)));
  if(groupCols.length<2)return null;
  const parsed=[],errors=[],seen=new Set(),techSeen=new Map();
  rows.forEach((row,i)=>{
    const x=String(row[xKey]??'').trim();
    if(!x)return;
    const pn=parseSampleName(x);
    const isLine=state.workflow.chartType==='line'||state.workflow.chartType==='curve';
    groupCols.forEach(col=>{
      const v=row[col];
      if(v===undefined||v===null||v==='')return;
      const key=x+'\u0001'+col;
      const t=(techSeen.get(key)||0)+1;techSeen.set(key,t);
      let aVal,bVal,parallel;
      if(isLine){aVal=x;bVal=col;parallel=1;}
      else{aVal=col;bVal='';parallel=pn.num==null?1:pn.num;}
      pushParsedValue(parsed,errors,seen,{a:aVal,b:bVal,parallel,technical:t,value:v,rowNumber:i+2});
    });
  });
  if(!parsed.length)return null;
  return {parsed,errors,layout:'group-column-matrix',inferred:{factorALevelMode:'auto',factorAName:String(first[xKey]??'').trim()||'样品名'}};
}
function parseFlatParallelWideRows(rows){
  if(!rows?.length)return null;
  const first=rows[0],keys=Object.keys(first),d=state.design;
  const xKey=findNamedKey(first,d.factorAName)||findKey(first,['指标','因素a水平','factora','a','x','组别','组名','时间','浓度','样品','group','groups'])||keys[0];
  if(!xKey)return null;
  const dataKeys=[],seenCol=new Map();
  keys.forEach(key=>{
    if(key===xKey||['备注','note','notes'].includes(normalizeHeader(key)))return;
    const parsed=parseFlatColumnName(key);
    if(!parsed)return;
    const colKey=parsed.base+'\u0002'+parsed.num,t=(seenCol.get(colKey)||0)+1;seenCol.set(colKey,t);
    dataKeys.push({key,base:parsed.base,parallel:parsed.num,technical:t});
  });
  if(!dataKeys.length)return null;
  const bases=[...new Set(dataKeys.map(col=>col.base))],parsed=[],errors=[],seen=new Set();
  rows.forEach((row,i)=>{
    const x=String(row[xKey]??'').trim();
    if(!x)return;
    dataKeys.forEach(col=>{
      const b=bases.length>1?col.base:'';
      pushParsedValue(parsed,errors,seen,{a:x,b,parallel:col.parallel,technical:col.technical,value:row[col.key],rowNumber:i+2});
    });
  });
  return {parsed,errors,layout:'wide-matrix',inferred:{factorALevelMode:'auto',factorAName:String(first[xKey]??'').trim()||'变量1'}};
}

function processImported(rows,source){
  if(!Array.isArray(rows)||!rows.length){showValidation('error','没有识别到数据','文件为空或表头不正确。');return}
  const result=parseLongExperimentRows(rows)||parseNameBasedRows(rows)||parseFlatParallelWideRows(rows)||parseWideExperimentRows(rows);
  if(!result){showValidation('error','未识别到数据','请用“组别+样品名+测定值”长表（同名合并为重复测定，名字带 -1/-2 为独立平行），或使用平台模板 / 旧版宽表格式。');return}
  finalizeImportedExperiment(result.parsed,result.errors,source,result.layout,result.inferred);
}
function finalizeImportedExperiment(parsed,errors,source,layout,inferred=null){
  if(!parsed.length){showValidation('error','没有有效测定值','请在各实验组的数据列中填写原始数字。');return}
  parsed.forEach(r=>{r.a=normalizeName(r.a);r.b=normalizeName(r.b);});
  if(inferred){
    if(Array.isArray(inferred.factorALevels))inferred.factorALevels=[...new Set(inferred.factorALevels.map(normalizeName).filter(x=>String(x).trim()))];
    if(Array.isArray(inferred.factorBLevels))inferred.factorBLevels=[...new Set(inferred.factorBLevels.map(normalizeName))];
  }
  state.rawData=parsed;
  if(inferred){state.design={...state.design,...inferred};}
  const observedA=[...new Set(parsed.map(r=>r.a))],observedB=[...new Set(parsed.map(r=>r.b))];
  if(inferred?.factorAName)state.design.factorAName=inferred.factorAName;
  if(!state.design.factorALevels.length||!observedA.every(x=>state.design.factorALevels.includes(x)))state.design.factorALevels=observedA;
  if((state.workflow.chartType==='line'||state.workflow.chartType==='curve'||state.design.designType==='two'))state.design.factorALevelMode='auto';
  if(observedB.some(Boolean)){state.design.designType='two';state.design.factorBLevels=observedB;if(!state.design.factorBName)state.design.factorBName='因素 B'}else{state.design.designType='one';state.design.factorBLevels=['']}
  // 布局已定型后，再尝试从 parsed 值反推 metricName/metricUnit（只在 design 还是默认值时覆盖）
  inferNamingFromParsed(parsed);
  const perCell=new Map();parsed.forEach(r=>{const k=`${r.a}\u0001${r.b}`;if(!perCell.has(k))perCell.set(k,new Map());const samples=perCell.get(k);if(!samples.has(r.parallel))samples.set(r.parallel,new Set());samples.get(r.parallel).add(r.technical)});
  const sampleCounts=[...perCell.values()].map(m=>m.size),techCounts=[...perCell.values()].flatMap(m=>[...m.values()].map(v=>v.size));
  if(sampleCounts.length)state.design.parallelSamples=Math.max(...sampleCounts);if(techCounts.length)state.design.technicalRepeats=Math.max(...techCounts);
  fillDesignForm();renderDesignPreview();renderDataPreview();
  const independentCount=collapseTechnicalReplicates(parsed).length,unevenSamples=new Set(sampleCounts).size>1,unevenTechnical=new Set(techCounts).size>1,layoutName=layout.startsWith('grouped-parallel-auto')?'自动识别分组平行表':layout.startsWith('grouped-parallel')?'分组平行表':layout==='wide-matrix'?'中文矩阵表（行=变量1，列=平行/组名-编号）':layout.startsWith('wide')?'旧版宽表':layout.startsWith('name')?'按名称识别（同名=重复测定，-数字=独立平行）':'兼容长表';
  if(errors.length)showValidation('warning',`已导入 ${parsed.length} 个有效值，但发现 ${errors.length} 个问题`,errors.slice(0,3).join('；'));
  else if(unevenSamples||unevenTechnical)showValidation('warning',`已导入 ${parsed.length} 个原始测定值`,`使用${layoutName}；共 ${independentCount} 个独立样品。${unevenSamples?'不同实验组合的平行样本数不一致。':''}${unevenTechnical?'部分样品的技术重复次数不一致。':''}`);
  else showValidation('success',`导入成功：${parsed.length} 个原始测定值`,`${layoutName} · ${independentCount} 个独立平行样本 · ${source} · 已从第一列识别 ${observedA.length} 个因素 A 水平${state.design.designType==='two'?` · ${observedB.length} 个因素 B 水平`:''}`);
  // 先完成分析，chartGroups() 才有正确的组名，系列样式才能按组绑定。
  analyzeData();
  applyChartStylePreset(state.chart.type);
  const qw=state.dataWarnings||[];
  if(qw.length)showValidation('warning','初步分析完成，但有 '+qw.length+' 条数据提醒',qw.slice(0,3).join('；')+(qw.length>3?' 等':''));
  toast('数据已导入并完成初步分析');
}

function parseDelimited(text){
  const clean=String(text||'').replace(/^\ufeff/,'').trim(); if(!clean)return[];
  const lines=clean.split(/\r?\n/).filter(Boolean), sep=lines[0].includes('\t')?'\t':',';
  const matrix=lines.map(line=>sep==='\t'?line.split('\t'):parseCsvLine(line));
  const headers=matrix[0].map(x=>String(x).trim());
  return matrix.slice(1).map(row=>{const o={};headers.forEach((h,i)=>o[h]=row[i]??'');return o});
}
function parseCsvLine(line){let out=[],cur='',quote=false;for(let i=0;i<line.length;i++){const c=line[i];if(c==='"'){if(quote&&line[i+1]==='"'){cur+='"';i++}else quote=!quote}else if(c===','&&!quote){out.push(cur);cur=''}else cur+=c}out.push(cur);return out}

function loadRawDemo(){
  // v0.18.0: 载入示例数据不再清掉用户自己填写的项目名称。
  const keepName0180=isCustomProjectName(state.design.experimentName)?state.design.experimentName:null;
  state.design=structuredClone(defaultDesign); if(keepName0180)state.design.experimentName=keepName0180;
  fillDesignForm(); renderDesignPreview();
  const means={
    '0|4 °C':[75.1,.32],'0|-1 °C':[74.8,.30],'0|-18 °C':[74.5,.31],
    '2|4 °C':[75.8,.34],'2|-1 °C':[75.4,.32],'2|-18 °C':[75.0,.30],
    '4|4 °C':[76.6,.31],'4|-1 °C':[76.2,.33],'4|-18 °C':[75.8,.31],
    '6|4 °C':[77.4,.35],'6|-1 °C':[77.0,.32],'6|-18 °C':[76.6,.34],
    '8|4 °C':[78.4,.34],'8|-1 °C':[78.0,.33],'8|-18 °C':[77.5,.32],
    '10|4 °C':[79.6,.36],'10|-1 °C':[79.1,.34],'10|-18 °C':[78.6,.35]
  };
  const raw=[];let n=1;
  state.design.factorALevels.forEach(a=>state.design.factorBLevels.forEach(b=>{
    const [m,sd]=means[`${a}|${b}`],sampleMeans=[m-sd,m,m+sd],tCount=Math.max(1,state.design.technicalRepeats||1);
    sampleMeans.forEach((sampleMean,p)=>{const sampleId=`S${String(n++).padStart(3,'0')}`,noise=sd*.08;for(let t=1;t<=tCount;t++){const delta=tCount===1?0:noise*((t-1)/(tCount-1)*2-1);raw.push({sampleId,a,b,parallel:p+1,technical:t,rep:p+1,value:Number((sampleMean+delta).toFixed(4))})}});
  }));
  state.rawData=raw;renderDataPreview();showValidation('success',`演示数据已载入：${raw.length} 个原始值`,`已按 ${state.design.parallelSamples} 个独立平行${state.design.technicalRepeats>1?` × ${state.design.technicalRepeats} 次技术测定（${aggregationLabel()}）`:''}生成，共 ${collapseTechnicalReplicates(raw).length} 个独立样品。`);analyzeData();toast('已载入完整演示数据');
}

function renderDataPreview(){
  syncWorkflowControls();
  if(state.workflow.mode==='gallery'){
    const rows=state.gallery.rows,schema=currentWorkflowSchema(),headers=schema.columns;
    $('#dataPreviewMeta').textContent=`${rows.length} 行 · ${workflowChartLabel(state.workflow.chartType)} · ${schema.name}`;
    // v0.21.0: stacked bars are entered as a wide table (one row per
    // category), so preview them in the same wide layout even though the
    // internal rows are long-table records.
    if(state.workflow.chartType==='stacked'){
      const comps=[...new Set(rows.map(r=>r.Component))],cats=[...new Set(rows.map(r=>r.Category))];
      const wideHeaders=['Category',...comps];
      let wideHtml=`<thead><tr>${wideHeaders.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>`;
      if(!rows.length)wideHtml+=`<tr><td colspan="${wideHeaders.length}" class="empty-row">尚未导入当前图形的数据模板</td></tr>`;
      else cats.slice(0,250).forEach(c=>{
        const cell={Category:c};comps.forEach(cp=>{const r=rows.find(x=>x.Category===c&&x.Component===cp);cell[cp]=r?r.Value:''});
        wideHtml+=`<tr>${wideHeaders.map(h=>`<td>${typeof cell[h]==='number'?formatNumber(cell[h],4):esc(cell[h]??'')}</td>`).join('')}</tr>`;
      });
      if(cats.length>250)wideHtml+=`<tr><td colspan="${wideHeaders.length}" class="empty-row">仅预览前 250 个类别，共 ${cats.length} 个类别</td></tr>`;
      $('#dataPreviewTable').innerHTML=wideHtml+'</tbody>';
      $('#dataPreviewMeta').textContent=`${rows.length} 行组成记录 · ${cats.length} 个类别`;
      return;
    }
    let html=`<thead><tr>${headers.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>`;
    if(!rows.length)html+=`<tr><td colspan="${headers.length}" class="empty-row">尚未导入当前图形的数据模板</td></tr>`;
    rows.slice(0,250).forEach(r=>html+=`<tr>${headers.map(h=>`<td>${typeof r[h]==='number'?formatNumber(r[h],4):esc(r[h]??'')}</td>`).join('')}</tr>`);
    if(rows.length>250)html+=`<tr><td colspan="${headers.length}" class="empty-row">仅预览前 250 行，共 ${rows.length} 行</td></tr>`;
    $('#dataPreviewTable').innerHTML=html+'</tbody>';return;
  }
  const rows=state.rawData,independent=rows.length?collapseTechnicalReplicates(rows).length:0; $('#dataPreviewMeta').textContent=`${rows.length} 行原始数据 · ${independent} 个独立样品`;
  const cols=state.design.designType==='two'?7:6;
  let html='<thead><tr><th>样品编号</th><th>'+esc(state.design.factorAName)+'</th>'+(state.design.designType==='two'?`<th>${esc(state.design.factorBName)}</th>`:'')+'<th>平行样本</th><th>测定重复</th><th>'+esc(state.design.metricName)+(state.design.metricUnit?` (${esc(state.design.metricUnit)})`:'')+'</th></tr></thead><tbody>';
  if(!rows.length)html+=`<tr><td colspan="${cols}" class="empty-row">尚未导入数据</td></tr>`;
  rows.slice(0,250).forEach(r=>{html+=`<tr><td>${esc(r.sampleId)}</td><td>${esc(r.a)}</td>${state.design.designType==='two'?`<td>${esc(r.b)}</td>`:''}<td>${r.parallel??r.rep??1}</td><td>${r.technical??1}</td><td>${formatNumber(r.value,4)}</td></tr>`});
  if(rows.length>250)html+=`<tr><td colspan="${cols}" class="empty-row">仅预览前 250 行，共 ${rows.length} 行</td></tr>`;
  $('#dataPreviewTable').innerHTML=html+'</tbody>';
}

function showValidation(type,title,text){const p=$('#validationPanel');p.className=`validation-panel ${type}`;p.innerHTML=`<b>${esc(title)}</b><p>${esc(text)}</p>`}

function bindStatistics(){
  $('#runAnalysis').addEventListener('click',()=>{if(state.workflow.mode==='experiment')analyzeData();else analyzeGalleryData();renderStatistics();toast('统计结果已更新')});
  $('#goChart').addEventListener('click',()=>{state.chart.mode=state.workflow.mode;showView('chart')});
}

function normalizeName(v){return String(v??'').replace(/[\s\u00A0\u3000]+/g,'').trim()}
function groupQualityLabel(a,b){return b?a+' / '+b:String(a)}
function detectDataWarnings(rows){
  const groups=new Map();
  rows.forEach(r=>{
    const k=String(r.a)+'\u0001'+String(r.b);
    if(!groups.has(k))groups.set(k,{a:r.a,b:r.b,values:[],parallels:new Set()});
    const g=groups.get(k);
    if(Number.isFinite(Number(r.value)))g.values.push(Number(r.value));
    g.parallels.add(Number(r.parallel)||Number(r.rep)||1);
  });
  const notes=[];
  groups.forEach(g=>{
    const ps=[...g.parallels].sort((x,y)=>x-y),label=groupQualityLabel(g.a,g.b);
    if(ps.length>1){for(let k=1;k<=ps.length;k++){if(!ps.includes(k)){notes.push('“'+label+'”平行编号不连续（'+ps.join('、')+'，缺 '+k+'），可能列名编号写错');break;}}}
    const v=g.values;
    if(v.length>=4){
      const q1=quantile(v,0.25),q3=quantile(v,0.75),iqr=q3-q1,lo=q1-1.5*iqr,hi=q3+1.5*iqr;
      v.forEach(x=>{if(x<lo||x>hi)notes.push('“'+label+'”中 '+formatNumber(x,3)+' 疑似离群（参考范围约 '+formatNumber(lo,2)+'~'+formatNumber(hi,2)+'）');});
    }
  });
  const byA=new Map();
  groups.forEach(g=>{if(g.values.length>1){const sd=sampleSd(g.values);if(!byA.has(g.a))byA.set(g.a,[]);byA.get(g.a).push(sd)}});
  byA.forEach((sds,a)=>{const pos=sds.filter(x=>x>0);if(sds.length>=3&&pos.length===sds.length){const mx=Math.max(...pos),mn=Math.min(...pos);if(mn>0&&mx/mn>3)notes.push('“'+a+'”各组标准差差异较大（最大SD/最小SD≈'+(mx/mn).toFixed(0)+'，方差不齐），多重比较建议选 Games-Howell');}});
  return notes;
}
function analyzeData(){
  if(!state.rawData.length){state.analysisRows=[];state.descriptive=[];state.analysis=null;state.dataWarnings=[];return null}
  state.analysisRows=collapseTechnicalReplicates(state.rawData);
  state.descriptive=descriptiveStats(state.analysisRows);
  state.analysis=state.design.designType==='two'?twoWayAnova(state.analysisRows):oneWayAnova(state.analysisRows,'a');
  prepareChartData();
  state.dataWarnings=detectDataWarnings(state.analysisRows);
  return state.analysis;
}

function collapseTechnicalReplicates(rows){
  const map=new Map(),method=state.design.technicalAggregation||'mean',selected=Math.max(1,Number(state.design.selectedTechnical)||1);
  rows.forEach((r,i)=>{
    const parallel=Number.isFinite(Number(r.parallel))?Number(r.parallel):(Number.isFinite(Number(r.rep))?Number(r.rep):i+1);
    const key=`${r.a}\u0001${r.b}\u0001${parallel}`;
    if(!map.has(key))map.set(key,{a:r.a,b:r.b,parallel,sampleId:r.sampleId||`P${parallel}`,entries:[]});
    map.get(key).entries.push({technical:Number(r.technical)||1,value:Number(r.value)});
  });
  return [...map.values()].map(x=>{
    x.entries.sort((a,b)=>a.technical-b.technical);const values=x.entries.map(e=>e.value);
    let value,fallback=false;
    if(method==='median')value=median(values);
    else if(method==='selected'){
      const found=x.entries.find(e=>e.technical===selected);if(found)value=found.value;else{value=mean(values);fallback=true}
    }else value=mean(values);
    return {a:x.a,b:x.b,parallel:x.parallel,rep:x.parallel,sampleId:x.sampleId,value,technicalN:values.length,technicalSd:sampleSd(values),technicalMethod:method,technicalFallback:fallback};
  });
}

function descriptiveStats(rows){
  const map=new Map(); rows.forEach(r=>{const key=`${r.a}\u0001${r.b}`;if(!map.has(key))map.set(key,[]);map.get(key).push(r)});
  return [...map.entries()].map(([key,samples])=>{const [a,b]=key.split('\u0001'),values=samples.map(r=>r.value),n=values.length,m=mean(values),sd=sampleSd(values),se=sd/Math.sqrt(n),ci=se*tCritical975(Math.max(1,n-1)),technicalCounts=samples.map(r=>r.technicalN||1),technicalLabel=new Set(technicalCounts).size===1?String(technicalCounts[0]):`${Math.min(...technicalCounts)}–${Math.max(...technicalCounts)}`;return{a,b,n,mean:m,sd,se,ci,cv:m===0?null:Math.abs(sd/m*100),values,technicalLabel}}).sort((x,y)=>levelIndex(x.a,state.design.factorALevels)-levelIndex(y.a,state.design.factorALevels)||levelIndex(x.b,state.design.factorBLevels)-levelIndex(y.b,state.design.factorBLevels));
}

function oneWayAnova(rows,key='a'){
  const groupsMap=new Map();rows.forEach(r=>{const g=r[key];if(!groupsMap.has(g))groupsMap.set(g,[]);groupsMap.get(g).push(r.value)});
  const groups=[...groupsMap.entries()].map(([label,values])=>({label,values,n:values.length,mean:mean(values)})), all=rows.map(r=>r.value), grand=mean(all);
  if(groups.length<2)return{kind:'one',balanced:false,groups,grand,message:'仅检测到 1 个组别，无法进行单因素 ANOVA（至少需要 2 个组别）。描述统计仍可使用。',rows:[],mse:null,dfError:null,pMain:null};
  const ssBetween=groups.reduce((s,g)=>s+g.n*(g.mean-grand)**2,0), ssWithin=groups.reduce((s,g)=>s+g.values.reduce((q,v)=>q+(v-g.mean)**2,0),0);
  const df1=groups.length-1,df2=all.length-groups.length;
  if(df2<=0)return{kind:'one',balanced:false,groups,grand,message:'每个组别只有 1 个观测（无重复），无法估计误差项，ANOVA 不输出 F 与 p 值。',rows:[
    {source:state.design.factorAName,ss:ssBetween,df:df1,ms:null,F:null,p:null},
    {source:'误差',ss:ssWithin,df:df2,ms:null,F:null,p:null},
    {source:'总计',ss:ssBetween+ssWithin,df:all.length-1,ms:null,F:null,p:null}
  ],mse:null,dfError:df2,pMain:null};
  const ms1=ssBetween/df1,ms2=ssWithin/df2,F=ms1/ms2,p=fSurvival(F,df1,df2);
  return{kind:'one',balanced:new Set(groups.map(g=>g.n)).size===1,groups,grand,rows:[
    {source:state.design.factorAName,ss:ssBetween,df:df1,ms:ms1,F,p},
    {source:'误差',ss:ssWithin,df:df2,ms:ms2,F:null,p:null},
    {source:'总计',ss:ssBetween+ssWithin,df:all.length-1,ms:null,F:null,p:null}
  ],mse:ms2,dfError:df2,pMain:p};
}

function twoWayAnova(rows){
  const A=[...new Set(rows.map(r=>r.a))],B=[...new Set(rows.map(r=>r.b))],cell=new Map();
  if((state.workflow.chartType==='line'||state.workflow.chartType==='curve'||state.workflow.chartType==='waterfall')&&A.length>250){
    return{kind:'two',balanced:false,continuous:true,rows:[],mse:null,dfError:null,message:`检测到 ${A.length} 个连续 X 水平。为避免把上千个时间点错误地当作分类水平并造成浏览器阻塞，初步分析不自动执行超大双因素 ANOVA；图形仍使用全部数据。需要正式推断时建议使用重复测量、混合效应或时间序列模型。`};
  }
  rows.forEach(r=>{const k=`${r.a}\u0001${r.b}`;if(!cell.has(k))cell.set(k,[]);cell.get(k).push(r.value)});
  const counts=[...cell.values()].map(v=>v.length),balanced=cell.size===A.length*B.length&&new Set(counts).size===1;
  if(!balanced)return{kind:'two',balanced:false,rows:[],mse:null,dfError:null,message:'当前双因素 ANOVA 要求每个因素组合具有相同重复数。描述统计仍可使用。'};
  const n=counts[0],all=rows.map(r=>r.value),grand=mean(all),meanA=new Map(),meanB=new Map(),meanCell=new Map();
  A.forEach(a=>meanA.set(a,mean(rows.filter(r=>r.a===a).map(r=>r.value))));
  B.forEach(b=>meanB.set(b,mean(rows.filter(r=>r.b===b).map(r=>r.value))));
  A.forEach(a=>B.forEach(b=>meanCell.set(`${a}\u0001${b}`,mean(cell.get(`${a}\u0001${b}`)))));
  const ssA=B.length*n*A.reduce((s,a)=>s+(meanA.get(a)-grand)**2,0);
  const ssB=A.length*n*B.reduce((s,b)=>s+(meanB.get(b)-grand)**2,0);
  let ssAB=0,sse=0;A.forEach(a=>B.forEach(b=>{const cm=meanCell.get(`${a}\u0001${b}`);ssAB+=n*(cm-meanA.get(a)-meanB.get(b)+grand)**2;cell.get(`${a}\u0001${b}`).forEach(v=>sse+=(v-cm)**2)}));
  const dfA=A.length-1,dfB=B.length-1,dfAB=dfA*dfB,dfE=A.length*B.length*(n-1),msA=ssA/dfA,msB=ssB/dfB,msAB=ssAB/dfAB;
  // v1.8.4：每个因素组合只有 1 个观测（曲线/瀑布图的连续 X 数据常见）时误差自由度为 0，
  // 此前 mse=sse/0=NaN，F 与 p 全部变成 NaN，解读却仍输出「主效应不显著（p = NaN）」。
  if(dfE===0){
    const noRepMsg='每个因素组合只有 1 个观测（无重复），无法估计误差项，双因素 ANOVA 不输出 F 与 p 值；连续曲线/瀑布数据请查看各层峰位与首末净变化的描述性摘要。';
    return{kind:'two',balanced:true,noReplicates:true,A,B,n,grand,mse:null,dfError:0,pA:null,pB:null,pAB:null,message:noRepMsg,rows:[
      {source:state.design.factorAName,ss:ssA,df:dfA,ms:msA,F:null,p:null},
      {source:state.design.factorBName,ss:ssB,df:dfB,ms:msB,F:null,p:null},
      {source:`${state.design.factorAName} × ${state.design.factorBName}`,ss:ssAB,df:dfAB,ms:msAB,F:null,p:null},
      {source:'误差',ss:0,df:0,ms:null,F:null,p:null},
      {source:'总计',ss:ssA+ssB+ssAB,df:all.length-1,ms:null,F:null,p:null}
    ]};
  }
  const mse=sse/dfE;
  const FA=msA/mse,FB=msB/mse,FAB=msAB/mse,pA=fSurvival(FA,dfA,dfE),pB=fSurvival(FB,dfB,dfE),pAB=fSurvival(FAB,dfAB,dfE);
  return{kind:'two',balanced:true,A,B,n,grand,mse,dfError:dfE,pA,pB,pAB,rows:[
    {source:state.design.factorAName,ss:ssA,df:dfA,ms:msA,F:FA,p:pA},
    {source:state.design.factorBName,ss:ssB,df:dfB,ms:msB,F:FB,p:pB},
    {source:`${state.design.factorAName} × ${state.design.factorBName}`,ss:ssAB,df:dfAB,ms:msAB,F:FAB,p:pAB},
    {source:'误差',ss:sse,df:dfE,ms:mse,F:null,p:null},
    {source:'总计',ss:ssA+ssB+ssAB+sse,df:all.length-1,ms:null,F:null,p:null}
  ]};
}

function renderStatistics(){
  if(state.workflow.mode==='gallery'){renderGalleryWorkflowStatistics();return}
  const d=state.design,a=state.analysis,desc=state.descriptive;
  $('#statsDesignLine').textContent=`${d.experimentName} · ${d.metricName}${d.metricUnit?` (${d.metricUnit})`:''} · ${d.designType==='two'?`${d.factorAName} × ${d.factorBName}`:d.factorAName} · ${d.parallelSamples} 个独立平行${d.technicalRepeats>1?` × ${d.technicalRepeats} 次技术测定（${aggregationLabel(d)}）`:''} · ${workflowChartLabel(state.workflow.chartType)}`;
  renderNamingCard();
  const qw=state.dataWarnings||[];
  const warnBanner=qw.length?`<div style="grid-column:1/-1;border:1px solid #e0a800;background:#fff8e6;color:#7a5b00;border-radius:8px;padding:8px 12px;font-size:13px;line-height:1.6"><b>数据提醒（${qw.length}）：</b>${esc(qw.slice(0,8).join('；'))}${qw.length>8?' 等':''}</div>`:'';
  $('#summaryCards').innerHTML=warnBanner+[
    ['原始测定值',state.rawData.length||'—'],['独立平行样本',state.analysisRows.length||'—'],['实验组合',desc.length||'—'],['分析模型',!a?'—':a.continuous?'连续趋势摘要':a.noReplicates?'无重复·仅描述统计':a.kind==='two'?'双因素 ANOVA':'单因素 ANOVA']
  ].map(([n,v])=>`<div class="summary-card"><span>${n}</span><b>${v}</b></div>`).join('');
  renderDescriptiveTable();renderAnovaTable();renderAssumptionAndInference();renderInterpretation();
}

/* ===== v1.9.33 命名面板：让坐标轴标题改不掉的问题消失 =====
 * 设计思路：data import 时尽量从表头推断 metricName/metricUnit/factorBName；
 *          在初步分析视图给用户可见入口直接编辑；改完立刻联动 design + analysis + chart。
 */
const NAMING_DEFAULTS={metricName:['指标值','指标','Value','数值','Moisture content'],factorAName:['因素 A','因素A','变量1','组名','样品名','处理组'],factorBName:['因素 B','因素B','组别','Group']};
function inferNamingFromParsed(parsed){
  if(!parsed?.length)return;
  // 先做一个简单的 a/b 聚类：如果某个 a 值看起来像 "xxx (%)" 或含单位括号，那它其实是 metric 名不是 a 水平
  const aNames=[...new Set(parsed.map(r=>String(r.a)).filter(Boolean))];
  const bNames=[...new Set(parsed.map(r=>String(r.b)).filter(Boolean))];
  // 扫描 a 和 b 的值，提取常见单位（括号或结尾）
  const scanUnit=names=>{
    const found=new Map();names.forEach(n=>{const s=splitLabelAndUnit(n);if(s.unit)found.set(s.unit,(found.get(s.unit)||0)+1)});
    return [...found.entries()].sort((x,y)=>y[1]-x[1]);
  };
  const unitsA=scanUnit(aNames),unitsB=scanUnit(bNames);
  const d=state.design,note=[];
  // 如果 metricName 还是旧默认，尝试从 a/b 的值反推（不保证可靠），但绝不覆盖用户显式填的值
  const isDefaultMetric=!d.metricName||NAMING_DEFAULTS.metricName.includes(d.metricName)||d.metricName==='Value';
  const isDefaultA=!d.factorAName||NAMING_DEFAULTS.factorAName.includes(d.factorAName);
  const isDefaultB=!d.factorBName||NAMING_DEFAULTS.factorBName.includes(d.factorBName);
  // 单位：谁有单位就用谁；如果两边都有，看 count
  let pickedUnit='',pickedLabel='';
  if(unitsA[0]&&(!unitsB[0]||unitsA[0][1]>=unitsB[0][1])){
    pickedUnit=unitsA[0][0];
    const firstWith=aNames.find(n=>splitLabelAndUnit(n).unit===pickedUnit);
    pickedLabel=splitLabelAndUnit(firstWith).label;
    // 清理 aNames 里包含单位括号的项，避免污染 factorA
  }else if(unitsB[0]){
    pickedUnit=unitsB[0][0];
    const firstWith=bNames.find(n=>splitLabelAndUnit(n).unit===pickedUnit);
    pickedLabel=splitLabelAndUnit(firstWith).label;
  }
  if(isDefaultMetric&&pickedLabel){d.metricName=pickedLabel;note.push(`从数据值反推指标为「${pickedLabel}」`)}
  if(pickedUnit&&(!d.metricUnit||d.metricUnit.toLowerCase()!==pickedUnit.toLowerCase())){d.metricUnit=pickedUnit;note.push(`从数据值反推单位为「${pickedUnit}」`)}
  // factorB 兜底：如果设计是双因素但 factorBName 还是默认
  if(d.designType==='two'&&isDefaultB&&bNames.some(n=>!NAMING_DEFAULTS.factorBName.includes(n))){
    // 选第一个看起来有语义的 b 水平做 factorBName 的候选不行，因为 bNames 就是水平本身。
    // 这里只做一件事：如果 aNames 全是数字 / 带单位的，那 factorAName 可能是 "时间 / 浓度" 等定量因素，把默认 factorAName 改成更合适的名（保留原值）。
  }
  state.namingInferNote=note.join('；')||'';
}
function renderNamingCard(){
  const d=state.design;
  const wrap=$('#nameFactorBWrap');
  if(wrap)wrap.style.display=d.designType==='two'?'':'none';
  $('#nameExperiment').value=d.experimentName||'';
  $('#nameMetric').value=d.metricName||'';
  $('#nameUnit').value=d.metricUnit||'';
  $('#nameFactorA').value=d.factorAName||'';
  $('#nameFactorB').value=d.factorBName||'';
  $('#namingInferNote').textContent=state.namingInferNote||'';
}
function applyNamingFromForm(){
  const d=state.design,s=state.chart.settings;
  const prevA=d.factorAName,prevB=d.factorBName,prevM=d.metricName,prevU=d.metricUnit;
  d.experimentName=$('#nameExperiment').value.trim()||d.experimentName;
  d.metricName=$('#nameMetric').value.trim()||d.metricName;
  d.metricUnit=$('#nameUnit').value.trim()||d.metricUnit;
  d.factorAName=$('#nameFactorA').value.trim()||d.factorAName;
  if(d.designType==='two')d.factorBName=$('#nameFactorB').value.trim()||d.factorBName;
  // 如果 factor / metric 发生变化，说明是用户主动"重新命名"，Chart Studio 里那些基于旧 design 推导出来的
  // xTitle / yTitle / title 应该随之更新——清掉它们让 syncChartText 重新推导。
  if(prevA!==d.factorAName||prevB!==d.factorBName||prevM!==d.metricName||prevU!==d.metricUnit){
    const prevAutoX=prevA+(prevB&&state.chart.xFactor!=='A'?prevB:'');
    const prevAutoY=prevM+(prevU?` (${prevU})`:'');
    const prevAutoTitle=prevM;
    // 只在用户没显式改过（仍等于之前 design 推导值）时才清掉，保留真正的手动定制
    if(s.xTitle===prevAutoX)s.xTitle='';
    if(s.yTitle===prevAutoY)s.yTitle='';
    if(s.title===prevAutoTitle||s.title==='Moisture content')s.title='';
  }
  analyzeData();renderStatistics();
  state.chart.mode=state.workflow.mode;invalidateChartModel();syncChartText();renderChart();
  toast('命名已应用');
}
function bindNamingControls(){
  $('#applyNaming')?.addEventListener('click',()=>{try{applyNamingFromForm()}catch(err){console.error(err);toast('应用失败：'+err.message)}});
  $('#resetNamingInfer')?.addEventListener('click',()=>{inferNamingFromParsed(state.rawData);renderNamingCard();toast('已重新从数据推断')});
  ['nameExperiment','nameMetric','nameUnit','nameFactorA','nameFactorB'].forEach(id=>{
    const el=$('#'+id);if(!el)return;
    el.addEventListener('keydown',ev=>{if(ev.key==='Enter'){ev.preventDefault();applyNamingFromForm()}});
  });
}
function renderGalleryWorkflowStatistics(){
  state.gallery.type=state.workflow.chartType;analyzeGalleryData();
  ['statsNamingCard','assumptionCard','effectCard','nonparamCard'].forEach(id=>{const el=$('#'+id);if(el)el.style.display='none'});
  ['assumptionTable','effectTable','nonparamTable','nonparamPairTable'].forEach(id=>{const t=$('#'+id);if(t)t.innerHTML=''});
  ['assumptionNoteLine','effectNoteLine','nonparamNoteLine'].forEach(id=>{const t=$('#'+id);if(t)t.textContent=''});
  const def=galleryDef(),schema=gallerySchema(),a=state.gallery.analysis;
  $('#statsDesignLine').textContent=`${state.design.experimentName} · ${def.name} · ${schema.name} · 初步分析`;
  const summary=a?.summary||[['数据行',state.gallery.rows.length],['图形',def.name],['模板',schema.name],['状态',state.gallery.rows.length?'已分析':'待导入']];
  $('#summaryCards').innerHTML=summary.slice(0,4).map(([n,v])=>`<div class="summary-card"><span>${esc(n)}</span><b>${esc(v)}</b></div>`).join('');
  let table=a?.table;
  if(a?.kind==='matrix')table=a.vars.map(v=>({Indicator:v,...Object.fromEntries(a.vars.map(w=>[w,a.corr[v][w]]))}));
  if(table?.length){const headers=Object.keys(table[0]);$('#descriptiveTable').innerHTML=`<thead><tr>${headers.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${table.map(r=>`<tr>${headers.map(h=>`<td>${typeof r[h]==='number'?formatNumber(r[h],4):esc(r[h])}</td>`).join('')}</tr>`).join('')}</tbody>`}
  else $('#descriptiveTable').innerHTML='<tbody><tr><td class="empty-row">请先导入当前图形模板数据</td></tr></tbody>';
  if(a?.kind==='univariate'&&a.anova){
    $('#anovaMethodText').innerHTML=`当前方法：<b>${esc(a.methodName||statisticalMethodLabel())}</b>。 <label class="inline-method-select">切换方法 <select id="statsMethodSelect"><option value="anovaLsd" ${state.gallery.settings.statMethod==='anovaLsd'?'selected':''}>ANOVA + Fisher LSD</option><option value="welchHolm" ${state.gallery.settings.statMethod==='welchHolm'?'selected':''}>Welch ANOVA + Holm</option><option value="kruskalHolm" ${state.gallery.settings.statMethod==='kruskalHolm'?'selected':''}>Kruskal–Wallis + Holm</option></select></label> 不同假设和校正方式会改变结果。`;
    const rows=a.pairwise||[];
    $('#anovaTable').innerHTML=`<thead><tr><th>两两比较</th><th>差值</th><th>统计量</th><th>原始 p</th><th>报告 p</th><th>标记</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r.a)} vs ${esc(r.b)}</td><td>${formatNumber(r.meanDiff,4)}</td><td>${Number.isFinite(r.t)?`t=${formatNumber(r.t,3)}`:Number.isFinite(r.U)?`U=${formatNumber(r.U,2)}`:'—'}</td><td>${formatP(r.pRaw??r.p)}</td><td>${formatP(r.p)}</td><td>${r.stars}</td></tr>`).join('')||'<tr><td colspan="6" class="empty-row">至少需要两个组</td></tr>'}</tbody>`;
  }else{
    const methodRows=galleryMethodRows(def.id);
    const corrControl=['scatter','heatmap'].includes(def.id)?` <label class="inline-method-select">相关方法 <select id="statsCorrelationMethod"><option value="pearson" ${state.gallery.settings.correlationMethod==='pearson'?'selected':''}>Pearson</option><option value="spearman" ${state.gallery.settings.correlationMethod==='spearman'?'selected':''}>Spearman</option></select></label>`:'';$('#anovaMethodText').innerHTML='当前页面完成与图形对应的初步分析；条件不足时不会自动给出显著性结论。'+corrControl;
    $('#anovaTable').innerHTML=`<thead><tr><th>建议分析</th><th>用途</th><th>当前状态</th></tr></thead><tbody>${methodRows.map(r=>`<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td><td>${esc(r[2])}</td></tr>`).join('')}</tbody>`;
  }
  const methodSelect=$('#statsMethodSelect');if(methodSelect)methodSelect.addEventListener('change',e=>{state.gallery.settings.statMethod=e.target.value;renderGalleryWorkflowStatistics()});
  const corrSelect=$('#statsCorrelationMethod');if(corrSelect)corrSelect.addEventListener('change',e=>{state.gallery.settings.correlationMethod=e.target.value;renderGalleryWorkflowStatistics()});
  const box=$('#interpretationText');box.className=a?'interpretation':'interpretation empty';box.innerHTML=a?`<p>${esc(a.text||'已完成初步分析。')}</p><p class="small-note">该结果已与“${esc(def.name)}”绑定，下一步进入论文图工作台后继续编辑。</p>`:'暂无可解释结果。';
}
function galleryMethodRows(type){
  if(['box','violin'].includes(type))return[['箱线统计定义','可选 R type 7、Tukey hinges、Excel EXC 与多种须线规则','已接入'],['参数检验','单因素 ANOVA + Fisher LSD；Welch ANOVA + Holm','已接入'],['非参数检验','Kruskal–Wallis + Mann–Whitney U（Holm）','已接入']];
  if(['hist','kde'].includes(type))return[['描述统计','n、均值、标准差、中位数、四分位数和异常值','已接入'],['组间检验','正态性与方差齐性后选择 ANOVA 或非参数检验','可在箱线图/小提琴图中使用']];
  if(type==='scatter')return[['Pearson 相关','衡量线性相关程度','已接入'],['Spearman 相关','适合单调关系、非正态或秩数据','已接入'],['线性回归','普通最小二乘斜率、截距和 R²','已接入']];
  if(type==='heatmap')return[['Pearson 相关矩阵','多指标线性相关','已接入'],['Spearman 矩阵','多指标秩相关','已接入'],['色阶与数值','自定义低值、中值、高值与对角线颜色','已接入']];
  if(type==='radar')return[['归一化','不同量纲指标统一尺度','已接入'],['综合评分','权重与综合评价','待后续增强']];
  if(['stacked','pie'].includes(type))return[['构成比例','类别总量和组分百分比','已接入'],['组成差异检验','比较不同类别构成差异','待后续增强']];
  // v1.5.0：补上多变量与仪器信号的条目，避免落到「描述统计 / 已接入」的错误兜底。
  if(type==='pca')return[['主成分分析','方差贡献率、得分图与载荷图','已接入'],['样本分组','得分图分组分离程度的文字判断','已接入'],['组间差异检验','PERMANOVA 等正式检验','未接入']];
  if(type==='hca')return[['层次聚类','Ward / Average / Complete 连接与树状图','已接入'],['聚类判定','最佳簇数与聚类稳定性','未接入']];
  if(type==='plsda')return[['PLS-DA 判别','得分图、VIP、R²Y、Q² 与分层交叉验证准确率','已接入'],['置换检验','判别模型的显著性检验','未接入']];
  if(type==='oplsda')return[['OPLS-DA 判别','预测 / 正交得分、S-plot、VIP、R²X、R²Y、Q²','已接入'],['置换检验','OPLS-DA 置换检验与置换图','已接入']];
  if(type==='plsr')return[['PLS-R 回归','交叉验证预测、得分图、VIP、R²、Q²、RMSECV','已接入'],['外部验证','独立验证集预测能力','未接入']];
  if(type==='oplsr')return[['OPLS-R 回归','预测 / 正交得分、S-plot、VIP、R²X、R²、Q²、RMSECV','已接入'],['外部验证','独立验证集预测能力','未接入']];
  if(type==='spectrum')return[['曲线区间统计','X 轴范围、曲线条数、峰位与峰高','已接入'],['曲线相似度','公共 X 网格重采样后的成对相关与 RMSE','已接入'],['峰归属','自动寻峰参数与谱峰归属','未接入']];
  if(type==='waterfall')return[['曲线区间统计','X 轴范围、层数、各层峰位与峰高','已接入（实验模式）'],['层间趋势比较','逐层首末净变化与峰位对比','已接入（实验模式）'],['显著性检验','瀑布图每个横轴位置只有 1 个测定值，需独立重复设计后检验','未接入']];
  return[['描述统计','基础数据概览','已接入']];
}

function renderDescriptiveTable(){
  const d=state.design,cols=d.designType==='two'?9:8;let html=`<thead><tr><th>${esc(d.factorAName)}</th>${d.designType==='two'?`<th>${esc(d.factorBName)}</th>`:''}<th>n（独立样本）</th><th>每样品测定次数</th><th>Mean</th><th>SD</th><th>SE</th><th>CV (%)</th><th>95% CI</th></tr></thead><tbody>`;
  if(!state.descriptive.length)html+=`<tr><td colspan="${cols}" class="empty-row">请先导入原始数据</td></tr>`;
  const displayLimit=300,displayRows=state.descriptive.slice(0,displayLimit);
  displayRows.forEach(r=>html+=`<tr><td>${esc(r.a)}</td>${d.designType==='two'?`<td>${esc(r.b)}</td>`:''}<td>${r.n}</td><td>${r.technicalLabel}</td><td>${formatNumber(r.mean,4)}</td><td>${formatNumber(r.sd,4)}</td><td>${formatNumber(r.se,4)}</td><td>${r.cv==null?'—':formatNumber(r.cv,2)}</td><td>${formatNumber(r.mean-r.ci,4)}–${formatNumber(r.mean+r.ci,4)}</td></tr>`);
  if(state.descriptive.length>displayLimit)html+=`<tr><td colspan="${cols}" class="empty-row">为保证大数据页面流畅，仅显示前 ${displayLimit} 个实验组合；绘图和计算仍使用全部 ${state.descriptive.length} 个组合。</td></tr>`;
  $('#descriptiveTable').innerHTML=html+'</tbody>';
}

function renderAnovaTable(){
  const a=state.analysis;$('#anovaMethodText').textContent=(state.design.designType==='two'?'平衡设计双因素 ANOVA，含交互作用。':'单因素 ANOVA。')+` 同一样品的技术测定按“${aggregationLabel()}”汇总，R1、R2、R3 等独立平行作为统计单元。`;
  let html='<thead><tr><th>变异来源</th><th>SS</th><th>df</th><th>MS</th><th>F</th><th>p</th></tr></thead><tbody>';
  if(!a)html+='<tr><td colspan="6" class="empty-row">暂无统计结果</td></tr>';
  else if(a.message&&!a.rows.length)html+=`<tr><td colspan="6" class="empty-row">${esc(a.message)}</td></tr>`;
  else if(a.kind==='two'&&(!a.balanced||a.noReplicates))html+=`<tr><td colspan="6" class="empty-row">${esc(a.message)}</td></tr>`;
  else a.rows.forEach(r=>html+=`<tr><td>${esc(r.source)}</td><td>${formatNumber(r.ss,5)}</td><td>${r.df}</td><td>${r.ms==null?'—':formatNumber(r.ms,5)}</td><td>${r.F==null?'—':formatNumber(r.F,3)}</td><td>${r.p==null?'—':formatP(r.p)}</td></tr>`);
  $('#anovaTable').innerHTML=html+'</tbody>';
}

/* ===== v1.9.33：初步分析的统计假设诊断、效应量与无参数检验 =====
 * 正态性：Shapiro–Wilk（Royston 1995 / AS R94，3 ≤ n ≤ 5000）
 * 方差齐性：Levene（均值）与 Brown–Forsythe（中位数）
 * 效应量：η²、偏 η²、ω²、Cohen's d
 * 非参数：Kruskal–Wallis + Mann–Whitney（Holm），双因素为 Scheirer–Ray–Hare
 */
function swPoly(x,c){let p=c[c.length-1];for(let i=c.length-2;i>=0;i--)p=p*x+c[i];return p}
// Acklam 标准正态分位数近似（Shapiro–Wilk 需要 Φ⁻¹，项目内无现成实现）
function invNorm(p){
  if(!(p>0&&p<1))return p<=0?-Infinity:Infinity;
  // 系数按 Horner 的常数项在前排列（Acklam 2003 分段有理逼近）
  const a=[2.5066282746310002,-3.066479806614716e1,1.383577518672690e2,-2.759285104469687e2,2.209460984245205e2,-3.969683028665376e1];
  const b=[1,-1.328068155288572e1,6.680131188771972e1,-1.556989798598866e2,1.615858368580409e2,-5.447609879822406e1];
  const c=[2.938163982698783,4.374664141464968,-2.549732539343734,-2.400758277161838,-3.223964580411365e-1,-7.784894002430293e-3];
  const d=[1,3.754408661907416,2.445134137142996,3.224671290700398e-1,7.784695709041462e-3];
  const pl=.02425;
  if(p<pl){const q=Math.sqrt(-2*Math.log(p));return swPoly(q,c)/swPoly(q,d)}
  if(p<=1-pl){const q=p-.5,r=q*q;return swPoly(r,a)*q/swPoly(r,b)}
  const q=Math.sqrt(-2*Math.log(1-p));return -swPoly(q,c)/swPoly(q,d)
}
function shapiroWilk(values){
  const xs=[...values].map(Number).filter(v=>Number.isFinite(v)).sort((p,q)=>p-q),n=xs.length;
  if(n<3||n>5000)return null;
  if(xs[n-1]-xs[0]<=1e-19)return null;
  const nn2=Math.floor(n/2),coef=[];
  if(n===3)coef[1]=0.70710678;
  else{
    const an25=n+.25,m=[];
    let summ2=0;
    for(let i=1;i<=nn2;i++){m[i]=invNorm((i-.375)/an25);summ2+=m[i]*m[i]}
    summ2*=2;
    const ssumm2=Math.sqrt(summ2),rsn=1/Math.sqrt(n);
    const a1=swPoly(rsn,[0,.221157,-.147981,-2.07119,4.434685,-2.706056])-m[1]/ssumm2;
    let fac,i1;
    if(n>5){
      i1=3;
      const a2=-m[2]/ssumm2+swPoly(rsn,[0,.042981,-.293762,-1.752461,5.682633,-3.582633]);
      fac=Math.sqrt((summ2-2*m[1]*m[1]-2*m[2]*m[2])/(1-2*a1*a1-2*a2*a2));
      coef[2]=a2;
    }else{
      i1=2;
      fac=Math.sqrt((summ2-2*m[1]*m[1])/(1-2*a1*a1));
    }
    coef[1]=a1;
    for(let i=i1;i<=nn2;i++)coef[i]=m[i]/(-fac);
  }
  const range=xs[n-1]-xs[0],raw=new Array(n);
  for(let i=0;i<n;i++){const j=n-1-i;raw[i]=i<j?-coef[1+i]:(i>j?coef[1+j]:0)}
  const sa=raw.reduce((s,v)=>s+v,0)/n;
  let sx=0;for(let i=0;i<n;i++)sx+=xs[i]/range;sx/=n;
  let ssa=0,ssx=0,sax=0;
  for(let i=0;i<n;i++){const ai=raw[i]-sa,xi=xs[i]/range-sx;ssa+=ai*ai;ssx+=xi*xi;sax+=ai*xi}
  if(!(ssa>0&&ssx>0))return null;
  const w1=(ssa*ssx-sax*sax)/(ssa*ssx),w=1-w1;
  let p;
  if(n===3){
    const pw=(6/Math.PI)*(Math.asin(Math.sqrt(Math.max(0,w)))-Math.asin(Math.sqrt(.75)));
    p=Math.max(0,pw);
  }
  else{
    const y=Math.log(Math.max(w1,1e-300)),xx=Math.log(n);
    if(n<=11){
      const gamma=-2.273+.459*n;
      if(y>=gamma)p=1e-99;
      else{
        const yy=-Math.log(gamma-y);
        const mm=swPoly(n,[.544,-.39978,.025054,-6.714e-4]);
        const ss=Math.exp(swPoly(n,[1.3822,-.77857,.062767,-.0020322]));
        p=1-normalCdf((yy-mm)/ss);
      }
    }else{
      const mm=swPoly(xx,[-1.5861,-.31082,-.083751,.0038915]);
      const ss=Math.exp(swPoly(xx,[-.4803,-.082676,.0030302]));
      p=1-normalCdf((y-mm)/ss);
    }
  }
  return{w,p:clamp(p,0,1)};
}
// Levene / Brown–Forsythe：对 |x − 组中心| 做单因素 ANOVA
function leveneTest(groups,useMedian){
  const usable=groups.filter(g=>g.values.length>=2);
  if(usable.length<2)return null;
  const z=usable.map(g=>{const c=useMedian?median(g.values):mean(g.values);return g.values.map(v=>Math.abs(v-c))});
  const all=z.flat(),N=all.length,k=usable.length,gm=mean(all),df1=k-1,df2=N-k;
  if(df2<=0)return null;
  const ssb=z.reduce((s,arr)=>s+arr.length*(mean(arr)-gm)**2,0);
  const ssw=z.reduce((s,arr)=>s+arr.reduce((q,v)=>q+(v-mean(arr))**2,0),0);
  if(!(ssw>0))return null;
  const F=(ssb/df1)/(ssw/df2);
  return{F,p:fSurvival(F,df1,df2),df1,df2,N,k};
}
function effectSizeRows(a){
  if(!a||!a.rows||!a.rows.length)return[];
  const total=a.rows.find(r=>r.source==='总计'),err=a.rows.find(r=>r.source==='误差');
  const sst=total?total.ss:null,sse=err&&Number.isFinite(err.ss)?err.ss:null;
  if(!Number.isFinite(sst)||sst<=0)return[];
  return a.rows.filter(r=>r.F!=null&&Number.isFinite(r.ss)&&Number.isFinite(r.df)).map(r=>{
    const eta=r.ss/sst,pEta=sse!=null&&r.ss+sse>0?r.ss/(r.ss+sse):eta;
    const omega=Number.isFinite(a.mse)?Math.max(0,(r.ss-r.df*a.mse)/(sst+a.mse)):null;
    return{source:r.source,eta,pEta,omega,df:r.df};
  });
}
function effectMagnitude(v){
  if(!Number.isFinite(v))return'—';
  return v<.01?'可忽略':v<.06?'小':v<.14?'中':'大';
}
function cohensMagnitude(d){
  const a=Math.abs(d);
  return a<.2?'可忽略':a<.5?'小':a<.8?'中':'大';
}
function maxCohensD(desc,design){
  const rows=(desc||[]).filter(r=>Number.isFinite(r.mean)&&Number.isFinite(r.sd)&&r.n>1),labelOf=r=>design&&design.designType==='two'?`${r.a} · ${r.b}`:String(r.a);
  let best=null;
  for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++){
    const p=rows[i],q=rows[j],den=p.n+q.n-2;
    if(den<=0)continue;
    const sp=Math.sqrt(((p.n-1)*p.sd*p.sd+(q.n-1)*q.sd*q.sd)/den);
    if(!(sp>0))continue;
    const d=Math.abs(p.mean-q.mean)/sp;
    if(!best||d>best.d)best={d,aLabel:labelOf(p),bLabel:labelOf(q)};
  }
  return best;
}
// 双因素设计的非参数替代：Scheirer–Ray–Hare（对秩做双因素 ANOVA 再换算为 H）
function scheirerRayHare(rows){
  const valid=(rows||[]).filter(r=>Number.isFinite(Number(r.value)));
  if(valid.length<4)return null;
  const {ranks}=averageRanks(valid.map(r=>Number(r.value)));
  const mapped=valid.map((r,i)=>({a:r.a,b:r.b,value:ranks[i]}));
  const base=twoWayAnova(mapped);
  if(!base||base.continuous||!base.balanced||base.noReplicates||!base.rows.length)return null;
  const N=valid.length,S2=ranks.reduce((s,r)=>s+(r-(N+1)/2)**2,0)/(N-1);
  if(!(S2>0))return null;
  const out=base.rows.filter(r=>r.F!=null&&Number.isFinite(r.ss)).map(r=>({source:r.source,H:r.ss/S2,df:r.df,p:chiSquareSurvival(r.ss/S2,r.df)}));
  return out.length?{rows:out,N}:null;
}
function assumptionGroups(desc,d){
  if(!desc||!desc.length)return[];
  if(d.designType==='two'){
    return desc.filter(r=>r.values&&r.values.length).map(r=>({label:`${r.a} · ${r.b}`,values:r.values,n:r.values.length,mean:r.mean}));
  }
  const map=new Map();
  desc.forEach(r=>{const k=String(r.a);if(!map.has(k))map.set(k,[]);map.get(k).push(...(r.values||[]))});
  return [...map.entries()].map(([label,values])=>({label,values,n:values.length,mean:values.length?mean(values):NaN})).sort((x,y)=>levelIndex(x.label,d.factorALevels)-levelIndex(y.label,d.factorALevels));
}
function renderAssumptionAndInference(){
  ['statsNamingCard','assumptionCard','effectCard','nonparamCard'].forEach(id=>{const el=$('#'+id);if(el)el.style.display=''});
  const a=state.analysis,d=state.design,desc=state.descriptive||[];
  const groups=assumptionGroups(desc,d);
  $('#assumptionMethodText').textContent=d.designType==='two'?'按因素组合检验正态性与方差齐性，样本量足够的组合才输出结果。':'按因素水平检验正态性（Shapiro–Wilk）与方差齐性（Levene / Brown–Forsythe）。';
  let html='<thead><tr><th>检验</th><th>对象</th><th>样本量</th><th>统计量</th><th>p</th><th>结论</th></tr></thead><tbody>';
  const normRows=[],shown=groups.slice(0,15);
  shown.forEach(g=>{
    if(g.n<3){
      normRows.push({label:g.label,n:g.n,sw:null});
      html+=`<tr><td>Shapiro–Wilk</td><td>${esc(g.label)}</td><td>${g.n}</td><td>—</td><td>—</td><td>样本量不足（n&lt;3）</td></tr>`;
      return;
    }
    const sw=shapiroWilk(g.values);
    normRows.push({label:g.label,n:g.n,sw});
    html+=`<tr><td>Shapiro–Wilk</td><td>${esc(g.label)}</td><td>${g.n}</td><td>${sw?`W = ${formatNumber(sw.w,4)}`:'—'}</td><td>${sw?formatP(sw.p):'—'}</td><td>${sw?(sw.p<.05?'偏离正态':'未见偏离正态'):'组内取值全相同，无法检验'}</td></tr>`;
  });
  if(groups.length>shown.length)html+=`<tr><td colspan="6" class="empty-row">共 ${groups.length} 组，仅显示前 ${shown.length} 组；检验与效应量计算仍使用全部数据。</td></tr>`;
  const levMean=groups.length>=2?leveneTest(groups,false):null;
  const levMed=groups.length>=2?leveneTest(groups,true):null;
  const totalN=groups.reduce((s,g)=>s+g.n,0);
  if(levMean)html+=`<tr><td>Levene（基于均值）</td><td>${groups.length} 个组</td><td>${levMean.N}</td><td>F(${levMean.df1}, ${levMean.df2}) = ${formatNumber(levMean.F,3)}</td><td>${formatP(levMean.p)}</td><td>${levMean.p<.05?'方差不齐':'方差齐'}</td></tr>`;
  if(levMed)html+=`<tr><td>Brown–Forsythe（基于中位数）</td><td>${groups.length} 个组</td><td>${levMed.N}</td><td>F(${levMed.df1}, ${levMed.df2}) = ${formatNumber(levMed.F,3)}</td><td>${formatP(levMed.p)}</td><td>${levMed.p<.05?'方差不齐':'方差齐'}</td></tr>`;
  let welch=null;
  if(d.designType!=='two'&&levMed&&levMed.p<.05&&groups.length>=2){
    welch=welchAnova(groups.map(g=>({label:g.label,values:g.values,n:g.n,mean:g.mean})));
    if(welch)html+=`<tr><td>Welch ANOVA（参考）</td><td>${groups.length} 个组</td><td>${totalN}</td><td>F(${welch.df1}, ${formatNumber(welch.df2,1)}) = ${formatNumber(welch.statistic,3)}</td><td>${formatP(welch.pMain)}</td><td>方差不齐时的替代检验</td></tr>`;
  }
  if(!groups.length)html+='<tr><td colspan="6" class="empty-row">请先导入原始数据</td></tr>';
  $('#assumptionTable').innerHTML=html+'</tbody>';

  const eff=effectSizeRows(a);
  let ehtml='<thead><tr><th>效应</th><th>η²</th><th>偏 η²</th><th>ω²</th><th>判读（η²）</th></tr></thead><tbody>';
  if(!eff.length)ehtml+=`<tr><td colspan="5" class="empty-row">${a?(a.message||'当前模型没有可估计的效应量（需要组间重复与误差项）'):'暂无统计结果'}</td></tr>`;
  else eff.forEach(r=>ehtml+=`<tr><td>${esc(r.source)}</td><td>${formatNumber(r.eta,3)}</td><td>${formatNumber(r.pEta,3)}</td><td>${r.omega==null?'—':formatNumber(r.omega,3)}</td><td>${effectMagnitude(r.eta)}</td></tr>`);
  $('#effectTable').innerHTML=ehtml+'</tbody>';
  const cd=maxCohensD(desc,d);
  $('#effectNoteLine').textContent=(cd?`最大组间差异：${cd.aLabel} vs ${cd.bLabel}，Cohen's d = ${formatNumber(cd.d,2)}（${cohensMagnitude(cd.d)}）。`:'当前没有两个以上可比较的组，无法计算 Cohen\'s d。')+'判读阈值：η² 0.01 / 0.06 / 0.14 与 |d| 0.2 / 0.5 / 0.8 分别对应小 / 中 / 大效应。';

  let nhtml='<thead><tr><th>检验</th><th>统计量</th><th>df</th><th>p</th><th>结论</th></tr></thead><tbody>',phtml='<thead><tr><th>两两比较</th><th>U</th><th>z</th><th>原始 p</th><th>Holm p</th><th>标记</th></tr></thead><tbody>';
  let pairs=[],npText='';
  if(d.designType==='two'){
    const srh=scheirerRayHare(state.analysisRows);
    if(srh)srh.rows.forEach(r=>nhtml+=`<tr><td>Scheirer–Ray–Hare · ${esc(r.source)}</td><td>H = ${formatNumber(r.H,3)}</td><td>${r.df}</td><td>${formatP(r.p)}</td><td>${r.p<.05?'差异显著':'未检出差异'}</td></tr>`);
    else nhtml+='<tr><td colspan="5" class="empty-row">当前双因素数据不满足 Scheirer–Ray–Hare 的平衡设计要求</td></tr>';
    phtml+='<tr><td colspan="6" class="empty-row">双因素设计请参考上方秩检验；两两比较需先明确比较层级。</td></tr>';
    npText='秩检验基于全部观测值的秩，双因素设计使用 Scheirer–Ray–Hare；不要求正态分布。';
  }else{
    const kw=groups.length>=2?kruskalWallis(groups):null;
    if(kw){
      nhtml+=`<tr><td>Kruskal–Wallis</td><td>H = ${formatNumber(kw.statistic,3)}</td><td>${kw.df1}</td><td>${formatP(kw.pMain)}</td><td>${kw.pMain<.05?'差异显著':'未检出差异'}</td></tr>`;
      pairs=mannWhitneyPairwise(groups);
      phtml+=pairs.slice(0,20).map(r=>`<tr><td>${esc(r.a)} vs ${esc(r.b)}</td><td>${formatNumber(r.U,1)}</td><td>${formatNumber(r.z,3)}</td><td>${formatP(r.pRaw)}</td><td>${formatP(r.p)}</td><td>${r.stars}</td></tr>`).join('');
      if(pairs.length>20)phtml+=`<tr><td colspan="6" class="empty-row">共 ${pairs.length} 组两两比较，仅显示前 20 组。</td></tr>`;
      npText=`秩和检验不要求正态分布，适合等级数据或明显偏离正态的连续数据；两两比较使用 Mann–Whitney U 与 Holm 校正控制多重比较错误率。`;
    }else{
      nhtml+='<tr><td colspan="5" class="empty-row">至少需要 2 个组、每组至少有观测值</td></tr>';
      phtml+='<tr><td colspan="6" class="empty-row">组数不足，无法进行两两比较</td></tr>';
      npText='当前组数不足，无法计算秩和检验。';
    }
  }
  $('#nonparamTable').innerHTML=nhtml+'</tbody>';
  $('#nonparamPairTable').innerHTML=phtml+'</tbody>';
  $('#nonparamNoteLine').textContent=npText;

  const tested=normRows.filter(r=>r.sw),bad=tested.filter(r=>r.sw.p<.05),paragraphs=[];
  if(tested.length){
    if(bad.length)paragraphs.push(`正态性检验（Shapiro–Wilk）显示 ${bad.length}/${tested.length} 个组偏离正态（p < 0.05，${bad.slice(0,3).map(r=>r.label).join('、')}${bad.length>3?' 等':''}），F 检验的 p 值可能偏乐观，建议同时参考 Kruskal–Wallis 非参数结果。`);
    else paragraphs.push(`各组 Shapiro–Wilk 检验均未见明显偏离正态（p > 0.05）。`);
  }
  const lev=levMed||levMean;
  if(lev){
    paragraphs.push(`Levene 方差齐性检验（Brown–Forsythe，基于中位数）${lev.p<.05?'提示各组方差不齐':'未见方差不齐'}（F = ${formatNumber(lev.F,3)}，p = ${formatP(lev.p)}）。${lev.p<.05?'建议以 Welch ANOVA 或 Games–Howell 事后比较的结果作为主结论。':'可直接采用 ANOVA 的 F 检验结果。'}`);
  }
  if(eff.length){
    const top=eff.slice().sort((x,y)=>y.eta-x.eta)[0];
    paragraphs.push(`效应量方面，${top.source} 的 η² = ${formatNumber(top.eta,3)}（${effectMagnitude(top.eta)}效应）${cd?`；最大组间差异 ${cd.aLabel} vs ${cd.bLabel} 的 Cohen's d = ${formatNumber(cd.d,2)}（${cohensMagnitude(cd.d)}效应）`:''}。`);
  }
  if(d.designType!=='two'&&groups.length>=2){
    const kw=kruskalWallis(groups);
    if(kw)paragraphs.push(`非参数 Kruskal–Wallis 检验${kw.pMain<.05?'显示组间差异显著':'未检出组间差异'}（H = ${formatNumber(kw.statistic,3)}，df = ${kw.df1}，${formatPText(kw.pMain)}）。`);
  }
  $('#assumptionNoteLine').textContent=lev?(lev.p<.05?'方差不齐：优先参考 Welch ANOVA 或非参数检验。':'参数检验前提基本满足，可直接采用 ANOVA 结果。'):'样本量不足，暂不能检验方差齐性。';
  state.assumptionSummary={paragraphs,normRows,levMean,levMed,eff,cd,welch};
}

function interpretationParagraphs(){
  const a=state.analysis,d=state.design;if(!a)return null;
  // v1.8.4：3D 瀑布图在「每个横轴位置只有 1 个测定值」（无重复误差项，
  // 或连续 X 水平过多）时，不能套用双因素 ANOVA 与「首末均值差」模板，
  // 改为逐层峰位/净变化的描述性摘要；若是有独立重复的合法双因素设计则仍走 ANOVA 解读。
  if((state.workflow.chartType==='waterfall'||state.chart.type==='waterfall')&&a.kind==='two'&&(a.noReplicates||a.continuous)){
    const wf=waterfallSignalParagraphs();
    if(wf)return wf;
  }
  const paragraphs=[];
  if(a.kind==='one'){
    const sorted=state.descriptive.slice().sort((x,y)=>levelIndex(x.a,d.factorALevels)-levelIndex(y.a,d.factorALevels)),first=sorted[0],last=sorted[sorted.length-1],change=last.mean-first.mean;
    if(Number.isFinite(a.pMain))paragraphs.push(`${d.metricName} 在 ${d.factorAName} 的各水平间${a.pMain<.05?'存在统计学差异':'未检出统计学差异'}（${formatPText(a.pMain)}）。`);
    else paragraphs.push(a.message||'当前数据无法计算组间检验 p 值（通常因为各组没有重复观测），仅提供描述统计。');
    if(first&&last)paragraphs.push(`从 ${first.a} 到 ${last.a}，均值由 ${formatNumber(first.mean,3)} 变化到 ${formatNumber(last.mean,3)}，总体${change>0?'上升':change<0?'下降':'基本不变'} ${formatNumber(Math.abs(change),3)}${d.metricUnit?` ${d.metricUnit}`:''}。`);
  }else if(!a.balanced)paragraphs.push(a.message);
  else{
    // v1.8.4：p 值为 null（如无重复观测）时不再输出「不显著（p = NaN）」式的误导结论。
    if(!Number.isFinite(a.pA)||!Number.isFinite(a.pB)||!Number.isFinite(a.pAB)){
      paragraphs.push(a.message||'当前数据无法计算双因素 ANOVA 的 F 与 p 值（通常因为每个因素组合只有 1 个观测、没有重复），因此不输出显著性结论，描述统计仍可参考。');
    }else{
      paragraphs.push(`${d.factorAName} 主效应${a.pA<.05?'显著':'不显著'}（${formatPText(a.pA)}），${d.factorBName} 主效应${a.pB<.05?'显著':'不显著'}（${formatPText(a.pB)}）。`);
      paragraphs.push(`两因素交互作用${a.pAB<.05?'显著':'不显著'}（${formatPText(a.pAB)}）${a.pAB<.05?'，说明一个因素的影响会随另一个因素水平而变化，因此应优先比较各组合的简单效应。':'，在当前数据下两因素的变化模式较为一致。'}`);
      d.factorBLevels.forEach(b=>{const series=state.descriptive.filter(r=>r.b===b).sort((x,y)=>levelIndex(x.a,d.factorALevels)-levelIndex(y.a,d.factorALevels));if(series.length>1){const c=series.at(-1).mean-series[0].mean;paragraphs.push(`${b} 条件下，${d.metricName} 从 ${series[0].a} 到 ${series.at(-1).a} 总体${c>0?'增加':c<0?'降低':'保持稳定'} ${formatNumber(Math.abs(c),3)}${d.metricUnit?` ${d.metricUnit}`:''}。`)}});
    }
  }
  const asum=state.assumptionSummary;
  if(asum&&Array.isArray(asum.paragraphs))paragraphs.push(...asum.paragraphs);
  return paragraphs;
}
/* v1.8.4：瀑布图信号摘要——基于描述统计的「横轴位置 × 层」组合均值（每个位置 1 个值），
   逐层给出点数、最高峰位置/强度、首末净变化，明确不做显著性检验。 */
function waterfallSignalParagraphs(){
  const d=state.design,rows=state.descriptive||[];
  if(!rows.length)return null;
  const byB=new Map();
  rows.forEach(r=>{const b=String(r.b??'');const x=parseFloat(r.a),y=Number(r.mean);if(!Number.isFinite(x)||!Number.isFinite(y))return;if(!byB.has(b))byB.set(b,[]);byB.get(b).push({x,y})});
  const layers=[...byB.entries()].map(([b,pts])=>[b,pts.sort((p,q)=>p.x-q.x)]).filter(([,pts])=>pts.length>0);
  if(!layers.length)return null;
  const xAll=layers.flatMap(([,pts])=>pts.map(p=>p.x));
  const xMin=Math.min(...xAll),xMax=Math.max(...xAll);
  const unit=d.metricUnit?` ${d.metricUnit}`:'';
  const ps=[`共 ${layers.length} 条曲线（${layers.map(([b])=>b).join('、')}），横轴 ${d.factorAName||'X'} 范围 ${formatNumber(xMin,3)}–${formatNumber(xMax,3)}。每条曲线在每个横轴位置只有 1 个测定值、没有独立平行重复，因此这里只做峰位与净变化的描述性摘要，不做显著性检验。`];
  layers.forEach(([b,pts])=>{
    let top=pts[0];pts.forEach(p=>{if(p.y>top.y)top=p});
    const first=pts[0],last=pts[pts.length-1],delta=last.y-first.y;
    ps.push(`${b}：${pts.length} 个点，最高峰位于 ${formatNumber(top.x,3)}（${formatNumber(top.y,3)}${unit}）；从 ${formatNumber(first.x,3)} 到 ${formatNumber(last.x,3)} 数值由 ${formatNumber(first.y,3)} 变为 ${formatNumber(last.y,3)}，首末净${delta>0?'上升':delta<0?'下降':'持平'} ${formatNumber(Math.abs(delta),3)}${unit}；中间峰谷以曲线为准，首末差值不代表全程变化幅度。`);
  });
  return ps;
}
function renderInterpretation(){
  const box=$('#interpretationText'),paragraphs=interpretationParagraphs();
  if(!paragraphs){box.className='interpretation empty';box.textContent='暂无可解释结果。';return}
  box.className='interpretation';box.innerHTML=paragraphs.map(p=>`<p>${esc(p)}</p>`).join('')+'<p class="small-note">以上文字为自动辅助解读。统计 n 指独立平行样本数；同一样品的重复测定仅用于获得该样品均值，不替代独立样本。</p>';
}

function bindChartUi(){
  $$('[data-chart-type]').forEach(btn=>btn.addEventListener('click',()=>{state.chart.type=btn.dataset.chartType;state.workflow.chartType=state.chart.type;state.workflow.mode='experiment';state.chart.mode='experiment';syncWorkflowControls();if(state.chart.type==='curve'&&['error','letters'].includes(state.chart.selected))state.chart.selected='series';autoScaleChart();renderChartStudio()}));
  $('#toggleBreak').addEventListener('click',()=>{state.chart.breakAxis=!state.chart.breakAxis;if(state.chart.breakAxis)autoBreakScale();renderChartStudio()});
  $('#autoScale').addEventListener('click',()=>{autoScaleChart();if(state.chart.breakAxis)autoBreakScale();renderChartStudio();toast('坐标范围已自动优化')});
  $('#journalTemplate').addEventListener('change',e=>{if(state.chart.mode==='gallery'){const t=templates[e.target.value]||templates.foodchem;state.gallery.settings.fontEnglish=t.fontEnglish;state.gallery.settings.fontChinese=t.fontChinese;state.gallery.settings.axisWidth=t.axis;state.gallery.settings.frameWidth=Math.max(1,t.axis-.1);state.gallery.palette=[...t.colors];
    // v1.9.119：换期刊模板只换颜色，保留用户调好的线宽等系列样式（原来会整包清空）。
    const n=galleryStudioSeriesNames().length;for(let i=0;i<n;i++){const st=getGallerySeriesStyle(i);st.color=state.gallery.palette[i%state.gallery.palette.length]}}else applyTemplate(e.target.value);renderChartStudio()});
  $('#xFactorSelect').addEventListener('change',e=>{state.chart.xFactor=e.target.value;prepareChartData();autoScaleChart();renderChartStudio()});
  $('#refreshChart').addEventListener('click',()=>{analyzeData();prepareChartData();autoScaleChart();renderChartStudio();toast('图表已按当前统计结果更新')});
  const fmtSel=$('#exportFormat');if(fmtSel){fmtSel.value=state.chart.settings.exportFormat||'png';fmtSel.addEventListener('change',()=>{state.chart.settings.exportFormat=fmtSel.value})}
  $('#exportNow')?.addEventListener('click',exportCurrentChart);
  $('#addChartText')?.addEventListener('click',()=>addChartAnnotation('text'));
  $('#addChartArrow')?.addEventListener('click',()=>addChartAnnotation('arrow'));
  $('#addPeakLabel')?.addEventListener('click',()=>addChartAnnotation('peak'));
  $('#addGuideLine')?.addEventListener('click',()=>addChartAnnotation('guide'));
  ['togglePropertiesPanel','propertiesPanelDockToggle'].forEach(id=>$('#'+id)?.addEventListener('click',()=>setPropertiesPanelCollapsed(!$('#view-chart').classList.contains('properties-collapsed'))));
  const quickMap={quickEnglishFont:'fontEnglish',quickChineseFont:'fontChinese',quickFontWeight:'globalFontWeight',quickCanvasPreset:'panelPreset',quickDpi:'pngDpi'};
  Object.entries(quickMap).forEach(([id,key])=>{const el=$('#'+id);if(el)el.addEventListener('change',()=>{
    let v=el.value;
    if(state.chart.mode==='gallery'){
      const gs=state.gallery.settings;
      if(key==='fontEnglish')gs.fontEnglish=v;
      else if(key==='fontChinese')gs.fontChinese=v;
      else if(key==='globalFontWeight')gs.globalFontWeight=Number(v);
      else if(key==='pngDpi')gs.dpi=Number(v);
      else if(key==='panelPreset'){gs.panelPreset=v;applyGalleryCanvasPreset(v)}
    }else{
      if(['globalFontWeight','pngDpi'].includes(key))v=Number(v);state.chart.settings[key]=v;if(key==='panelPreset')applyCanvasPreset(v)
    }
    renderChartStudio();
  })});
  [['quickCanvasWidth','canvasWidth'],['quickCanvasHeight','canvasHeight']].forEach(([id,key])=>{const el=$('#'+id);if(el)el.addEventListener('change',()=>{if(state.chart.mode==='gallery'){state.gallery.settings[key==='canvasWidth'?'width':'height']=Number(el.value)}else{const s=state.chart.settings;setCanvasSize(key==='canvasWidth'?Number(el.value):s.canvasWidth,key==='canvasHeight'?Number(el.value):s.canvasHeight);s.panelPreset='custom'}renderChartStudio()})});
  {const el=$('#quickExportPad');if(el)el.addEventListener('change',()=>{const v=el.value===''?8:Math.max(0,Number(el.value));state.chart.settings.exportPadding=Number.isFinite(v)?v:8;renderChartStudio()});}
  [['quickTitleVisible','titleVisible'],['quickXTitleVisible','xTitleVisible'],['quickYTitleVisible','yTitleVisible']].forEach(([id,key])=>{const el=$('#'+id);if(el)el.addEventListener('change',()=>{const s=state.chart.mode==='gallery'?state.gallery.settings:state.chart.settings;s[key]=el.checked;renderChartStudio()})});
  const radarQuickMap={radarQuickTheme:'radarTheme',radarQuickGradientMode:'radarGradientMode',radarQuickTickSize:'radarTickLabelSize',radarQuickDecimals:'radarTickDecimals',radarQuickTickPosition:'radarTickLabelPosition',radarQuickLabelOffset:'radarLabelOffset'};
  Object.entries(radarQuickMap).forEach(([id,key])=>{const el=$('#'+id);if(el)el.addEventListener('change',()=>{if(state.chart.mode!=='gallery'||state.gallery.type!=='radar')return;let v=el.value;if(['radarTickLabelSize','radarLabelOffset'].includes(key))v=Number(v);else if(key==='radarTickDecimals')v=(v==='auto'?'auto':Number(v));state.gallery.settings[key]=v;if(key==='radarTheme')applyRadarTheme(v);state.gallery.selected=(key==='radarTheme'||key==='radarGradientMode')?'radar-bg':key==='radarLabelOffset'?'radar-labels':'radar-ticks';renderGalleryStudioCanvas();renderGalleryStudioProperties();syncGalleryQuickControls();})});
  $('#radarQuickBgOpacity')?.addEventListener('change',e=>{if(state.chart.mode!=='gallery'||state.gallery.type!=='radar')return;const pct=Number(e.target.value);state.gallery.settings.radarBgOpacity=clamp(Number.isFinite(pct)?pct/100:1,.1,1);state.gallery.selected='radar-bg';renderGalleryStudioCanvas();renderGalleryStudioProperties();syncGalleryQuickControls()});
  $('#radarQuickHighlight')?.addEventListener('change',e=>{if(state.chart.mode!=='gallery'||state.gallery.type!=='radar')return;state.gallery.settings.radarSmartHighlight=e.target.checked;state.gallery.selected='radar-bg';renderGalleryStudioCanvas();renderGalleryStudioProperties();syncGalleryQuickControls()});

}

function setPropertiesPanelCollapsed(collapsed){
  const view=$('#view-chart');if(!view)return;
  view.classList.toggle('properties-collapsed',collapsed);
  const inner=$('#togglePropertiesPanel'),dock=$('#propertiesPanelDockToggle');
  if(inner)inner.textContent=collapsed?'展开':'收起';
  if(dock){dock.textContent=collapsed?'属性栏：关（点击打开）':'属性栏：开';dock.classList.toggle('properties-panel-toggle-active',!collapsed)}
}


function currentAnnotationState(){return state.chart.mode==='gallery'?state.gallery:state.chart}
function currentAnnotationCanvas(){return state.chart.mode==='gallery'?{W:Number(state.gallery.settings.width)||980,H:Number(state.gallery.settings.height)||660}:chartDimensions()}
function annotationById(id){return currentAnnotationState().annotations.find(a=>a.id===id)}
function makeAnnotationId(){return`ann_${Date.now()}_${Math.random().toString(36).slice(2,7)}`}
function addChartAnnotation(type){
  const store=currentAnnotationState(),{W,H}=currentAnnotationCanvas();let ann={id:makeAnnotationId(),type,color:'#20262b',width:1.2,dash:'',fontSize:13,fontWeight:400,fontFamily:'inherit'};
  if(type==='text')Object.assign(ann,{text:'说明文字',x:W*.56,y:H*.18,anchor:'middle',background:'#ffffff',backgroundOpacity:.9,padding:7,borderColor:'#b8c5c0',borderWidth:1,cornerRadius:4});
  else if(type==='arrow')Object.assign(ann,{x1:W*.36,y1:H*.28,x2:W*.52,y2:H*.42,text:'',arrowEnd:true});
  else if(type==='guide')Object.assign(ann,{orientation:'vertical',x:W*.55,y:H*.45,x1:W*.55,y1:H*.16,x2:W*.55,y2:H*.78,dash:'6 5',text:'',arrowEnd:false});
  else if(type==='peak'){
    if(state.chart.mode==='experiment'&&!isLineLike()){toast('峰值标注适用于折线图或平滑曲线图');return}
    if(state.chart.mode==='gallery'&&!['scatter','kde'].includes(state.gallery.type)){toast('当前图形暂不支持自动峰值识别，可使用文字和箭头手动标注');return}
    const peak=findCurrentPeak();if(!peak){toast('没有可标注的数据点');return}
    Object.assign(ann,{type:'peak',series:peak.series,dataX:peak.x,dataY:peak.y,label:peak.label,dx:24,dy:-34,showX:true,showY:false,decimals:0,guide:'none',arrowEnd:true});
  }
  store.annotations.push(ann);store.selectedAnnotation=ann.id;store.selected=`annotation:${ann.id}`;
  renderChartStudio();toast(type==='arrow'?'已添加箭头：拖动“起”“终”两个圆点改变方向和长度':type==='peak'?'已添加峰值标注':'已添加标注对象');
}
function findCurrentPeak(){
  if(state.chart.mode==='experiment'){
    const groups=chartGroups(),series=clamp(Number(state.chart.selectedSeries)||0,0,Math.max(0,groups.length-1)),group=groups[series],rows=state.chartData.filter(d=>d.group===group&&Number.isFinite(d.mean));if(!rows.length)return null;
    const p=rows.reduce((a,b)=>b.mean>a.mean?b:a);return{series,x:p.x,y:p.mean,label:formatPeakLabel(p.x,p.mean)};
  }
  const rows=state.gallery.rows,type=state.gallery.type;
  if(type==='kde'){const values=rows.map(r=>r.Value).filter(Number.isFinite);if(!values.length)return null;const min=Math.min(...values),max=Math.max(...values),curve=kdeFor(values,min,max,160,state.gallery.settings.bandwidth),p=curve.reduce((a,b)=>b[1]>a[1]?b:a);return{series:0,x:p[0],y:p[1],label:formatPeakLabel(p[0],p[1])}}
  const usable=rows.filter(r=>Number.isFinite(r.X)&&Number.isFinite(r.Y));if(!usable.length)return null;const p=usable.reduce((a,b)=>b.Y>a.Y?b:a);return{series:Math.max(0,[...new Set(rows.map(r=>r.Group))].indexOf(p.Group)),x:p.X,y:p.Y,label:formatPeakLabel(p.X,p.Y)};
}
function formatPeakLabel(x,y){return Number.isFinite(Number(x))?formatNumber(Number(x),2):String(x)}
function removeSelectedAnnotation(){const store=currentAnnotationState(),id=store.selectedAnnotation;if(!id)return;store.annotations=store.annotations.filter(a=>a.id!==id);store.selectedAnnotation=null;store.selected='title';renderChartStudio();toast('标注已删除')}
function annotationFontStack(ann){if(ann.fontFamily&&ann.fontFamily!=='inherit')return ann.fontFamily;return state.chart.mode==='gallery'?galleryFontStack():fontStack()}
function arrowEndpointHandleMarkup({id,x,y,endpoint,compose=false}){
  const isStart=endpoint==='start',label=isStart?'起':'终',fill=isStart?'#ffffff':'#f28e2b',stroke=isStart?'#0d6b55':'#b65700';
  const handleAttr=compose?`data-compose-arrow-handle="${endpoint}" data-compose-annotation-id="${id}"`:`data-annotation-handle="${endpoint}" data-annotation-id="${id}"`;
  return `<g class="annotation-endpoint-control ${endpoint}" ${handleAttr} transform="translate(${x} ${y})" style="pointer-events:all;cursor:grab;touch-action:none"><title>${isStart?'拖动箭头起点':'拖动箭头终点'}</title><circle class="annotation-handle-halo" r="12" fill="#ffffff" fill-opacity=".92" stroke="#ffffff" stroke-width="4" vector-effect="non-scaling-stroke"/><circle class="annotation-edit-handle ${endpoint}" r="7.5" fill="${fill}" stroke="${stroke}" stroke-width="2.2" vector-effect="non-scaling-stroke"/><text class="annotation-handle-label" x="0" y="3.2" text-anchor="middle" font-family="Arial,sans-serif" font-size="8" font-weight="700" fill="${isStart?'#0d6b55':'#ffffff'}" pointer-events="none">${label}</text></g>`;
}
function genericAnnotationSvg(ann,interactive=true){
  const cls=interactive?'chart-object draggable':'',objAttr=state.chart.mode==='gallery'?`data-gobject="annotation:${ann.id}" data-gannotation-id="${ann.id}" data-gdrag="annotation"`:`data-object="annotation" data-annotation-id="${ann.id}" data-drag="annotation"`;
  if(ann.type==='text'){
    const approx=Math.max(24,String(ann.text||'').length*ann.fontSize*.62+(ann.padding||0)*2),h=ann.fontSize*1.35+(ann.padding||0)*2;
    return `<g ${objAttr} class="${cls}" transform="translate(${ann.x} ${ann.y})"><rect x="${-approx/2}" y="${-h+ann.fontSize*.35}" width="${approx}" height="${h}" rx="${ann.cornerRadius??4}" fill="${ann.background||'#fff'}" fill-opacity="${ann.backgroundOpacity??0}" stroke="${ann.borderColor||'none'}" stroke-width="${ann.borderWidth||0}"/><text text-anchor="${ann.anchor||'middle'}" font-family="${escAttr(annotationFontStack(ann))}" font-size="${ann.fontSize}" font-weight="${ann.fontWeight}" fill="${ann.color}">${esc(ann.text||'')}</text></g>`;
  }
  if(ann.type==='arrow'||ann.type==='guide'){
    const ang=Math.atan2(ann.y2-ann.y1,ann.x2-ann.x1),ah=9*(ann.width||2);
    const px=ann.x2-ah*Math.cos(ang-Math.PI/6),py=ann.y2-ah*Math.sin(ang-Math.PI/6),qx=ann.x2-ah*Math.cos(ang+Math.PI/6),qy=ann.y2-ah*Math.sin(ang+Math.PI/6);
    const head=ann.arrowEnd!==false?`<polygon points="${ann.x2},${ann.y2} ${px},${py} ${qx},${qy}" fill="${ann.color}"/>`:'';
    const mx=(ann.x1+ann.x2)/2,my=(ann.y1+ann.y2)/2;
    const txt=ann.text?`<text data-ann-label x="${mx}" y="${my-8}" text-anchor="middle" font-family="${escAttr(annotationFontStack(ann))}" font-size="${ann.fontSize}" font-weight="${ann.fontWeight}" fill="${ann.color}">${esc(ann.text)}</text>`:'';
    const handles=interactive?`${arrowEndpointHandleMarkup({id:ann.id,x:ann.x1,y:ann.y1,endpoint:'start'})}${arrowEndpointHandleMarkup({id:ann.id,x:ann.x2,y:ann.y2,endpoint:'end'})}`:'';
    return `<g ${objAttr} class="${cls}"><line class="annotation-hit-line" data-ann-hit="1" x1="${ann.x1}" y1="${ann.y1}" x2="${ann.x2}" y2="${ann.y2}"/><line data-ann-line="1" x1="${ann.x1}" y1="${ann.y1}" x2="${ann.x2}" y2="${ann.y2}" stroke="${ann.color}" stroke-width="${ann.width}" ${ann.dash?`stroke-dasharray="${ann.dash}"`:''}/>${head}${txt}${handles}</g>`;
  }
  return'';
}
function renderGenericAnnotations(store,interactive=true){return(store.annotations||[]).filter(a=>a.type!=='peak').map(a=>genericAnnotationSvg(a,interactive)).join('')}
function experimentPeakSvg(ann,M,plotW,plotH,xvals,b){
  const idx=xvals.findIndex(v=>String(v)===String(ann.dataX));if(idx<0)return'';const xx=experimentXPosition(ann.dataX,idx,xvals,M,plotW),yy=M.t+(b.max-ann.dataY)/(b.max-b.min||1)*plotH,tx=xx+(ann.dx||24),ty=yy+(ann.dy||-34),label=peakAnnotationLabel(ann),guide=ann.guide==='vertical'?`<line x1="${xx}" y1="${yy}" x2="${xx}" y2="${M.t+plotH}" stroke="${ann.color}" stroke-width="${ann.width}" stroke-dasharray="${ann.dash||'6 5'}"/>`:ann.guide==='horizontal'?`<line x1="${M.l}" y1="${yy}" x2="${xx}" y2="${yy}" stroke="${ann.color}" stroke-width="${ann.width}" stroke-dasharray="${ann.dash||'6 5'}"/>`:'';
  const pang=Math.atan2(yy-(ty+4),xx-tx),pah=9*(ann.width||2);const pax=xx-pah*Math.cos(pang-Math.PI/6),pay=yy-pah*Math.sin(pang-Math.PI/6),pqx=xx-pah*Math.cos(pang+Math.PI/6),pqy=yy-pah*Math.sin(pang+Math.PI/6);
  return `<g data-object="annotation" data-annotation-id="${ann.id}" data-drag="annotation" class="chart-object draggable">${guide}<line x1="${tx}" y1="${ty+4}" x2="${xx}" y2="${yy}" stroke="${ann.color}" stroke-width="${ann.width}"/><polygon points="${xx},${yy} ${pax},${pay} ${pqx},${pqy}" fill="${ann.color}"/><text x="${tx}" y="${ty}" text-anchor="middle" font-family="${escAttr(annotationFontStack(ann))}" font-size="${ann.fontSize}" font-weight="${ann.fontWeight}" fill="${ann.color}">${esc(label)}</text></g>`;
}
function peakAnnotationLabel(ann){const d=ann.decimals==='auto'?2:Number(ann.decimals)||0,parts=[];if(ann.showX!==false)parts.push(Number.isFinite(Number(ann.dataX))?Number(ann.dataX).toFixed(d).replace(/\.0+$/,''):String(ann.dataX));if(ann.showY)parts.push(Number(ann.dataY).toFixed(d).replace(/\.0+$/,''));return ann.customLabel||parts.join(', ')||ann.label||''}
function renderExperimentAnnotations(M,plotW,plotH,xvals,b){return renderGenericAnnotations(state.chart,true)+state.chart.annotations.filter(a=>a.type==='peak').map(a=>experimentPeakSvg(a,M,plotW,plotH,xvals,b)).join('')}
function galleryPeakSvg(ann,W,H){
  const p=galleryPlotBox(W,H),type=state.gallery.type;let xx,yy;
  if(type==='scatter'){const ax=galleryScatterAxes(W,H);xx=ax.xMap(ann.dataX);yy=ax.yMap(ann.dataY)}else if(type==='kde'){const vals=state.gallery.rows.map(r=>r.Value).filter(Number.isFinite),pad=(Math.max(...vals)-Math.min(...vals)||1)*.08,min=Math.min(...vals)-pad,max=Math.max(...vals)+pad,curve=kdeFor(vals,min,max,120,state.gallery.settings.bandwidth),ymax=Math.max(...curve.map(q=>q[1])),xMap=scaleLinear(min,max,p.l,p.l+p.w),yMap=scaleLinear(0,ymax,p.t+p.h,p.t);xx=xMap(ann.dataX);yy=yMap(ann.dataY)}else return'';
  const tx=xx+(ann.dx||24),ty=yy+(ann.dy||-34);const gang=Math.atan2(yy-(ty+4),xx-tx),gah=9*(ann.width||2);const gax=xx-gah*Math.cos(gang-Math.PI/6),gay=yy-gah*Math.sin(gang-Math.PI/6),gqx=xx-gah*Math.cos(gang+Math.PI/6),gqy=yy-gah*Math.sin(gang+Math.PI/6);
  return `<g data-gobject="annotation:${ann.id}" data-gannotation-id="${ann.id}" data-gdrag="annotation" class="chart-object draggable"><line x1="${tx}" y1="${ty+4}" x2="${xx}" y2="${yy}" stroke="${ann.color}" stroke-width="${ann.width}"/><polygon points="${xx},${yy} ${gax},${gay} ${gqx},${gqy}" fill="${ann.color}"/><text x="${tx}" y="${ty}" text-anchor="middle" font-size="${ann.fontSize}" font-weight="${ann.fontWeight}" fill="${ann.color}">${esc(peakAnnotationLabel(ann))}</text></g>`;
}
function renderGalleryAnnotations(W,H,interactive=true){return renderGenericAnnotations(state.gallery,interactive)+state.gallery.annotations.filter(a=>a.type==='peak').map(a=>galleryPeakSvg(a,W,H)).join('')}

function prepareChartData(){
  if(!state.descriptive.length&&state.rawData.length)analyzeData();
  const d=state.design,xFactor=state.chart.xFactor,rows=[];
  if(d.designType==='one'){
    const letterInput=state.descriptive.map(r=>({label:r.a,mean:r.mean,n:r.n,sd:r.sd}));
    const letters=((state.chart.type==='curve'||state.chart.type==='waterfall'||state.analysis?.continuous||state.descriptive.length>250))?{}:lettersForComparisons(letterInput,state.analysis?.mse,state.analysis?.dfError,state.chart.settings.postHoc);
    state.descriptive.forEach(r=>rows.push({x:r.a,group:d.metricName,mean:r.mean,error:errorValue(r),letter:letters[r.a]||''}));
  }else{
    const xLevels=xFactor==='A'?d.factorALevels:d.factorBLevels,groupLevels=xFactor==='A'?d.factorBLevels:d.factorALevels;
    const descIndex=new Map(state.descriptive.map(r=>[`${String(r.a)}${String(r.b)}`,r]));
    const useTwoWay=state.chart.settings.letterScheme==='twoWay';
    let upperByX={},lowerByGroup={};
    if(useTwoWay){
      const xKey2=xFactor==='A'?'a':'b',gKey2=xFactor==='A'?'b':'a',marg=new Map();
      let pss=0,pdf=0;
      state.descriptive.forEach(r=>{
        if(Number.isFinite(r.sd)&&r.n>1){pss+=(r.n-1)*r.sd*r.sd;pdf+=r.n-1;}
        [xKey2,gKey2].forEach(k=>{const lv=String(r[k]),mk=k+lv;if(!marg.has(mk))marg.set(mk,{label:lv,sum:0,n:0});const m=marg.get(mk);m.sum+=r.n*r.mean;m.n+=r.n;});
      });
      let pmse=pdf>0?pss/pdf:0;if(pmse<=0)pmse=1e-12;const edf=pdf>0?pdf:1;
      const toItems=(key,levels)=>levels.map(lv=>marg.get(key+String(lv))).filter(Boolean).map(m=>({label:m.label,mean:m.sum/m.n,n:m.n}));
      const upRaw=lettersForComparisons(toItems(xKey2,xLevels),pmse,edf,state.chart.settings.postHoc);
      Object.keys(upRaw).forEach(k=>upperByX[k]=upRaw[k].toUpperCase());
      lowerByGroup=lettersForComparisons(toItems(gKey2,groupLevels),pmse,edf,state.chart.settings.postHoc);
    }
    xLevels.forEach(x=>{
      const comps=[];
      groupLevels.forEach(g=>{
        const r=descIndex.get(xFactor==='A'?`${String(x)}${String(g)}`:`${String(g)}${String(x)}`);
        if(r)comps.push({label:g,mean:r.mean,n:r.n,row:r});
      });
      const skipLetters=(state.chart.type==='curve'||state.chart.type==='waterfall'||state.analysis?.continuous||xLevels.length>250);
      let letters={};
      if(!skipLetters&&!useTwoWay){
        let ss=0,wdf=0;comps.forEach(c=>{const r=c.row;if(r&&r.n>1&&Number.isFinite(r.sd)){ss+=(r.n-1)*r.sd*r.sd;wdf+=r.n-1;}});
        if(wdf>0){let lmse=ss/wdf;if(lmse<=0)lmse=1e-12;letters=lettersForComparisons(comps,lmse,wdf,state.chart.settings.postHoc);}
      }
      comps.forEach(c=>rows.push({x,group:c.label,mean:c.mean,error:errorValue(c.row),letter:useTwoWay?((upperByX[String(x)]||'')+(lowerByGroup[String(c.label)]||'')):(letters[c.label]||'')}));
    });
  }
  const ml=state.chart.manualLetters;if(ml)rows.forEach(r=>{const k=r.x+'\u001f'+r.group;if(k in ml)r.letter=ml[k]});
  if((state.chart.settings.errorType||state.design.errorType)==='custom-point'){const cpe=state.chart.settings.customPointErrors||{};rows.forEach(r=>{const k=r.x+'\u001f'+r.group;r.error=Number(cpe[k])||0});}
  state.chartData=rows;invalidateChartModel();syncChartText();
  const ph0=state.chart.settings.postHoc;
  if(ph0==='gameshowell'){state.chart._heteroWarned=null}
  else{const sds0=state.descriptive.filter(r=>r&&r.n>1&&Number.isFinite(r.sd)&&r.sd>0).map(r=>r.sd);
    if(sds0.length>=3){const ratio0=Math.max(...sds0)/Math.min(...sds0);
      if(ratio0>4&&state.chart._heteroWarned!==ph0){state.chart._heteroWarned=ph0;
        toast(`检测到各组标准差相差较大（最大约为最小的 ${Math.round(ratio0)} 倍），方差可能不齐；建议多重比较改用 Games-Howell`,6000)}}}
}

function errorValue(r){const et=state.chart.settings.errorType||state.design.errorType;if(et==='custom')return Number(state.chart.settings.errorCustomValue)||0;return et==='se'?r.se:et==='ci'?r.ci:r.sd}

function lettersForComparisons(items,mse,df,method){
  method=method||'duncan';
  const out={};if(!items.length)return out;if(items.length===1){out[items[0].label]='a';return out}
  const gh=method==='gameshowell';
  if(!gh&&(!Number.isFinite(mse)||mse<=0||!Number.isFinite(df))){items.forEach(i=>out[i.label]='a');return out}
  const k=items.length,sorted=items.map((it,i)=>({...it,original:i})).sort((a,b)=>b.mean-a.mean);
  const sig=Array.from({length:k},()=>Array(k).fill(false)),npairs=k*(k-1)/2;
  for(let i=0;i<k;i++)for(let j=i+1;j<k;j++){
    const ni=sorted[i].n,nj=sorted[j].n,diff=Math.abs(sorted[i].mean-sorted[j].mean),span=j-i+1;
    if(diff<1e-6*Math.max(1,Math.abs(sorted[i].mean),Math.abs(sorted[j].mean)))continue;
    let crit;
    if(method==='gameshowell'){
      const sdi=Number(sorted[i].sd ?? sorted[i].row?.sd)||0,sdj=Number(sorted[j].sd ?? sorted[j].row?.sd)||0;
      const vi=sdi*sdi/ni,vj=sdj*sdj/nj,seg=Math.sqrt(vi+vj);
      const dfgRaw=(vi+vj)**2/((vi*vi/Math.max(1,ni-1))+(vj*vj/Math.max(1,nj-1)));
      const dfg=Math.round(dfgRaw*2)/2;
      crit=srQuantile(k,dfg,.95)*seg/Math.SQRT2;
    }else{
    const se=Math.sqrt(mse/2*(1/ni+1/nj));
    if(method==='duncan')crit=srQuantile(span,df,Math.pow(.95,span-1))*se;
    else if(method==='snk')crit=srQuantile(span,df,.95)*se;
    else if(method==='tukey')crit=srQuantile(k,df,.95)*se;
    else if(method==='bonferroni')crit=tQuantile(1-.05/(2*npairs),df)*Math.sqrt(mse*(1/ni+1/nj));
    else crit=tCritical975(df)*Math.sqrt(mse*(1/ni+1/nj));
    }
    sig[i][j]=sig[j][i]=diff>crit}
  const letters=compactLetterDisplay(sorted.map(x=>x.label),sig);Object.assign(out,letters);return out;
}

function compactLetterDisplay(labels,sig){
  let cols=[new Set(labels.map((_,i)=>i))];
  for(let i=0;i<labels.length;i++)for(let j=i+1;j<labels.length;j++)if(sig[i][j]){
    const next=[];cols.forEach(set=>{if(set.has(i)&&set.has(j)){const a=new Set(set),b=new Set(set);a.delete(i);b.delete(j);next.push(a,b)}else next.push(set)});cols=absorbSets(next);
  }
  cols.sort((a,b)=>Math.min(...a)-Math.min(...b));const out={};labels.forEach(l=>out[l]='');cols.forEach((set,idx)=>{const letter=indexLetter(idx);set.forEach(i=>out[labels[i]]+=letter)});return out;
}
function absorbSets(sets){
  const uniq=[];sets.filter(s=>s.size).forEach(s=>{if(!uniq.some(u=>sameSet(u,s)))uniq.push(s)});
  return uniq.filter((s,i)=>!uniq.some((u,j)=>i!==j&&isSubset(s,u)));
}
function sameSet(a,b){return a.size===b.size&&[...a].every(x=>b.has(x))}function isSubset(a,b){return a.size<=b.size&&[...a].every(x=>b.has(x))}
function indexLetter(i){let s='';do{s=String.fromCharCode(97+i%26)+s;i=Math.floor(i/26)-1}while(i>=0);return s}

function splitLabelAndUnit(label){
  const s=String(label??'').trim();if(!s)return{label:'',unit:''};
  // 优先抓 括号 里的单位 (xxx) / （xxx）
  let m=s.match(/[（(]([^（()）\[\]]{1,20})[)）]/);
  if(m){const prefix=s.slice(0,m.index).trim();if(prefix)return{label:prefix,unit:m[1].trim()}}
  // 否则抓 开头/结尾 常见单位字符（字母 + 可选上标下标 / 点 / /）
  m=s.match(/^([\u4e00-\u9fa5\u3000-\u303f\w\s·\-/]+?)\s+((?:g|mg|μg|µg|ng|kg|%|mM|μm|µM|mg·L|g·L|mL|cm|mm|m|s|min|h|d|℃|°C|kJ|kcal|pH|AW|aw|N)[-⁰¹²³⁴-⁹\/·\w]*)$/i);
  if(m)return{label:m[1].trim(),unit:m[2].trim()};
  return{label:s,unit:''};
}
function inferredMetricFromParsed(parsed,sourceLayout){
  if(!parsed?.length)return null;
  // 长表里 value 本身是裸值，没有列头；这时只能在 finalize 时从 state.design.metricName 模板兜底。
  // 其他布局（wide-matrix / grouped-parallel-auto-xlsx / group-column-matrix）的 inferred 字段里有 factorB 级别名；
  // metric 本身仍然没有显式列头，所以这里只做一件事：如果 state.design.metricName 还是旧默认（'指标值'/'Value'/'Moisture content'），
  // 就尝试从 factor 名字反向推 metric（只有当它们确实是因素时保持原样），否则不动。
  return null;
}

function syncChartText(){
  const d=state.design,s=state.chart.settings;
  const autoX=state.chart.xFactor==='A'?d.factorAName:(d.factorBName||d.factorAName);
  const autoY=d.metricName+(d.metricUnit?` (${d.metricUnit})`:'');
  const autoTitle=d.metricName;
  // 只有当用户没改过（或被锁定/为空/等于旧 design 推导值）时才覆盖——修 v1.9.33 引入的"改不掉"
  const changedX=s.xTitle&&s.xTitle!==autoX;
  const changedY=s.yTitle&&s.yTitle!==autoY;
  const changedTitle=s.title&&s.title!==autoTitle&&s.title!=='Moisture content';
  // waterfall 有独立 flag，保持不变
  if(state.chart.type==='waterfall'){
    if(!s.wfTitlesReady){
      s.xTitle=changedX?s.xTitle:(d.factorAName||'');
      s.yTitle=changedY?s.yTitle:autoY;
      s.wfTitlesReady=true;
    }
    state.chart.xFactor='A';
    return;
  }
  if(!changedX)s.xTitle=autoX;
  if(!changedY)s.yTitle=autoY;
  if(!changedTitle)s.title=autoTitle;
}

function autoScaleChart(){
  const s=state.chart.settings,vals=(state.chart.type==='curve'?state.chartData.map(d=>d.mean):state.chartData.flatMap(d=>[d.mean-d.error,d.mean+d.error])).filter(Number.isFinite);if(!vals.length)return;
  const min=Math.min(...vals),max=Math.max(...vals),range=max-min||Math.abs(max)||1,pad=range*.13;
  if((state.chart.type==='bar'||state.chart.type==='bar3d')&&!state.chart.breakAxis&&min>=0){s.yMin=0;s.yMax=niceCeil(max+pad)}else{s.yMin=niceFloor(min-pad);s.yMax=niceCeil(max+pad)}
  s.yTickStep=null;
}

function autoBreakScale(){
  const s=state.chart.settings,vals=(state.chart.type==='curve'?state.chartData.map(d=>d.mean):state.chartData.flatMap(d=>[d.mean-d.error,d.mean+d.error])).filter(Number.isFinite);if(!vals.length)return;
  const min=Math.min(...vals),max=Math.max(...vals),range=max-min||Math.abs(max)*.08||1;
  const upperStep=niceStep(range/4);
  s.upperMin=Math.floor((min-range*.10)/upperStep)*upperStep;
  s.upperMax=Math.ceil((max+range*.10)/upperStep)*upperStep;
  s.lowerMin=0;
  if(s.upperMin<10){
    const omitted=Math.max(.5,range*1.2);
    s.lowerMax=Math.max(0,Math.floor((s.upperMin-omitted)/upperStep)*upperStep);
  }else{
    s.lowerMax=niceStep(s.upperMin/4);
  }
  if(s.lowerMax>=s.upperMin)s.lowerMax=Math.max(0,s.upperMin-upperStep*2);
}

function applyTemplate(name){const t=templates[name];state.chart.settings.fontEnglish=t.fontEnglish;state.chart.settings.fontChinese=t.fontChinese;state.chart.settings.axisWidth=t.axis;state.chart.settings.frameWidth=Math.max(1,t.axis-.1);state.chart.palette=[...t.colors];state.chart.seriesStyles={}}

function renderChartStudio(){
  const context=$('#studioContextTitle');if(context)context.textContent=`Chart Studio · ${workflowChartLabel(state.workflow.chartType)}`;
  if(state.chart.mode==='gallery'){renderGalleryStudio();return}
  setStudioModeUi('experiment');
  $('#toggleBreak').textContent=`断轴：${state.chart.breakAxis?'开':'关'}`;
  $$('[data-chart-type]').forEach(b=>b.classList.toggle('active',b.dataset.chartType===state.chart.type));
  syncQuickControls();renderMappingSelect();renderLayers();renderChart();renderProperties();
}
function setStudioModeUi(mode){
  if(mode!=='gallery')$('#radarQuickBar')?.classList.add('hidden');
  $('#experimentChartButtons')?.classList.toggle('hidden',mode!=='experiment');
  $('#mappingBox')?.classList.toggle('hidden',mode!=='experiment'||state.chart.type==='waterfall');
  $('#toggleBreak')?.classList.toggle('hidden',mode!=='experiment');
  $('#autoScale')?.classList.toggle('hidden',mode!=='experiment');
  $('#refreshChart')?.classList.toggle('hidden',mode!=='experiment');
  const select=$('#studioChartTypeSelect');if(select)select.value=state.workflow.chartType;
}
function fillRadarThemeOptions(){
  const sel=$('#radarQuickTheme');if(!sel)return;
  const entries=Object.entries(RADAR_THEMES);
  if(sel.options.length!==entries.length||entries.some(([k])=>!sel.querySelector(`option[value="${k}"]`))){
    const cur=sel.value;sel.innerHTML=entries.map(([k,v])=>`<option value="${k}">${v.name}</option>`).join('');
    if(entries.some(([k])=>k===cur))sel.value=cur;
  }
}
function syncGalleryQuickControls(){
  const s=state.gallery.settings,isRadar=state.gallery.type==='radar';
  $('#radarQuickBar')?.classList.toggle('hidden',!isRadar);
  if(isRadar){fillRadarThemeOptions();const radarMap={radarQuickTheme:s.radarTheme,radarQuickGradientMode:s.radarGradientMode,radarQuickTickSize:s.radarTickLabelSize,radarQuickDecimals:String(s.radarTickDecimals),radarQuickTickPosition:s.radarTickLabelPosition,radarQuickLabelOffset:s.radarLabelOffset};Object.entries(radarMap).forEach(([id,v])=>{const el=$('#'+id);if(el&&document.activeElement!==el)el.value=v});const bo=$('#radarQuickBgOpacity');if(bo&&document.activeElement!==bo)bo.value=Math.round((Number(s.radarBgOpacity)||1)*100);const hl=$('#radarQuickHighlight');if(hl)hl.checked=s.radarSmartHighlight!==false;}
  const map={quickEnglishFont:s.fontEnglish,quickChineseFont:s.fontChinese,quickFontWeight:String(s.globalFontWeight),quickCanvasPreset:s.panelPreset||'custom',quickDpi:String(s.dpi),quickCanvasWidth:s.width,quickCanvasHeight:s.height,quickExportPad:String(state.chart.settings.exportPadding??8)};
  Object.entries(map).forEach(([id,v])=>{const el=$('#'+id);if(el&&document.activeElement!==el)el.value=v});
  [['quickTitleVisible','titleVisible'],['quickXTitleVisible','xTitleVisible'],['quickYTitleVisible','yTitleVisible']].forEach(([id,key])=>{const el=$('#'+id);if(el)el.checked=s[key]!==false});
  const badge=$('#canvasStatus');if(badge)badge.textContent=`${s.width} × ${s.height} px · ${s.dpi} dpi`;
}
function renderGalleryStudio(){
  setStudioModeUi('gallery');state.gallery.type=state.workflow.chartType;ensureGalleryPositions();analyzeGalleryData();syncGalleryQuickControls();renderGalleryStudioLayers();renderGalleryStudioCanvas();renderGalleryStudioProperties();
}
function ensureGalleryPositions(){
  const s=state.gallery.settings;
  if(s.titleX==null)s.titleX=s.width/2;if(s.subtitleX==null)s.subtitleX=s.width/2;
  if(s.xTitleX==null)s.xTitleX=s.width/2;if(s.xTitleY==null)s.xTitleY=s.height-24;
  if(s.yTitleY==null)s.yTitleY=s.height/2;if(s.legendX==null)s.legendX=120;if(s.legendY==null)s.legendY=62;
  if(s.legendFrameX==null)s.legendFrameX=108;if(s.legendFrameY==null)s.legendFrameY=50;if(s.methodNoteX==null)s.methodNoteX=s.width-24;if(s.methodNoteY==null)s.methodNoteY=s.height-10;
}
function galleryHasAxes(type=state.gallery.type){return !['pie','radar','heatmap','sankey'].includes(type)}
function galleryHasLegend(type=state.gallery.type){return true}
function gallerySpecificLayerIds(type=state.gallery.type){
  const map={
    hist:[['histogram','柱体与分箱']],kde:[['density','密度曲线']],box:[['box-elements','箱体 / 中位线 / 须线 / 散点'],['significance','显著性比较'],['method-note','方法说明']],violin:[['violin-elements','小提琴 / 箱线 / 散点'],['significance','显著性比较'],['method-note','方法说明']],
    scatter:[['regression','拟合线与相关系数'],['method-note','方法说明']],stacked:[['stack-mode','堆叠方式'],['stacked-error','误差棒与数值标注']],pie:[['pie-label','比例标签']],
    heatmap:[['heatmap-beauty','美化'],['heatmap-algorithm','算法与聚类'],['heatmap-colors','色阶配色'],['heatmap-cells','格子与数值'],['heatmap-labels','行列标签'],['legend','色带图例'],['heatmap-star-note','星号说明'],['method-note','方法说明']],radar:[['radar-beauty','美化'],['radar-grid','数据方向与网格'],['radar-ticks','刻度数值'],['radar-labels','轴标签'],['radar-bg','背景渐变'],['radar-series','数据呈现']],volcano:[['volcano-threshold','阈值与着色'],['volcano-labels','特征名标注'],['method-note','方法说明']],
    sankey:[['sankey-layout','节点布局'],['sankey-links','连线样式'],['sankey-nodes','节点样式'],['sankey-labels','标签与数值'],['method-note','方法说明']]
  };return map[type]||[];
}
function galleryStudioLayers(){
  const type=state.gallery.type,layers=[['section','基础对象'],['title','图题','base'],['subtitle','副标题','base'],['typography','中英文字体','base'],['canvas','画布与清晰度','base']];
  if(galleryHasLegend(type)){if(type==='heatmap')layers.push(['legend','色带图例','base']);else layers.push(['legend','图例内容','base'],['legend-frame','图例边框','base']);}
  if(galleryHasAxes(type))layers.push(['axis-y','Y 轴与纵标题','base'],['axis-x','X 轴与横标题','base'],['frame','图片边框','base']);
  layers.push(['background','背景','base'],['palette','配色参数','base'],['style','图片参数','base'],['methodnote','方法说明','base'],['section','数据对象']);
  galleryStudioSeriesNames().forEach((g,i)=>layers.push([`series:${i}`,`数据系列 · ${g}`,'series']));
  const specialLayers=gallerySpecificLayerIds(type);
  if(specialLayers.length){layers.push(['section','图形专属']);specialLayers.forEach(([id,name])=>layers.push([id,name,'special']))}
  if(state.gallery.annotations.length){layers.push(['section','标注对象']);state.gallery.annotations.forEach((a,i)=>layers.push([`annotation:${a.id}`,`${annotationTypeLabel(a.type)} ${i+1}`,'special']))}
  return layers;
}
function renderGalleryStudioLayers(){
  $('#layersList').innerHTML=galleryStudioLayers().map(item=>{
    if(item[0]==='section')return `<div class="layer-section-label">${item[1]}</div>`;
    const [id,name,kind]=item,active=id.startsWith('series:')?state.gallery.selected==='series'&&state.gallery.selectedSeries===Number(id.split(':')[1]):state.gallery.selected===id;
    return `<button class="layer-item ${active?'active':''}" data-glayer="${id}"><span class="layer-dot"></span>${esc(name)}<span class="layer-tag ${kind==='special'?'special':''}">${kind==='special'?'专属':kind==='series'?'系列':'基础'}</span></button>`;
  }).join('');
  $$('[data-glayer]').forEach(b=>b.addEventListener('click',()=>{
    const id=b.dataset.glayer;if(id.startsWith('series:')){state.gallery.selected='series';state.gallery.selectedSeries=Number(id.split(':')[1])}else if(id.startsWith('annotation:')){state.gallery.selected=id;state.gallery.selectedAnnotation=id.split(':')[1]}else state.gallery.selected=id;
    renderGalleryStudioLayers();renderGalleryStudioProperties();highlightGalleryObject();
  }));
}
function renderGalleryStudioCanvas(){
  const stage=$('#chartStage');if(!state.gallery.rows.length){const ghost=chartThumb(state.workflow.chartType);stage.innerHTML=`<div class="gallery-empty">${ghost?`<div class="gallery-empty-ghost">${ghost}</div>`:''}<b>等待当前项目数据</b><span>请回到数据导入步骤，使用当前图形模板导入数据。</span></div>`;return}
  stage.innerHTML=gallerySvgMarkup('paperSvg',true);bindGalleryStudioObjects();bindGalleryStudioDraggables();highlightGalleryObject();
}
function highlightGalleryObject(){
  $$('#chartStage [data-gobject]').forEach(el=>{
    const seriesIndex=el.dataset.gstatsSeries??el.dataset.gseries;
    const hit=(el.dataset.gobject===state.gallery.selected||(state.gallery.selected==='series'&&el.dataset.gstatsSeries!=null))&&(state.gallery.selected!=='series'||Number(seriesIndex||0)===state.gallery.selectedSeries);
    el.classList.toggle('object-selected',hit);
  });
}
function bindGalleryStudioObjects(){
  $$('#chartStage [data-gobject]').forEach(el=>el.addEventListener('click',e=>{
    e.stopPropagation();const id=el.dataset.gobject;state.gallery.selected=el.dataset.gstatsSeries!=null?'series':id;if(id.startsWith('annotation:'))state.gallery.selectedAnnotation=id.split(':')[1];if(el.dataset.gstatsSeries!=null)state.gallery.selectedSeries=Number(el.dataset.gstatsSeries)||0;else if(id==='series'&&el.dataset.gseries!=null)state.gallery.selectedSeries=Number(el.dataset.gseries);
    renderGalleryStudioLayers();renderGalleryStudioProperties();highlightGalleryObject();
  }));
}
function bindGalleryStudioDraggables(){
  const svg=$('#paperSvg');if(!svg)return;
  bindAnnotationEndpointHandles(svg,state.gallery,()=>{renderGalleryStudioCanvas();renderGalleryStudioLayers();renderGalleryStudioProperties()});
  $$('#chartStage [data-gdrag]').forEach(el=>el.addEventListener('pointerdown',e=>{
    if(e.target.closest('[data-annotation-handle]'))return;
    e.preventDefault();e.stopPropagation();const key=el.dataset.gdrag,start=svgPoint(svg,e),snap=galleryDragSnapshot(key,el);el.setPointerCapture(e.pointerId);
    if(el.dataset.gstatsSeries!=null){state.gallery.selected='series';state.gallery.selectedSeries=Number(el.dataset.gstatsSeries)||0}
    else if(key==='pieLabel'||key==='pieOutLabel'){state.gallery.selected='series';state.gallery.selectedSeries=Number(el.dataset.gseries)||0}
    else state.gallery.selected=key==='annotation'?`annotation:${el.dataset.gannotationId}`:key==='xTitle'?'axis-x':key==='yTitle'?'axis-y':key==='legendFrame'?'legend-frame':key==='methodNote'?'method-note':key==='heatmapStarNote'?'heatmap-star-note':key;
    if(key==='annotation')state.gallery.selectedAnnotation=el.dataset.gannotationId;
    const move=ev=>{const p=svgPoint(svg,ev),dx=p.x-start.x,dy=p.y-start.y;if(key==='annotation')galleryApplyAnnotationDrag(el,snap,dx,dy);else galleryApplyDrag(key,snap.x+dx,snap.y+dy,el)};
    const up=()=>{el.removeEventListener('pointermove',move);el.removeEventListener('pointerup',up);renderGalleryStudioCanvas();renderGalleryStudioLayers();renderGalleryStudioProperties()};
    el.addEventListener('pointermove',move);el.addEventListener('pointerup',up);
  }));
}
function galleryTransformXY(el,fallbackX,fallbackY){
  const m=/translate\(\s*(-?[\d.]+)[ ,]+(-?[\d.]+)\s*\)/.exec(el?.getAttribute?.('transform')||'');
  return m?{x:Number(m[1]),y:Number(m[2])}:{x:fallbackX,y:fallbackY};
}
function galleryDragSnapshot(key,el=null){
  const s=state.gallery.settings;if(key==='annotation'){const ann=state.gallery.annotations.find(a=>a.id===el?.dataset.gannotationId);return ann?structuredClone(ann):{}}
  if(key==='title')return{x:s.titleX??s.width/2,y:s.titleY??38};if(key==='subtitle')return{x:s.subtitleX??s.width/2,y:s.subtitleY??58};
  // v1.9.73：图例/图例边框的起点以画布上真实的 transform 为准，避免第一下拖动跳位。
  if(key==='legend')return galleryTransformXY(el,s.legendX??120,s.legendY??62);
  if(key==='legendFrame')return galleryTransformXY(el,s.legendFrameX??108,s.legendFrameY??50);
  if(key==='methodNote')return{x:s.methodNoteX??s.width-24,y:s.methodNoteY??s.height-10};
  if(key==='heatmapStarNote')return{x:s.heatmapStarNoteX!=null?s.heatmapStarNoteX:(el?Number(el.getAttribute('x'))||0:0),y:s.heatmapStarNoteY!=null?s.heatmapStarNoteY:(el?Number(el.getAttribute('y'))||0:0)};
  if(key==='pieLabel'){const p=(state.gallery.pieLabelPos||{})[el?.dataset.gseries];return{x:Number(p&&p.dx)||0,y:Number(p&&p.dy)||0}}
  // 外部引线标签存绝对画布坐标 (lx, ly)，渲染时引线根据固定的圆弧起点 + 用户标签位置重算，
  // 段1（含圆弧起点）保持不动，段2伸缩——这才是常识。
  if(key==='pieOutLabel'){
    const p=(state.gallery.pieOutLabelPos||{})[el?.dataset.gseries];
    if(p&&p.lx!=null)return{x:Number(p.lx)||0,y:Number(p.ly)||0};
    // 没设置过时，从当前 DOM 里读出 text 的 x/y 作为起点
    const tx=el?.querySelector?.('text');
    return{x:tx?Number(tx.getAttribute('x'))||0:0,y:tx?Number(tx.getAttribute('y'))||0:0};
  }
  if(key==='xTitle')return{x:s.xTitleX??s.width/2,y:s.xTitleY??s.height-24};return{x:s.yTitleX??28,y:s.yTitleY??s.height/2};
}
function galleryApplyAnnotationDrag(el,snap,dx,dy){
  const ann=state.gallery.annotations.find(a=>a.id===el.dataset.gannotationId);if(!ann)return;
  if(ann.type==='text'){ann.x=snap.x+dx;ann.y=snap.y+dy;el.setAttribute('transform',`translate(${ann.x} ${ann.y})`)}
  else if(ann.type==='peak'){ann.dx=snap.dx+dx;ann.dy=snap.dy+dy;el.setAttribute('transform',`translate(${dx} ${dy})`)}
  else{ann.x1=snap.x1+dx;ann.y1=snap.y1+dy;ann.x2=snap.x2+dx;ann.y2=snap.y2+dy;el.setAttribute('transform',`translate(${dx} ${dy})`)}
}
function galleryApplyDrag(key,x,y,el){
  const s=state.gallery.settings;
  // v1.9.68：画廊拖拽只写画廊自己的坐标。旧版沿用主图 state.chart.type 判断，
  // 主图停在 3D 图时会把标题坐标写进 wfXTitleX / wfYTitleX，导致拖了没反应。
  if(key==='title'){s.titleX=x;s.titleY=y;el.setAttribute('x',x);el.setAttribute('y',y)}
  else if(key==='subtitle'){s.subtitleX=x;s.subtitleY=y;el.setAttribute('x',x);el.setAttribute('y',y)}
  else if(key==='legend'){s.legendX=x;s.legendY=y;el.setAttribute('transform',`translate(${x} ${y})`)}
  else if(key==='legendFrame'){s.legendFrameX=x;s.legendFrameY=y;el.setAttribute('transform',`translate(${x} ${y})`)}
  else if(key==='methodNote'){s.methodNoteX=x;s.methodNoteY=y;el.setAttribute('x',x);el.setAttribute('y',y)}
  else if(key==='heatmapStarNote'){s.heatmapStarNoteX=x;s.heatmapStarNoteY=y;el.setAttribute('x',x);el.setAttribute('y',y)}
  else if(key==='pieLabel'){state.gallery.pieLabelPos=state.gallery.pieLabelPos||{};state.gallery.pieLabelPos[el.dataset.gseries]={dx:x,dy:y};el.setAttribute('transform',`translate(${x} ${y})`)}
  else if(key==='pieOutLabel'){
    // 只存状态，引线和标签在 renderGalleryStudioCanvas() 里按固定起点 + 新坐标重算，
    // 所以不需要在这里改 DOM；段1（含圆弧上的起点）自动保持不动。
    state.gallery.pieOutLabelPos=state.gallery.pieOutLabelPos||{};
    state.gallery.pieOutLabelPos[el.dataset.gseries]={lx:x,ly:y};
  }
  else if(key==='xTitle'){s.xTitleX=x;s.xTitleY=y;el.setAttribute('x',x);el.setAttribute('y',y)}
  else{s.yTitleX=x;s.yTitleY=y;el.setAttribute('transform',`translate(${x} ${y}) rotate(-90)`)}
}
function galleryBasePropertyHtml(id){
  const s=state.gallery.settings;
  if(id==='title')return gallerySection('图题文字',[gCheck('titleVisible','显示图题'),gText('title','图题文字'),gNumber('titleX','水平位置',0,1800,1),gNumber('titleY','垂直位置',0,1200,1),gRange('titleSize','字号',9,40,1),gSelect('titleWeight','字重',[[300,'细体'],[400,'常规'],[500,'中等'],[600,'半粗'],[700,'粗体']]),gColor('titleColor','颜色')])+galleryDragHint('图题');
  if(id==='subtitle')return gallerySection('副标题',[gCheck('subtitleEnabled','显示副标题'),gText('subtitle','副标题文字'),gNumber('subtitleX','水平位置',0,1800,1),gNumber('subtitleY','垂直位置',0,1200,1),gRange('subtitleSize','字号',8,28,1),gSelect('subtitleWeight','字重',[[300,'细体'],[400,'常规'],[500,'中等'],[600,'半粗']]),gColor('subtitleColor','颜色')])+galleryDragHint('副标题');
  if(id==='typography')return gallerySection('字体族',[gSelect('fontEnglish','英文字体',[['Arial','Arial'],['Times New Roman','Times New Roman'],['Calibri','Calibri'],['Helvetica','Helvetica'],['Georgia','Georgia']]),gSelect('fontChinese','中文字体',[['Microsoft YaHei','微软雅黑'],['SimSun','宋体'],['SimHei','黑体'],['KaiTi','楷体'],['FangSong','仿宋']])])+gallerySection('基础字重',[gSelect('globalFontWeight','全局文字粗细',[[300,'细体'],[400,'常规'],[500,'中等'],[600,'半粗'],[700,'粗体']]),gSelect('xTickWeight','X轴数字粗细',[[300,'细体'],[400,'常规'],[500,'中等'],[600,'半粗']]),gSelect('yTickWeight','Y轴数字粗细',[[300,'细体'],[400,'常规'],[500,'中等'],[600,'半粗']]),gSelect('legendWeight','图例文字粗细',[[300,'细体'],[400,'常规'],[500,'中等'],[600,'半粗']])]);
  if(id==='canvas')return gallerySection('画布',[gSelect('panelPreset','图幅比例',[['normal','常规 980×660'],['small','拼图小图 760×540'],['square','正方图 700×700'],['wide','宽图 1080×620'],['tall','高图 820×760'],['custom','自定义']]),gNumber('width','画布宽度',500,1800,10),gNumber('height','画布高度',400,1200,10),gSelect('dpi','PNG 清晰度',[[96,'96 dpi'],[150,'150 dpi'],[300,'300 dpi（论文）'],[600,'600 dpi（高精度）']])]);
  if(id==='axis-x')return gallerySection('横坐标标题',[gCheck('xTitleVisible','显示横坐标标题'),gText('xTitle','标题文字'),gNumber('xTitleX','水平位置',0,1800,1),gNumber('xTitleY','垂直位置',0,1200,1),gRange('xTitleSize','标题字号',9,30,1),gSelect('xTitleWeight','标题字重',[[300,'细体'],[400,'常规'],[500,'中等'],[600,'半粗'],[700,'粗体']]),gColor('xTitleColor','标题颜色')])+gallerySection('X 轴与刻度',[gRange('axisWidth','坐标轴粗细',.5,5,.1),gColor('axisColor','坐标轴颜色'),gRange('xTickSize','X轴数字字号',8,28,1),gSelect('xTickWeight','X轴数字字重',[[300,'细体'],[400,'常规'],[500,'中等'],[600,'半粗'],[700,'粗体']]),gColor('xTickColor','X轴数字颜色'),gRange('tickLength','刻度线长度',0,18,1),gCheck('xTickAutoRotate','标签拥挤时自动倾斜'),gRange('xTickRotation','手动旋转角度',-90,90,5),gCheck('xTickStagger','关闭自动倾斜后交错换行'),gCheck('showXTicks','显示刻度线')])+galleryDragHint('横坐标标题');
  if(id==='axis-y')return gallerySection('纵坐标标题',[gCheck('yTitleVisible','显示纵坐标标题'),gText('yTitle','标题文字'),gNumber('yTitleX','水平位置',0,1800,1),gNumber('yTitleY','垂直位置',0,1200,1),gRange('yTitleSize','标题字号',9,30,1),gSelect('yTitleWeight','标题字重',[[300,'细体'],[400,'常规'],[500,'中等'],[600,'半粗'],[700,'粗体']]),gColor('yTitleColor','标题颜色')])+gallerySection('Y 轴与刻度',[gRange('axisWidth','坐标轴粗细',.5,5,.1),gColor('axisColor','坐标轴颜色'),gRange('yTickSize','Y轴数字字号',8,28,1),gSelect('yTickWeight','Y轴数字字重',[[300,'细体'],[400,'常规'],[500,'中等'],[600,'半粗'],[700,'粗体']]),gColor('yTickColor','Y轴数字颜色'),gRange('tickLength','刻度线长度',0,18,1),gCheck('showYTicks','显示刻度线')])+gallerySection('真实断轴',[gCheck('breakAxis','启用断轴'),gNumber('lowerMin','下段最小值',-100000000,100000000,.01),gNumber('lowerMax','下段最大值',-100000000,100000000,.01),gNumber('upperMin','上段最小值',-100000000,100000000,.01),gNumber('upperMax','上段最大值',-100000000,100000000,.01),gRange('breakGap','两条断裂线间距',6,28,1),gRange('lowerRatio','下段高度比例',.12,.42,.01),gText('yBreaksExtra','额外断轴区间（如 100-200，多段用逗号分隔）'),gSelect('breakMarkSlope','断轴斜杠方向',[['1','向右上 /'],['-1','向右下 \\']])])+`<div class="hint">应满足：下段最小值 &lt; 下段最大值 &lt; 上段最小值 &lt; 上段最大值。需要多个断口时在「额外断轴区间」按「下界-上界」填写，可写多段。堆叠条形图、直方图、KDE、箱线图、散点和实验图表共用同一套断轴算法。</div>`+galleryDragHint('纵坐标标题');
  if(id==='frame')return gallerySection('图片边框',[gSelect('frameMode','边框形式',[['lb','仅左、下轴'],['lbr','左、下、右三边'],['box','完整四边框'],['none','不显示边框']]),gRange('frameWidth','边框粗细',.5,6,.1),gColor('frameColor','边框颜色')]);
  if(id==='legend'){if(state.gallery.type==='heatmap')return gallerySection('色带图例',[gCheck('heatmapColorBar','显示色带图例'),gNumber('legendX','水平位置',0,1800,1),gNumber('legendY','垂直位置',0,1200,1),gRange('legendFontSize','数字字号',8,30,1),gOrientationButtons('heatmapColorBarOrientation','排列方向')])+galleryDragHint('色带图例');return gallerySection('图例内容',[gCheck('legend','显示图例'),gSelect('legendSymbol','图例符号',[['marker-line','点线（线 + 点）'],['auto','自动'],['line','线条'],['swatch','色块']]),gColor('legendColor','图例文字颜色'),gRange('legendSwatchRatio','色块宽高比',0.6,5,0.1),gCheck('legendSwatchBorder','色块边框跟随数据柱'),gNumber('legendX','水平位置',0,1800,1),gNumber('legendY','垂直位置',0,1200,1),gRange('legendFontSize','字号',8,36,1),gSelect('legendWeight','字重',[[300,'细体'],[400,'常规'],[500,'中等'],[600,'半粗']]),gOrientationButtons('legendOrientation','排列方向'),gRange('legendColumns','横向列数',1,6,1)])+galleryDragHint('图例内容')+'<div class="hint">勾选「色块边框跟随数据柱」后，图例色块会同步数据柱的边框颜色和粗细（需先给对应系列的数据柱设置边框）。</div>';}
  if(id==='legend-frame')return gallerySection('图例边框',[gSelect('legendFrameStyle','边框样式',[['none','无边框'],['solid','实线'],['dashed','虚线'],['dotted','点线'],['double','双线']]),gNumber('legendFrameX','水平位置',0,1800,1),gNumber('legendFrameY','垂直位置',0,1200,1),gCheck('legendFrameAutoSize','自动适应图例大小'),gNumber('legendFrameWidthBox','边框宽度',20,900,1),gNumber('legendFrameHeightBox','边框高度',20,600,1),gRange('legendFrameWidth','线条粗细',.5,5,.1),gColor('legendFrameColor','边框颜色'),gColor('legendFrameFill','底色'),gRange('legendFrameRadius','圆角',0,20,1)])+gallerySection('阴影',[gCheck('legendShadow','显示阴影'),gRange('legendShadowX','水平偏移',-10,14,1),gRange('legendShadowY','垂直偏移',-10,14,1),gRange('legendShadowBlur','模糊程度',0,12,.5),gRange('legendShadowOpacity','透明度',0,.7,.05)])+galleryDragHint('图例边框');
  if(id==='background')return gallerySection('背景',[gColor('background','整体背景颜色'),gCheck('plotBgVisible','显示绘图区底色'),gColor('plotBg','绘图区底色'),gCheck('gridEnabled','显示横网格线'),gCheck('gridVertical','显示纵网格线'),gColor('gridColor','网格线颜色'),gRange('gridWidth','网格线粗细',.3,3,.1)])+`<div class="hint">整体背景作用于整张图；绘图区底色与网格线只在 X/Y 轴围成的框内。</div>`;
  if(id==='palette')return gallerySection('全部系列配色',[galleryPaletteBlock()||'<div class="hint">当前图形没有逐系列配色；热图的色阶请在左侧「色阶与数值」里设置。</div>'])+galleryPaletteButtons();
  if(id==='style')return galleryStyleButtons();
  if(id==='methodnote'){const note=s.methodNoteCopy||galleryBuildMethodNote();return '<div class="subhead">方法说明（可编辑、可复制到论文）</div><textarea id="galleryMethodNoteArea" style="width:100%;min-height:220px;font-size:13px;line-height:1.7;padding:10px;border:1px solid #c9d2d8;border-radius:6px;resize:vertical;box-sizing:border-box" placeholder="自动生成方法说明...">'+esc(note)+'</textarea><div style="display:flex;gap:6px;margin-top:8px"><button type="button" id="galleryRegenMethodNote" class="ghost" style="padding:6px 12px;border:1px solid #c9d2d8;border-radius:5px;background:#f4f7f9;cursor:pointer;font-size:12px">重新自动生成</button><button type="button" id="galleryCopyMethodNote" class="ghost" style="padding:6px 12px;border:1px solid #c9d2d8;border-radius:5px;background:#f4f7f9;cursor:pointer;font-size:12px">复制全部</button></div><div class="hint">这段文字不画到图上，供你复制进论文「材料与方法」；直接在框里改字，点空白处自动保存。</div>';}
  return'';
}
function renderGalleryStudioProperties(){
  const def=galleryDef(),id=state.gallery.selected;let name='',html='',scope='基础';
  const baseNames={title:'图题',subtitle:'副标题',typography:'中英文字体',canvas:'画布与清晰度','axis-z':'Z 轴与标题','axis-x':'X 轴与横标题','axis-y':'Y 轴与纵标题',frame:'图片边框',legend:'图例内容','legend-frame':'图例边框',background:'背景',palette:'配色参数',style:'图片参数',methodnote:'方法说明'};
  if(baseNames[id]){name=baseNames[id];html=galleryBasePropertyHtml(id)}
  else if(id.startsWith('annotation:')){const ann=annotationById(id.split(':')[1]);name=ann?`标注 · ${annotationTypeLabel(ann.type)}`:'标注';html=ann?annotationPropertyHtml(ann):'';scope='图形专属'}
  else if(id==='series'){const names=galleryStudioSeriesNames(),idx=clamp(state.gallery.selectedSeries,0,Math.max(0,names.length-1));name=`数据系列 · ${names[idx]||'Series'}`;html=gallerySeriesPropertyHtml(def.id,idx);scope='图形专属'}
  else{name=gallerySpecificLayerIds(def.id).find(x=>x[0]===id)?.[1]||'图形专属属性';html=gallerySpecificPropertyHtml(def.id,id);scope='图形专属'}
  $('#selectedObjectName').textContent=name||'未选择对象';$('#propertyEditor').innerHTML=html||'<div class="empty-state">在图中点击一个对象</div>';
  const badge=$('#propertyScopeBadge');if(badge){badge.textContent=scope;badge.classList.toggle('chart-specific',scope!=='基础')}
  bindGalleryStudioPropertyInputs();bindCurrentAnnotationInputs();
}
function gallerySpecificPropertyHtml(type,id){
  const s=state.gallery.settings;
  if(id==='histogram')return histPropertyHtml();
  if(id==='density')return gallerySection('核密度曲线',[gNumber('bandwidth','带宽（0=自动）',0,100,.01),gRange('lineWidth','曲线粗细',.5,6,.1),gRange('opacity','填充透明度',0,1,.05)]);
  if(['box-elements','violin-elements'].includes(id))return gallerySection('箱线 / 小提琴的统计口径',[
    gSelect('boxQuartileMethod','四分位数怎么算',[['linear7','常规算法，和 Excel 的 INC 一致（推荐）'],['tukey','Tukey 铰链法，和手画箱线图一致'],['exclusive','排除端点算法，和 Excel 的 EXC 一致']]),
    gSelect('boxWhiskerMethod','须线画到哪里',[['iqr15','箱体上下 1.5 倍箱高（常规）'],['iqr30','箱体上下 3 倍箱高（更宽，异常点更少）'],['minmax','一直画到最小值和最大值'],['percentile','画到下面设定的百分位范围']]),
    gRange('boxWhiskerPercentile','百分位范围（选上一项“百分位”时生效）',1,20,1)
  ])+gallerySection('图上画哪些元素',[
    gRange('boxWidth','箱体 / 小提琴宽度',.2,.9,.01),
    ...(id==='violin-elements'?[gSelect('violinLayout','小提琴和箱线怎么组合',[['overlay','箱线叠加在小提琴内部'],['side','左箱线图 + 右半小提琴（并排）']]),gCheck('violinShowBox','在小提琴内叠加箱线（Violin + Box 合体）'),gCheck('violinBoxCaps','内部箱线画上下端帽（短横线）')]:[]),
    gCheck('showMean','显示平均值（空心圆点）'),
    gCheck('showMedian','显示中位数（横线）'),
    gCheck('showWhiskerLine','箱体中间贯穿竖线（关掉＝只在箱体上下各画一段）'),
    gCheck('showOutliers','显示异常点'),
    gCheck('showPoints','叠加原始数据点'),
    gRange('pointSize','原始点大小',1,10,.5),
    gRange('opacity','填充透明度',.1,1,.05)
  ])+`<div class="method-badge"><b>当前口径：</b>四分位数＝${esc(boxMethodLabels().quartile)}；须线＝${esc(boxMethodLabels().whisker)}。论文方法部分照这一行写即可。</div>`;
  if(id==='regression')return gallerySection('关系分析',[
    gSelect('correlationMethod','相关怎么算',[['pearson','Pearson：两个变量大致成直线关系时用（最常用）'],['spearman','Spearman：有异常值、或不是直线关系时用（按大小排队后算）']]),
    gCheck('showRegression','画出拟合直线（最小二乘）'),
    gCheck('showCorrelation','在图上写出相关系数'),
    gRange('annotationSize','相关系数文字字号',8,28,1),
    gRange('lineWidth','拟合线粗细',.5,5,.1)
  ])+`<div class="method-badge"><b>当前：</b>${esc(correlationMethodLabel())}；拟合线为普通最小二乘直线。论文方法部分可以照这一行写。</div>`;
  if(id==='stack-mode')return gallerySection('堆叠方式',[gCheck('normalize','百分比堆叠'),gSelect('orientation','方向',[['vertical','纵向'],['horizontal','横向']])]);
  if(id==='stacked-error')return gallerySection('误差棒与数值标注',[gCheck('stackedShowError','显示误差棒（读取 Error 列）'),gRange('stackedErrorWidth','误差棒粗细',.5,4,.1),gRange('stackedErrorCapWidth','误差棒端线宽',1,10,.5),gColor('stackedErrorColor','误差棒颜色'),gCheck('stackConnector','显示同组分连接线'),...(s.stackConnector?[gColor('stackConnectorColor','连接线颜色'),gRange('stackConnectorWidth','连接线粗细',.5,4,.1)]:[]),gCheck('stackedShowValue','在每段内标注数值'),gRange('stackedValueSize','数值字号',8,24,1),gSelect('stackedValueWeight','数值字重',[[300,'细体'],[400,'常规'],[500,'中等'],[600,'半粗'],[700,'粗体']]),gSelect('stackedValueColorMode','数值颜色',[['auto','自动黑白对比'],['custom','统一自定义']]),...(s.stackedValueColorMode==='custom'?[gColor('stackedValueColor','自定义数值颜色')]:[]),gRange('stackedValueDecimals','数值小数位',0,4,1)])+`<div class="method-badge">误差棒按整柱合计（各段误差平方和开根）画在柱顶；数值标注在每段中心。同组分连接线沿每根柱子的分段顶边横穿，并在柱间空隙连到下一根柱子。</div>`;
  if(id==='pie-label'){
    const mode=s.pieLabelMode||'inside';
    const sections=[
      gallerySection('基础',[
        gSelect('pieLabelMode','标签方式',[['inside','扇区内百分比（可拖动）'],['outside','外部引线标签'],['none','不显示标签']]),
        gCheck('donut','圆环图')
      ]),
      gallerySection('立体 3D',[
        gCheck('pie3d','启用 3D 立体饼图'),
        ...(s.pie3d?[gRange('pie3dDepth','立体厚度',0,80,1),gRange('pie3dTilt','立体倾斜（越小越扁）',.25,.8,.01)]:[])
      ]),
      // 边框：独立 section，一键调全部扇区；不需要的用户就直接关，不会找不到
      gallerySection('边框（全部系列）',[
        gRange('pieBorderWidth','边框粗细',0,5,.1),
        `<div class="field"><label><span>边框颜色</span><span style="color:#8a969c;font-size:11px;margin-left:4px">留空=跟随扇区色</span></label><div class="color-pair"><input data-gsetting="pieBorderColor" type="color" value="${s.pieBorderColor||'#333333'}"><input data-gsetting="pieBorderColor" data-color-text="pieBorderColor" type="text" value="${escAttr(s.pieBorderColor||'')}" placeholder="留空=跟随扇区色" maxlength="7" spellcheck="false" style="width:84px"></div></div>`
      ])
    ];
    if(mode==='inside'){
      sections.push(gallerySection('扇区内百分比',[
        gRange('pieLabelSize','字号',8,28,1),
        gSelect('pieLabelWeight','字重',[[300,'细体'],[400,'常规'],[500,'中等'],[600,'半粗'],[700,'粗体']]),
        gColor('pieLabelColor','颜色')
      ])+`<div class="hint">百分比默认位于对应扇区内部，可直接在图上拖动调整位置。</div>`);
    }else if(mode==='outside'){
      sections.push(gallerySection('外部引线标签',[
        gCheck('pieOutsideShowName','显示类别名'),
        gCheck('pieOutsideShowPercent','显示百分比'),
        gRange('pieOutsideSize','标签字号',8,24,1),
        gColor('pieOutsideColor','标签颜色'),
        gColor('pieLeaderColor','引线颜色'),
        gRange('pieLeaderWidth','引线粗细',.5,3,.1)
      ])+`<div class="hint">引线起点固定在扇区圆弧中点；拖动标签时起点不动，只有线条跟着转方向。</div>`);
    }
    return sections.join('');
  }
  if(id==='significance'){
    // v1.9.88: 原来「怎么标」（brackets/perbox/letters）+「括号上写什么」（星号/p 值）两个下拉
    // 让人以为重复。现在合并成一个「怎么标」，一次选定标记方式和内容。
    const sigStyleOptions=[['brackets|stars','连线括号 + 星号（* / ** / *** / ns）'],['brackets|pvalue','连线括号 + 具体 p 值'],['perbox|stars','每个箱子上方 + 星号（对比第 1 组）'],['perbox|pvalue','每个箱子上方 + p 值（对比第 1 组）'],['letters|stars','字母分组（a、b、c）'],['none|stars','不显示']];
    const sigStyle=(state.gallery.settings.significanceDisplay||'brackets')+'|'+(state.gallery.settings.significanceLabelMode||'stars');
    const sigStyleHtml=`<div class="field"><label><span>怎么标</span></label><select data-gsig-style>${sigStyleOptions.map(([v,n])=>`<option value="${v}" ${v===sigStyle?'selected':''}>${n}</option>`).join('')}</select></div>`;
    return gallerySection('差异显著性',[
      gSelect('statMethod','用哪种检验',[['anovaLsd','常规：单因素方差分析 + Fisher LSD 两两比较'],['welchHolm','方差不齐时：Welch 方差分析 + Holm 校正'],['kruskalHolm','数据不正态时：Kruskal–Wallis + Mann–Whitney（Holm 校正）']]),
      gCheck('significanceEnabled','在图上标出显著性'),
      sigStyleHtml,
      ...(state.gallery.settings.significanceDisplay==='brackets'?[gSelect('significancePairMode','标哪些比较',[['significant','只标有显著差异的'],['control','只和第一组比'],['all','所有两两组合都标']])]:[]),
      gRange('significanceFontSize','标记字号',8,26,1),
      gSelect('significanceFontWeight','文字字重',[['auto','自动（括号 500 / 分组 600）'],[300,'细体'],[400,'常规'],[500,'中等'],[600,'半粗'],[700,'粗体']]),
      gRange('significanceLineWidth','括号线宽',.5,4,.1),
      gColor('significanceColor','括号与文字颜色'),
      gRange('significanceOffset','标注距离（括号距数据顶 / 每箱标注距箱顶）',2,30,1),
      gRange('significanceStep','多层括号之间的间距',8,40,1)
    ])+`<div class="stat-method-note"><b>当前：</b>${esc(statisticalMethodLabel())}。不同检验的假设和多重比较校正不同，p 值与标记可能因此变化。</div>`;
  }
  if(id==='heatmap-star-note')return gallerySection('p 值星号说明',[
    gCheck('heatmapStarNote','显示底部星号说明（* p≤0.05, ** p≤0.01, *** p≤0.001）'),
    gNumber('heatmapStarNoteX','水平位置（留空自动）',0,1800,1),
    gNumber('heatmapStarNoteY','垂直位置（留空自动）',0,1200,1),
    gRange('heatmapStarNoteSize','字号',6,20,1),
    gSelect('heatmapStarNoteWeight','字重',[[300,'细体'],[400,'常规'],[500,'中等'],[600,'半粗'],[700,'粗体']]),
    gColor('heatmapStarNoteColor','颜色')
  ])+galleryDragHint('p 值星号说明')+`<div class="hint">可直接在图上拖动修改位置；双击可快速还原到自动位置（留空即可）。</div>`;
  if(id==='method-note')return gallerySection('方法说明',[gCheck('methodNoteVisible','在图中显示方法说明'),gNumber('methodNoteX','水平位置',0,1800,1),gNumber('methodNoteY','垂直位置',0,1200,1),gRange('methodNoteSize','字号',7,20,1),gSelect('methodNoteWeight','字重',[[300,'细体'],[400,'常规'],[500,'中等'],[600,'半粗'],[700,'粗体']]),gColor('methodNoteColor','颜色')])+`<div class="method-badge">${esc(galleryMethodNoteText())}</div>`+galleryDragHint('方法说明');
  if(id==='radar-grid')return gallerySection('数据方向与刻度',[`<div class="field"><button type="button" id="radarTransposeBtn" style="width:100%;padding:8px;border:1px solid #c9d0d4;border-radius:7px;background:#f7f9f8;cursor:pointer;font-size:13px">切换数据方向：组 ↔ 指标</button><div class="small-note" style="color:#8a969c;font-size:11px;margin-top:5px;line-height:1.5">自动识别方向不对时，点一下交换行列。</div></div>`,gCheck('normalize','按指标 0–1 归一化'),gText('radarMin','起始刻度（留空=自动）'),gText('radarMax','结束刻度（留空=自动）'),gRange('radarLevels','分段数',2,8,1)])+gallerySection('网格与放射线',[gRange('radarGridWidth','同心网格粗细',.4,3,.1),gColor('radarGridColor','同心网格颜色'),gRange('radarSpokeWidth','放射线粗细',.4,3,.1),gColor('radarSpokeColor','放射线颜色')])+`<div class="hint">数据方向、刻度和网格线都在这里；刻度数值、轴标签、背景渐变在左侧单独分类。</div>`;
  if(id==='radar-ticks')return gallerySection('刻度数值',[gCheck('radarShowTickLabels','显示同心刻度数值'),gRange('radarTickLabelSize','字号',7,24,1),gSelect('radarTickLabelWeight','字重',[[300,'细体'],[400,'常规'],[500,'中等'],[600,'半粗'],[700,'粗体']]),gColor('radarTickLabelColor','颜色'),gSelect('radarTickDecimals','小数位',[['auto','自动（按分段步长）'],[0,'0 位'],[1,'1 位'],[2,'2 位'],[3,'3 位'],[4,'4 位']]),gSelect('radarTickLabelPosition','数值位置',[['top','顶部轴旁'],['left','左侧'],['right','右侧']]),gRange('radarTickLabelOffset','距网格偏移',0,30,1)])+`<div class="hint">刻度数值默认按分段步长自动保留小数位，也可以手动固定。</div>`;
  if(id==='radar-labels')return gallerySection('轴标签（指标名称）',[gRange('radarLabelSize','字号',8,28,1),gSelect('radarLabelWeight','字重',[[300,'细体'],[400,'常规'],[500,'中等'],[600,'半粗'],[700,'粗体']]),gColor('radarLabelColor','颜色'),gRange('radarLabelOffset','与网格的距离',8,70,1)])+`<div class="hint">轴标签是围绕雷达图外圈的指标名称，与内侧的刻度数值分开设置。彩色环模式下：标签在外侧时，该距离从彩色环外缘算起；标签在内侧时，该距离在彩色环宽度内按比例定位。</div>`;
  if(id==='radar-bg')return gallerySection('渐变背景',[gSelect('radarTheme','渐变色系',Object.entries(RADAR_THEMES).map(([k,v])=>[k,v.name])),gSelect('radarGradientMode','渐变方向',[['radial','中心 → 外圈'],['left-right','左 → 右'],['right-left','右 → 左'],['top-bottom','上 → 下'],['bottom-top','下 → 上'],['diag-down','左上 → 右下'],['diag-up','左下 → 右上']]),gRange('radarBgOpacity','背景不透明度',.1,1,.05),gCheck('radarSmartHighlight','显示整张雷达图渐变背景')])+`<div class="hint">不透明度越低，渐变背景越淡，深色系也不会压住数据；关闭渐变后使用纯白背景，网格与放射线仍然保留。</div>`;
  if(id==='radar-beauty'){
    const inds=[...new Set((state.gallery.rows||[]).map(r=>r.Indicator).filter(Boolean))],pal=RADAR_RING_PALETTES[s.radarRingPalette]||RADAR_RING_PALETTES.macaron;
    const colorFields=inds.length?inds.map((ind,i)=>{const c=s['radarRingColor'+i]||pal[i%pal.length];return `<div class="field"><label><span>${i+1}. ${esc(ind)}</span><output data-gout="radarRingColor${i}">${esc(c)}</output></label><input data-gsetting="radarRingColor${i}" type="color" value="${c}"></div>`}).join(''):'<div class="hint">导入数据后，可在这里为每个彩色圆环单独选色。</div>';
    return gallerySection('美化',[gSelect('radarBeautyStyle','美化样式',[['classic','经典雷达'],['ring','彩色分区环状']]),gRange('radarRingWidth','彩色环宽度',10,60,1),gSelect('radarRingPalette','彩色环配色',[['macaron','马卡龙'],['morandi','莫兰迪'],['rainbow','彩虹']]),gRange('radarRingOpacity','彩色环不透明度',.2,1,.05),gSelect('radarGridShape','网格形状',[['auto','跟随样式'],['polygon','多边形'],['circle','同心圆']]),gSelect('radarRingGridTone','环状网格线',[['neutral','中性灰'],['theme','跟随主题']]),gSelect('radarRingLabelPos','标签位置',[['outside','彩色环外侧'],['inside','彩色环内']]),gCheck('radarCircleMarkers','圆点标记'),colorFields,`<div style="margin:6px 0 8px"><button type="button" data-action="radar-ring-reset" class="ghost" style="padding:6px 12px;border:1px solid #c9d2d8;border-radius:5px;background:#fff;cursor:pointer">恢复预设配色</button></div>`])+`<div class="hint">「彩色分区环状」会在每个指标外侧生成一个彩色扇区，数据填充自动降为 8%，网格默认改为同心圆并使用中性灰，指标名移到彩色环外侧；切回「经典雷达」即恢复原样。彩色环宽度建议 22–34。也可以直接点击图上的彩色圆环，自动定位到对应颜色。</div>`;
  }
  if(id==='radar-series')return gallerySection('数据呈现',[gCheck('radarFill','数据多边形半透明填充'),gCheck('radarShowMarkers','显示形状标记'),gRange('radarPointSize','节点大小',0,10,.5)])+`<div class="method-badge"><b>默认论文模式：</b>数据多边形使用同系列半透明填充，节点为同系列实心色；每个系列的颜色、线宽和标记可在「数据对象」中单独调整。</div>`;
  if(id==='sankey-layout')return gallerySection('分层布局',[
    gRange('sankeyNodeWidth','节点宽度',6,48,1),
    gRange('sankeyNodePadding','节点间距',2,48,1),
    gSelect('sankeyNodeOrder','节点顺序',[['input','按数据顺序'],['auto','自动减少交叉']]),
    gCheck('sankeyShowLayerTitles','显示层标题'),
    gText('sankeyLayerTitles','层标题（逗号分隔，可留空）'),
    gRange('sankeyLayerTitleSize','层标题字号',8,24,1),
    gSelect('sankeyLayerTitleWeight','层标题字重',[[300,'细体'],[400,'常规'],[500,'中等'],[600,'半粗'],[700,'粗体']]),
    gColor('sankeyLayerTitleColor','层标题颜色')
  ])+`<div class="hint">每行一条「Source → Target」。Layer 留空时按连接关系自动分层；需要固定顺序时填 1、2、3，表示该行的来源在第 1、2、3 层、去向在下一层。层标题按逗号分隔依次对应第 1、2、3… 层，留空则显示 Stage 1、Stage 2…；双列关系矩阵建议把层标题关掉。</div>`;
  if(id==='sankey-links')return gallerySection('连线样式',[
    gSelect('sankeyLinkColorMode','连线颜色',[['gradient','渐变（来源色 → 去向色）'],['source','跟随来源节点'],['target','跟回去向节点'],['single','统一颜色']]),
    ...(s.sankeyLinkColorMode==='single'?[gColor('sankeyLinkColor','统一颜色')]:[]),
    gRange('sankeyLinkOpacity','连线不透明度',.1,1,.05),
    gRange('sankeyCurvature','弯曲程度',.15,.85,.05)
  ])+`<div class="hint">连线宽度与 Value 成正比，是桑基图的核心编码；因此不提供单独“线宽”，避免宽度不再代表流量。</div>`;
  if(id==='sankey-nodes')return gallerySection('节点样式',[
    gSelect('sankeyNodeFillMode','节点颜色',[['layer','按层着色'],['source','按上游来源（左浅右深）'],['single','统一颜色']]),
    ...(s.sankeyNodeFillMode==='single'?[gColor('sankeyNodeColor','节点颜色')]:[]),
    gRange('sankeyNodeBorderWidth','节点描边粗细',0,6,.1),
    gColor('sankeyNodeBorderColor','节点描边颜色')
  ])+`<div class="hint">「按上游来源」时，首层每个节点使用「配色参数」里的第 1、2、3… 个颜色，下游节点自动加深，适合文章里的双列关系矩阵；「按层着色」则每一层共用一个颜色。</div>`;
  if(id==='sankey-labels')return gallerySection('节点标签',[
    gCheck('sankeyShowNodeName','显示节点名称'),
    gCheck('sankeyShowNodeValue','显示节点流量'),
    gSelect('sankeyNodeValueMode','流量显示为',[['value','数值'],['percent','占比 %'],['both','数值 + 占比']]),
    gRange('sankeyNodeNameSize','名称字号',8,24,1),
    gSelect('sankeyNodeNameWeight','名称字重',[[300,'细体'],[400,'常规'],[500,'中等'],[600,'半粗'],[700,'粗体']]),
    gColor('sankeyNodeNameColor','名称颜色'),
    gRange('sankeyNodeValueSize','数值字号',7,20,1),
    gSelect('sankeyNodeValueWeight','数值字重',[[300,'细体'],[400,'常规'],[500,'中等'],[600,'半粗'],[700,'粗体']]),
    gColor('sankeyNodeValueColor','数值颜色')
  ])+gallerySection('连线标签',[
    gCheck('sankeyShowLinkValue','在连线中点标注流量'),
    gRange('sankeyLinkValueSize','字号',7,20,1),
    gSelect('sankeyLinkValueWeight','字重',[[300,'细体'],[400,'常规'],[500,'中等'],[600,'半粗'],[700,'粗体']]),
    gColor('sankeyLinkValueColor','颜色'),
    gRange('sankeyLinkValueDecimals','小数位',0,3,1)
  ])+`<div class="hint">节点名称默认带白色描边，压在连线上仍清晰；同层节点太密时自动隐藏重叠的标签，可增大「节点间距」。</div>`;
  if(id==='volcano-threshold')return gallerySection('差异阈值',[
    gNumber('volcanoFcThreshold','log₂FC 阈值（两侧对称）',0,20,.1),
    gNumber('volcanoPThreshold','P / FDR 阈值 α',.000001,1,.001),
    gCheck('volcanoShowThreshold','显示阈值虚线'),
    gColor('volcanoThresholdColor','阈值虚线颜色'),
    gRange('volcanoThresholdWidth','虚线粗细',.5,4,.25)
  ])+gallerySection('左右渐变背景',[
    gCheck('volcanoBgGradient','显示阈值外侧渐变背景'),
    gSelect('volcanoBgDirection','渐变方向',[['vertical','从上到下'],['horizontal','由外向内'],['diagonal','对角渐变']]),
    gRange('volcanoBgOpacity','背景不透明度',.1,1,.05)
  ])+`<div class="hint">渐变只出现在两条竖向阈值虚线外侧，中间保持无色；颜色自动取上调 / 下调点颜色的浅色版本。</div>`+gallerySection('点的颜色与大小',[
    gSeriesColor(0,'显著上调点'),gSeriesColor(1,'显著下调点'),gSeriesColor(2,'不显著点'),
    gRange('volcanoPointSize','点大小',1,10,.5),
    gRange('volcanoPointOpacity','点不透明度',.1,1,.05)
  ])+`<div class="hint">判定规则：|log₂FC| ≥ 阈值且 P（或 FDR）< α 时算显著；上调为红、下调为蓝，其余为灰。改颜色会同步到图例。</div>`;
  if(id==='volcano-labels')return gallerySection('特征名标注',[
    gCheck('volcanoShowLabels','显示特征名'),
    gNumber('volcanoTopN','最多标注多少个（按显著性排序）',0,50,1),
    gCheck('volcanoLabelOnlySig','只标注显著点'),
    gRange('volcanoLabelSize','字号',7,20,1),
    gSelect('volcanoLabelWeight','字重',[[300,'细体'],[400,'常规'],[500,'中等'],[600,'半粗'],[700,'粗体']]),
    gColor('volcanoLabelColor','文字颜色')
  ])+`<div class="hint">标注默认只取显著的 Top N；取消「只标注显著点」后按 −log₁₀P 从大到小标注全部特征。</div>`;
  return gallerySeriesPropertyHtml(type,state.gallery.selectedSeries);
}
function gallerySeriesPropertyHtml(type,index=0){
  const names=galleryStudioSeriesNames(),name=names[index]||`Series ${index+1}`,style=getGallerySeriesStyle(index);
  let html=`<div class="series-picker">${names.map((n,i)=>`<button class="${i===index?'active':''}" data-gseries-select="${i}">${esc(n)}</button>`).join('')}</div>`;
  html+=gallerySection(`系列样式 · ${name}`,[gSeriesColor(index,'颜色'),gSeriesRange(index,'opacity','透明度',.1,1,.05)]);
  const markerFields=[gSeriesRange(index,'pointSize','点大小',1,16,.5),gSeriesColorKey(index,'markerColor','点颜色'),gSeriesSelect(index,'markerShape','标记形状',[['circle','圆形'],['square','方形'],['triangle','上三角'],['triangleDown','下三角'],['diamond','菱形'],['star','五角星'],['pentagon','五边形'],['hexagon','六边形'],['plus','加号'],['cross','叉号']]),gSeriesSelect(index,'markerFill','标记填充',[['series','同系列颜色'],['white','白色空心']])];
  if(['box','violin'].includes(type)){
    // v1.9.88: 须线、端帽、中位线、均值圈和箱体边框全部收进「线条」一栏，不再拆在「线与点 / 填充与边框」两处。
    html+=gallerySection('线条（须线 / 端帽 / 中位线 / 箱体边框）',[gSeriesRange(index,'lineWidth','线宽（须线 / 中位线 / 端帽）',.5,7,.1),gSeriesSelect(index,'whiskerLineStyle','须线样式',[['solid','实线'],['dashed','虚线'],['dotted','点线'],['dashdot','点划线']]),gSeriesRange(index,'borderWidth','箱体边框粗细',0,5,.1),gSeriesColorKey(index,'borderColor','箱体边框颜色')]);
    // v1.9.91: 小提琴内部的箱体改为独立配色，不再和整把小提琴共用。
    if(type==='violin')html+=gallerySection('小提琴内的箱体',[gSeriesColorKey(index,'boxFill','箱体填充色'),gSeriesColorKey(index,'boxBorderColor','箱体边框颜色'),gSeriesRange(index,'boxBorderWidth','箱体边框粗细',0,5,.1)]);
    html+=gallerySection('散点',markerFields);
  }else if(['kde','radar'].includes(type)){
    html+=gallerySection('线条与点',[gSeriesRange(index,'lineWidth','线宽',.5,7,.1),...markerFields]);
  }else if(type==='scatter'){
    // 散点图没有连线，本组“线宽”控制该组回归拟合线；未单独设置时跟随“拟合线粗细”。
    html+=gallerySection('线条与点',[gSeriesRange(index,'fitLineWidth','线宽',.5,7,.1,state.gallery.settings.scatterRegressionLineWidth),...markerFields]);
  }
  if(type==='scatter'&&state.gallery.settings.scatterFitMode!=='overall'){
    const statsDefaultColor=state.gallery.settings.scatterStatsColorMode==='series'?style.color:(state.gallery.settings.scatterStatsColor||'#263238');
    html+=gallerySection(`本组统计备注 · ${name}`,[
      gSeriesColorKey(index,'statsColor','备注颜色（覆盖默认）',statsDefaultColor),
      gSeriesRange(index,'statsSize','备注字号',8,28,1,state.gallery.settings.annotationSize),
      gSeriesSelect(index,'statsWeight','备注字重',[[300,'细体'],[400,'常规'],[500,'中等'],[600,'半粗'],[700,'粗体']],state.gallery.settings.scatterStatsWeight||400),
      gSeriesNumber(index,'statsX','备注 X（留空自动）',0,1800,1),
      gSeriesNumber(index,'statsY','备注 Y（留空自动）',0,1200,1)
    ])+`<div class="hint">这里的 r / ρ、R²、p 属于本组数据系列。可直接在图上拖动本组备注；其他组的位置和样式不受影响。</div>`;
  }
  // v1.9.112：直方图/堆叠柱状图/饼图的描边实际读的是 series.lineWidth，
  // 旧面板把“边框粗细”写进了 borderWidth，所以拖动滑块毫无反应（只有箱线图认 borderWidth）。
  // 这里改为写 lineWidth，默认值仍是 0（无描边），不改动已有项目的外观。
  if(['hist','stacked','pie'].includes(type))html+=gallerySection('填充与边框',[gSeriesRange(index,'lineWidth','边框粗细',0,5,.1),gSeriesColorKey(index,'borderColor','边框颜色')]);
  html+=gallerySection('全部系列配色',[galleryPaletteBlock()]);return html;
}
function histPropertyHtml(){
  // v1.9.70：直方图面板唯一来源。图表工作台（renderGallerySettings）与图形工作室
  // 属性面板（chart-fixes.js 的 gallerySpecificPropertyHtml 补丁）都调用本函数，
  // 键名与 chart-fixes.js 的 galleryHistogram 渲染补丁完全一致，杜绝两套面板。
  const s=state.gallery.settings;
  const manualRange=`<div class="field" style="margin-top:8px;${s.histXRangePreset==='manual'?'':'opacity:.58'}">
    <label>手动 X 轴范围（单图 / 共享 X 轴）</label>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:6px">
      <input type="number" step="any" data-hist-manual-axis="histManualXMin" placeholder="Min（自动）" value="${Number.isFinite(Number(s.histManualXMin))?escAttr(String(s.histManualXMin)):''}">
      <input type="number" step="any" data-hist-manual-axis="histManualXMax" placeholder="Max（自动）" value="${Number.isFinite(Number(s.histManualXMax))?escAttr(String(s.histManualXMax)):''}">
    </div>
    <small>仅改变显示范围，不改变分箱和频数。多变量独立分面使用「紧凑度」分别扩展各自 X 轴。</small>
  </div>`;
  return gallerySection('柱体与分箱',[
    gCheck('histAutoBins','自动分箱（Freedman–Diaconis / Sturges，推荐）'),
    gRange('bins','手动分箱数量（2–40，自动分箱开启时不生效；越少柱越宽，柱体始终相连）',2,40,1),
    gSelect('histDisplayMode','多列排列方式',[
      ['facet','分面：每组一个小图（推荐）'],
      ['dodge','并排：同一图内每个 bin 逐组并排'],
      ['overlay','叠放：同一图内半透明叠加'],
      ['stacked','堆叠：同一图内每个 bin 逐组堆叠']
    ]),
    gCheck('histMirror','镜像直方图（仅两条系列：第一列向上、第二列向下）')
  ])+gallerySection('纵轴统计量',[
    gSelect('histogramScale','Y 轴含义',[
      ['frequency','频数 Frequency'],
      ['density','概率密度 Density'],
      ['percent','百分比 %（各组占自身样本数；堆叠时占该 bin 合计）']
    ])
  ])+gallerySection('X 轴范围',[
    gSelect('histAxisMode','分面 X 轴范围',[['auto','自动判断（推荐）'],['independent','每列独立 X 轴'],['shared','所有列共享 X 轴']]),
    gSelect('histXRangePreset','X 轴显示紧凑度',[
      ['compact','紧凑（不额外扩展）'],
      ['standard','标准（两侧各约 1 个 bin）'],
      ['relaxed','宽松（两侧各约 2 个 bin）'],
      ['manual','手动范围 / 自定义外边距']
    ]),
    gRange('histXPaddingPct','手动模式外边距 %（独立分面使用）',0,50,1,{disabled:s.histXRangePreset!=='manual'}),
    manualRange,
    gRange('histFacetGap','分面额外间距（刻度文字之外）',0,60,2)
  ])+gallerySection('区间高亮',[
    gCheck('histHighlight','启用区间高亮（完全落在区间内的柱变色）'),
    gNumber('histHlMin','高亮左边界（含）',-100000000,100000000,.01),
    gNumber('histHlMax','高亮右边界（含）',-100000000,100000000,.01),
    gColor('histHighlightColor','高亮颜色')
  ])+`<div class="hint">柱透明度、边框粗细与边框颜色在「数据系列」中逐系列设置，这里不再重复。分箱决定统计柱宽；X 轴范围只改变两侧留白，不改变频数；柱体始终按真实 bin 区间紧密相连。镜像模式仅对恰好两条系列生效。</div>`;
}
function gallerySection(title,items){return `<div class="object-property-section"><h3>${title}</h3>${items.join('')}</div>`}
function galleryDragHint(name){return `<div class="hint">${name}可在图中直接拖动，也可以输入精确坐标。</div>`}
function getGallerySeriesStyle(index){
  if(!state.gallery.seriesStyles[index]){const radarMarkers=['circle','square','triangle','diamond','pentagon','star','hexagon','triangleDown'];state.gallery.seriesStyles[index]={color:state.gallery.palette[index%state.gallery.palette.length],opacity:state.gallery.settings.opacity,lineWidth:state.gallery.type==='radar'?Math.max(1.2,Number(state.gallery.settings.lineWidth)||0):state.gallery.settings.lineWidth,borderWidth:1.2,pointSize:state.gallery.settings.pointSize,markerShape:state.gallery.type==='radar'?radarMarkers[index%radarMarkers.length]:'circle',markerFill:'series',whiskerLineStyle:'solid',boxFill:'#ffffff',boxBorderColor:'#222222',boxBorderWidth:1.1}};
  return state.gallery.seriesStyles[index];
}
function gSeriesWrap(index,key,label,input,fallback){const v=getGallerySeriesStyle(index)[key]??fallback;return `<div class="field"><label><span>${label}</span><output data-gseries-out="${index}:${key}">${esc(paintLabel(v??''))}</output></label>${input}</div>`}
function gSeriesColor(index,label){return gSeriesWrap(index,'color',label,`<input data-gseries-setting="${index}:color" type="color" value="${getGallerySeriesStyle(index).color}">`)}
function gSeriesColorKey(index,key,label,fallback){const _st=getGallerySeriesStyle(index),v=_st[key]||fallback||_st.color;return gSeriesWrap(index,key,label,`<input data-gseries-setting="${index}:${key}" type="color" value="${v}">`,fallback||_st.color)}
function gSeriesRange(index,key,label,min,max,step,fallback){const v=getGallerySeriesStyle(index)[key]??fallback;return gSeriesWrap(index,key,label,`<input data-gseries-setting="${index}:${key}" type="range" min="${min}" max="${max}" step="${step}" value="${v}">`,fallback)}
function gSeriesNumber(index,key,label,min,max,step,fallback=''){const v=getGallerySeriesStyle(index)[key]??fallback;return gSeriesWrap(index,key,label,`<input data-gseries-setting="${index}:${key}" type="number" min="${min}" max="${max}" step="${step}" value="${v}">`,fallback)}
function gSeriesSelect(index,key,label,opts,fallback){const current=getGallerySeriesStyle(index)[key]??fallback;return gSeriesWrap(index,key,label,`<select data-gseries-setting="${index}:${key}">${opts.map(([v,n])=>`<option value="${v}" ${String(current)===String(v)?'selected':''}>${n}</option>`).join('')}</select>`,fallback)}
function galleryPaletteBlock(){
  const groups=galleryStudioSeriesNames();if(!groups.length)return'';
  // 光谱/热分析的曲线颜色由各自模块的 groupStyles 持有，这里要回读真实颜色
  const colorAt=i=>{
    const type=state.gallery.type;
    if(type==='spectrum'||type==='thermal'){
      const store=(state.spectrum?.settings?.groupStyles)||(state.thermal?.settings?.groupStyles)||{};
      const own=store[groups[i]];
      if(own&&own.color)return own.color;
    }
    return getGallerySeriesStyle(i).color;
  };
  return `<div class="palette-list">${groups.slice(0,12).map((g,i)=>`<label class="palette-item"><input type="color" data-gpalette="${i}" value="${colorAt(i)}"><span>${esc(g)}</span></label>`).join('')}</div>`;
}
function galleryStudioSeriesNames(){
  const rows=state.gallery.rows,type=state.gallery.type;
  // 光谱图与热分析图各自持有曲线（series），配色面板要按真实曲线列出
  if(type==='spectrum'){const ser=state.spectrum?.data?.series;return ser&&ser.length?ser.map(x=>String(x.name)):[]}
  if(type==='thermal'){const all=[...(state.thermal?.data?.leftSeries||[]),...(state.thermal?.data?.importedDtgSeries||[]),...(state.thermal?.data?.rightSeries||[])];return [...new Set(all.map(x=>x.group||x.name).filter(Boolean))]}
  if(type==='volcano')return ['Up-regulated','Down-regulated','Not significant'];
  if(type==='sankey'){if(!rows.length)return[];const m=buildSankeyModel(rows);return state.gallery.settings.sankeyNodeFillMode==='source'?(m.layersArr[0]||[]).map(n=>n.name):sankeyLayerLabels(m.layers)}
  if(['hist','kde','box','violin','scatter','radar'].includes(type))return [...new Set(rows.map(r=>r.Group||'Series'))];
  if(['stacked','pie'].includes(type))return [...new Set(rows.map(r=>r.Component||'Component'))];
  if(type==='heatmap')return [];return [];
}
// 配色/图参数变更后，光谱与热分析模块缓存的首屏颜色需要一并失效，否则调色板改动看不出效果。
function clearModuleSeriesStyles(){
  try{if(state.spectrum?.settings&&state.spectrum.settings.groupStyles)state.spectrum.settings.groupStyles={}}catch(_e){}
  try{if(state.thermal?.settings&&state.thermal.settings.groupStyles)state.thermal.settings.groupStyles={}}catch(_e){}
}
function galleryBuildMethodNote(){
  const stat=galleryMethodNoteText();
  if(stat)return '图内统计口径：'+stat+'。显著性标记、误差棒与数值标注的具体设置见对应「图形专属」面板。';
  const type=state.gallery.type;
  const mvs=(typeof state.multivar!=='undefined'&&state.multivar&&state.multivar.settings)?state.multivar.settings:{};
  const texts={hist:'直方图用于展示数据的分布形态，分箱数量与柱体样式可在「图形专属」面板中调整。',kde:'核密度估计（KDE）用于展示数据的平滑分布形态；带宽、曲线填充与 rug 设置见「图形专属」面板。',stacked:'堆叠图展示各成分的构成与总量，堆叠方式、误差棒与数值标注设置见「图形专属」面板。',pie:'饼图（圆环图）展示各成分的构成占比，比例标签设置见「图形专属」面板。',radar:'雷达图用于多指标综合比较，数据按指标归一化后绘制；网格、刻度与主题背景设置见「图形专属」面板。',
  volcano:'火山图同时展示变化幅度（log₂FC）与统计显著性（−log₁₀P）：显著上调为红点、显著下调为蓝点、其余为灰点；阈值、配色与特征名标注见「图形专属」面板。',
  sankey:'桑基图用节点表示阶段、用连线表示流向，连线宽度与流量成正比；可用于展示物质、能量或数量的多级分配与损耗。节点宽度、间距、连线配色与标签设置见「图形专属」面板。',
  spectrum:'光谱图用于绘制原始仪器曲线，每条曲线来自一对 X/Y 或同一 X 下的一个 Y 列；仪器类型、X 轴方向与曲线样式设置见「图形专属」面板。',
  thermal:'热分析曲线（TGA/DSC/DTA）用于展示质量或热流随温度/时间的变化过程；仪器类型、曲线方向与样式设置见「图形专属」面板。',
  waterfall:'光谱瀑布图将多条曲线沿纵深分层堆叠，用于展示信号随时间或条件的演化；层间距、视角方向与配色设置见「图形专属」面板。',
  bar3d:'3D 柱状图（纵深式）以立体柱展示双因素均值：横轴为因素1水平、纵深为因素2水平、柱高为该组合均值，统计口径与分组柱状图一致（Mean ± 误差棒、双因素 ANOVA 与显著性字母）；纵深方向、墙面与配色设置见「图形专属」面板。',
  pca:'主成分分析（PCA）将标准化后的多变量数据投影到方差最大的正交方向上，用于无监督地观察样本聚类与离群趋势；主成分个数、置信椭圆与标签显示设置见「图形专属」面板。',
  hca:'层次聚类分析（HCA）基于'+((mvs.hcaTarget==='variables')?'变量间距离':'样本间距离')+'与 '+String(mvs.hcaLinkage||'ward')+' 连接准则构建树状图，用于观察样本或变量的自然分组；聚类对象、连接方式与配色设置见「图形专属」面板。',
  plsda:'偏最小二乘判别分析（PLS-DA）在类别标签的监督下提取最大化组间差异的潜变量，用于判别分组并给出 VIP 等变量重要性指标；潜变量个数、置信椭圆与标签设置见「图形专属」面板。',
  oplsda:'正交偏最小二乘判别分析（OPLS-DA）在 PLS-DA 基础上将预测成分与正交成分分离，便于解释两类间差异；当前模型含 '+(Number(mvs.oplsOrthogonal)||0)+' 个正交成分，相关设置见「图形专属」面板。',
  plsr:'偏最小二乘回归（PLS-R）在 X 与 Y 协方差最大的方向上建立回归模型，适用于存在多重共线性的多变量定量建模；潜变量个数、交叉验证与 VIP 设置见「图形专属」面板。',
  oplsr:'正交偏最小二乘回归（OPLS-R）在 PLS-R 基础上分离与 Y 正交的变异成分，提高模型可解释性；当前模型含 '+(Number(mvs.oplsOrthogonal)||0)+' 个正交成分，相关设置见「图形专属」面板。'};
  return texts[type]||'本图基于当前项目数据绘制；绘图参数（配色、坐标轴、字体、图例等）均可在本工作台逐项调整。';
}
function galleryPaletteButtons(){var st='padding:4px 10px;font-size:12px;cursor:pointer;border:1px solid #c9d2d8;border-radius:4px;background:#f4f7f9';
  return '<div class="subhead">配色管理</div><div style="display:flex;gap:6px;flex-wrap:wrap;margin:4px 0">'
  +'<button type="button" data-action="gallery-save-palette" style="'+st+'">保存配色</button>'
  +'<button type="button" data-action="gallery-load-palette" style="'+st+'">导入配色</button>'
  +'<button type="button" data-action="gallery-paste-hex" style="'+st+'">粘贴HEX</button>'
  +'<input type="file" id="galleryPaletteFile" accept=".json" style="display:none"></div>'
  +'<div class="hint">配色保存后会自动记住，下次打开自动套用；粘贴HEX 支持逗号、空格或换行分隔的 #RRGGBB。配色文件与柱状图等图形工作室通用。</div>'}
function galleryStyleButtons(){var st='padding:4px 10px;font-size:12px;cursor:pointer;border:1px solid #c9d2d8;border-radius:4px;background:#f4f7f9';
  return '<div class="subhead">图参数管理</div><div style="display:flex;gap:6px;flex-wrap:wrap;margin:4px 0">'
  +'<button type="button" data-action="gallery-save-style" style="'+st+'">保存此图参数</button>'
  +'<button type="button" data-action="gallery-load-style" style="'+st+'">导入图参数</button>'
  +'<input type="file" id="galleryStyleFile" accept=".json" style="display:none"></div>'
  +'<div class="hint">把当前图的颜色、坐标、字体、图例等参数存成 JSON，下次画同类图直接导入，不用逐个重调。</div>'}
function galleryExportPalette(){var colors=state.gallery.palette.filter(isPaintValue);if(!colors.length){toast('当前没有可用颜色');return}
  var name=prompt('给这套配色起个名字：','我的配色')||'我的配色';rememberPalette(colors);
  download(new Blob([JSON.stringify({type:'foodlab-palette',name:name,colors:colors},null,2)],{type:'application/json'}),safeFile(name)+'_配色.json');toast('配色已保存，并记住为下次默认')}
async function galleryImportPalette(file){try{var obj=JSON.parse(await readAsText(file));var colors=Array.isArray(obj)?obj:obj.colors;if(!Array.isArray(colors)||!colors.length)throw new Error('格式不对');
    colors=colors.filter(function(c){return typeof c==='string'}).map(function(c){return isPaintValue(c)?c:'#'+c});if(!colors.length)throw new Error('没有颜色');
    state.gallery.palette=colors;state.gallery.seriesStyles={};clearModuleSeriesStyles();rememberPalette(colors);renderGalleryStudioLayers();renderGalleryStudioProperties();renderGalleryStudioCanvas();toast('配色已导入')}
  catch(err){toast('导入失败：'+(err.message||'格式错误'))}}
function galleryApplyHexString(txt){if(!txt||!txt.trim())return;var m=txt.match(/#[0-9a-fA-F]{3,8}/g)||[];var colors=m.map(function(h){h=h.toLowerCase();return h.length===4?'#'+h[1]+h[1]+h[2]+h[2]+h[3]+h[3]:h});
  if(colors.length<2){toast('没识别到颜色，示例：#7B95C6,#49C2D9');return}
  state.gallery.palette=colors;state.gallery.seriesStyles={};clearModuleSeriesStyles();rememberPalette(colors);renderGalleryStudioLayers();renderGalleryStudioProperties();renderGalleryStudioCanvas();toast('已应用 '+colors.length+' 个颜色')}
function galleryExportStyle(){var s=state.gallery.settings||{};var pal=state.gallery.palette.filter(isPaintValue);
  // v1.9.85：调色板写"图上真实生效的颜色"（逐系列解析），否则颜色改在“数据系列”里时导出的 palette 还是旧的默认色，
  // 导入回来颜色就对不上——这正是"参数没导出颜色"的原因。
  try{var _names=galleryStudioSeriesNames();if(_names.length){var _res=[];for(var _i=0;_i<_names.length;_i++){_res.push(getGallerySeriesStyle(_i).color)}if(_res.length===_names.length&&_res.every(function(c){return typeof c==='string'&&c}))pal=_res}}catch(_e){}
  var payload={type:'foodlab-gallery-style',version:3,palette:pal,settings:Object.assign({},s),seriesStyles:state.gallery.seriesStyles&&typeof state.gallery.seriesStyles==='object'?JSON.parse(JSON.stringify(state.gallery.seriesStyles)):{},annotations:JSON.parse(JSON.stringify(state.gallery.annotations||[])),pieLabelPos:JSON.parse(JSON.stringify(state.gallery.pieLabelPos||{})),pieOutLabelPos:JSON.parse(JSON.stringify(state.gallery.pieOutLabelPos||{}))};
  download(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}),'SimpleSciPlot_图参数.json');toast('图参数已导出（风格类设置，不含数据）')}
async function galleryImportStyle(file){try{var obj=JSON.parse(await readAsText(file));
    if(obj.protocol==='sp1'||(obj.meta&&obj.meta.chartType&&obj.colors&&Array.isArray(obj.colors.series))){
      applySp1SpecToGallery(obj);state.gallery.seriesStyles={};clearModuleSeriesStyles();ensureGalleryPositions();renderGalleryStudioLayers();renderGalleryStudioProperties();renderGalleryStudioCanvas();syncGalleryQuickControls();toast('已套用 StyleGrab 样式（sp1）');return;
    }
    if(obj.type!=='foodlab-gallery-style'||!obj.settings)throw new Error('不是图参数文件');
    Object.assign(state.gallery.settings,obj.settings);
    if(Array.isArray(obj.palette)&&obj.palette.length){state.gallery.palette=obj.palette}
    state.gallery.seriesStyles={};clearModuleSeriesStyles();
    // v1.9.81：导入后按系列数补齐配色，避免旧参数里颜色数少于组数时多条曲线挤成同一色；
    // v2 参数文件携带 seriesStyles（含每系列独立设置的填充色等），一并恢复。
    var _names=galleryStudioSeriesNames();var _def=(typeof templates!=='undefined'&&templates.foodchem)?templates.foodchem.colors:[];
    while(state.gallery.palette.length<_names.length&&_def.length){state.gallery.palette.push(_def[state.gallery.palette.length%_def.length])}
    // v1.9.85：seriesStyles.color 就是图上真实颜色，必须恢复，否则按 palette 覆盖会把自定义组色洗掉。
    if(obj.seriesStyles&&typeof obj.seriesStyles==='object'&&Object.keys(obj.seriesStyles).length){
      var _restored={};
      Object.keys(obj.seriesStyles).forEach(function(k){var i=Number(k);if(!Number.isFinite(i)||i<0||i>=_names.length)return;var src=obj.seriesStyles[k];if(!src||typeof src!=='object')return;var own=Object.assign({},src);if(typeof own.color!=='string'||!own.color)own.color=state.gallery.palette[i%state.gallery.palette.length];_restored[i]=own});
      // 旧版文件（1.9.82 之前）会把三组都写成同一个灰；此时若 palette 本身是多色，以 palette 为准修正。
      var _ck=Object.keys(_restored);
      var _vals=_ck.map(function(k){return String(_restored[k].color).toLowerCase()});
      var _uniq=Array.from(new Set(_vals));
      if(_ck.length>1&&_uniq.length===1&&state.gallery.palette.length>1){_ck.forEach(function(k){_restored[k].color=state.gallery.palette[Number(k)%state.gallery.palette.length]})}
      state.gallery.seriesStyles=_restored;
    }
    // v1.9.163：标注、饼图标签位置同属图片参数，一并恢复。
    if(obj.annotations!==undefined)state.gallery.annotations=JSON.parse(JSON.stringify(obj.annotations||[]));
    if(obj.pieLabelPos&&typeof obj.pieLabelPos==='object')state.gallery.pieLabelPos=JSON.parse(JSON.stringify(obj.pieLabelPos));
    if(obj.pieOutLabelPos&&typeof obj.pieOutLabelPos==='object')state.gallery.pieOutLabelPos=JSON.parse(JSON.stringify(obj.pieOutLabelPos));
    ensureGalleryPositions();renderGalleryStudioLayers();renderGalleryStudioProperties();renderGalleryStudioCanvas();syncGalleryQuickControls();toast('图参数已套用')}
  catch(err){toast('导入失败：'+(err.message||''))}}
// sp1 spec → 画廊模式图参数
function applySp1SpecToGallery(spec){
  var s=state.gallery.settings,W=Number(s.width)||980;
  var c=spec.colors||{},st=spec.strokes||{},t=spec.text||{},tk=spec.ticks||{},g=spec.grid||{},lg=spec.legend||{},fr=spec.frame||{},mk=spec.markers||{};
  function px(u,d){var n=Number(u);return isFinite(n)?Math.round(n*W*100)/100:d}
  if(Array.isArray(c.series)&&c.series.length)state.gallery.palette=c.series.slice(0,12).map(String);
  if(c.background)s.background=c.background;
  if(c.axis){s.axisColor=c.axis;s.frameColor=c.axis}
  if(c.text){s.titleColor=c.text;s.xTitleColor=c.text;s.yTitleColor=c.text;s.xTickColor=c.text;s.yTickColor=c.text}
  if(c.grid)s.gridColor=c.grid;
  if(st.axis!=null)s.axisWidth=px(st.axis,s.axisWidth);
  if(st.series!=null)s.lineWidth=px(st.series,s.lineWidth);
  if(st.grid!=null)s.gridWidth=px(st.grid,s.gridWidth);
  if(t.title!=null)s.titleSize=px(t.title,s.titleSize);
  if(t.axisTitle!=null){s.xTitleSize=px(t.axisTitle,s.xTitleSize);s.yTitleSize=px(t.axisTitle,s.yTitleSize)}
  if(t.tickLabel!=null){s.xTickSize=px(t.tickLabel,s.xTickSize);s.yTickSize=px(t.tickLabel,s.yTickSize)}
  if(t.legend!=null)s.legendFontSize=px(t.legend,s.legendFontSize);
  if(t.family==='serif')s.fontEnglish='Times New Roman';else if(t.family==='condensed')s.fontEnglish='Arial Narrow';else if(t.family)s.fontEnglish='Arial';
  if(tk.length!=null)s.tickLength=px(tk.length,s.tickLength);
  if(g.mode){s.gridEnabled=(g.mode==='h'||g.mode==='both');s.gridVertical=(g.mode==='v'||g.mode==='both')}
  // 只在明确检测到图例时开启；false 不强制关闭，避免覆盖用户手动开启的图例
  if(lg.visible===true)s.legend=true;
  if(fr.border!=null)s.frameMode=fr.border?'box':'lb';
  if(mk.shape)s.markerShape=mk.shape;
  if(mk.radius!=null){s.markerSize=px(mk.radius,s.markerSize);s.pointSize=px(mk.radius,s.pointSize)}
  if(spec.specific&&spec.specific.line&&spec.specific.line.markerFill)s.markerFill=spec.specific.line.markerFill;
}
function galleryPropGroup(items){return items.join('')}
function gColor(k,l){return gWrap(l,k,`<input data-gsetting="${k}" type="color" value="${state.gallery.settings[k]}">`)}
function gHeatColor(k,l){const v=state.gallery.settings[k];return `<div class="field heat-color-field"><label><span>${l}</span><output data-gout="${k}">${esc(paintLabel(v))}</output></label><div class="color-pair"><input data-gsetting="${k}" type="color" value="${v}"><input data-gsetting="${k}" data-color-text="${k}" type="text" value="${v}" maxlength="120" spellcheck="false"></div></div>`}
function heatmapPalettePreview(){const s=state.gallery.settings;return `<div class="heatmap-palette-preview"><span style="background:${s.heatmapLowColor}">−1</span><span style="background:${s.heatmapMidColor};color:#333">0</span><span style="background:${s.heatmapHighColor}">+1</span><span style="background:${s.heatmapDiagonalColor}">对角</span></div>`}
function applyHeatmapPalette(name){const preset=HEATMAP_PALETTES[name];if(!preset||name==='custom')return;const s=state.gallery.settings;s.heatmapLowColor=preset.low;s.heatmapMidColor=preset.mid;s.heatmapHighColor=preset.high;s.heatmapDiagonalColor=preset.diagonal}
function applyRadarTheme(name){const preset=RADAR_THEMES[name]||RADAR_THEMES.rose,s=state.gallery.settings;s.radarTheme=name in RADAR_THEMES?name:'rose';s.radarGridColor=preset.grid;s.radarSpokeColor=preset.spoke;s.radarBandMode='theme-gradient'}

function bindGalleryStudioPropertyInputs(){
  const applySetting=el=>{
    const key=el.dataset.gsetting;if(!key)return;
    let v=el.type==='checkbox'?el.checked:el.value;if(['range','number'].includes(el.type))v=Number(v);
    // v0.19.0: KDE 的这几个开关是“是/否”下拉，需要把字符串转成真正的布尔值。
    if(['kdeFillEnabled','kdeShowRug','kdeHistAutoBins'].includes(key))v=(v===true||v==='true'||v==='1');
    // pieBorderColor 允许留空（留空=跟随扇区色），所以 data-color-text 校验放行空值
    if(el.dataset.colorText && !isPaintValue(String(v)) && !(key==='pieBorderColor' && String(v).trim()===''))return;
    state.gallery.settings[key]=v;
    // v1.9.148：切到环形热图时补成行 + 列聚类，保证行树和列树同时出现（可再改回）。
    if(key==='heatmapBeautyStyle'&&v==='circular'&&state.gallery.settings.heatmapCluster==='rows')state.gallery.settings.heatmapCluster='both';
    // v1.9.120：用户手动改过雷达填充/标记后，不再执行旧项目的一次性迁移。
    if(key==='radarFill')state.gallery.settings.radarDefaultsV120=true;
    if(key==='colorScheme'){
      state.gallery.palette=[...(templates[v]?.colors||templates.foodchem.colors)];
      // v1.9.119：换配色只换颜色，保留用户已经调好的线宽 / 边框 / 点大小等，
      // 之前这里直接把 seriesStyles 清空，导致"调好线宽换个颜色又变回默认"。
      const n=galleryStudioSeriesNames().length;
      for(let i=0;i<n;i++){const st=getGallerySeriesStyle(i);st.color=state.gallery.palette[i%state.gallery.palette.length];}
    }
    if(key==='heatmapPalette')applyHeatmapPalette(v);
    if(key==='radarTheme')applyRadarTheme(v);
    if(['heatmapLowColor','heatmapMidColor','heatmapHighColor','heatmapDiagonalColor'].includes(key))state.gallery.settings.heatmapPalette='custom';
    if(key==='panelPreset')applyGalleryCanvasPreset(v);
    if(key==='legendOrientation')state.gallery.settings.legendColumns=v==='vertical'?1:Math.max(2,Math.min(galleryStudioSeriesNames().length||3,3));
    // v0.19.0: 图形专属面板（核密度曲线 / 直方图 / 箱线图…）里的线宽、透明度、
    // 点大小，渲染时读的是“每系列”的值。如果只改全局设置，控件看起来就是没反应，
    // 所以这里一次性同步到全部系列。
    if(['lineWidth','opacity','pointSize'].includes(key)){const n=galleryStudioSeriesNames().length;for(let i=0;i<n;i++){const st=getGallerySeriesStyle(i);st[key]=v}}
    // v1.9.117：饼图全局「边框粗细（全部系列）」，一键同步到所有扇区
    if(key==='pieBorderWidth'){const n=galleryStudioSeriesNames().length;for(let i=0;i<n;i++){const st=getGallerySeriesStyle(i);st.lineWidth=v}}
    if(key==='pieBorderColor'){const n=galleryStudioSeriesNames().length;for(let i=0;i<n;i++){const st=getGallerySeriesStyle(i);st.borderColor=v||undefined}}
    analyzeGalleryData();renderGalleryStudioCanvas();syncGalleryQuickControls();
    $$(`[data-gsetting="${key}"]`).forEach(peer=>{
      if(peer!==el&&peer.type!=='checkbox'){
        // pieBorderColor 留空=跟随扇区色，但 type="color" 不接受空值，用占位色显示
        if(key==='pieBorderColor' && peer.type==='color' && !state.gallery.settings[key])peer.value='#333333';
        else{peer.value=state.gallery.settings[key];if(peer.dataset.paintNative)refreshPaintChip(peer)}
      }
    });
    $$(`[data-gout="${key}"]`).forEach(out=>out.textContent=paintLabel(state.gallery.settings[key]));
    if(['heatmapPalette','heatmapBeautyStyle','heatmapMantelColorMode','radarRingPalette','statMethod','boxQuartileMethod','boxWhiskerMethod','boxWhiskerPercentile','correlationMethod','kdeDisplayMode','kdeBandwidthMode','kdeFillEnabled','kdeShowRug','kdeHistAutoBins','kdeHistEnabled','kdeHistColorMode','scatterFitMode','showRegression','scatterFitBand','scatterStatsColorMode','stackedValueColorMode','stackErrorMode','stackParallelMode','heatmapValueColorMode','heatmapStarColorMode','heatmapGroupLabelColorMode','heatmapShowGroupNames','pieLabelMode','sankeyLinkColorMode','sankeyNodeFillMode'].includes(key))renderGalleryStudioProperties();
  };
  $$('[data-gsetting]').forEach(el=>{el.addEventListener('input',()=>applySetting(el));el.addEventListener('change',()=>applySetting(el))});
  // v1.9.88: 合并后的「怎么标」下拉一次写入标记方式 + 标记内容两个键。
  $$('[data-gsig-style]').forEach(el=>el.addEventListener('change',()=>{
    const [d,l]=String(el.value).split('|'),s=state.gallery.settings;
    s.significanceDisplay=d;s.significanceLabelMode=l||'stars';
    renderGalleryStudioCanvas();renderGalleryStudioProperties();
  }));
  $('#radarTransposeBtn')?.addEventListener('click',()=>{if(state.gallery.type!=='radar')return;state.gallery.rows=state.gallery.rows.map(r=>({Group:r.Indicator,Indicator:r.Group,Value:r.Value}));renderGalleryStudioCanvas();renderGalleryStudioProperties();syncGalleryQuickControls()});
  $$('[data-gorientation]').forEach(btn=>btn.addEventListener('click',()=>{
    const key=btn.dataset.gorientation,value=btn.dataset.orientationValue;state.gallery.settings[key]=value;if(key==='legendOrientation')state.gallery.settings.legendColumns=value==='vertical'?1:Math.max(2,Math.min(galleryStudioSeriesNames().length||3,3));renderGalleryStudioProperties();renderGalleryStudioCanvas();
  }));
  $$('[data-gseries-setting]').forEach(el=>{
    const applySeriesSetting=()=>{
      const [idx,key]=el.dataset.gseriesSetting.split(':'),style=getGallerySeriesStyle(Number(idx));
      let v=el.value;const remove=el.type==='number'&&String(el.value).trim()==='';
      if(el.type==='range'||(el.type==='number'&&!remove))v=Number(v);
      if(remove)delete style[key];else style[key]=v;
      if(key==='color')state.gallery.palette[Number(idx)]=v;
      renderGalleryStudioCanvas();const out=$(`[data-gseries-out="${idx}:${key}"]`);if(out)out.textContent=paintLabel(v);
    };
    el.addEventListener('input',applySeriesSetting);el.addEventListener('change',applySeriesSetting);
  });
  $$('[data-gpalette]').forEach(el=>el.addEventListener('input',()=>{const i=Number(el.dataset.gpalette);state.gallery.palette[i]=el.value;getGallerySeriesStyle(i).color=el.value;renderGalleryStudioCanvas()}));
  $$('[data-gseries-select]').forEach(el=>el.addEventListener('click',()=>{state.gallery.selected='series';state.gallery.selectedSeries=Number(el.dataset.gseriesSelect);renderGalleryStudioLayers();renderGalleryStudioProperties();highlightGalleryObject()}));
  $$('[data-action="gallery-save-palette"]').forEach(b=>b.addEventListener('click',galleryExportPalette));
  $$('[data-action="gallery-load-palette"]').forEach(b=>b.addEventListener('click',()=>$('#galleryPaletteFile')?.click()));
  $$('[data-action="gallery-paste-hex"]').forEach(b=>b.addEventListener('click',()=>galleryApplyHexString(prompt('粘贴一行 HEX（逗号分隔，例：#7B95C6,#49C2D9）：')||'')));
  const gpf=$('#galleryPaletteFile');if(gpf)gpf.onchange=e=>{const f=e.target.files[0];if(f)galleryImportPalette(f);gpf.value=''};
  $$('[data-action="gallery-save-style"]').forEach(b=>b.addEventListener('click',galleryExportStyle));
  $$('[data-action="gallery-load-style"]').forEach(b=>b.addEventListener('click',()=>$('#galleryStyleFile')?.click()));
  $$('[data-action="radar-ring-reset"]').forEach(b=>b.addEventListener('click',()=>{const s=state.gallery.settings;Object.keys(s).forEach(k=>{if(/^radarRingColor\d+$/.test(k))delete s[k]});renderGalleryStudioProperties();renderGalleryStudioCanvas()}));
  if(!window.__radarRingPickBound){
    window.__radarRingPickBound=true;
    document.addEventListener('click',e=>{
      const sec=e.target&&e.target.closest?e.target.closest('[data-radar-sector]'):null;
      if(!sec||state.chart.mode!=='gallery'||state.gallery.type!=='radar')return;
      e.stopPropagation();e.preventDefault();
      const i=Number(sec.getAttribute('data-radar-sector'));state.gallery.selected='radar-beauty';renderGalleryStudioProperties();
      const input=document.querySelector(`[data-gsetting="radarRingColor${i}"]`);
      if(input){input.scrollIntoView({block:'center'});input.focus();input.click()}
    },true);
  }
  const gsf=$('#galleryStyleFile');if(gsf)gsf.onchange=e=>{const f=e.target.files[0];if(f)galleryImportStyle(f);gsf.value=''};
  const gmna=$('#galleryMethodNoteArea');if(gmna)gmna.oninput=()=>{state.gallery.settings.methodNoteCopy=gmna.value};
  const grg=$('#galleryRegenMethodNote');if(grg)grg.onclick=()=>{delete state.gallery.settings.methodNoteCopy;renderGalleryStudioProperties()};
  const gcp=$('#galleryCopyMethodNote');if(gcp)gcp.onclick=()=>{const a=$('#galleryMethodNoteArea');if(a&&navigator.clipboard)navigator.clipboard.writeText(a.value).then(()=>toast('已复制方法说明')).catch(()=>{})};
}
function applyGalleryCanvasPreset(value){
  const s=state.gallery.settings,map={normal:[980,660],small:[760,540],square:[700,700],wide:[1080,620],tall:[820,760]};if(!map[value])return;
  const [nw,nh]=map[value],rx=nw/s.width,ry=nh/s.height;s.titleX*=rx;s.titleY*=ry;s.subtitleX*=rx;s.subtitleY*=ry;s.xTitleX*=rx;s.xTitleY*=ry;s.yTitleX*=rx;s.yTitleY*=ry;s.legendX*=rx;s.legendY*=ry;s.legendFrameX*=rx;s.legendFrameY*=ry;s.methodNoteX*=rx;s.methodNoteY*=ry;s.width=nw;s.height=nh;
}

function syncQuickControls(){
  const s=state.chart.settings,ids={quickEnglishFont:s.fontEnglish,quickChineseFont:s.fontChinese,quickFontWeight:String(s.globalFontWeight),quickCanvasPreset:s.panelPreset,quickDpi:String(s.pngDpi),quickCanvasWidth:s.canvasWidth,quickCanvasHeight:s.canvasHeight,quickExportPad:String(s.exportPadding??8)};
  Object.entries(ids).forEach(([id,v])=>{const el=$('#'+id);if(el&&document.activeElement!==el)el.value=v});
  [['quickTitleVisible','titleVisible'],['quickXTitleVisible','xTitleVisible'],['quickYTitleVisible','yTitleVisible']].forEach(([id,key])=>{const el=$('#'+id);if(el)el.checked=s[key]!==false});
  const badge=$('#canvasStatus');if(badge)badge.textContent=`${s.canvasWidth} × ${s.canvasHeight} px · ${s.pngDpi} dpi`;
}

function renderMappingSelect(){
  const select=$('#xFactorSelect'),d=state.design;
  select.innerHTML=`<option value="A">${esc(d.factorAName||'因素 A')}</option>`+(d.designType==='two'?`<option value="B">${esc(d.factorBName||'因素 B')}</option>`:'');
  if(d.designType==='one')state.chart.xFactor='A';select.value=state.chart.xFactor;
}

function chartGroups(){return getChartModel().groups}
function chartXs(){return getChartModel().xvals}

function chartDimensions(){
  const s=state.chart.settings;
  let W=Number(s.canvasWidth)||980,H=Number(s.canvasHeight)||660;
  if(s.panelPreset==='small'){W=760;H=540}
  else if(s.panelPreset==='square'){W=700;H=700}
  else if(s.panelPreset==='wide'){W=1080;H=620}
  else if(s.panelPreset==='tall'){W=820;H=760}
  return {W,H};
}
function xBaseAt(i,xStep,M){ return M.l+(i+.5)*xStep; }
function seriesOffset(gi,groupCount){
  const span=Number(state.chart.settings.lineOffset)||0;
  if(groupCount<=1||span===0) return 0;
  return ((gi-(groupCount-1)/2)/(groupCount-1||1))*span;
}
function smoothPath(coords){
  if(coords.length<3) return coords.map((p,i)=>(i?'L':'M')+p[0]+','+p[1]).join(' ');
  let d=`M${coords[0][0]},${coords[0][1]}`;
  for(let i=0;i<coords.length-1;i++){
    const p0=coords[i-1]||coords[i], p1=coords[i], p2=coords[i+1], p3=coords[i+2]||p2;
    const cp1x=p1[0]+(p2[0]-p0[0])/6, cp1y=p1[1]+(p2[1]-p0[1])/6;
    const cp2x=p2[0]-(p3[0]-p1[0])/6, cp2y=p2[1]-(p3[1]-p1[1])/6;
    d+=` C${cp1x},${cp1y} ${cp2x},${cp2y} ${p2[0]},${p2[1]}`;
  }
  return d;
}
const TIME_UNIT_SECONDS={s:1,min:60,h:3600};
function timeUnitLabel(unit){return unit==='s'?'s':unit==='min'?'min':unit==='h'?'h':''}
function detectTimeUnitFromText(text){
  const t=String(text||'').trim();
  if(/(?:\(|（|\[)\s*(?:min|mins|minute|minutes|分钟)\s*(?:\)|）|\])/i.test(t)||/\b(?:min|mins|minute|minutes)\b/i.test(t)||/分钟/.test(t))return'min';
  if(/(?:\(|（|\[)\s*(?:h|hr|hrs|hour|hours|小时)\s*(?:\)|）|\])/i.test(t)||/\b(?:h|hr|hrs|hour|hours)\b/i.test(t)||/小时/.test(t))return'h';
  if(/(?:\(|（|\[)\s*(?:s|sec|secs|second|seconds|秒)\s*(?:\)|）|\])/i.test(t)||/\b(?:sec|secs|second|seconds)\b/i.test(t)||/秒/.test(t))return's';
  return null;
}
function xSourceUnit(){
  const s=state.chart.settings;
  if(['s','min','h'].includes(s.xUnitSource))return s.xUnitSource;
  return detectTimeUnitFromText(s.xTitle)||detectTimeUnitFromText(state.design.factorAName);
}
function numericChartXs(){return chartXs().map(Number).filter(Number.isFinite)}
function xTargetUnit(){
  const s=state.chart.settings,source=xSourceUnit();if(!source)return null;
  if(['s','min','h'].includes(s.xUnitTarget))return s.xUnitTarget;
  if(s.xUnitTarget!=='auto')return source;
  const vals=numericChartXs();if(!vals.length)return source;
  const maxSeconds=Math.max(...vals.map(v=>Math.abs(v)))*TIME_UNIT_SECONDS[source];
  if(maxSeconds>=7200)return'h';
  if(maxSeconds>=120)return'min';
  return's';
}
function convertXValue(raw){
  const n=Number(raw),source=xSourceUnit(),target=xTargetUnit();
  if(!Number.isFinite(n)||!source||!target||source===target)return raw;
  return n*TIME_UNIT_SECONDS[source]/TIME_UNIT_SECONDS[target];
}
function formatXTick(raw){const source=xSourceUnit(),target=xTargetUnit();if(!source||!target||source===target)return String(raw);const v=convertXValue(raw);return Number.isFinite(Number(v))?formatNumber(Number(v),2):String(v)}
function niceAxisStep(span,segments=6){const raw=Math.abs(span)/(Math.max(1,segments)||1);if(!Number.isFinite(raw)||raw===0)return 1;const power=Math.pow(10,Math.floor(Math.log10(raw))),n=raw/power;const nice=n<=1?1:n<=2?2:n<=2.5?2.5:n<=5?5:10;return nice*power}
function axisDecimalsForStep(step){if(!Number.isFinite(step)||step===0)return 0;return Math.max(0,Math.min(6,-Math.floor(Math.log10(Math.abs(step)))+(Math.abs(step/Math.pow(10,Math.floor(Math.log10(Math.abs(step))))-2.5)<1e-9?1:0)))}
function formatAxisNumber(v,mode='auto',step=null,round=false){if(!Number.isFinite(Number(v)))return String(v);let d=mode==='auto'?axisDecimalsForStep(step||1):Number(mode);if(round)d=0;return Number(v).toFixed(clamp(d,0,6)).replace(/\.0+$/,'').replace(/(\.\d*?)0+$/,'$1')}
function experimentXAxisConfig(xvals,M,plotW){
  const s=state.chart.settings,key=[chartDataVersion,M.l,plotW,s.xScaleMode,s.xAxisMin,s.xAxisMax,s.xAxisSegments,s.xTickRound,s.xUnitSource,s.xUnitTarget,s.xTitle,s.xScale,s.xTickStep].join('|');
  if(xAxisConfigMemo.key===key)return xAxisConfigMemo.value;
  const nums=xvals.map(v=>Number(convertXValue(v))),numeric=isLineLike()&&nums.every(Number.isFinite)&&nums.length>1;
  if(!numeric){xAxisConfigMemo={key,value:null};return null}
  let dataMin=Infinity,dataMax=-Infinity;for(const n of nums){if(n<dataMin)dataMin=n;if(n>dataMax)dataMax=n}
  let segments=clamp(Math.round(Number(s.xAxisSegments)||10),1,40),min=s.xScaleMode==='manual'&&Number.isFinite(Number(s.xAxisMin))?Number(s.xAxisMin):dataMin,max=s.xScaleMode==='manual'&&Number.isFinite(Number(s.xAxisMax))?Number(s.xAxisMax):dataMax;
  // v0.17.0: log10 X axis for line/curve (time courses that span decades).
  if(s.xScale==='log'&&!state.chart.breakAxis&&!axisLogUnusableValues(nums).length){
    const ext=axisLogExtent(nums,s.xScaleMode==='manual'?s.xAxisMin:null,s.xScaleMode==='manual'?s.xAxisMax:null);
    if(ext){
      const lo=Math.log10(ext.min),hi=Math.log10(ext.max),span=(hi-lo)||1;
      const pos=v=>M.l+(Math.log10(Math.max(Number(v),ext.min*1e-6))-lo)/span*plotW;
      let ticks=logTicksWithin(ext.min,ext.max);
      const tickStep=axisStepFromSetting(s.xTickStep);
      if(tickStep&&isPowerOfTen(tickStep)){const k=Math.max(1,Math.round(Math.log10(tickStep)));ticks=ticks.filter((_,i)=>i%k===0)}
      const value={min:ext.min,max:ext.max,segments,step:null,pos,ticks,nums,log:true};
      xAxisConfigMemo={key,value};return value;
    }
  }
  if(max<=min)max=min+1;let step=(max-min)/segments;
  if(s.xTickRound){step=niceAxisStep(max-min,segments);if(s.xScaleMode!=='manual'){min=Math.floor(min/step)*step;max=Math.ceil(max/step)*step;segments=Math.max(1,Math.round((max-min)/step))}else step=(max-min)/segments}
  const pos=v=>M.l+(Number(v)-min)/(max-min||1)*plotW,ticks=Array.from({length:segments+1},(_,i)=>min+(max-min)*i/segments),value={min,max,segments,step,pos,ticks,nums};
  xAxisConfigMemo={key,value};return value;
}
function experimentXPosition(raw,index,xvals,M,plotW){const cfg=experimentXAxisConfig(xvals,M,plotW);return cfg?cfg.pos(Number(convertXValue(raw))):xBaseAt(index,plotW/xvals.length,M)}
function experimentXAxisTickObjects(xvals,M,plotW){const cfg=experimentXAxisConfig(xvals,M,plotW),s=state.chart.settings;if(cfg){const logX=!!cfg.log;return cfg.ticks.map((v,i)=>({x:cfg.pos(v),label:logX?formatLogTick(v):formatAxisNumber(v,s.xTickDecimals,cfg.step,s.xTickRound),i}))}const xStep=plotW/xvals.length;return visibleXTickIndices(xvals).map((idx,j)=>({x:M.l+(idx+.5)*xStep,label:formatXTick(xvals[idx]),i:j,index:idx}))}
function convertedXTitle(){
  const s=state.chart.settings,source=xSourceUnit(),target=xTargetUnit(),title=String(s.xTitle||'');
  if(!source||!target||source===target)return title;
  const label=timeUnitLabel(target);
  const parenthetical={s:/(\(|（|\[)\s*(?:s|sec|secs|second|seconds|秒)\s*(\)|）|\])/i,min:/(\(|（|\[)\s*(?:min|mins|minute|minutes|分钟)\s*(\)|）|\])/i,h:/(\(|（|\[)\s*(?:h|hr|hrs|hour|hours|小时)\s*(\)|）|\])/i}[source];
  if(parenthetical.test(title))return title.replace(parenthetical,(_,a,b)=>`${a}${label}${b}`);
  const plain={s:/\b(?:sec|secs|second|seconds)\b|秒/i,min:/\b(?:min|mins|minute|minutes)\b|分钟/i,h:/\b(?:h|hr|hrs|hour|hours)\b|小时/i}[source];
  return plain.test(title)?title.replace(plain,label):`${title} (${label})`;
}
function xUnitStatusText(){const source=xSourceUnit(),target=xTargetUnit();if(!source)return'未识别到时间单位；可手动指定原单位。';return source===target?`当前保持 ${timeUnitLabel(source)}。`:`当前显示换算：${timeUnitLabel(source)} → ${timeUnitLabel(target)}（仅改变坐标显示，不改原始数据）。`}
function automaticXTickRotation(labels){
  const s=state.chart.settings;if(!s.xTickAutoRotate)return Number(s.xTickRotation)||0;
  const {W}=chartDimensions(),plotW=W-106-80,count=Math.max(1,labels.length),spacing=plotW/Math.max(1,count-1),font=Number(s.xTickSize)||12;
  const maxWidth=Math.max(...labels.map(t=>String(t).length*font*.58),0);
  if(count>=9&&(maxWidth>spacing*.5||Math.max(...labels.map(t=>String(t).length),0)>=6))return maxWidth>spacing*1.05?-60:-45;
  if(maxWidth>spacing*.9)return-45;
  return 0;
}
function xTickLayout(text,i){
  const s=state.chart.settings,labels=visibleXTickIndices(chartXs()).map(idx=>formatXTick(chartXs()[idx]));
  const rotate=automaticXTickRotation(labels);
  const autoStagger=!s.xTickAutoRotate&&(s.xTickStagger||String(text).length>8||chartXs().length>8);
  const dy=autoStagger&&rotate===0?((i%2)*14):0;
  const anchor=rotate<0?'end':rotate>0?'start':'middle';
  return {rotate,dy,anchor};
}
function visibleXTickIndices(xvals,maxTicks=12){
  const n=xvals.length;if(n<=maxTicks)return xvals.map((_,i)=>i);
  const step=Math.max(1,Math.ceil((n-1)/(maxTicks-1))),indices=[];
  for(let i=0;i<n;i+=step)indices.push(i);if(indices.at(-1)!==n-1)indices.push(n-1);return indices;
}

function fontStack(){
  const s=state.chart.settings;
  const en=String(s.fontEnglish||'Arial').replace(/'/g,"\'");
  const zh=String(s.fontChinese||'Microsoft YaHei').replace(/'/g,"\'");
  return `'${en}','${zh}',sans-serif`;
}
function ensurePalette(count){
  while(state.chart.palette.length<count){
    const i=state.chart.palette.length;
    const hue=(i*137.508+28)%360;
    state.chart.palette.push(hslToHex(hue,52,48));
  }
}
function hslToHex(h,s,l){
  s/=100;l/=100;const c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs((h/60)%2-1)),m=l-c/2;let r=0,g=0,b=0;
  if(h<60){r=c;g=x}else if(h<120){r=x;g=c}else if(h<180){g=c;b=x}else if(h<240){g=x;b=c}else if(h<300){r=x;b=c}else{r=c;b=x}
  return '#'+[r,g,b].map(v=>Math.round((v+m)*255).toString(16).padStart(2,'0')).join('');
}
function setCanvasSize(newW,newH){
  const s=state.chart.settings,oldW=Number(s.canvasWidth)||980,oldH=Number(s.canvasHeight)||660;
  newW=clamp(Number(newW)||oldW,500,1800);newH=clamp(Number(newH)||oldH,400,1200);
  const rx=newW/oldW,ry=newH/oldH;
  ['titleX','subtitleX','xTitleX','yTitleX'].forEach(k=>s[k]*=rx);['titleY','subtitleY','xTitleY','yTitleY'].forEach(k=>s[k]*=ry);
  state.chart.legend.x*=rx;state.chart.legend.y*=ry;state.chart.legendFrame.x*=rx;state.chart.legendFrame.y*=ry;
  if(!state.chart.legendFrame.autoSize){state.chart.legendFrame.width*=rx;state.chart.legendFrame.height*=ry}
  s.canvasWidth=Math.round(newW);s.canvasHeight=Math.round(newH);
}
function applyCanvasPreset(value){
  const map={normal:[980,660],small:[760,540],square:[700,700],wide:[1080,620],tall:[820,760]};
  if(map[value])setCanvasSize(map[value][0],map[value][1]);
}

function renderLayers(){
  const isWf=state.chart.type==='waterfall',isB3=state.chart.type==='bar3d';const gs=chartGroups();const layers=[['section','基础对象'],['title','图题','base'],['subtitle','副标题','base'],['typography','中英文字体','base'],['canvas','画布与清晰度','base'],['legend','图例内容','base'],['legend-frame','图例边框','base'],['axis-y','Y 轴与纵标题','base'],['axis-x','X 轴与横标题','base'],['frame','图片边框','base'],['background','背景','base'],['palette','配色参数','base'],['style','图片参数','base'],['methodnote','方法说明','base'],['section','数据对象']];
  gs.forEach((g,i)=>layers.push([`series:${i}`,`数据系列 · ${g}`,'series']));
  if(state.chart.type!=='curve'&&!isWf){layers.push(['error','误差棒','special']);if(!isB3&&!state.analysis?.continuous)layers.push(['letters','显著性字母','special'])}
  if(state.chart.annotations.length){layers.push(['section','标注对象']);state.chart.annotations.forEach((a,i)=>layers.push([`annotation:${a.id}`,`${annotationTypeLabel(a.type)} ${i+1}`,'special']))}
  if(isWf)layers.push(['section','图形专属'],['wf-axes','坐标轴与网格线','special'],['wf-rotate','旋转与角度','special'],['wf-curves','层曲线与填充','special'],['axis-z','Z 轴与标题','special']);
  if(isB3)layers.push(['section','图形专属'],['b3-axes','坐标轴与网格线','special'],['b3-rotate','旋转与角度','special'],['b3-colors','柱体形状与颜色','special'],['axis-z','Z 轴与标题','special']);
  $('#layersList').innerHTML=layers.map(item=>{if(item[0]==='section')return`<div class="layer-section-label">${item[1]}</div>`;const[id,name,kind]=item;return`<button class="layer-item ${selectedMatches(id)?'active':''}" data-layer="${esc(id)}"><span class="layer-dot"></span>${esc(name)}<span class="layer-tag ${kind==='special'?'special':''}">${kind==='special'?'专属':'基础'}</span></button>`}).join('');
  $$('[data-layer]').forEach(b=>b.addEventListener('click',()=>selectObject(b.dataset.layer)));
}
function selectedMatches(id){if(id.startsWith('series:'))return state.chart.selected==='series'&&Number(id.split(':')[1])===state.chart.selectedSeries;if(id.startsWith('annotation:'))return state.chart.selected===id;return state.chart.selected===id}
function annotationTypeLabel(type){return type==='text'?'文字框':type==='arrow'?'箭头':type==='guide'?'辅助线':type==='peak'?'峰值':'标注'}
function selectObject(id,seriesIndex=null){
  if(id.startsWith('series:')){state.chart.selected='series';state.chart.selectedSeries=Number(id.split(':')[1])}
  else if(id.startsWith('annotation:')){state.chart.selected=id;state.chart.selectedAnnotation=id.split(':')[1]}
  else{state.chart.selected=id;if(seriesIndex!=null)state.chart.selectedSeries=Number(seriesIndex)}
  renderLayers();renderProperties();
  $$('#chartStage .chart-object').forEach(el=>el.classList.toggle('object-selected',el.dataset.object===state.chart.selected&&(state.chart.selected!=='series'||Number(el.dataset.series)===state.chart.selectedSeries)));
}

const SERIES_MARKERS=['circle','square','triangle','triangleDown','diamond','star','pentagon','hexagon','plus','cross'];
function seriesStyleKey(index){
  const groups=chartGroups();
  return String(groups[index]??`Series ${index+1}`);
}
function defaultSeriesStyle(index){
  const s=state.chart.settings;
  // 3D 瀑布图默认用圆（球状标记），普通折线图按系列轮换形状
  const shape=state.chart.type==='waterfall'?'circle':SERIES_MARKERS[index%SERIES_MARKERS.length];
  return {lineWidth:s.lineWidth,markerSize:s.markerSize,markerShape:shape,markerFill:s.markerFill,showMarker:true,barLine:true};
}
function getSeriesStyle(index){
  if(!state.chart.seriesStyles||typeof state.chart.seriesStyles!=='object')state.chart.seriesStyles={};
  const key=seriesStyleKey(index);
  if(!state.chart.seriesStyles[key])state.chart.seriesStyles[key]=defaultSeriesStyle(index);
  return state.chart.seriesStyles[key];
}
function getSeriesSetting(index,key){return getSeriesStyle(index)[key]}
function setSeriesSetting(index,key,value){getSeriesStyle(index)[key]=value}
function ensureSeriesStyles(){const groups=chartGroups();ensurePalette(groups.length);groups.forEach((_,i)=>getSeriesStyle(i))}

function chartBounds(){
  const s=state.chart.settings,vals=(state.chart.type==='curve'?state.chartData.map(d=>d.mean):state.chartData.flatMap(d=>[d.mean-d.error,d.mean+d.error])).filter(Number.isFinite);let min=Math.min(...vals),max=Math.max(...vals);if(!Number.isFinite(min)){min=0;max=1}
  // v0.17.0: log10 Y axis. The extent is snapped to whole decades so the ticks
  // land on 1 / 10 / 100 ..., and it is only used when every value is positive.
  if(s.yScale==='log'&&!state.chart.breakAxis&&!axisLogUnusableValues(vals).length){
    const ext=axisLogExtent(vals,s.yMin,s.yMax);
    if(ext)return{min:ext.min,max:ext.max,log:true};
  }
  const pad=(max-min||1)*.12;min=s.yMin??(min-pad);max=s.yMax??(max+pad);if(max<=min)max=min+1;
  // v0.23.0: grouped bar columns must sit on the x axis. The automatic 12%
  // headroom often pushes min below zero for all-positive data, which left the
  // column bottoms floating above the axis (base = y(max(0,min))). Snap min
  // back to 0 for bar charts when the raw data never goes negative and the
  // user has not set a manual minimum.
  if(state.chart.type==='bar'&&s.yMin==null&&Math.min(...vals)>=0&&min<0)min=0;
  if(state.chart.type==='waterfall'&&s.yMin==null&&Math.min(...vals)>=0&&min<0)min=0;
  if(state.chart.type==='bar3d'&&s.yMin==null&&Math.min(...vals)>=0&&min<0)min=0;
  if(s.yTickRound&&s.yMin==null&&s.yMax==null){const step=niceAxisStep(max-min,s.yAxisSegments||6);min=Math.floor(min/step)*step;max=Math.ceil(max/step)*step}
  return{min,max};
}
function chartYTicks(b){
  const s=state.chart.settings;
  // v0.17.0: on a log axis the ticks are decades (1, 10, 100 ...). The 刻度间隔
  // field is read as "one tick every N decades" so it still means something.
  if(s.yScale==='log'&&!state.chart.breakAxis){
    const ticks=logTicksWithin(b.min,b.max),step=axisStepFromSetting(s.yTickStep);
    if(step&&isPowerOfTen(step)){const k=Math.max(1,Math.round(Math.log10(step)));return ticks.filter((_,i)=>i%k===0)}
    return ticks;
  }
  if(Number.isFinite(s.yTickStep)&&s.yTickStep>0)return makeTicks(b.min,b.max,s.yTickStep,6);
  const n=clamp(Math.round(Number(s.yAxisSegments)||6),1,30);return Array.from({length:n+1},(_,i)=>b.min+(b.max-b.min)*i/n)
}

function renderChart(){
  const {W,H}=chartDimensions(),M={l:106,r:80,t:82,b:105},plotW=W-M.l-M.r,plotH=H-M.t-M.b,s=state.chart.settings,colors=state.chart.palette;
  let svg=`<svg id="paperSvg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="SimpleSciPlot figure" style="font-family:${esc(fontStack())};font-weight:${s.globalFontWeight||400};background:${s.background}"><defs><filter id="legendShadow" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="${s.legendShadowX||0}" dy="${s.legendShadowY||0}" stdDeviation="${s.legendShadowBlur||0}" flood-color="#263238" flood-opacity="${s.legendShadowOpacity??.28}"/></filter><marker id="chartAnnotationArrow" markerWidth="9" markerHeight="9" refX="7.2" refY="3.5" orient="auto" markerUnits="strokeWidth"><path d="M0,0 L0,7 L8,3.5 z" fill="context-stroke"/></marker></defs><rect data-object="background" class="chart-object" width="${W}" height="${H}" fill="${s.background}"/>`;
  if(s.titleVisible&&s.title)svg+=`<text data-object="title" data-drag="title" class="chart-object draggable" x="${s.titleX}" y="${s.titleY}" text-anchor="middle" font-size="${s.titleSize}" font-weight="${s.titleWeight}" fill="${s.titleColor}">${esc(s.title)}</text>`;if(s.subtitleEnabled&&s.subtitle)svg+=`<text data-object="subtitle" data-drag="subtitle" class="chart-object draggable" x="${s.subtitleX}" y="${s.subtitleY}" text-anchor="middle" font-size="${s.subtitleSize}" font-weight="${s.subtitleWeight}" fill="${s.subtitleColor}">${esc(s.subtitle)}</text>`;
  if(!state.chartData.length){svg+=`<text x="${W/2}" y="${H/2}" text-anchor="middle" fill="#87939c">请先导入原始数据并完成统计分析</text></svg>`;$('#chartStage').innerHTML=svg;return}
  const xvals=chartXs(),gs=chartGroups(),bounds=chartBounds();ensureSeriesStyles();
  const isWf=state.chart.type==='waterfall',isB3=state.chart.type==='bar3d';
  if(isWf){const WfM=wfLayout(gs.length,W,H);const WfPW=W-WfM.l-WfM.r,WfPH=H-WfM.t-WfM.b;svg+=renderWaterfall(W,H,WfM,WfPW,WfPH,xvals,gs,colors,bounds);}
  else if(isB3){svg+=renderBar3D(W,H,xvals,gs,colors,bounds);}
  else{svg+=state.chart.breakAxis?renderBrokenPlot(W,H,M,plotW,plotH,xvals,gs,colors):renderNormalPlot(W,H,M,plotW,plotH,xvals,gs,colors,bounds);svg+=renderExperimentAnnotations(M,plotW,plotH,xvals,bounds);svg+=renderLegendFrame(gs,colors);svg+=renderLegend(gs,colors);}
  svg+='</svg>';$('#chartStage').innerHTML=svg;bindChartObjects();bindDraggables();
}

function isLineChart(){return state.chart.type==='line'}
function isCurveChart(){return state.chart.type==='curve'}
function isLineLike(){return isLineChart()||isCurveChart()}
function seriesMarkersVisible(){return isLineLike()&&chartXs().length<=20}
function seriesPath(coords){
  return isCurveChart()||state.chart.settings.lineMode==='smooth'
    ? smoothPath(coords)
    : coords.map((p,i)=>(i?'L':'M')+p[0]+','+p[1]).join(' ');
}
function renderXAxisTopOverlay(M,plotW,axisY,xvals,xStep){
  const s=state.chart.settings;
  const under=Number(s.axisWidth);
  let out=`<g data-object="axis-x" class="chart-object axis-top-overlay" fill="none" stroke-linecap="butt" pointer-events="all"><path d="M${M.l},${axisY} H${M.l+plotW}" stroke="${s.background}" stroke-width="${under}"/><path d="M${M.l},${axisY} H${M.l+plotW}" stroke="${s.axisColor}" stroke-width="${s.axisWidth}"/>`;
  if(s.showXTicks)experimentXAxisTickObjects(xvals,M,plotW).forEach(t=>{out+=`<line x1="${t.x}" x2="${t.x}" y1="${axisY-s.axisWidth/2}" y2="${axisY+s.tickLength}" stroke="${s.axisColor}" stroke-width="${s.axisWidth}"/>`});
  return out+'</g>';
}

function isLogAxisY(){const s=state.chart.settings;return s.yScale==='log'&&!state.chart.breakAxis}
function isLogAxisX(){const s=state.chart.settings;return s.xScale==='log'&&!state.chart.breakAxis}
// v0.17.0: one place that turns a value into a pixel row, so every caller of
// the Y axis (bars, error bars, letters, peak labels, annotations) follows the
// log scale automatically instead of each one needing its own tweak.
function yValueMap(b,plotH,top){
  if(b&&b.log){
    const lo=Math.log10(b.min),hi=Math.log10(b.max),span=(hi-lo)||1;
    return v=>top+(hi-Math.log10(Math.max(Number(v),b.min*1e-6)))/span*plotH;
  }
  return v=>top+(b.max-Number(v))/((b.max-b.min)||1)*plotH;
}
/* ===== v0.89.0 光谱瀑布图（真 3D 坐标盒，Matlab/Origin 风格）=====
 * 三维 (x=波长, y=强度, z=层/时间) 斜投影：
 *   P(nx,ny,k) = 前层矩形 + k*(dx,-dy)
 * 绘制 后墙(淡黄) → 左墙(淡青) → 底面(网格) → 各层片(后→前,实色遮挡) → 三条前棱与刻度。
 */
/* ===== 3D 光谱瀑布图（真 3D 坐标盒，Matlab/Origin 风格）=====
 * X = 前底边（波长/波数/时间）；Y = 前竖边（强度）；Z = 纵深斜边（层）。
 * wfViewDir：right 层向右后（默认）；left 层向左后。
 */
function wfLayout(n,W,H){
  const s=state.chart.settings,K=Math.max(0,n-1);
  let dx=clamp(Number(s.wfLayerDx)||0,0,200),dy=clamp(Number(s.wfLayerDy)||0,0,200);
  const l0=98,r0=108,t0=62,b0=94;
  dx=Math.min(dx,Math.max(0,(W-l0-r0-200))/Math.max(1,K));
  dy=Math.min(dy,Math.max(0,(H-t0-b0-170))/Math.max(1,K));
  const left=s.wfViewDir==='left'?l0+K*dx:l0;
  const right=s.wfViewDir==='left'?r0:r0+K*dx;
  return {l:left,t:t0+K*dy,b:b0,r:right,dx,dy};
}
function wfXScale(xvals){
  const s=state.chart.settings;
  const nums=xvals.map(Number),numeric=nums.length>1&&nums.every(Number.isFinite);
  if(numeric){
    const dLo=Math.min(...nums),dHi=Math.max(...nums);
    let lo=s.xScaleMode==='manual'&&Number.isFinite(+s.xAxisMin)?+s.xAxisMin:dLo;
    let hi=s.xScaleMode==='manual'&&Number.isFinite(+s.xAxisMax)?+s.xAxisMax:dHi;
    if(hi<=lo)hi=lo+1;
    const norm=v=>(Number(v)-lo)/((hi-lo)||1);
    const seg=clamp(Math.round(+s.xAxisSegments)||8,2,20),step=niceAxisStep(hi-lo,seg);
    const ticks=[];
    const start=Math.abs(lo)<step*1e-9?0:Math.ceil(lo/step)*step;
    for(let v=start;v<=hi+step*.5;v+=step)ticks.push({n:clamp(norm(v),0,1),label:formatAxisNumber(v,s.xTickDecimals,step,s.xTickRound)});
    return {norm,ticks};
  }
  const idx={};xvals.forEach((v,i)=>idx[String(v)]=i);
  return {norm:v=>((idx[String(v)]??0)+.5)/xvals.length,ticks:xvals.map((v,i)=>({n:(i+.5)/xvals.length,label:formatXTick(v)}))};
}
function wfLine(a,b,c,w,extra=''){return `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" stroke="${c}" stroke-width="${w}"${extra?' '+extra:''}/>`;}
function wfPoly(pts,attrs){return `<polygon points="${pts.map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join(' ')}" ${attrs}/>`;}
function wfHexToRgb(hex){if(isGradientPaint(hex)||isPatternPaint(hex))hex=paintSolid(hex);const h=(hex||'#000').replace('#','');const v=h.length===3?h.split('').map(c=>c+c).join(''):h;return [parseInt(v.slice(0,2),16),parseInt(v.slice(2,4),16),parseInt(v.slice(4,6),16)];}
function wfRgbToHex(r,g,b){return '#'+[r,g,b].map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0')).join('');}
function wfLerpColor(c1,c2,t){const a=wfHexToRgb(c1),b=wfHexToRgb(c2),color=wfRgbToHex(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t),pa=isPatternPaint(c1),pb=isPatternPaint(c2);if(!pa&&!pb)return color;const p=parsePatternPaint(pa&&(!pb||t<=.5)?c1:c2);return makePattern(p.type,color,p.fg);}
function wfColorForLayer(k,n,colors){
  const s=state.chart.settings;
  if(s.wfColorMode==='gradient'&&n>1&&colors.length>=2){
    const t=k/(n-1);
    const seg=(colors.length-1)*t;
    const i=Math.min(Math.floor(seg),colors.length-2);
    const lt=seg-i;
    return wfLerpColor(colors[i],colors[i+1],lt);
  }
  return colors[k%colors.length];
}
/* v1.8.5：3D 柱状图按数值渐变的色带（MATLAB/matplotlib 风格），t∈[0,1] */
const B3_CMAPS={
  plasma:[[0,'#0d0887'],[.25,'#7e03a8'],[.5,'#cc4678'],[.75,'#f89441'],[1,'#f0f921']],
  viridis:[[0,'#440154'],[.25,'#3b528b'],[.5,'#21918c'],[.75,'#5ec962'],[1,'#fde725']],
  inferno:[[0,'#000004'],[.25,'#57106e'],[.5,'#bc3754'],[.75,'#f98e09'],[1,'#fcffa4']],
  rdbu:[[0,'#b2182b'],[.25,'#ef8a62'],[.5,'#f7f7f7'],[.75,'#67a9cf'],[1,'#2166ac']],
  terrain:[[0,'#2c7bb6'],[.25,'#abd9e9'],[.5,'#ffffbf'],[.75,'#fdae61'],[1,'#d7191c']]
};
function b3CmapColor(name,t){
  const stops=B3_CMAPS[name]||B3_CMAPS.plasma;const x=clamp(Number.isFinite(+t)?+t:0,0,1);
  let a=stops[0],b2=stops[stops.length-1];
  for(let i=0;i<stops.length-1;i++){if(x>=stops[i][0]&&x<=stops[i+1][0]){a=stops[i];b2=stops[i+1];break}}
  const lt=(b2[0]-a[0])===0?0:(x-a[0])/(b2[0]-a[0]);
  return wfLerpColor(a[1],b2[1],lt);
}
function wfFindPeaks(pts,minProm=0){
  const peaks=[];
  for(let i=1;i<pts.length-1;i++){
    if(pts[i].mean>pts[i-1].mean&&pts[i].mean>pts[i+1].mean){
      if(minProm>0){
        let leftMin=pts[i].mean,rightMin=pts[i].mean;
        for(let j=i-1;j>=0&&pts[j].mean<=pts[j+1].mean;j--)leftMin=Math.min(leftMin,pts[j].mean);
        for(let j=i+1;j<pts.length&&pts[j].mean<=pts[j-1].mean;j++)rightMin=Math.min(rightMin,pts[j].mean);
        const prom=pts[i].mean-Math.max(leftMin,rightMin);
        if(prom<minProm)continue;
      }
      peaks.push(pts[i]);
    }
  }
  return peaks;
}
function renderWaterfall(W,H,M,plotW,plotH,xvals,gs,colors,b){
  const s=state.chart.settings;
  const allPos=state.chartData.every(d=>d.mean>=0);
  let bmin=(s.yMin!=null&&Number.isFinite(+s.yMin))?+s.yMin:(allPos?0:b.min);
  let bmax=(s.yMax!=null&&Number.isFinite(+s.yMax))?+s.yMax:b.max;
  if(!(s.yMax!=null&&Number.isFinite(+s.yMax))){const st=niceAxisStep(bmax-bmin,6);bmax=Math.ceil(bmax/st)*st;}
  if(bmax<=bmin)bmax=bmin+1;
  const yStepN=niceAxisStep(bmax-bmin,6),yTicksNice=[];
  for(let v=bmin;v<=bmax+yStepN*.5;v+=yStepN)yTicksNice.push(v);
  const model=getChartModel(),xs=wfXScale(xvals),K=gs.length-1;
  const axisY=M.t+plotH;let dx=M.dx,dy=M.dy;
  const dir=s.wfViewDir==='left'?-1:1;
  const sideNx=dir>0?0:1,zEdgeNx=dir>0?1:0;
  const yN=v=>(Number(v)-bmin)/((bmax-bmin)||1);
  // 视角：与 3D 柱状图同一套方位/仰角，默认值保持原有外观
  const azm=((Number(s.wfAzim)||-39)*Math.PI)/180,elv=((Number(s.wfElev)||26)*Math.PI)/180;
  dx*=Math.abs(Math.cos(azm))/Math.abs(Math.cos(-39*Math.PI/180));
  dy*=Math.sin(elv)/Math.sin(26*Math.PI/180);
  const P=(nx,ny,k)=>[M.l+nx*plotW+dir*k*dx,axisY-ny*plotH-k*dy];
  const gc=s.wfGridColor,gw=s.wfGridWidth,wc=s.wfWallColor,wo=(s.wfWallOpacity!=null)?Number(s.wfWallOpacity):1;
  // 三面墙与网格独立配置，未单独设置时回退到统一值
  const wcB=s.wfWallColorBack||wc,wcS=s.wfWallColorSide||wc,wcBot=s.wfWallColorBottom||wc;
  const gcB=s.wfGridColorBack||gc,gcS=s.wfGridColorSide||gc,gcBot=s.wfGridColorBottom||gc;
  const gwB=s.wfGridWidthBack!=null?+s.wfGridWidthBack:gw,gwS=s.wfGridWidthSide!=null?+s.wfGridWidthSide:gw,gwBot=s.wfGridWidthBottom!=null?+s.wfGridWidthBottom:gw;
  const zlc=s.wfZeroLineColor||'',zlw=(s.wfZeroLineWidth!=null?+s.wfZeroLineWidth:0);
  let out='';
  // 1) 后墙 k=K
  out+='<g pointer-events="none">';
  out+=wfPoly([P(0,0,K),P(1,0,K),P(1,1,K),P(0,1,K)],`fill="${wcB}" fill-opacity="${wo}" stroke="none"`);
  xs.ticks.forEach(t=>out+=wfLine(P(t.n,0,K),P(t.n,1,K),gcB,gwB));
  yTicksNice.forEach(v=>{const ny=yN(v);if(ny>=0&&ny<=1)out+=wfLine(P(0,ny,K),P(1,ny,K),(zlw>0&&Math.abs(v)<1e-9)?(zlc||gcB):gcB,(zlw>0&&Math.abs(v)<1e-9)?zlw:gwB);});
  // 2) 侧墙 sideNx
  out+=wfPoly([P(sideNx,0,0),P(sideNx,0,K),P(sideNx,1,K),P(sideNx,1,0)],`fill="${wcS}" fill-opacity="${wo}" stroke="none"`);
  yTicksNice.forEach(v=>{const ny=yN(v);if(ny>=0&&ny<=1)out+=wfLine(P(sideNx,ny,0),P(sideNx,ny,K),(zlw>0&&Math.abs(v)<1e-9)?(zlc||gcS):gcS,(zlw>0&&Math.abs(v)<1e-9)?zlw:gwS);});
  for(let k=0;k<=K;k++)out+=wfLine(P(sideNx,0,k),P(sideNx,1,k),gcS,gwS);
  // 3) 底面 ny=0
  out+=wfPoly([P(0,0,0),P(1,0,0),P(1,0,K),P(0,0,K)],`fill="${wcBot}" fill-opacity="${wo}" stroke="none"`);
  xs.ticks.forEach(t=>out+=wfLine(P(t.n,0,0),P(t.n,0,K),gcBot,gwBot));
  for(let k=0;k<=K;k++)out+=wfLine(P(0,0,k),P(1,0,k),gcBot,gwBot);
  out+='</g>';
  // 4) 层片（后→前）
  const selK=(s.wfHighlightSelected&&state.chart.selectedSeries!=null)?Number(state.chart.selectedSeries):null;
  for(let k=K;k>=0;k--){
    const g=gs[k],pts=model.byGroup.get(String(g))||[],c=wfColorForLayer(k,gs.length,colors);
    const coords=pts.map(d=>{const nx=xs.norm(d.x),ny=yN(d.mean);return P(nx,ny,k);}).filter(p=>Number.isFinite(p[0])&&Number.isFinite(p[1]));
    if(coords.length<2)continue;
    const x1=coords[coords.length-1][0],bl=P(0,0,k),br=P(1,0,k);
    const dimmed=(selK!=null&&selK!==k);
    const fillOp=dimmed?(s.wfFillOpacity*.25):s.wfFillOpacity;
    const strokeOp=dimmed?'.3':'1';
    if(s.wfFill)out+=wfPoly([bl,...coords,br],`fill="${c}" fill-opacity="${fillOp}" stroke="none" pointer-events="none"`);
    const lw=getSeriesStyle(k).lineWidth||1.4;
    out+=`<path data-object="series" data-series="${k}" class="chart-object" d="${coords.map((p,i)=>(i?'L':'M')+p[0].toFixed(1)+','+p[1].toFixed(1)).join(' ')}" fill="none" stroke="${darken(c,.18)}" stroke-width="${lw}" stroke-linejoin="round" stroke-linecap="round" stroke-opacity="${strokeOp}" pointer-events="none"/>`;
    if(s.wfShowMarkers&&coords.length<=20){
      const _st=getSeriesStyle(k),_mc=_st.markerColor||c,_mr=Math.max(2.2,(_st.markerSize||4.7)*.92);
      if(_st.showMarker!==false)coords.forEach(p=>out+=sphereMarkerSvg(p[0],p[1],_mr,_mc,k,_st.markerShape));
    }
    if(s.wfPeakLabels){
      const peaks=wfFindPeaks(pts,Number(s.wfPeakMinProminence)||0);
      peaks.forEach(d=>{
        const pp=P(xs.norm(d.x),yN(d.mean),k);
        out+=`<circle cx="${pp[0].toFixed(1)}" cy="${(pp[1]-7).toFixed(1)}" r="3" fill="${c}" stroke="${darken(c,.3)}" stroke-width=".8" pointer-events="none"/>`;
        const lbl=formatAxisNumber(d.mean,s.wfPeakLabelDecimals!=null?Number(s.wfPeakLabelDecimals):1,Math.abs(d.mean)*.1,false);
        out+=`<text x="${pp[0].toFixed(1)}" y="${(pp[1]-12).toFixed(1)}" text-anchor="middle" font-size="${s.wfZLabelSize}" fill="${darken(c,.3)}" pointer-events="none">${esc(lbl)}</text>`;
      });
    }
    if(s.wfLineEndLabels)out+=`<text data-object="z-label" x="${(x1+6).toFixed(1)}" y="${(coords[coords.length-1][1]+4).toFixed(1)}" font-size="${s.wfZLabelSize}" fill="${darken(c,.2)}" pointer-events="none">${esc(g)}</text>`;
    // v1.8.4：透明粗描边热区。层填充与可见细线都不接收指针事件，
    // 仅这条 ~14px 宽的透明路径可点，保证密集曲线也能直接在图中选中该层。
    out+=`<path data-object="series" data-series="${k}" class="chart-object" d="${coords.map((p,i)=>(i?'L':'M')+p[0].toFixed(1)+','+p[1].toFixed(1)).join(' ')}" fill="none" stroke="transparent" stroke-width="${Math.max(12,lw*6)}" stroke-linejoin="round" stroke-linecap="round" pointer-events="stroke" style="cursor:pointer"/>`;
  }
  // 5) 棱线：前轴粗，后轮廓细
  const ac=s.axisColor,aw=s.axisWidth;
  // v1.9.65：Z 轴粗细可单独设置（0＝跟随坐标轴粗细）
  const zaw=Number(s.wfZAxisWidth)>0?Number(s.wfZAxisWidth):aw;
  // v1.9.52：瀑布图盒子棱分色——三条坐标轴棱保持深色，其余棱与顶面用网格线颜色
  // 仅绘制三条坐标轴主棱，不画完整盒子轮廓
  out+=`<g data-object="axis-box" class="chart-object" stroke="${ac}" stroke-width="${aw}" fill="none" stroke-linecap="square">`
    +`<path d="M${P(0,0,0)[0].toFixed(1)},${P(0,0,0)[1].toFixed(1)} L${P(1,0,0)[0].toFixed(1)},${P(1,0,0)[1].toFixed(1)}"/>`
    +`<path d="M${P(sideNx,0,0)[0].toFixed(1)},${P(sideNx,0,0)[1].toFixed(1)} L${P(sideNx,1,0)[0].toFixed(1)},${P(sideNx,1,0)[1].toFixed(1)}"/>`
    +`</g>`;
  out+=`<path data-object="axis-z" class="chart-object" d="M${P(zEdgeNx,0,0)[0].toFixed(1)},${P(zEdgeNx,0,0)[1].toFixed(1)} L${P(zEdgeNx,0,K)[0].toFixed(1)},${P(zEdgeNx,0,K)[1].toFixed(1)}" stroke="${ac}" stroke-width="${zaw}" fill="none" stroke-linecap="square"/>`;
  // 6) X 刻度（前底边）
  const rot=automaticXTickRotation(xs.ticks.map(t=>t.label));
  out+=`<g data-object="axis-x" class="chart-object" stroke="${ac}" stroke-width="${aw}" fill="none">`;
  if(s.showXTicks)xs.ticks.forEach(t=>{const p=P(t.n,0,0);out+=wfLine(p,[p[0],p[1]+s.tickLength],ac,aw);});
  out+='</g>';
  xs.ticks.forEach(t=>{const p=P(t.n,0,0);const yy=p[1]+s.tickLength+18;out+=`<text data-object="axis-x" class="chart-object" x="${p[0].toFixed(1)}" y="${yy}" text-anchor="${rot<0?'end':'middle'}" font-size="${s.xTickSize}" fill="${s.xTickColor}" transform="rotate(${rot} ${p[0].toFixed(1)} ${yy})">${esc(t.label)}</text>`;});
  // 7) Y 刻度（前竖边 sideNx）
  const yStep=yTicksNice.length>1?(yTicksNice[1]-yTicksNice[0]):1;
  out+=`<g data-object="axis-y" class="chart-object" stroke="${ac}" stroke-width="${aw}" fill="none">`;
  if(s.showYTicks)yTicksNice.forEach(v=>{const ny=yN(v);if(ny<0||ny>1)return;const p=P(sideNx,ny,0);const tx=dir>0?p[0]-s.tickLength:p[0]+s.tickLength;out+=wfLine(p,[tx,p[1]],ac,aw);});
  out+='</g>';
  yTicksNice.forEach(v=>{const ny=yN(v);if(ny<0||ny>1)return;const p=P(sideNx,ny,0);
    const tx=dir>0?p[0]-s.tickLength-6:p[0]+s.tickLength+6,anchor=dir>0?'end':'start';
    out+=`<text data-object="axis-y" class="chart-object" x="${tx.toFixed(1)}" y="${(p[1]+4).toFixed(1)}" text-anchor="${anchor}" font-size="${s.yTickSize}" fill="${s.yTickColor}">${formatAxisNumber(v,s.yTickDecimals,yStep,false)}</text>`;});
  // 8) Z 标签（zEdgeNx 斜边）
  if(K>=1){
    const ztLen=(s.wfZTickLength!=null?+s.wfZTickLength:7);
    const showZt=(s.wfZShowTicks!==false)&&ztLen>0;
    // v1.9.65：层标签离轴距离可调（0–40），不再固定 4px + 奇偶错位
    const zGap=Math.max(0,Number(s.wfZLabelGap)||0);
    if(s.wfZLabels)for(let k=0;k<=K;k++){const p=P(zEdgeNx,0,k);
      const ox=dir>0?(ztLen+zGap):-(ztLen+zGap);
      const anchor=dir>0?'start':'end',lx=p[0]+ox,ly=p[1]+4,tickX=dir>0?p[0]+ztLen:p[0]-ztLen;
      if(showZt)out+=wfLine(p,[tickX,p[1]],ac,zaw);
      out+=`<text data-object="axis-z" class="chart-object" x="${lx.toFixed(1)}" y="${ly}" text-anchor="${anchor}" font-size="${s.wfZLabelSize}" font-weight="${s.wfZLabelWeight||400}" fill="${s.wfZLabelColor||ac}">${esc(gs[k])}</text>`;}
    if(s.wfZAxisTitle){
      const mid=P(zEdgeNx,0,K/2),ang=Math.atan2(-dy,dir*dx)*180/Math.PI,L=Math.hypot(dx,dy)||1,nxO=dir*dy/L,nyO=dx/L;
      const tx=mid[0]+nxO*30,ty=mid[1]+nyO*30-6;
      const ztx=s.wfZTitleX!=null?s.wfZTitleX:tx,zty=s.wfZTitleY!=null?s.wfZTitleY:ty;
      out+=`<text data-object="axis-z" data-drag="zTitle" class="chart-object draggable" x="${ztx.toFixed(1)}" y="${zty.toFixed(1)}" text-anchor="middle" font-size="${s.wfZTitleSize||s.yTickSize}" font-weight="${s.wfZTitleWeight||s.globalFontWeight||400}" font-style="italic" fill="${s.wfZTitleColor||ac}" transform="rotate(${ang.toFixed(1)} ${ztx.toFixed(1)} ${zty.toFixed(1)})">${esc(s.wfZAxisTitle)}</text>`;
    }
  }
  // 9) 轴标题
  if(s.xTitleVisible&&s.xTitle){const dp=P(.5,0,0);const xt=s.wfXTitleX!=null?s.wfXTitleX:dp[0],yt=s.wfXTitleY!=null?s.wfXTitleY:dp[1]+64;out+=`<text data-object="axis-x" data-drag="xTitle" class="chart-object draggable" x="${xt.toFixed(1)}" y="${yt.toFixed(1)}" text-anchor="middle" font-size="${s.xTitleSize}" font-weight="${s.xTitleWeight||s.globalFontWeight||400}" fill="${s.xTitleColor}">${esc(convertedXTitle())}</text>`;}
  if(s.yTitleVisible&&s.yTitle){const dp=P(sideNx,.5,0);const rotY=dir>0?-90:90;const ytx=s.wfYTitleX!=null?s.wfYTitleX:dp[0],yty=s.wfYTitleY!=null?s.wfYTitleY:dp[1];
    out+=`<text data-object="axis-y" data-drag="yTitle" class="chart-object draggable" transform="translate(${ytx.toFixed(1)} ${yty.toFixed(1)}) rotate(${rotY})" text-anchor="middle" font-size="${s.yTitleSize}" font-weight="${s.yTitleWeight||s.globalFontWeight||400}" fill="${s.yTitleColor}">${esc(s.yTitle)}</text>`;}
  // 10) 图例
  out+=renderLegendFrame(gs,colors);
  out+=renderLegend(gs,colors);
  return out;
}

/* 3D 柱状图（纵深式）：X = 因素A水平（前底边，类目）；Z = 因素B水平（纵深层）；Y = 均值（柱高）。
 * v1.8.5 起重写为可旋转真三维投影，详见下方渲染器注释；柱体三面可直接点选系列。
 */
/* v1.8.5：3D 柱状图渲染器（可旋转真三维正交投影）
 * u=(nx-.5)cosA-(k-K/2)sinA；v=ny·cosE+((nx-.5)sinA+(k-K/2)cosA)sinE
 * 屏幕 X=ox+L·u，Y=oy-L·v。柱体按相机深度整体排序（画家算法），杜绝层/列交叉穿模；
 * 房间纵深延伸到 K+tD，最后一排柱不再穿出后墙；柱体纵深厚度可调；支持按数值渐变着色。
 */
function renderBar3D(W,H,xvals,gs,colors,b){
  const s=state.chart.settings;
  const allPos=state.chartData.every(d=>d.mean>=0);
  let bmin=(s.yMin!=null&&Number.isFinite(+s.yMin))?+s.yMin:(allPos?0:b.min);
  let bmax=(s.yMax!=null&&Number.isFinite(+s.yMax))?+s.yMax:b.max;
  if(!(s.yMax!=null&&Number.isFinite(+s.yMax))){const st=niceAxisStep(bmax-bmin,6);bmax=Math.ceil(bmax/st)*st;}
  if(bmax<=bmin)bmax=bmin+1;
  const yStepN=niceAxisStep(bmax-bmin,6),yTicksNice=[];
  for(let v=bmin;v<=bmax+yStepN*.5;v+=yStepN)yTicksNice.push(v);
  const model=getChartModel(),K=gs.length-1,Nx=Math.max(1,xvals.length);
  const xs={norm:v=>{const i=xvals.findIndex(x=>String(x)===String(v));return ((i<0?0:i)+.5)/Nx},ticks:xvals.map((v,i)=>({n:(i+.5)/Nx,label:formatXTick(v)}))};
  const tD=clamp(Number(s.b3BarDepth)||.7,.35,.95);
  const KD=K+tD;
  let A=clamp(Number.isFinite(Number(s.b3Azim))?Number(s.b3Azim):-34,-20,90)*Math.PI/180;
  if(s.b3ViewDir==='left')A=-A; // 纵深方向镜像
  const E=clamp(Number(s.b3Elev)||26,5,80)*Math.PI/180;
  const cA=Math.cos(A),sA=Math.sin(A),cE=Math.cos(E),sE=Math.sin(E);
  const M={l:104,r:42,t:58,b:102};
  const plotW=W-M.l-M.r,plotH=H-M.t-M.b;
  const kS=1/Nx*(1+clamp(Number(s.b3LayerDx)||0,0,200)/100); // 层间沿 Z 轴（纵深）错开：缩放深度坐标，拉大层间距
  const xS=1+clamp(Number(s.b3LayerDy)||0,0,200)/100;        // 层间沿 X 轴（横向）错开：缩放 X 坐标，拉大类别间距（与 Z 同理，不平移柱体）
  const u=(nx,k)=>(nx-.5)*xS*cA-(k-K/2)*kS*sA;
  const v=(nx,ny,k)=>ny*cE+((nx-.5)*xS*sA+(k-K/2)*kS*cA)*sE;
  let minU=1e9,maxU=-1e9,minV=1e9,maxV=-1e9;
  for(const nx of [0,1])for(const k of [0,KD])for(const ny of [0,1]){const uu=u(nx,k),vv=v(nx,ny,k);if(uu<minU)minU=uu;if(uu>maxU)maxU=uu;if(vv<minV)minV=vv;if(vv>maxV)maxV=vv;}
  const L=Math.min((plotW-24)/(maxU-minU),(plotH-16)/(maxV-minV));
  const ox=M.l+plotW/2-L*(minU+maxU)/2;
  const oy=M.t+plotH/2+L*(minV+maxV)/2;
  const P=(nx,ny,k)=>[ox+L*u(nx,k),oy-L*v(nx,ny,k)];
  const sideNx = s.b3ViewDir==='right' ? 1 : 0; // 右后视角坐标轴镜像到右侧，避免被柱子遮挡
  // v1.9.48：三条坐标轴各自可选所在棱，避免轴线固定在某一侧
  const yEdgeRaw=String(s.b3YAxisEdge||'');
  const yEdge=['lf','lb','rf','rb'].includes(yEdgeRaw)?yEdgeRaw:(sideNx===1?'rb':'lb');
  const yNx=yEdge[0]==='r'?1:0, yK=yEdge[1]==='b'?KD:0;
  const zEdgeNx=s.b3ZAxisEdge==='left'?0:(s.b3ZAxisEdge==='right'?1:sideNx); // Y 与 Z 轴默认同侧
  const xK=s.b3XAxisEdge==='back'?KD:0;
  const yN=vv=>(Number(vv)-bmin)/((bmax-bmin)||1);
  const gc=s.wfGridColor,gw=s.wfGridWidth,wc=s.wfWallColor,wo=(s.wfWallOpacity!=null)?Number(s.wfWallOpacity):1;
  const valMode=s.b3ColorMode==='value';
  const cmap=x=>b3CmapColor(s.b3Cmap,x);
  const tVal=x=>clamp(yN(x),0,1);
  // 柱体行（收集后按相机深度排序）
  const barWnx=Math.max(0.01,(s.categoryWidth/Nx)-((s.barGap||0)/plotW));
  const selK=(s.wfHighlightSelected&&state.chart.selectedSeries!=null)?Number(state.chart.selectedSeries):null;
  const rows=[];
  gs.forEach((g,k)=>{xvals.forEach((x,i)=>{
    const d=(model.byGroup.get(String(g))||[]).find(r=>String(r.x)===String(x));
    if(!d)return;
    const cx=(i+.5)/Nx;
    rows.push({g,k,i,d,c:wfColorForLayer(k,gs.length,colors),cx,x0:cx-barWnx/2,x1:cx+barWnx/2,
      yBase:yN(Math.max(bmin,0)),yTop:yN(d.mean),
      near:-(cx-.5)*sA-(k+tD/2-K/2)*kS*cA});
  })});
  rows.sort((p,q)=>p.near-q.near);
  // defs：每柱两条竖向渐变（前面/侧面），色条一条
  let defs='';
  const gradStops=(tb,tt,darkenAmt)=>[0,.25,.5,.75,1].map(f=>{const c=cmap(tb+(tt-tb)*f);return`<stop offset="${f*100}%" stop-color="${darkenAmt?wfLerpColor(c,'#000000',darkenAmt):c}"/>`}).join('');
  if(valMode){
    rows.forEach(r=>{
      const tb=tVal(Math.max(bmin,0)),tt=tVal(r.d.mean);
      defs+=`<linearGradient id="b3g-${r.k}-${r.i}" x1="0" y1="1" x2="0" y2="0">${gradStops(tb,tt,0)}</linearGradient>`;
      defs+=`<linearGradient id="b3s-${r.k}-${r.i}" x1="0" y1="1" x2="0" y2="0">${gradStops(tb,tt,.2)}</linearGradient>`;
    });
    defs+=`<linearGradient id="b3cb" x1="0" y1="1" x2="0" y2="0">${[0,.25,.5,.75,1].map(f=>`<stop offset="${f*100}%" stop-color="${cmap(f)}"/>`).join('')}</linearGradient>`;
    defs+=`<linearGradient id="b3cbh" x1="0" y1="0" x2="1" y2="0">${[0,.25,.5,.75,1].map(f=>`<stop offset="${f*100}%" stop-color="${cmap(f)}"/>`).join('')}</linearGradient>`;
  }else{
    // 系列模式下的渐变色：沿数值轴铺满整条 Y 范围，每根柱只露出自己高度对应的那一段，
    // 与文献里“按值着色”的立体柱效果一致，而不是单面左右渐变。
    rows.forEach(r=>{
      if(!isGradientPaint(r.c))return;
      const g=parseGradientPaint(r.c),n=Math.max(1,g.stops.length-1);
      const yb=P(r.cx,0,r.k)[1],yt=P(r.cx,1,r.k)[1];
      defs+=`<linearGradient id="b3p-${r.k}-${r.i}" gradientUnits="userSpaceOnUse" x1="0" y1="${yb.toFixed(1)}" x2="0" y2="${yt.toFixed(1)}">`
        +g.stops.map((c,i)=>`<stop offset="${(i/n*100).toFixed(2)}%" stop-color="${c}"/>`).join('')+`</linearGradient>`;
    });
  }
  let out=defs?`<defs>${defs}</defs>`:'';
  // 网格线样式（虚线只作用于网格/墙面，不作用于坐标轴）
  const gridDash=s.wfGridDash==='dash'?'5 4':(s.wfGridDash==='dot'?'1.6 3.2':'');
  // 墙面边框（坐标轴以外的墙体外框）：三个面各自独立设置，粗细 0 = 不加粗（只显示网格线）。
  // 每条物理边只归一个面绘制，避免相邻面互相覆盖。
  const wbB=Math.max(0,Number(s.wfWallBorderWidthBack)||0),wcB=s.wfWallBorderColorBack||'#000000';
  const wbS=Math.max(0,Number(s.wfWallBorderWidthSide)||0),wcS=s.wfWallBorderColorSide||'#000000';
  const wbT=Math.max(0,Number(s.wfWallBorderWidthBottom)||0),wcT=s.wfWallBorderColorBottom||'#000000';
  // 1) 后墙
  out+='<g pointer-events="none"'+(gridDash?` stroke-dasharray="${gridDash}"`:'')+'>';
  out+=wfPoly([P(0,0,KD),P(1,0,KD),P(1,1,KD),P(0,1,KD)],`fill="${s.wfWallColorBack||wc}" fill-opacity="${wo}" stroke="none"`);
  xs.ticks.forEach(t=>out+=wfLine(P(t.n,0,KD),P(t.n,1,KD),s.wfGridColorBack||gc,s.wfGridWidthBack!=null?+s.wfGridWidthBack:gw));
  yTicksNice.forEach(vv=>{const ny=yN(vv);if(ny<0||ny>1)return;
    const isEdge=(ny<1e-6||ny>1-1e-6);
    const zb=(!isEdge&&s.wfZeroLineWidth>0&&Math.abs(vv)<1e-9);
    const col=zb?(s.wfZeroLineColor||s.wfGridColorBack||gc):(s.wfGridColorBack||gc);
    const wid=zb?+s.wfZeroLineWidth:(s.wfGridWidthBack!=null?+s.wfGridWidthBack:gw);
    out+=wfLine(P(0,ny,KD),P(1,ny,KD),col,wid);});
  // 2) 侧墙
  out+=wfPoly([P(sideNx,0,0),P(sideNx,0,KD),P(sideNx,1,KD),P(sideNx,1,0)],`fill="${s.wfWallColorSide||wc}" fill-opacity="${wo}" stroke="none"`);
  yTicksNice.forEach(vv=>{const ny=yN(vv);if(ny<0||ny>1)return;
    const isEdge=(ny<1e-6||ny>1-1e-6);
    const zb=(!isEdge&&s.wfZeroLineWidth>0&&Math.abs(vv)<1e-9);
    const col=zb?(s.wfZeroLineColor||s.wfGridColorSide||gc):(s.wfGridColorSide||gc);
    const wid=zb?+s.wfZeroLineWidth:(s.wfGridWidthSide!=null?+s.wfGridWidthSide:gw);
    out+=wfLine(P(sideNx,ny,0),P(sideNx,ny,KD),col,wid);});
  // 7) 纵深网格线穿过每排柱体的中心（k+tD/2），柱底正好落在网格交汇处
  for(let k=0;k<=K;k++)out+=wfLine(P(sideNx,0,k+tD/2),P(sideNx,1,k+tD/2),s.wfGridColorSide||gc,s.wfGridWidthSide!=null?+s.wfGridWidthSide:gw);
  // 侧墙左右两条竖边（墙面外框的网格线基础）
  [0,KD].forEach(k=>out+=wfLine(P(sideNx,0,k),P(sideNx,1,k),s.wfGridColorSide||gc,s.wfGridWidthSide!=null?+s.wfGridWidthSide:gw));
  // 3) 底面
  out+=wfPoly([P(0,0,0),P(1,0,0),P(1,0,KD),P(0,0,KD)],`fill="${s.wfWallColorBottom||wc}" fill-opacity="${wo}" stroke="none"`);
  xs.ticks.forEach(t=>out+=wfLine(P(t.n,0,0),P(t.n,0,KD),s.wfGridColorBottom||gc,s.wfGridWidthBottom!=null?+s.wfGridWidthBottom:gw));
  for(let k=0;k<=K;k++)out+=wfLine(P(0,0,k+tD/2),P(1,0,k+tD/2),s.wfGridColorBottom||gc,s.wfGridWidthBottom!=null?+s.wfGridWidthBottom:gw);
  // 底面前后两条边（墙面外框的网格线基础）
  [0,KD].forEach(k=>out+=wfLine(P(0,0,k),P(1,0,k),s.wfGridColorBottom||gc,s.wfGridWidthBottom!=null?+s.wfGridWidthBottom:gw));
  out+='</g>';
  // 4) 墙面边框（可选）：按面独立加粗，每条物理边归属唯一一个面
  if(wbB>0){
    out+=wfLine(P(0,1,KD),P(1,1,KD),wcB,wbB);   // 后墙顶边
    out+=wfLine(P(0,0,KD),P(1,0,KD),wcB,wbB);   // 后墙底边（＝底面后边）
    out+=wfLine(P(0,0,KD),P(0,1,KD),wcB,wbB);   // 后墙左边
    out+=wfLine(P(1,0,KD),P(1,1,KD),wcB,wbB);   // 后墙右边
  }
  if(wbS>0){
    out+=wfLine(P(sideNx,1,0),P(sideNx,1,KD),wcS,wbS); // 侧墙顶边
    out+=wfLine(P(sideNx,0,0),P(sideNx,1,0),wcS,wbS);  // 侧墙前竖边
    out+=wfLine(P(sideNx,0,0),P(sideNx,0,KD),wcS,wbS); // 侧墙底边（＝底面侧边）
  }
  if(wbT>0){
    out+=wfLine(P(0,0,0),P(1,0,0),wcT,wbT);                        // 底面前边
    out+=wfLine(P(1-sideNx,0,0),P(1-sideNx,0,KD),wcT,wbT);        // 底面外侧边
  }
  const ac=s.axisColor,aw=s.axisWidth;
  const rot=automaticXTickRotation(xs.ticks.map(t=>t.label));
  const yStep=yTicksNice.length>1?(yTicksNice[1]-yTicksNice[0]):1;
  // 4) 柱体（远→近，深度排序）；坐标轴主棱与刻度线在柱体之后重绘（见 4b），避免被柱边框遮挡
  rows.forEach(r=>{
    const {k,i,d,cx,x0,x1,yBase,yTop}=r;
    const dimmed=(selK!=null&&selK!==k);
    const frontOp=dimmed?(s.barOpacity*.28):s.barOpacity;
    const strokeOp=dimmed?'.35':'1';
    const bF=P(x0,yBase,k),bR=P(x1,yBase,k),tR=P(x1,yTop,k),tF=P(x0,yTop,k);
    const bF2=P(x0,yBase,k+tD),bR2=P(x1,yBase,k+tD),tR2=P(x1,yTop,k+tD),tF2=P(x0,yTop,k+tD);
    const faceTop=[tF,tR,tR2,tF2],faceSideL=[bF,tF,tF2,bF2],faceSideR=[bR,tR,tR2,bR2];
    const faceFront=[bF,bR,tR,tF];
    // 可见面判定由投影矩阵的零空间推出（相机方向）：
    //   相机 x 分量 ∝ -sinA/cosA → A<0 时在 +x 侧，看到 nx=1 面；A>0 时看到 nx=0 面；
    //   相机 k 分量恒为负 → 深度 k 增大永远朝屏幕上方远离相机，k 端面永远朝向相机。
    // 因此不透明柱体始终恰好可见 3 个面：顶面 + 左/右其一 + k 端面。
    const edgeC=(s.barBorderColorMode==='custom'?(s.barBorderColor||'#000000'):'')||'#ffffff';
    let cFill,cSideBright,cTop;
    if(valMode){
      const tt=tVal(d.mean),topC=cmap(tt);
      cFill=`url(#b3g-${k}-${i})`;cSideBright=cFill;cTop=wfLerpColor(topC,'#ffffff',.35);
    }else{const baseC=paintSolid(r.c);cFill=isGradientPaint(r.c)?`url(#b3p-${k}-${i})`:r.c;cSideBright=wfLerpColor(baseC,'#ffffff',.12);cTop=wfLerpColor(baseC,'#ffffff',.5);}
    const attr=fill=>`data-object="series" data-series="${k}" class="chart-object" fill="${fill}" fill-opacity="${frontOp}" stroke="${edgeC}" stroke-width="${s.barBorderWidth}" stroke-opacity="${strokeOp}" style="cursor:pointer"`;
    if(s.b3BarShape==='cylinder'){
      // 圆柱：顶面椭圆 + 柱身（下沿为前半椭圆弧）；不透明，只画朝向相机的一侧
      const ct=P(cx,yTop,k+tD/2),cbb=P(cx,yBase,k+tD/2);
      const rx=Math.max(1.5,Math.abs(P(x1,yTop,k)[0]-P(x0,yTop,k)[0])/2),ry=Math.max(1.2,rx*.42);
      out+=`<path ${attr(cFill)} d="M${(ct[0]-rx).toFixed(1)},${ct[1].toFixed(1)} L${(cbb[0]-rx).toFixed(1)},${cbb[1].toFixed(1)} A${rx.toFixed(1)},${ry.toFixed(1)} 0 0 0 ${(cbb[0]+rx).toFixed(1)},${cbb[1].toFixed(1)} L${(ct[0]+rx).toFixed(1)},${ct[1].toFixed(1)} Z"/>`;
      out+=`<ellipse ${attr(cTop)} cx="${ct[0].toFixed(1)}" cy="${ct[1].toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}"/>`;
    }else{
      // 左/右面：A<0（sinA<0）时相机在 +x 侧 → 画右面；A>0 → 画左面（A=0 时侧面与视线平行，不可见）
      if(sA<-1e-6)out+=wfPoly(faceSideR,attr(cSideBright));
      else if(sA>1e-6)out+=wfPoly(faceSideL,attr(cSideBright));
      // k 端面：始终朝向相机
      out+=wfPoly(faceFront,attr(cFill));
      // 顶面：俯仰角 E ∈ [5°,80°] 永远可见
      out+=wfPoly(faceTop,attr(cTop));
    }
    // 柱顶数值标注（紧贴柱顶；有误差棒时让到误差棒上方）
    if(s.b3ShowValues){
      const pv=P(cx,yTop,k+tD/2);
      let vy=pv[1]-6;
      if(s.errorBarVisible!==false&&s.errorType&&d.error!=null)vy-=Math.abs(P(cx,yN(d.mean+d.error),k+tD/2)[1]-pv[1])+4;
      out+=`<text data-object="series" data-series="${k}" class="chart-object" x="${pv[0].toFixed(1)}" y="${vy.toFixed(1)}" text-anchor="middle" font-size="${s.b3ValueSize||12}" fill="${s.wfZLabelColor||s.yTickColor||'#333'}" pointer-events="none">${formatAxisNumber(d.mean,Number(s.b3ValueDecimals)||0,1,false)}</text>`;
    }
    // 误差棒与显著性字母（贴在柱顶前缘中点）；关闭误差棒时字母仍显示在柱顶上方。
    const hasErr=!!(s.errorBarVisible!==false&&s.errorType&&d.error!=null);
    const midTop=[(tF[0]+tR[0])/2,(tF[1]+tR[1])/2];
    let ePx=0;
    if(hasErr){
      ePx=Math.abs(P(cx,yN(d.mean+d.error),k)[1]-midTop[1]);const cap=s.errorCap/2;
      const ec=valMode?s.axisColor:(s.errorColorMode==='black'?s.axisColor:(isPatternPaint(r.c)?patternSolidColor(r.c):r.c));
      out+=`<path data-object="error" data-series="${k}" class="chart-object" d="M${midTop[0].toFixed(1)},${(midTop[1]-ePx).toFixed(1)}V${(midTop[1]+ePx).toFixed(1)}M${(midTop[0]-cap).toFixed(1)},${(midTop[1]-ePx).toFixed(1)}H${(midTop[0]+cap).toFixed(1)}M${(midTop[0]-cap).toFixed(1)},${(midTop[1]+ePx).toFixed(1)}H${(midTop[0]+cap).toFixed(1)}" fill="none" stroke="${ec}" stroke-width="${s.errorWidth}" pointer-events="none"/>`;
    }
    if(s.letters&&d.letter)out+=letterSvg(midTop[0],midTop[1]-ePx-s.letterOffset,d.letter,d.x,d.group);
  });
  // 4b) 坐标轴重绘：永远压在柱体之上，柱边框颜色/半透明柱不会遮住坐标轴
  // v1.9.65：Z 轴棱单独成组，粗细由「Z 轴粗细」控制（0＝跟随坐标轴粗细）
  const zaw=Number(s.wfZAxisWidth)>0?Number(s.wfZAxisWidth):aw;
  out+=`<g class="b3-axis-edges" stroke="${ac}" stroke-width="${aw}" fill="none" stroke-linecap="square">`
    +`<path d="M${P(0,0,xK)[0].toFixed(1)},${P(0,0,xK)[1].toFixed(1)} L${P(1,0,xK)[0].toFixed(1)},${P(1,0,xK)[1].toFixed(1)}"/>`
    +`<path d="M${P(yNx,0,yK)[0].toFixed(1)},${P(yNx,0,yK)[1].toFixed(1)} L${P(yNx,1,yK)[0].toFixed(1)},${P(yNx,1,yK)[1].toFixed(1)}"/>`
    +`</g>`;
  out+=`<path data-object="axis-z" class="chart-object" d="M${P(zEdgeNx,0,0)[0].toFixed(1)},${P(zEdgeNx,0,0)[1].toFixed(1)} L${P(zEdgeNx,0,KD)[0].toFixed(1)},${P(zEdgeNx,0,KD)[1].toFixed(1)}" stroke="${ac}" stroke-width="${zaw}" fill="none" stroke-linecap="square"/>`;
  out+=`<g data-object="axis-x" class="chart-object" stroke="${ac}" stroke-width="${aw}" fill="none">`;
  if(s.showXTicks)xs.ticks.forEach(tk=>{const pt=P(tk.n,0,xK);out+=wfLine(pt,[pt[0],pt[1]+s.tickLength],ac,aw);});
  out+='</g>';
  out+=`<g data-object="axis-y" class="chart-object" stroke="${ac}" stroke-width="${aw}" fill="none">`;
  if(s.showYTicks)yTicksNice.forEach(vv=>{const ny=yN(vv);if(ny<0||ny>1)return;const pt=P(yNx,ny,yK);const tx=yNx===0?pt[0]-s.tickLength:pt[0]+s.tickLength;out+=wfLine(pt,[tx,pt[1]],ac,aw);});
  out+='</g>';
  // 5) X / Y 刻度文字（位于绘图区外，画在柱体之后）
  xs.ticks.forEach(t=>{const p=P(t.n,0,xK);const yy=p[1]+s.tickLength+18;out+=`<text data-object="axis-x" class="chart-object" x="${p[0].toFixed(1)}" y="${yy}" text-anchor="${rot<0?'end':'middle'}" font-size="${s.xTickSize}" fill="${s.xTickColor}" transform="rotate(${rot} ${p[0].toFixed(1)} ${yy})">${esc(t.label)}</text>`;});
  yTicksNice.forEach(vv=>{const ny=yN(vv);if(ny<0||ny>1)return;const p=P(yNx,ny,yK);
    const tx=yNx===0?p[0]-s.tickLength-6:p[0]+s.tickLength+6,anchor=yNx===0?'end':'start';
    out+=`<text data-object="axis-y" class="chart-object" x="${tx.toFixed(1)}" y="${(p[1]+4).toFixed(1)}" text-anchor="${anchor}" font-size="${s.yTickSize}" fill="${s.yTickColor}">${formatAxisNumber(vv,s.yTickDecimals,yStep,false)}</text>`;});
  // 8) Z 标签（v1.9.6：独立完整设置，偏移随字号自适应防遮挡）
  if(K>=1){
    const p0=P(zEdgeNx,0,0),pK=P(zEdgeNx,0,KD),ex=pK[0]-p0[0],ey=pK[1]-p0[1],el=Math.hypot(ex,ey)||1;
    let zAng=Math.atan2(ey,ex)*180/Math.PI;
    // 文字始终正立：角度超出 ±90° 就镜像 180°
    if(zAng>90)zAng-=180; else if(zAng<-90)zAng+=180;
    const sgn = zEdgeNx===1 ? -1 : 1;
    const nxO=ey/el*sgn, nyO=-ex/el*sgn; // 外法线：右侧时反向
    const zFs = s.wfZLabelSize || s.yTickSize;
    const tickLen = s.wfZShowTicks ? (Number(s.wfZTickLength)||0) : 0;
    // v1.9.65：标签离轴距离改为可调（刻度线 + 层标签离轴距离）
    const labelGap = tickLen + Math.max(0,Number(s.wfZLabelGap)||0);
    const zCol = s.wfZLabelColor || ac;
    if(s.wfZLabels)for(let k=0;k<=K;k++){const p=P(zEdgeNx,0,k + tD/2); // v1.9.52：对齐柱组纵深中心
      if(tickLen>0)out+=wfLine(p,[p[0]+nxO*tickLen,p[1]+nyO*tickLen],ac,zaw);
      const ox2=p[0]+nxO*labelGap,oy2=p[1]+nyO*labelGap;
      out+=`<text data-object="axis-z" class="chart-object" x="${ox2.toFixed(1)}" y="${(oy2+zFs*0.35).toFixed(1)}" text-anchor="middle" font-size="${zFs}" font-weight="${s.wfZLabelWeight||400}" fill="${zCol}" transform="rotate(${zAng.toFixed(1)} ${ox2.toFixed(1)} ${(oy2+zFs*0.35).toFixed(1)})">${esc(gs[k])}</text>`;}
    if(s.wfZTitleVisible&&s.wfZAxisTitle){
      const mid=P(zEdgeNx,0,KD/2),ang=zAng;
      const titleGap = labelGap + s.wfZTitleSize*1.1;
      const tx0=mid[0]+nxO*titleGap,ty0=mid[1]+nyO*titleGap;
      const tx=s.b3ZTitleX!=null?s.b3ZTitleX:(s.wfZTitleX!=null?s.wfZTitleX:tx0),ty=s.b3ZTitleY!=null?s.b3ZTitleY:(s.wfZTitleY!=null?s.wfZTitleY:ty0);
      out+=`<text data-object="axis-z" data-drag="zTitle" class="chart-object draggable" x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" font-size="${s.wfZTitleSize}" font-weight="${s.wfZTitleWeight||400}" fill="${s.wfZTitleColor||ac}" text-anchor="middle" transform="rotate(${ang.toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)})">${esc(s.wfZAxisTitle)}</text>`;
    }
  }
  // 9) 轴标题
  if(s.xTitleVisible&&s.xTitle){
    const dp=P(.5,0,xK),a0=P(0,0,xK),a1=P(1,0,xK);
    let xAng=Math.atan2(a1[1]-a0[1],a1[0]-a0[0])*180/Math.PI;
    if(xAng>90)xAng-=180;else if(xAng<-90)xAng+=180; // 文字保持正立，同时自动平行于 X 轴
    const xt=s.wfXTitleX!=null?s.wfXTitleX:(s.xTitleX!=null?s.xTitleX:dp[0]),yt=s.wfXTitleY!=null?s.wfXTitleY:(s.xTitleY!=null?s.xTitleY:dp[1]+64);
    out+=`<text data-object="axis-x" data-drag="xTitle" class="chart-object draggable" x="${xt.toFixed(1)}" y="${yt.toFixed(1)}" text-anchor="middle" font-size="${s.xTitleSize}" font-weight="${s.xTitleWeight||s.globalFontWeight||400}" fill="${s.xTitleColor}" transform="rotate(${xAng.toFixed(1)} ${xt.toFixed(1)} ${yt.toFixed(1)})">${esc(convertedXTitle())}</text>`;
  }
  if(s.yTitleVisible&&s.yTitle){const dp=P(yNx,.5,yK);const rotY=yNx===0?-90:90;const ytx=s.wfYTitleX!=null?s.wfYTitleX:(s.yTitleX!=null?s.yTitleX:(yNx===0?dp[0]-40:dp[0]+40)),yty=s.wfYTitleY!=null?s.wfYTitleY:(s.yTitleY!=null?s.yTitleY:dp[1]);
    out+=`<text data-object="axis-y" data-drag="yTitle" class="chart-object draggable" transform="translate(${ytx.toFixed(1)} ${yty.toFixed(1)}) rotate(${rotY})" text-anchor="middle" font-size="${s.yTitleSize}" font-weight="${s.yTitleWeight||s.globalFontWeight||400}" fill="${s.yTitleColor}">${esc(s.yTitle)}</text>`;}
  // 10) 图例 / 数值色条（统一图例体系，可直接拖动）
  if(valMode&&s.legendVisible&&K>=1){
    const lx=s.b3LegendX!=null?s.b3LegendX:state.chart.legend.x,ly=s.b3LegendY!=null?s.b3LegendY:state.chart.legend.y;
    out+=`<g data-object="b3legend" data-drag="b3legend" class="chart-object draggable" transform="translate(${lx} ${ly})" style="cursor:pointer">`;
    const cbL=Math.max(30,Number(s.b3CbLength)||118),cbW=Math.max(4,Number(s.b3CbWidth)||14),cbFs=Number(s.b3CbFontSize)||12;
    if(s.b3CbOrientation==='horizontal'){
      out+=`<rect x="0" y="0" width="${cbL}" height="${cbW}" fill="url(#b3cbh)" stroke="#8a8a8a" stroke-width=".6"/>`;
      [[0,bmax],[.5,(bmax+bmin)/2],[1,bmin]].forEach(([f,val])=>{const xx=f*cbL;
        out+=`<text x="${xx.toFixed(1)}" y="${(cbW+cbFs+2).toFixed(1)}" text-anchor="middle" font-size="${cbFs}" fill="#333">${formatAxisNumber(val,s.yTickDecimals,yStep,false)}</text>`;});
    }else{
      out+=`<rect x="0" y="0" width="${cbW}" height="${cbL}" fill="url(#b3cb)" stroke="#8a8a8a" stroke-width=".6"/>`;
      [[0,bmax],[.5,(bmax+bmin)/2],[1,bmin]].forEach(([f,val])=>{const yy=f*cbL+cbFs*.35;
        out+=`<text x="${(cbW+6).toFixed(1)}" y="${yy.toFixed(1)}" text-anchor="start" font-size="${cbFs}" fill="#333">${formatAxisNumber(val,s.yTickDecimals,yStep,false)}</text>`;});
    }
    out+=`</g>`;
  }else{
    out+=renderLegendFrame(gs,colors);
    out+=renderLegend(gs,colors);
  }
  return out;
}

// 柱边框颜色：auto=跟随柱色加深，custom=自定义（可黑色）
function barStrokeColor(c){const s=state.chart.settings;return s.barBorderColorMode==='custom'?(s.barBorderColor||'#000000'):darken(c,.25)}

// 簇内系列布局：返回每个系列的相对偏移 off（相对簇中心）与单柱槽宽 barW
function seriesSubLayout(gs,groupW){
  const s=state.chart.settings,barW=groupW/gs.length,bgap=s.barGap||0;
  if(!s.seriesSubEnabled){
    return {barW,slots:gs.map((_,gi)=>({off:-groupW/2+gi*barW+bgap/2}))};
  }
  const subOf=gi=>Math.max(1,Math.round(Number(getSeriesStyle(gi).subGroup)||1));
  const subGap=Number(s.seriesSubGap)||0;
  let boundary=0;const offs=[];
  for(let gi=0;gi<gs.length;gi++){
    if(gi>0&&subOf(gi)!==subOf(gi-1))boundary++;
    offs.push(gi*barW+boundary*subGap);
  }
  const totalW=gs.length*barW+boundary*subGap;
  return {barW,slots:offs.map(off=>({off:off-totalW/2+bgap/2}))};
}

function renderNormalPlot(W,H,M,plotW,plotH,xvals,gs,colors,b){
  const s=state.chart.settings,model=getChartModel(),xCfg=experimentXAxisConfig(xvals,M,plotW),y=yValueMap(b,plotH,M.t),xStep=plotW/xvals.length,axisY=M.t+plotH;let out='';
  const yTicks=chartYTicks(b),axes=renderNormalAxes(W,H,M,plotW,plotH,xvals,xStep,yTicks,y,axisY);
  if(isLineLike()){
    gs.forEach((g,gi)=>{
      const pts=model.byGroup.get(String(g))||[],c=colors[gi%colors.length],positions=pts.map(d=>{const idx=model.xIndex.get(String(d.x))??0;return{d,xx:xCfg?xCfg.pos(Number(convertXValue(d.x))):xBaseAt(idx,xStep,M),yy:y(d.mean)}}),coords=positions.map(p=>[p.xx,p.yy]);
      if(coords.length>1)out+=`<path data-object="series" data-series="${gi}" class="chart-object" d="${seriesPath(coords)}" fill="none" stroke="${c}" stroke-width="${getSeriesStyle(gi).lineWidth}" stroke-linecap="round" stroke-linejoin="round"/>`;
      const showErr=s.errorBarVisible!==false;
      if(showErr&&isLineChart()&&positions.length){let errorPath='';positions.forEach(p=>{const e=Math.abs(y(p.d.mean+p.d.error)-p.yy),cap=s.errorCap/2;errorPath+=`M${p.xx},${p.yy-e}V${p.yy+e}M${p.xx-cap},${p.yy-e}H${p.xx+cap}M${p.xx-cap},${p.yy+e}H${p.xx+cap}`});const errorColor=s.errorColorMode==='black'?s.axisColor:(isPatternPaint(c)?patternSolidColor(c):c);out+=`<path data-object="error" data-series="${gi}" class="chart-object" d="${errorPath}" fill="none" stroke="${errorColor}" stroke-width="${s.errorWidth}"/>`}
      if(seriesMarkersVisible()&&getSeriesStyle(gi).showMarker!==false)positions.forEach(p=>out+=markerSvg(p.xx,p.yy,c,gi));
      if(isLineChart()&&s.letters)positions.forEach(p=>{if(p.d.letter){const e=showErr?Math.abs(y(p.d.mean+p.d.error)-p.yy):0;out+=letterSvg(p.xx,p.yy-e-s.letterOffset,p.d.letter,p.d.x,p.d.group)}});
    });
  }else{
    const groupW=xStep*s.categoryWidth,subL=seriesSubLayout(gs,groupW),barW=subL.barW;
    xvals.forEach((x,i)=>gs.forEach((g,gi)=>{const d=model.byKey.get(`${String(x)}${String(g)}`);if(!d)return;const w=Math.max(1,barW-s.barGap),xx=M.l+(i+.5)*xStep+subL.slots[gi].off,yy=y(d.mean),base=y(Math.max(b.min,0)),barBottom=base,h=Math.max(0,barBottom-yy),c=colors[gi%colors.length];
      out+=`<rect data-object="series" data-series="${gi}" class="chart-object" x="${xx}" y="${yy}" width="${w}" height="${h}" fill="${c}" fill-opacity="${s.barOpacity}" stroke="${barStrokeColor(c)}" stroke-width="${s.barBorderWidth}"/>`;
      const cx=xx+w/2,showErr=s.errorBarVisible!==false,e=showErr?Math.abs(y(d.mean+d.error)-yy):0;if(showErr)out+=errorSvg(cx,yy,e,c,gi);if(s.letters&&d.letter)out+=letterSvg(cx,yy-e-s.letterOffset,d.letter,d.x,d.group);
    }));
    if(s.barLineMode){gs.forEach((g,gi)=>{if(getSeriesStyle(gi).barLine===false)return;const c=colors[gi%colors.length],pts=[];xvals.forEach((x,i)=>{const d=model.byKey.get(`${String(x)}\u0001${String(g)}`);if(!d)return;const w=Math.max(1,barW-s.barGap),xx=M.l+(i+.5)*xStep+subL.slots[gi].off;pts.push([xx+w/2,y(d.mean)])});if(pts.length>1)out+=`<path data-object="series" data-series="${gi}" class="chart-object" d="${pts.map((p,i)=>(i?'L':'M')+p[0]+','+p[1]).join(' ')}" fill="none" stroke="${c}" stroke-width="${s.barLineWidth}" stroke-linecap="round" stroke-linejoin="round"/>`;if(s.barLineMarker)pts.forEach(p=>out+=markerSvg(p[0],p[1],c,gi))})}
  }
  out+=axes;out+=renderXAxisTopOverlay(M,plotW,axisY,xvals,xStep);return out;
}

function renderNormalAxes(W,H,M,plotW,plotH,xvals,xStep,yTicks,y,axisY){
  const s=state.chart.settings;let out='';
  out+=`<g data-object="axis-y" class="chart-object" stroke="${s.axisColor}" stroke-width="${s.axisWidth}" fill="none"><path d="M${M.l},${M.t} V${axisY}"/>`;
  if(s.showYTicks)yTicks.forEach(v=>{const yy=y(v);out+=`<line x1="${M.l-s.tickLength}" x2="${M.l+s.axisWidth/2}" y1="${yy}" y2="${yy}"/>`});out+='</g>';
  if(s.gridEnabled)out+='<g stroke="'+(s.gridColor||'#e3e7eb')+'" stroke-width="'+(s.gridWidth||1)+'">'+yTicks.map(v=>{const yy=y(v);return '<line x1="'+M.l+'" x2="'+(M.l+plotW)+'" y1="'+yy+'" y2="'+yy+'"/>'}).join('')+'</g>';
  const yStep=yTicks.length>1?yTicks[1]-yTicks[0]:1;
  yTicks.forEach(v=>out+=`<text data-object="axis-y" class="chart-object" x="${M.l-s.tickLength-6}" y="${y(v)+4}" text-anchor="end" font-size="${s.yTickSize}" font-weight="${s.yTickWeight||s.globalFontWeight||400}" fill="${s.yTickColor}">${isLogAxisY()?formatLogTick(v):formatAxisNumber(v,s.yTickDecimals,yStep,s.yTickRound)}</text>`);
  out+=`<g data-object="axis-x" class="chart-object" stroke="${s.axisColor}" stroke-width="${s.axisWidth}" fill="none"><path d="M${M.l},${axisY} H${M.l+plotW}"/>`;
  const tickObjects=experimentXAxisTickObjects(xvals,M,plotW);
  if(s.showXTicks)tickObjects.forEach(t=>{out+=`<line x1="${t.x}" x2="${t.x}" y1="${axisY-s.axisWidth/2}" y2="${axisY+s.tickLength}"/>`});out+='</g>';
  if(s.gridVertical)out+='<g stroke="'+(s.gridColor||'#e3e7eb')+'" stroke-width="'+(s.gridWidth||1)+'">'+tickObjects.map(t=>'<line x1="'+t.x+'" x2="'+t.x+'" y1="'+M.t+'" y2="'+axisY+'"/>').join('')+'</g>';
  const labels=tickObjects.map(t=>t.label),rotation=automaticXTickRotation(labels);
  tickObjects.forEach((t,j)=>{const layout={rotate:rotation,dy:(!s.xTickAutoRotate&&s.xTickStagger&&rotation===0?(j%2)*14:0),anchor:rotation<0?'end':rotation>0?'start':'middle'},yy=axisY+s.tickLength+18+layout.dy;out+=`<text data-object="axis-x" class="chart-object" x="${t.x}" y="${yy}" text-anchor="${layout.anchor}" font-size="${s.xTickSize}" font-weight="${s.xTickWeight||s.globalFontWeight||400}" fill="${s.xTickColor}" transform="rotate(${layout.rotate} ${t.x} ${yy})">${esc(t.label)}</text>`});
  out+=renderFrame(M,plotW,plotH,false);
  out+=axisTitles();return out;
}

function renderBrokenPlot(W,H,M,plotW,plotH,xvals,gs,colors){
  const s=state.chart.settings,model2=yBreakModel(s,{l:M.l,t:M.t,w:plotW,h:plotH},Number(s.lowerMin),Number(s.upperMax));
  if(!model2)return `<text x="490" y="320" text-anchor="middle" fill="#b33b3b">断轴范围无效：应满足 下段最小值 &lt; 下段最大值 &lt; 上段最小值 &lt; 上段最大值</text>`;
  const yMap=model2.map,model=getChartModel(),xCfg=experimentXAxisConfig(xvals,M,plotW),xStep=plotW/xvals.length,clipUid='cyb'+Math.random().toString(36).slice(2,7);
  let out=`<defs>${yBreakClipDefs(model2,clipUid)}</defs><g clip-path="url(#${clipUid})">`;
  if(state.chart.type==='bar'){
    const groupW=xStep*s.categoryWidth,subL=seriesSubLayout(gs,groupW),barW=subL.barW;
    xvals.forEach((x,i)=>gs.forEach((g,gi)=>{const d=model.byKey.get(`${String(x)}\u0001${String(g)}`);if(!d)return;const c=colors[gi%colors.length],w=Math.max(1,barW-s.barGap),xx=M.l+(i+.5)*xStep+subL.slots[gi].off,cx=xx+w/2;
      const yb0=yMap(0),yb1=yMap(d.mean),top=Math.min(yb0,yb1),bh=Math.abs(yb1-yb0);
      out+=`<rect data-object="series" data-series="${gi}" class="chart-object" x="${xx}" y="${top}" width="${w}" height="${bh}" fill="${c}" fill-opacity="${s.barOpacity}" stroke="${barStrokeColor(c)}" stroke-width="${s.barBorderWidth}"/>`;
      const showErr=s.errorBarVisible!==false,e=showErr?Math.abs(yMap(d.mean+d.error)-yb1):0;if(showErr)out+=errorSvg(cx,yb1,e,c,gi);
      if(s.letters&&d.letter)out+=letterSvg(cx,yb1-e-s.letterOffset,d.letter,d.x,d.group);
    }));
    if(s.barLineMode){gs.forEach((g,gi)=>{if(getSeriesStyle(gi).barLine===false)return;const c=colors[gi%colors.length],pts=[];xvals.forEach((x,i)=>{const d=model.byKey.get(`${String(x)}\u0001${String(g)}`);if(!d)return;const w=Math.max(1,barW-s.barGap),xx=M.l+(i+.5)*xStep+subL.slots[gi].off;pts.push([xx+w/2,yMap(d.mean)])});if(pts.length>1)out+=`<path data-object="series" data-series="${gi}" class="chart-object" d="${pts.map((p,i)=>(i?'L':'M')+p[0]+','+p[1]).join(' ')}" fill="none" stroke="${c}" stroke-width="${s.barLineWidth}" stroke-linecap="round" stroke-linejoin="round"/>`;if(s.barLineMarker)pts.forEach(p=>out+=markerSvg(p[0],p[1],c,gi))})}
  }else{
    gs.forEach((g,gi)=>{const c=colors[gi%colors.length],pts=model.byGroup.get(String(g))||[],coords=[];
      pts.forEach(d=>{const idx=model.xIndex.get(String(d.x))??0,xx=xCfg?xCfg.pos(Number(convertXValue(d.x))):xBaseAt(idx,xStep,M),yy=yMap(d.mean);coords.push([xx,yy]);const showErr=s.errorBarVisible!==false,e=showErr?Math.abs(yMap(d.mean+d.error)-yy):0;if(isLineChart()&&showErr)out+=errorSvg(xx,yy,e,c,gi);if(seriesMarkersVisible())out+=markerSvg(xx,yy,c,gi);if(isLineChart()&&s.letters&&d.letter)out+=letterSvg(xx,yy-e-s.letterOffset,d.letter,d.x,d.group)});
      if(coords.length>1)out+=`<path data-object="series" data-series="${gi}" class="chart-object" d="${seriesPath(coords)}" fill="none" stroke="${c}" stroke-width="${getSeriesStyle(gi).lineWidth}" stroke-linecap="round" stroke-linejoin="round"/>`;
    });
  }
  out+='</g>';
  out+=renderBrokenAxes(W,H,M,plotW,plotH,xvals,xStep,model2);
  out+=renderXAxisTopOverlay(M,plotW,M.t+plotH,xvals,xStep);
  return out;
}

function renderBrokenAxes(W,H,M,plotW,plotH,xvals,xStep,model){
  const s=state.chart.settings,axis=s.axisColor,sw=s.axisWidth,right=M.l+plotW,axisY=M.t+plotH;let out='';
  out+=`<g data-object="axis-y" class="chart-object" stroke="${axis}" stroke-width="${sw}" fill="none"><path d="${yBreakAxisPaths(model,M.l)}"/></g>`;
  if(s.showYTicks)model.ticks.forEach(t=>{out+=`<line data-object="axis-y" class="chart-object" x1="${M.l-s.tickLength}" x2="${M.l+s.axisWidth/2}" y1="${t.y}" y2="${t.y}" stroke="${axis}" stroke-width="${sw}"/>`});
  model.ticks.forEach(t=>{out+=`<text data-object="axis-y" class="chart-object" x="${M.l-s.tickLength-6}" y="${t.y+4}" text-anchor="end" font-size="${s.yTickSize}" font-weight="${s.yTickWeight||s.globalFontWeight||400}" fill="${s.yTickColor}">${formatTick(t.v)}</text>`});
  out+=`<g data-object="axis-x" class="chart-object" stroke="${axis}" stroke-width="${sw}" fill="none"><path d="M${M.l},${axisY} H${M.l+plotW}"/>`;
  const tickObjects=experimentXAxisTickObjects(xvals,M,plotW);
  if(s.showXTicks)tickObjects.forEach(t=>{out+=`<line x1="${t.x}" x2="${t.x}" y1="${axisY-s.axisWidth/2}" y2="${axisY+s.tickLength}"/>`});out+='</g>';
  if(s.gridVertical)out+='<g stroke="'+(s.gridColor||'#e3e7eb')+'" stroke-width="'+(s.gridWidth||1)+'">'+tickObjects.map(t=>'<line x1="'+t.x+'" x2="'+t.x+'" y1="'+M.t+'" y2="'+axisY+'"/>').join('')+'</g>';
  const labels=tickObjects.map(t=>t.label),rotation=automaticXTickRotation(labels);
  tickObjects.forEach((t,j)=>{const layout={rotate:rotation,dy:(!s.xTickAutoRotate&&s.xTickStagger&&rotation===0?(j%2)*14:0),anchor:rotation<0?'end':rotation>0?'start':'middle'},yy=axisY+s.tickLength+18+layout.dy;out+=`<text data-object="axis-x" class="chart-object" x="${t.x}" y="${yy}" text-anchor="${layout.anchor}" font-size="${s.xTickSize}" font-weight="${s.xTickWeight||s.globalFontWeight||400}" fill="${s.xTickColor}" transform="rotate(${layout.rotate} ${t.x} ${yy})">${esc(t.label)}</text>`});
  if(s.frameMode!=='none'&&s.frameMode!=='lb'){out+=`<g data-object="frame" class="chart-object" fill="none" stroke="${s.frameColor}" stroke-width="${s.frameWidth}"><path d="${yBreakAxisPaths(model,right)}"/></g>`;if(s.frameMode==='box')out+=`<path data-object="frame" class="chart-object" fill="none" stroke="${s.frameColor}" stroke-width="${s.frameWidth}" d="M${M.l},${M.t} H${M.l+plotW}"/>`;out+=yBreakMarks(model,right,s.frameColor,s.frameWidth,'right',s.breakMarkSlope)}
  out+=yBreakMarks(model,M.l,axis,sw,'left',s.breakMarkSlope);
  out+=axisTitles();return out;
}

function brokenVerticalGroup(x,top,bottom,upperBottom,lowerTop,obj,color,width){
  const half=7,dy=5;
  const c1=upperBottom,c2=lowerTop;
  return `<g data-object="${obj}" class="chart-object" stroke="${color}" stroke-width="${width}" fill="none" stroke-linecap="square" stroke-linejoin="miter"><path d="M${x},${top} V${c1} M${x},${c2} V${bottom}"/><path d="M${x-half},${c1-dy} L${x+half},${c1+dy} M${x-half},${c2-dy} L${x+half},${c2+dy}"/></g>`;
}

function renderFrame(M,plotW,plotH,broken=false,upperBottom=null,lowerTop=null,axisY=null){
  const s=state.chart.settings,mode=s.frameMode;if(mode==='none'||mode==='lb')return'';const right=M.l+plotW,bottom=M.t+plotH;let out=`<g data-object="frame" class="chart-object" stroke="${s.frameColor}" stroke-width="${s.frameWidth}" fill="none">`;
  if(mode==='box')out+=`<path d="M${M.l},${M.t} H${right}"/>`;
  if(mode==='box'||mode==='lbr')out+=broken?brokenVerticalGroup(right,M.t,axisY,upperBottom,lowerTop,'frame',s.frameColor,s.frameWidth).replace(/^<g[^>]*>|<\/g>$/g,''):`<path d="M${right},${M.t} V${bottom}"/>`;
  return out+'</g>';
}

function axisTitles(){
  const s=state.chart.settings;let out='';if(s.xTitleVisible&&s.xTitle)out+=`<text data-object="axis-x" data-drag="xTitle" class="chart-object draggable" x="${s.xTitleX}" y="${s.xTitleY}" text-anchor="middle" font-size="${s.xTitleSize}" font-weight="${s.xTitleWeight||s.globalFontWeight||400}" fill="${s.xTitleColor}">${esc(convertedXTitle())}</text>`;if(s.yTitleVisible&&s.yTitle)out+=`<text data-object="axis-y" data-drag="yTitle" class="chart-object draggable" transform="translate(${s.yTitleX} ${s.yTitleY}) rotate(-90)" text-anchor="middle" font-size="${s.yTitleSize}" font-weight="${s.yTitleWeight||s.globalFontWeight||400}" fill="${s.yTitleColor}">${esc(s.yTitle)}</text>`;return out;
}

function regularPolygonPoints(x,y,r,n,rotation=-Math.PI/2){
  return Array.from({length:n},(_,i)=>{const a=rotation+i*Math.PI*2/n;return `${x+Math.cos(a)*r},${y+Math.sin(a)*r}`}).join(' ');
}
function starPoints(x,y,r){
  return Array.from({length:10},(_,i)=>{const a=-Math.PI/2+i*Math.PI/5,rr=i%2===0?r:r*.45;return `${x+Math.cos(a)*rr},${y+Math.sin(a)*rr}`}).join(' ');
}
function markerShapeSvg(shape,x,y,r,attrs){
  if(shape==='square')return`<rect ${attrs} x="${x-r}" y="${y-r}" width="${2*r}" height="${2*r}"/>`;
  if(shape==='triangle')return`<path ${attrs} d="M${x},${y-r*1.25} L${x+r*1.15},${y+r} L${x-r*1.15},${y+r} Z"/>`;
  if(shape==='triangleDown')return`<path ${attrs} d="M${x-r*1.15},${y-r} L${x+r*1.15},${y-r} L${x},${y+r*1.25} Z"/>`;
  if(shape==='diamond')return`<path ${attrs} d="M${x},${y-r*1.25} L${x+r*1.1},${y} L${x},${y+r*1.25} L${x-r*1.1},${y} Z"/>`;
  if(shape==='star')return`<polygon ${attrs} points="${starPoints(x,y,r*1.25)}"/>`;
  if(shape==='pentagon')return`<polygon ${attrs} points="${regularPolygonPoints(x,y,r*1.2,5)}"/>`;
  if(shape==='hexagon')return`<polygon ${attrs} points="${regularPolygonPoints(x,y,r*1.15,6)}"/>`;
  if(shape==='plus')return`<path ${attrs} fill="none" stroke-linecap="round" d="M${x-r*1.2},${y} H${x+r*1.2} M${x},${y-r*1.2} V${y+r*1.2}"/>`;
  if(shape==='cross')return`<path ${attrs} fill="none" stroke-linecap="round" d="M${x-r},${y-r} L${x+r},${y+r} M${x+r},${y-r} L${x-r},${y+r}"/>`;
  return`<circle ${attrs} cx="${x}" cy="${y}" r="${r}"/>`;
}
function markerSvg(x,y,c,series){
  const st=getSeriesStyle(series),mc=st.markerColor||c,fill=st.markerFill==='series'?mc:st.markerFill,r=st.markerSize;
  const common=`data-object="series" data-series="${series}" class="chart-object" fill="${fill}" stroke="${mc}" stroke-width="${Math.max(1.5,st.lineWidth*.72)}"`;
  return markerShapeSvg(st.markerShape,x,y,r,common);
}
// 3D 图专用：球状标记（球体 + 左上高光 + 深色描边）；选其它形状时按所选形状绘制
function sphereMarkerSvg(x,y,r,c,series,shape){
  const dk=darken(c,.28);
  if(shape&&shape!=='circle'){
    return markerShapeSvg(shape,x,y,r,`data-object="series" data-series="${series}" class="chart-object" fill="${c}" stroke="${dk}" stroke-width=".7" pointer-events="none"`);
  }
  const hl=Math.max(.9,r*.42);
  return `<g data-object="series" data-series="${series}" class="chart-object" pointer-events="none">`
    +`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${c}" stroke="${dk}" stroke-width=".6"/>`
    +`<circle cx="${(x-r*.32).toFixed(1)}" cy="${(y-r*.34).toFixed(1)}" r="${hl.toFixed(1)}" fill="#ffffff" fill-opacity=".62"/>`
    +`</g>`;
}

function errorSvg(x,y,e,c,series,clipId=''){
  const s=state.chart.settings,raw=s.errorColorMode==='black'?s.axisColor:c,color=isPatternPaint(raw)?patternSolidColor(raw):raw,clip=clipId?` clip-path="url(#${clipId})"`:'';
  return `<g data-object="error" data-series="${series}" class="chart-object" stroke="${color}" stroke-width="${s.errorWidth}"${clip}><line x1="${x}" x2="${x}" y1="${y-e}" y2="${y+e}"/><line x1="${x-s.errorCap/2}" x2="${x+s.errorCap/2}" y1="${y-e}" y2="${y-e}"/><line x1="${x-s.errorCap/2}" x2="${x+s.errorCap/2}" y1="${y+e}" y2="${y+e}"/></g>`;
}
function letterSvg(x,y,text,lx,lg){const s=state.chart.settings;return`<text data-object="letters" data-letter-x="${esc(lx)}" data-letter-g="${esc(lg)}" class="chart-object" x="${x}" y="${y}" text-anchor="middle" font-size="${s.letterSize}" font-weight="${s.letterWeight||400}" style="cursor:pointer">${esc(text)}</text>`}

function legendLayout(gs,colors){
  const s=state.chart.settings,font=s.legendSize,rowH=Math.max(25,font*1.55),symbolW=Math.max(18,font*1.15),textGap=Math.max(9,font*.55),itemGap=Math.max(18,font*.9),colGap=Math.max(18,font*1.1);
  const is3Dlegend=state.chart.type==='bar3d'||state.chart.type==='waterfall';
  // 3D 图默认垂直单列，2D 图默认水平；用户可在面板切换
  const horizontal=is3Dlegend ? s.legendOrientation==='horizontal' : s.legendOrientation!=='vertical';
  const requested=Math.max(1,Math.round(Number(s.legendColumns)||1));
  const cols=horizontal?Math.min(gs.length,requested===1?gs.length:requested):1;
  const rows=Math.ceil(gs.length/cols);
  const labelWidths=gs.map(g=>Math.max(20,String(g).length*font*.62));
  const itemWidths=gs.map((g,i)=>symbolW+textGap+labelWidths[i]);
  const colWidths=Array(cols).fill(0);
  itemWidths.forEach((w,i)=>{colWidths[i%cols]=Math.max(colWidths[i%cols],w)});
  const colX=[];let cursor=0;for(let c=0;c<cols;c++){colX[c]=cursor;cursor+=colWidths[c]+(c<cols-1?colGap:0)}
  let content='';
  gs.forEach((g,i)=>{
    const col=horizontal?i%cols:0,row=horizontal?Math.floor(i/cols):i,ox=colX[col],oy=row*rowH+rowH*.52,c=colors[i%colors.length],st=getSeriesStyle(i);
    if(!['auto','marker-line','line','swatch'].includes(s.legendSymbol))s.legendSymbol='auto';
    const _sym=s.legendSymbol;
    // 自动：柱状/3D 柱用色块，折线/曲线/瀑布图用线条。
    const _useSwatch=_sym==='swatch'||(_sym==='auto'&&(state.chart.type==='bar'||state.chart.type==='bar3d'));
    const _swR=clamp(Number(s.legendSwatchRatio)||1.6,.6,5),_swH=Math.min(symbolW/_swR,Math.max(12,font*.82)),_swW=_swH*_swR;
    const _lFill=s.legendColor||'#263238';
    if(_useSwatch){const _swB=!!s.legendSwatchBorder,_swBW=_swB?Math.max(.6,Number(s.barBorderWidth)||0):.6,_swStroke=_swB?barStrokeColor(c):darken(c,.25);content+=`<rect data-object="legend" x="${ox+(symbolW-_swW)/2}" y="${oy-_swH/2}" width="${_swW}" height="${_swH}" fill="${c}" stroke="${_swStroke}" stroke-width="${_swBW}"/><text data-object="legend" x="${ox+symbolW+textGap}" y="${oy+font*.18}" dominant-baseline="middle" font-size="${font}" font-weight="${s.legendWeight||s.globalFontWeight||400}" fill="${_lFill}">${esc(g)}</text>`;}
    else{
      const _showMk=_sym==='marker-line'||seriesMarkersVisible()||(state.chart.type==='waterfall'&&s.wfShowMarkers&&st.showMarker!==false);
      content+=`<line data-object="legend" x1="${ox}" x2="${ox+symbolW}" y1="${oy}" y2="${oy}" stroke="${c}" stroke-width="${st.lineWidth}"/>${_showMk?markerLegend(ox+symbolW/2,oy,c,i):''}<text data-object="legend" x="${ox+symbolW+textGap}" y="${oy+font*.12}" dominant-baseline="middle" font-size="${font}" font-weight="${s.legendWeight||s.globalFontWeight||400}" fill="${_lFill}">${esc(g)}</text>`;
    }
  });
  return {content,width:cursor,height:Math.max(rowH,rows*rowH),padX:14,padY:10};
}
function legendFrameSvg(width,height){
  const s=state.chart.settings,style=s.legendFrameStyle;
  if(style==='none')return'';
  const x=0,y=0,w=width,h=height,r=s.legendFrameRadius??2,stroke=s.legendFrameColor||'#7d898f',sw=s.legendFrameWidth||1;
  const dash=style==='dashed'?'8 5':style==='dotted'?'2 4':'';
  if(style==='double')return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${s.legendFrameFill||'#ffffff'}" stroke="${stroke}" stroke-width="${sw}"/><rect x="${x+4}" y="${y+4}" width="${Math.max(1,w-8)}" height="${Math.max(1,h-8)}" rx="${Math.max(0,r-1)}" fill="none" stroke="${stroke}" stroke-width="${Math.max(.6,sw*.75)}"/>`;
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${s.legendFrameFill||'#ffffff'}" stroke="${stroke}" stroke-width="${sw}" ${dash?`stroke-dasharray="${dash}"`:''}/>`;
}
function renderLegendFrame(gs,colors){
  const s=state.chart.settings;if(!s.legendVisible||gs.length<=1||s.legendFrameStyle==='none')return'';
  const layout=legendLayout(gs,colors),lf=state.chart.legendFrame;
  const autoW=layout.width+layout.padX*2,autoH=layout.height+layout.padY*2;
  const w=lf.autoSize?autoW:Math.max(20,Number(lf.width)||autoW),h=lf.autoSize?autoH:Math.max(20,Number(lf.height)||autoH);
  const shadow=s.legendShadow?' filter="url(#legendShadow)"':'';
  return `<g id="legendFrameGroup" data-object="legend-frame" data-drag="legendFrame" class="chart-object draggable" transform="translate(${lf.x} ${lf.y})"${shadow}>${legendFrameSvg(w,h)}</g>`;
}
function renderLegend(gs,colors){
  const s=state.chart.settings;if(!s.legendVisible||gs.length<=1)return'';
  ensureSeriesStyles();const layout=legendLayout(gs,colors),x=state.chart.legend.x,y=state.chart.legend.y;
  return `<g id="legendGroup" data-object="legend" data-drag="legend" class="chart-object draggable" transform="translate(${x} ${y})"><g transform="translate(${layout.padX} ${layout.padY})">${layout.content}</g></g>`;
}
function markerLegend(x,y,c,series){
  const st=getSeriesStyle(series),r=Math.min(st.markerSize,Math.max(4.6,state.chart.settings.legendSize*.34)),mc=st.markerColor||c,fill=st.markerFill==='series'?mc:st.markerFill;
  return markerShapeSvg(st.markerShape,x,y,r,`fill="${fill}" stroke="${mc}" stroke-width="${Math.max(1.2,st.lineWidth*.68)}"`);
}

function bindChartObjects(){
  const stage=$('#chartStage');if(!stage)return;
  stage.onclick=e=>{const le=e.target.closest('[data-letter-x]');if(le&&stage.contains(le)){e.stopPropagation();openLetterEditor(le);return}const el=e.target.closest('.chart-object');if(!el||!stage.contains(el))return;e.stopPropagation();
    // v1.8.5：3D 柱状图空白处旋转手势结束后，忽略随之而来的 background 点击（避免误选背景面板）
    if(el.dataset.object==='background'&&b3GestureMoved){b3GestureMoved=false;return}
    if(el.dataset.annotationId)selectObject(`annotation:${el.dataset.annotationId}`);
    else{let target=el.dataset.object;if(target==='b3legend')target='b3-colors';if(target==='wflegend')target='wf-curves';selectObject(target,el.dataset.series)}};
}

function openLetterEditor(t){ensureLetterEditor().open(t)}
function ensureLetterEditor(){
  if(ensureLetterEditor._)return ensureLetterEditor._;
  var inp=document.createElement('input');inp.type='text';var st=inp.style;
  st.position='fixed';st.display='none';st.zIndex='9999';st.padding='1px 4px';st.margin='0';st.border='1.5px solid #2b6cb0';st.borderRadius='4px';st.background='#fff';st.textAlign='center';st.boxShadow='0 2px 10px rgba(0,0,0,.2)';st.fontFamily='inherit';
  document.body.appendChild(inp);var activeKey=null;
  function commit(save){if(inp.style.display==='none')return;inp.style.display='none';var key=activeKey;activeKey=null;
    if(save&&key!=null){state.chart.manualLetters=state.chart.manualLetters||{};var v=inp.value.trim();if(v==='')delete state.chart.manualLetters[key];else state.chart.manualLetters[key]=v;setTimeout(function(){renderChart()},0)}}
  inp.addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();commit(true)}else if(e.key==='Escape'){e.preventDefault();commit(false)}});
  inp.addEventListener('blur',function(){commit(true)});
  ensureLetterEditor._={open:function(t){activeKey=t.dataset.letterX+'\u001f'+t.dataset.letterG;var r=t.getBoundingClientRect();var fs=parseFloat(t.getAttribute('font-size'))||16;var w=Math.max(48,r.width+24);
    inp.style.fontSize=Math.max(12,fs*.82)+'px';inp.style.width=w+'px';inp.value=t.textContent;
    inp.style.left=(r.left+r.width/2-w/2)+'px';inp.style.top=(r.top-3)+'px';inp.style.display='block';inp.focus();inp.select()}};
  return ensureLetterEditor._;
}

function updateArrowAnnotationDom(group,ann){
  if(!group||!ann)return;
  group.querySelectorAll('[data-ann-line],[data-ann-hit]').forEach(line=>{line.setAttribute('x1',ann.x1);line.setAttribute('y1',ann.y1);line.setAttribute('x2',ann.x2);line.setAttribute('y2',ann.y2)});
  const start=group.querySelector('[data-annotation-handle="start"]'),end=group.querySelector('[data-annotation-handle="end"]');
  if(start)start.setAttribute('transform',`translate(${ann.x1} ${ann.y1})`);if(end)end.setAttribute('transform',`translate(${ann.x2} ${ann.y2})`);
  const label=group.querySelector('[data-ann-label]');if(label){label.setAttribute('x',(ann.x1+ann.x2)/2);label.setAttribute('y',(ann.y1+ann.y2)/2-8)}
}
function bindAnnotationEndpointHandles(svg,store,finish){
  svg.querySelectorAll('[data-annotation-handle]').forEach(handle=>handle.addEventListener('pointerdown',e=>{
    e.preventDefault();e.stopPropagation();const id=handle.dataset.annotationId,ann=store.annotations.find(a=>a.id===id);if(!ann)return;
    store.selectedAnnotation=id;store.selected=`annotation:${id}`;
    const endpoint=handle.dataset.annotationHandle,group=handle.closest('[data-annotation-id],[data-gannotation-id]');handle.setPointerCapture(e.pointerId);handle.classList.add('is-dragging');
    const move=ev=>{const p=svgPoint(svg,ev);if(endpoint==='start'){ann.x1=p.x;ann.y1=p.y}else{ann.x2=p.x;ann.y2=p.y}updateArrowAnnotationDom(group,ann)};
    const endDrag=()=>{handle.classList.remove('is-dragging');handle.removeEventListener('pointermove',move);handle.removeEventListener('pointerup',endDrag);handle.removeEventListener('pointercancel',endDrag);finish?.()};
    handle.addEventListener('pointermove',move);handle.addEventListener('pointerup',endDrag);handle.addEventListener('pointercancel',endDrag);
  }));
}

// v1.8.5：3D 柱状图在图表空白处按住拖动即旋转视角（方位角/仰角），window 级监听保证重绘后手势不断
let b3GestureMoved=false;
function bindBar3DRotateGesture(svg){
  const ct=state.chart.type;
  if(ct!=='bar3d'&&ct!=='waterfall')return;
  const bg=svg.querySelector('[data-object="background"]');if(!bg)return;
  bg.addEventListener('pointerdown',e=>{
    if(e.button!=null&&e.button!==0)return;
    const s=state.chart.settings,isB3=ct==='bar3d';
    const azim0Raw=Number(isB3?s.b3Azim:s.wfAzim);
    const azim0=clamp(Number.isFinite(azim0Raw)?azim0Raw:(isB3?-34:-39),isB3?-20:-72,isB3?90:-6);
    const elev0=clamp(Number(isB3?s.b3Elev:s.wfElev)||26,isB3?5:12,isB3?80:55);
    const px0=e.clientX,py0=e.clientY;let moved=false;
    b3GestureMoved=false;
    const move=ev=>{
      const dx=ev.clientX-px0,dy=ev.clientY-py0;
      if(!moved&&Math.hypot(dx,dy)<3)return;
      moved=true;b3GestureMoved=true;
      if(isB3){
        s.b3Azim=Math.round(clamp(azim0+dx*.35,-20,90));
        s.b3Elev=Math.round(clamp(elev0-dy*.35,5,80));
      }else{
        s.wfAzim=Math.round(clamp(azim0+dx*.35,-72,-6));
        s.wfElev=Math.round(clamp(elev0-dy*.35,12,55));
      }
      renderChart();
    };
    const up=()=>{window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',up);if(moved){setTimeout(()=>{b3GestureMoved=false},0);renderProperties();}};
    window.addEventListener('pointermove',move);window.addEventListener('pointerup',up);
  });
}
function bindDraggables(){
  const svg=$('#paperSvg');if(!svg)return;
  bindAnnotationEndpointHandles(svg,state.chart,()=>{renderChart();renderLayers();renderProperties()});
  bindBar3DRotateGesture(svg);
  $$('[data-drag]').forEach(el=>{
    el.addEventListener('dblclick',()=>{
      // v1.8.5：3D 图例/色条双击回到默认位置
      if(el.dataset.drag==='b3legend'){state.chart.settings.b3LegendX=null;state.chart.settings.b3LegendY=null;renderChart()}
      if(el.dataset.drag==='wflegend'){state.chart.settings.wfLegendX=null;state.chart.settings.wfLegendY=null;renderChart()}
      if(el.dataset.drag==='zTitle'){state.chart.settings.wfZTitleX=null;state.chart.settings.wfZTitleY=null;state.chart.settings.b3ZTitleX=null;state.chart.settings.b3ZTitleY=null;renderChart()}
    });
    el.addEventListener('pointerdown',e=>{
      if(e.target.closest('[data-annotation-handle]'))return;
      e.preventDefault();e.stopPropagation();
      const key=el.dataset.drag,start=svgPoint(svg,e),snapshot=dragSnapshot(key,el);
      el.setPointerCapture(e.pointerId);el.classList.add('dragging');
      const target=key==='annotation'?`annotation:${el.dataset.annotationId}`:key==='legend'?'legend':key==='legendFrame'?'legend-frame':key==='b3legend'?'b3-colors':key==='wflegend'?'wf-curves':key==='title'?'title':key==='subtitle'?'subtitle':key==='xTitle'?'axis-x':key==='zTitle'?'axis-z':'axis-y';
      selectObject(target);
      const move=ev=>{const p=svgPoint(svg,ev),dx=p.x-start.x,dy=p.y-start.y;applyDrag(key,snapshot,dx,dy,el)};
      const up=()=>{el.classList.remove('dragging');el.removeEventListener('pointermove',move);el.removeEventListener('pointerup',up);renderChart();renderProperties()};
      el.addEventListener('pointermove',move);el.addEventListener('pointerup',up);
    });
  });
}
function svgPoint(svg,e){const p=svg.createSVGPoint();p.x=e.clientX;p.y=e.clientY;return p.matrixTransform(svg.getScreenCTM().inverse())}
function dragSnapshot(key,el=null){
  const s=state.chart.settings;if(key==='annotation'){const ann=state.chart.annotations.find(a=>a.id===el?.dataset.annotationId);return ann?structuredClone(ann):{}}
  if(key==='legend')return{x:state.chart.legend.x,y:state.chart.legend.y};
  if(key==='b3legend'){const mm=(el?.getAttribute('transform')||'').match(/translate\(([-\d.]+)[ ,]+([-\d.]+)\)/);return{x:mm?parseFloat(mm[1]):0,y:mm?parseFloat(mm[2]):0};}
  if(key==='wflegend'){const s=state.chart.settings;return{x:s.wfLegendX??0,y:s.wfLegendY??0};}
  if(key==='legendFrame')return{x:state.chart.legendFrame.x,y:state.chart.legendFrame.y};
  if(key==='title')return{x:s.titleX,y:s.titleY};if(key==='subtitle')return{x:s.subtitleX,y:s.subtitleY};
  if(key==='zTitle'){
    const zb=(state.chart.type==='bar3d')?'b3':'wf';
    const zx=s[zb+'ZTitleX'],zy=s[zb+'ZTitleY'];
    if(zx!=null&&zy!=null)return{x:zx,y:zy};
    const rm=(el?.getAttribute('transform')||'').match(/rotate\([-\d.]+[ ,]+([-\d.]+)[ ,]+([-\d.]+)\)/);
    if(rm)return{x:parseFloat(rm[1]),y:parseFloat(rm[2])};
    return{x:parseFloat(el?.getAttribute('x'))||0,y:parseFloat(el?.getAttribute('y'))||0};
  }
  if(key==='xTitle'){
    if((state.chart.type==='waterfall'||state.chart.type==='bar3d')&&el){const x=parseFloat(el.getAttribute('x')),y=parseFloat(el.getAttribute('y'));return{x:Number.isFinite(x)?x:0,y:Number.isFinite(y)?y:0};}
    return{x:s.xTitleX,y:s.xTitleY};
  }
  if((state.chart.type==='waterfall'||state.chart.type==='bar3d')&&el){const mm=(el.getAttribute('transform')||'').match(/translate\(([-\d.]+)[ ,]+([-\d.]+)\)/);return{x:mm?parseFloat(mm[1]):0,y:mm?parseFloat(mm[2]):0};}
  return{x:s.yTitleX,y:s.yTitleY};
}
function applyDrag(key,snap,dx,dy,el){
  if(key==='annotation'){
    const ann=state.chart.annotations.find(a=>a.id===el.dataset.annotationId);if(!ann)return;
    if(ann.type==='text'){ann.x=snap.x+dx;ann.y=snap.y+dy;el.setAttribute('transform',`translate(${ann.x} ${ann.y})`)}
    else if(ann.type==='peak'){ann.dx=snap.dx+dx;ann.dy=snap.dy+dy;el.setAttribute('transform',`translate(${dx} ${dy})`)}
    else{ann.x1=snap.x1+dx;ann.y1=snap.y1+dy;ann.x2=snap.x2+dx;ann.y2=snap.y2+dy;el.setAttribute('transform',`translate(${dx} ${dy})`)}
    return;
  }
  const x=snap.x+dx,y=snap.y+dy,s=state.chart.settings;
  if(key==='legend'){state.chart.legend.x=x;state.chart.legend.y=y;el.setAttribute('transform',`translate(${x} ${y})`)}
  else if(key==='b3legend'){s.b3LegendX=x;s.b3LegendY=y;el.setAttribute('transform',`translate(${x} ${y})`);return}
  else if(key==='wflegend'){s.wfLegendX=x;s.wfLegendY=y;el.setAttribute('transform',`translate(${x} ${y})`);return}
  else if(key==='legendFrame'){state.chart.legendFrame.x=x;state.chart.legendFrame.y=y;el.setAttribute('transform',`translate(${x} ${y})`)}
  else if(key==='title'){s.titleX=x;s.titleY=y;el.setAttribute('x',x);el.setAttribute('y',y)}else if(key==='subtitle'){s.subtitleX=x;s.subtitleY=y;el.setAttribute('x',x);el.setAttribute('y',y)}
  else if(key==='zTitle'){
    const am=(el.getAttribute('transform')||'').match(/rotate\(([-\d.]+)/);
    const ang=am?parseFloat(am[1]):0;
    if(state.chart.type==='bar3d'){s.b3ZTitleX=x;s.b3ZTitleY=y}else{s.wfZTitleX=x;s.wfZTitleY=y}
    el.setAttribute('x',x);el.setAttribute('y',y);
    el.setAttribute('transform',`rotate(${ang} ${x} ${y})`);
  }
  else if(key==='xTitle'){
    if(state.chart.type==='waterfall'||state.chart.type==='bar3d'){s.wfXTitleX=x;s.wfXTitleY=y;el.setAttribute('x',x);el.setAttribute('y',y)}
    else{s.xTitleX=x;s.xTitleY=y;el.setAttribute('x',x);el.setAttribute('y',y)}
  }
  else if(state.chart.type==='waterfall'||state.chart.type==='bar3d'){s.wfYTitleX=x;s.wfYTitleY=y;const wr=state.chart.settings.wfViewDir==='left'?90:-90;el.setAttribute('transform',`translate(${x} ${y}) rotate(${wr})`)}
  else{s.yTitleX=x;s.yTitleY=y;el.setAttribute('transform',`translate(${x} ${y}) rotate(-90)`)}
}

function renderProperties(){
  const id=state.chart.selected,s=state.chart.settings,gs=chartGroups();let name='',html='';
  if(id==='title'){name='图题';html=fieldGroup([
    checkField('titleVisible','显示图题'),textField('title','图题文字'),numberField('titleX','水平位置',0,1600,1),numberField('titleY','垂直位置',0,1000,1),rangeField('titleSize','字号',9,36,1),selectField('titleWeight','字重',[['300','细体'],['400','常规'],['500','中等'],['600','半粗'],['700','粗体']]),colorField('titleColor','颜色')
  ]);}
  else if(id==='subtitle'){name='副标题';html=fieldGroup([checkField('subtitleEnabled','显示副标题'),textField('subtitle','副标题文字'),numberField('subtitleX','水平位置',0,1600,1),numberField('subtitleY','垂直位置',0,1000,1),rangeField('subtitleSize','字号',8,28,1),selectField('subtitleWeight','字重',[['300','细体'],['400','常规'],['500','中等'],['600','半粗']]),colorField('subtitleColor','颜色')])+`<div class="hint">副标题可直接拖动；留空或关闭时不显示。</div>`;}
  else if(id==='typography'){name='中英文字体与字重';html=fieldGroup([
    selectField('fontEnglish','英文字体',[['Arial','Arial'],['Times New Roman','Times New Roman'],['Calibri','Calibri'],['Helvetica','Helvetica'],['Georgia','Georgia']]),
    selectField('fontChinese','中文字体',[['Microsoft YaHei','微软雅黑'],['SimSun','宋体'],['SimHei','黑体'],['KaiTi','楷体'],['FangSong','仿宋']]),
    selectField('globalFontWeight','全局文字粗细',[['300','细体'],['400','常规'],['500','中等'],['600','半粗'],['700','粗体']]),
    selectField('xTitleWeight','X轴标题粗细',[['300','细体'],['400','常规'],['500','中等'],['600','半粗'],['700','粗体']]),
    selectField('yTitleWeight','Y轴标题粗细',[['300','细体'],['400','常规'],['500','中等'],['600','半粗'],['700','粗体']]),
    selectField('xTickWeight','X轴数字粗细',[['300','细体'],['400','常规'],['500','中等'],['600','半粗']]),
    selectField('yTickWeight','Y轴数字粗细',[['300','细体'],['400','常规'],['500','中等'],['600','半粗']]),
    selectField('legendWeight','图例文字粗细',[['300','细体'],['400','常规'],['500','中等'],['600','半粗']])
  ])+`<div class="hint">字体与字重已放到图表上方的快捷栏，同时也可以在这里精细设置。</div>`;}
  else if(id==='canvas'){name='画布与导出清晰度';html=fieldGroup([
    selectField('panelPreset','图幅比例',[['normal','常规 980×660'],['small','拼图小图 760×540'],['square','正方图 700×700'],['wide','宽图 1080×620'],['tall','高图 820×760'],['custom','自定义']]),
    numberField('canvasWidth','画布宽度',500,1800,10),numberField('canvasHeight','画布高度',400,1200,10),
    selectField('pngDpi','PNG 清晰度',[['96','96 dpi（屏幕）'],['150','150 dpi'],['300','300 dpi（论文）'],['600','600 dpi（高精度）']]),checkField('tightExport','紧凑导出（裁掉四周白边）'),numberField('exportPadding','紧凑导出留白 px',0,80,1)
  ])+`<div class="hint">SVG 为矢量图，不受分辨率限制；PNG 会按画布尺寸与所选 dpi 输出。</div>`;}
  else if(id==='axis-x'){name='X 轴与横坐标标题';const is3D=state.chart.type==='bar3d'||state.chart.type==='waterfall';html=fieldGroup([
    checkField('xTitleVisible','显示横坐标标题'),textField('xTitle','横坐标标题'),numberField(is3D?'wfXTitleX':'xTitleX','标题水平位置',0,1600,1),numberField(is3D?'wfXTitleY':'xTitleY','标题垂直位置',0,1200,1),rangeField('xTitleSize','标题字号',9,36,1),selectField('xTitleWeight','标题字重',[['300','细体'],['400','常规'],['500','中等'],['600','半粗'],['700','粗体']]),colorField('xTitleColor','标题颜色'),
    selectField('xUnitSource','原始时间单位',[['auto','从标题自动识别'],['s','秒 s'],['min','分钟 min'],['h','小时 h']]),selectField('xUnitTarget','显示时间单位',[['original','保持原单位'],['auto','自动选择合适单位'],['s','秒 s'],['min','分钟 min'],['h','小时 h']]),
    selectField('xScaleMode','坐标范围',[['auto','自动读取数据范围'],['manual','手动指定起止值']]),numberField('xAxisMin','起始值',null,null,.01,true),numberField('xAxisMax','结束值',null,null,.01,true),rangeField('xAxisSegments','分段数量',1,30,1),checkField('xTickRound','刻度取整/使用整洁间隔'),selectField('xTickDecimals','数字小数位',[['auto','自动'],['0','整数'],['1','1 位'],['2','2 位'],['3','3 位']]),
    ...(isLineLike()?[selectField('xScale','X 轴坐标类型',[['linear','线性（等距数值）'],['log','对数 log₁₀（适合跨数量级）']]),numberField('xTickStep','X 轴刻度间隔（留空＝按分段）',null,null,.01,true),'<div class="hint">对数轴：刻度按 10 的幂分布，“刻度间隔”填 10 或 100 表示每隔 1 个或 2 个数量级放一个刻度；若 X 数据含 0 或负数，会自动退回线性轴。</div>']:[]),
    rangeField('axisWidth','坐标轴粗细',.5,5,.1),colorField('axisColor','坐标轴颜色'),rangeField('xTickSize','X轴数字字号',8,30,1),selectField('xTickWeight','X轴数字字重',[['300','细体'],['400','常规'],['500','中等'],['600','半粗'],['700','粗体']]),colorField('xTickColor','X轴数字颜色'),rangeField('tickLength','刻度线长度',0,18,1),checkField('xTickAutoRotate','标签放不下时自动倾斜'),rangeField('xTickRotation','手动旋转角度',-90,90,5),checkField('xTickStagger','关闭自动倾斜后交错换行'),checkField('showXTicks','显示横坐标刻度线')
  ])+`<div class="hint">${esc(xUnitStatusText())} 自动倾斜开启时，标签拥挤会使用 −45° 或 −60°；关闭后才使用手动角度和交错换行。</div>`;}
  else if(id==='axis-y'){name='Y 轴与纵坐标标题';const is3D=state.chart.type==='bar3d'||state.chart.type==='waterfall';html=fieldGroup([
    checkField('yTitleVisible','显示纵坐标标题'),textField('yTitle','纵坐标标题'),numberField(is3D?'wfYTitleX':'yTitleX','标题水平位置',0,1600,1),numberField(is3D?'wfYTitleY':'yTitleY','标题垂直位置',0,1200,1),rangeField('yTitleSize','标题字号',9,36,1),selectField('yTitleWeight','标题字重',[['300','细体'],['400','常规'],['500','中等'],['600','半粗'],['700','粗体']]),colorField('yTitleColor','标题颜色'),
    numberField('yMin','最小值',null,null,.01,true),numberField('yMax','最大值',null,null,.01,true),numberField('yTickStep','刻度间隔（留空按分段）',null,null,.01,true),rangeField('yAxisSegments','分段数量',1,20,1),checkField('yTickRound','刻度取整/整洁范围'),selectField('yTickDecimals','数字小数位',[['auto','自动'],['0','整数'],['1','1 位'],['2','2 位'],['3','3 位']]),
    ...(isLineLike()?[selectField('yScale','Y 轴坐标类型',[['linear','线性（等距数值）'],['log','对数 log₁₀（适合跨数量级）']]),'<div class="hint">对数轴：Y 轴按 10 的幂分布，“刻度间隔”填 10 或 100 表示每隔 1 个或 2 个数量级放一个刻度；若数据（含误差棒端点）出现 0 或负数，会自动退回线性轴。断轴模式下不使用对数轴。</div>']:[]),
    rangeField('axisWidth','坐标轴粗细',.5,5,.1),colorField('axisColor','坐标轴颜色'),rangeField('yTickSize','Y轴数字字号',8,30,1),selectField('yTickWeight','Y轴数字字重',[['300','细体'],['400','常规'],['500','中等'],['600','半粗'],['700','粗体']]),colorField('yTickColor','Y轴数字颜色'),rangeField('tickLength','刻度线长度',0,18,1),checkField('showYTicks','显示纵坐标刻度线')
  ])+breakPropertyBlock();}
  else if(id==='axis-z'){name='Z 轴与标题';const zpx=state.chart.type==='bar3d'?'b3ZTitleX':'wfZTitleX',zpy=state.chart.type==='bar3d'?'b3ZTitleY':'wfZTitleY';html=
  '<div class="object-property-section"><h3>Z 轴与层标签</h3></div>'+fieldGroup([
    checkField('wfZLabels','显示 Z 轴与层标签'),
    rangeField('wfZLabelSize','层标签字号',8,28,1),
    selectField('wfZLabelWeight','层标签字重',[['300','细体'],['400','常规'],['500','中等'],['600','半粗'],['700','粗体']]),
    colorField('wfZLabelColor','层标签颜色'),
    checkField('wfZShowTicks','显示 Z 轴刻度线'),
    rangeField('wfZTickLength','刻度线长度',0,18,1),
    rangeField('wfZAxisWidth','Z 轴粗细',.5,5,.1),
    rangeField('wfZLabelGap','层标签离轴距离',0,40,1)])
  +'<div class="object-property-section"><h3>Z 轴标题</h3></div>'+fieldGroup([
    checkField('wfZTitleVisible','显示 Z 轴标题'),
    textField('wfZAxisTitle','标题文字'),
    numberField(zpx,'标题水平位置',0,1600,1),numberField(zpy,'标题垂直位置',0,1200,1),
    rangeField('wfZTitleSize','标题字号',9,30,1),
    selectField('wfZTitleWeight','标题字重',[['300','细体'],['400','常规'],['500','中等'],['600','半粗'],['700','粗体']]),
    colorField('wfZTitleColor','标题颜色')])
  +'<div class="hint">「层标签离轴距离」控制层标签与 Z 轴之间的空白（默认 3px，调大即远离、调小即贴近）；Z 轴粗细独立于 X/Y 轴。</div>';}
  else if(id==='frame'){name='图片边框';html=fieldGroup([
    selectField('frameMode','边框形式',[['lb','仅左、下轴'],['lbr','左、下、右三边'],['box','完整四边框'],['none','不显示边框']]),rangeField('frameWidth','边框粗细',.5,6,.1),colorField('frameColor','边框颜色')
  ]);}
  else if(id==='wf-axes'){name='坐标轴与网格线';html=
'<div class="object-property-section"><h3>坐标轴与网格线</h3></div>'+fieldGroup([
    colorField('wfWallColor','统一墙面底色'),
    rangeField('wfWallOpacity','墙面透明度',0,1,.05),
    colorField('wfGridColor','统一网格线颜色'),
    rangeField('wfGridWidth','统一网格线粗细',.1,2,.1)])
+'<details style="margin:2px 0 10px;border:1px solid #dde4e9;border-radius:6px;padding:6px 10px"><summary style="cursor:pointer;font-size:12px;color:#5a6a75">按面细分：各墙面 / 各面网格 / 基准线（展开）</summary>'+fieldGroup([
    colorField('wfWallColorBack','后墙底色（留空＝统一）'),
    colorField('wfWallColorSide','侧墙底色（留空＝统一）'),
    colorField('wfWallColorBottom','底面底色（留空＝统一）'),
    colorField('wfGridColorBack','后墙网格颜色（留空＝统一）'),
    rangeField('wfGridWidthBack','后墙网格粗细',.1,2,.1),
    colorField('wfGridColorSide','侧墙网格颜色（留空＝统一）'),
    rangeField('wfGridWidthSide','侧墙网格粗细',.1,2,.1),
    colorField('wfGridColorBottom','底面网格颜色（留空＝统一）'),
    rangeField('wfGridWidthBottom','底面网格粗细',.1,2,.1),
    colorField('wfZeroLineColor','基准线（0 线）颜色'),
    rangeField('wfZeroLineWidth','基准线加粗（0＝不加粗）',0,4,.1)])+'</details>'
+'<div class="hint">墙面本身已带网格线，不再额外画立方体外框；Z 轴刻度与标题在「Z 轴与标题」标签页里改。</div>';}
  else if(id==='wf-rotate'){name='旋转与角度';html=
'<div class="object-property-section"><h3>旋转与角度</h3></div>'+fieldGroup([
    rangeField('wfAzim','水平旋转角（方位）',-72,-6,1),
    rangeField('wfElev','俯仰角（仰角）',12,55,1),
    selectField('wfViewDir','纵深方向',[['right','向右后方（默认）'],['left','向左后方']]),
    rangeField('wfLayerDx','层间水平错开（向右纵深）',0,220,1),
    rangeField('wfLayerDy','层间垂直错开（向上纵深）',0,220,1)])
+'<div class="hint">也可以直接在图表空白处按住拖动来旋转视角；层数与层名在左侧「数据系列」里改。</div>';}
  else if(id==='wf-curves'){name='层曲线与填充';html=
'<div class="object-property-section"><h3>层曲线与填充</h3></div>'+fieldGroup([
    checkField('wfFill','每层填充到基线'),
    rangeField('wfFillOpacity','填充不透明度',0,1,.05),
    checkField('wfShowMarkers','显示数据点球状标记（每层 ≤20 点）'),
    checkField('wfHighlightSelected','选中某层时其他层变淡'),
    selectField('wfColorMode','配色方式',[['palette','循环取色（默认）'],['gradient','沿 Z 轴渐变色']]),
    checkField('wfLineEndLabels','线尾标注层名')])
+'<div class="object-property-section"><h3>峰值标注</h3></div>'+fieldGroup([
    checkField('wfPeakLabels','自动标注每层峰值'),
    rangeField('wfPeakMinProminence','最小突出度（过滤小峰）',0,5,.1),
    selectField('wfPeakLabelDecimals','数值小数位',[['0','整数'],['1','1 位'],['2','2 位'],['3','3 位']])])
+'<div class="hint">每层曲线的线宽、marker 大小与颜色在左侧「数据系列」里单独设置；普通折线图/曲线图在数据点 ≤20 时自动显示标记。</div>';}
  else if(id==='b3-axes'){name='坐标轴与网格线';html=
'<div class="object-property-section"><h3>坐标轴与网格线</h3></div>'+fieldGroup([
    selectField('b3YAxisEdge','Y 轴所在竖棱',[['auto','跟随侧墙（默认）'],['lf','左前'],['lb','左后'],['rf','右前'],['rb','右后']]),
    selectField('b3XAxisEdge','X 轴所在底棱',[['front','前侧（默认）'],['back','后侧']]),
    selectField('b3ZAxisEdge','Z 轴所在底棱',[['auto','跟随侧墙（默认）'],['left','左侧底棱'],['right','右侧底棱']]),
    colorField('wfWallColor','统一墙面底色'),
    rangeField('wfWallOpacity','墙面透明度',0,1,.05),
    colorField('wfGridColor','统一网格线颜色'),
    rangeField('wfGridWidth','统一网格线粗细',.1,2,.1),
    selectField('wfGridDash','网格线样式',[['solid','实线'],['dash','虚线'],['dot','点线']])])
+'<div class="object-property-section"><h3>墙面边框（坐标轴以外，0＝不加粗）</h3></div>'+fieldGroup([
    rangeField('wfWallBorderWidthBack','后墙边框粗细',0,4,.1),
    colorField('wfWallBorderColorBack','后墙边框颜色'),
    rangeField('wfWallBorderWidthSide','侧墙边框粗细',0,4,.1),
    colorField('wfWallBorderColorSide','侧墙边框颜色'),
    rangeField('wfWallBorderWidthBottom','底面边框粗细',0,4,.1),
    colorField('wfWallBorderColorBottom','底面边框颜色')])
+'<details style="margin:2px 0 10px;border:1px solid #dde4e9;border-radius:6px;padding:6px 10px"><summary style="cursor:pointer;font-size:12px;color:#5a6a75">按面细分：各墙面 / 各面网格 / 基准线（展开）</summary>'+fieldGroup([
    colorField('wfWallColorBack','后墙底色（留空＝统一）'),
    colorField('wfWallColorSide','侧墙底色（留空＝统一）'),
    colorField('wfWallColorBottom','底面底色（留空＝统一）'),
    colorField('wfGridColorBack','后墙网格颜色（留空＝统一）'),
    rangeField('wfGridWidthBack','后墙网格粗细',.1,2,.1),
    colorField('wfGridColorSide','侧墙网格颜色（留空＝统一）'),
    rangeField('wfGridWidthSide','侧墙网格粗细',.1,2,.1),
    colorField('wfGridColorBottom','底面网格颜色（留空＝统一）'),
    rangeField('wfGridWidthBottom','底面网格粗细',.1,2,.1),
    colorField('wfZeroLineColor','基准线（0 线）颜色'),
    rangeField('wfZeroLineWidth','基准线加粗（0＝不加粗）',0,4,.1)])+'</details>'
+'<div class="hint">墙面本身已带网格线，不再额外画立方体外框；Z 轴刻度与标题在「Z 轴与标题」标签页里改。</div>';}
  else if(id==='b3-rotate'){name='旋转与角度';html=
'<div class="object-property-section"><h3>旋转与角度</h3></div>'+fieldGroup([
    rangeField('b3Azim','水平旋转角（方位）',-20,90,1),
    rangeField('b3Elev','俯仰角（仰角）',5,80,1),
    selectField('b3ViewDir','纵深方向',[['right','向右后方（默认）'],['left','向左后方']]),
    rangeField('b3LayerDx','层间纵深间距（Z 轴）',0,200,1),
    rangeField('b3LayerDy','层间横向间距（X 轴）',0,200,1)])
+'<div style="margin:2px 0 10px"><button type="button" data-action="b3ResetView" class="ghost" style="padding:6px 12px;border:1px solid #c9d2d8;border-radius:5px;background:#f4f7f9;cursor:pointer;font-size:12px">复位视角与图例位置</button></div>'
+'<div class="hint">也可以直接在图表空白处按住拖动来旋转视角；图例（或色条）可直接拖到任意位置，双击它即可回到默认位置。柱体形状、粗细、边框和渐变在「柱体形状与颜色」面板里改。</div>';}
  else if(id==='b3-colors'){name='柱体形状与颜色';html=
'<div class="object-property-section"><h3>柱体形状</h3></div>'+fieldGroup([
    selectField('b3BarShape','柱体形状',[['box','方柱（默认）'],['cylinder','圆柱']]),
    rangeField('categoryWidth','柱体宽度（组宽度）',.35,.95,.01),
    rangeField('barGap','柱体间距',0,16,1),
    rangeField('b3BarDepth','柱体纵深厚度（前后）',.35,.95,.01)])
+'<div class="object-property-section"><h3>柱体边框</h3></div>'+fieldGroup([
    rangeField('barBorderWidth','边框粗细',0,3,.1),
    selectField('barBorderColorMode','边框颜色',[['auto','白色描边（默认）'],['custom','使用自定义颜色']]),
    colorField('barBorderColor','自定义边框颜色（上一项选“自定义”后生效）'),
    rangeField('barOpacity','柱体填充透明度',.25,1,.05)])
+'<div class="object-property-section"><h3>柱顶数值标注</h3></div>'+fieldGroup([
    checkField('b3ShowValues','在柱顶标注数值'),
    selectField('b3ValueDecimals','数值小数位',[['0','整数'],['1','1 位'],['2','2 位'],['3','3 位']]),
    rangeField('b3ValueSize','数值字号',7,24,1)])
+'<div class="object-property-section"><h3>柱体颜色与渐变色带</h3></div>'+fieldGroup([
    selectField('b3ColorMode','着色方式',[['series','按系列着色（默认）'],['value','按数值渐变（MATLAB 风格）']]),
    selectField('b3Cmap','渐变色带',[['plasma','等离子 Plasma'],['viridis','翠绿 Viridis'],['inferno','熔岩 Inferno'],['rdbu','红–蓝'],['terrain','地形 Terrain']]),
    selectField('wfColorMode','系列配色（按系列时）',[['palette','循环取色（默认）'],['gradient','沿 Z 轴渐变色']]),
    checkField('wfHighlightSelected','选中某层时其他层变淡')])
+'<div class="object-property-section"><h3>数值色带图例</h3></div>'+fieldGroup([
    selectField('b3CbOrientation','色带方向',[['vertical','垂直'],['horizontal','水平']]),
    rangeField('b3CbLength','色带长度',30,360,1),
    rangeField('b3CbWidth','色带粗细',4,48,1),
    rangeField('b3CbFontSize','色带数字字号',6,26,1)])
+'<div class="hint">色带只在「按数值渐变」时出现，可直接拖动位置、双击复位；长度/粗细/字号与热图色带一致可调。</div>';}
  else if(id==='series'){const idx=clamp(state.chart.selectedSeries,0,Math.max(0,gs.length-1));name=`数据系列 · ${gs[idx]||'Series'}`;
    // v1.8.4：按图形类型裁剪控件——瀑布图不显示柱状图控件，3D 柱状图不显示折线/marker 控件，
    // 避免面板上堆着一堆对当前图形无效的选项。
    const _t=state.chart.type,_isWf=_t==='waterfall',_isB3=_t==='bar3d';
    const _lineFields=_isB3?[]:[rangeField('lineWidth','全系列折线粗细',.5,7,.1),rangeField('markerSize','全系列标记大小',1,16,.2)];
    const _mc=(()=>{const pl=state.chart.palette||[],v=pl[idx%Math.max(1,pl.length)];return (typeof v==='string'&&!isGradientPaint(v))?v:'#000000'})();
    const _seriesLineFields=_isB3?[]:[rangeField(`series:${idx}:lineWidth`,'本系列折线粗细',.5,7,.1),rangeField(`series:${idx}:markerSize`,'本系列标记大小',1,16,.2),
      `<label class="check-row"><input data-setting="series:${idx}:showMarker" type="checkbox" ${getSeriesSetting(idx,'showMarker')!==false?'checked':''}>本系列显示标记</label>`,
      markerShapeGrid(idx),
      ...(_isWf?[]:[selectField(`series:${idx}:markerFill`,'本系列标记填充',[['white','白色空心'],['series','同系列颜色']])]),
      `<div class="field"><label><span>本系列标记颜色</span></label><input data-setting="series:${idx}:markerColor" type="color" value="${getSeriesSetting(idx,'markerColor')||_mc}"></div>`];
    const _lineModeField=(_isWf||_isB3)?[]:[selectField('lineMode','折线连接方式',[['straight','直线连接'],['smooth','平滑连接']])];
    const _barFields=(_isWf||_isB3)?[]:[rangeField('barGap','柱间距',0,16,1),rangeField('categoryWidth','组宽度',.35,.95,.01),rangeField('barOpacity','柱填充透明度',.25,1,.05),rangeField('barBorderWidth','柱边框粗细',0,3,.1),selectField('barBorderColorMode','柱边框颜色',[['auto','跟随柱色加深'],['custom','自定义颜色']])];
    const _barBorderColor=(_isWf||_isB3)?[]:[colorField('barBorderColor','自定义柱边框颜色（上一项选“自定义颜色”时生效）')];
    html=(_isB3?'':'<div class="object-property-section"><h3>全系列样式</h3></div>'+fieldGroup(_lineFields))+fieldGroup([
    seriesColorPicker(idx),..._seriesLineFields,
    ..._lineModeField,
    ..._barFields,
    ..._barBorderColor,
    ...(_t==='bar'?[checkField('barLineMode','柱线组合（柱顶叠加均值趋势线）'),checkField(`series:${idx}:barLine`,'本系列趋势折线'),rangeField('barLineWidth','趋势线粗细',.8,5,.1),checkField('barLineMarker','趋势线数据点')]:[])
  ])+`<div class="hint">每条系列的颜色、线宽、标记形状和填充均独立保存。曲线图固定采用平滑连接，且不绘制误差棒和显著性字母。</div>`+(_t==='bar'?seriesSubGroupBlock():'')+paletteBlock();}
  else if(id==='error'){name='误差棒';const et=getSettingValue('errorType');const isCustom=et==='custom',isPoint=et==='custom-point';const ef=[checkField('errorBarVisible','显示误差棒'),selectField('errorType','误差棒类型',[['sd','Mean ± SD'],['se','Mean ± SEM'],['ci','Mean ± 95% CI'],['custom','自定义固定值'],['custom-point','逐点自定义（在线表格）']])];if(isCustom)ef.push(numberField('errorCustomValue','单侧误差长度',0,null,.0001));ef.push(rangeField('errorWidth','线条粗细',.5,4,.1),rangeField('errorCap','端帽宽度',2,28,1),selectField('errorColorMode','颜色',[['series','跟随系列颜色'],['black','统一黑色']]));html=fieldGroup(ef)+(isCustom?'<div class="hint">每根柱子的误差棒上下各延伸你填写的长度，单位与 Y 轴一致。</div>':'')+(isPoint?customPointErrorTable()+'<div class="hint">在每个数据点一行的表格里填单侧误差长度，留空按 0 处理；各点误差相互独立。</div>':'<div class="hint">想逐根柱子手动填写误差长度时，把“误差棒类型”切换为“逐点自定义（在线表格）”，下方会出现可粘贴、可逐个填写的表格；分组柱状图、折线图和 3D 柱状图都支持。</div>');}
  else if(id==='legend'){name='图例内容';
    html=fieldGroup([checkField('legendVisible','显示图例'),selectField('legendSymbol','图例符号',[['auto','自动'],['line','线条'],['swatch','色块']]),colorField('legendColor','图例文字颜色'),rangeField('legendSwatchRatio','色块宽高比',.6,5,.1),checkField('legendSwatchBorder','色块边框跟随柱体'),numberLegendField('x','水平位置'),numberLegendField('y','垂直位置'),rangeField('legendSize','字号',8,48,1),orientationButtonField('legendOrientation','排列方向'),rangeField('legendColumns','横向图例列数',1,6,1)])+`<div class="hint">图例内容可以直接拖动。「自动」表示柱状图用色块、折线/曲线/瀑布图用线条。色块宽高比控制色块的宽/高，1 为正方形，默认 1.6。勾选「色块边框跟随柱体」后，图例色块会使用与柱子相同的边框颜色和粗细。</div>`;}
  else if(id==='legend-frame'){name='图例边框';html=fieldGroup([
    selectField('legendFrameStyle','边框样式',[['none','无边框'],['solid','实线'],['dashed','虚线'],['dotted','点线'],['double','双线']]),
    numberLegendFrameField('x','水平位置'),numberLegendFrameField('y','垂直位置'),checkLegendFrameField('autoSize','自动适应图例大小'),numberLegendFrameField('width','边框宽度'),numberLegendFrameField('height','边框高度'),
    rangeField('legendFrameWidth','边框粗细',.5,5,.1),colorField('legendFrameColor','边框颜色'),colorField('legendFrameFill','边框底色'),rangeField('legendFrameRadius','圆角',0,18,1),
    checkField('legendShadow','显示阴影'),rangeField('legendShadowX','阴影水平偏移',-10,14,1),rangeField('legendShadowY','阴影垂直偏移',-10,14,1),rangeField('legendShadowBlur','阴影模糊',0,12,.5),rangeField('legendShadowOpacity','阴影透明度',0,.7,.05)
  ])+`<div class="hint">图例边框可独立拖动；阴影只作用于边框，不会锁住图例内容。</div>`;}
  else if(id==='letters'){name='显著性字母';html=fieldGroup([checkField('letters','显示显著性字母'),selectField('letterScheme','字母标记方式',[['within','组内比较（每个横轴分组内 a/b/c）'],['twoWay','双因素主效应组合（大写=横轴因素，小写=系列因素，如 Aa）']]),selectField('postHoc','多重比较方法',[['duncan','Duncan'],['tukey','Tukey HSD'],['snk','S-N-K'],['lsd','LSD'],['bonferroni','Bonferroni'],['gameshowell','Games-Howell']]),rangeField('letterSize','字母字号',8,22,1),selectField('letterWeight','字重',[['400','常规（与刻度接近）'],['500','中等'],['600','半粗']]),rangeField('letterOffset','与误差棒间距',3,28,1)])+`<div class="hint">「组内比较」在每个横轴分组内比较各系列；「双因素主效应组合」用边际均值分别给两因素分组再组合（如 Aa、Bb），大写对应横轴因素、小写对应系列因素；若两因素交互作用显著，主效应字母需谨慎解释；组内比较默认 Duncan 法、误差取当天各组的合并方差，与 SPSS「按天拆分做单因素 ANOVA」一致。</div>`;}
  else if(id.startsWith('annotation:')){const ann=annotationById(id.split(':')[1]);name=ann?`标注 · ${annotationTypeLabel(ann.type)}`:'标注';html=ann?annotationPropertyHtml(ann):'';}
  else if(id==='background'){name='背景';html=fieldGroup([colorField('background','整体背景颜色'),checkField('plotBgVisible','显示绘图区底色'),colorField('plotBg','绘图区底色'),checkField('gridEnabled','显示横网格线'),checkField('gridVertical','显示纵网格线'),colorField('gridColor','网格线颜色'),rangeField('gridWidth','网格线粗细',.3,3,.1)])+`<div class="hint">整体背景作用于整张图；绘图区底色与网格线只在 X/Y 轴围成的框内。</div>`;}
  else if(id==='palette'){name='配色参数';html=paletteBlock()+paletteButtons();}
  else if(id==='style'){name='图片参数';html=styleButtons();}
  else if(id==='methodnote'){name='方法说明';const note=s.methodNote||buildMethodNote();html='<div class="subhead">方法说明（可编辑、可复制到论文）</div><textarea id="methodNoteArea" style="width:100%;min-height:220px;font-size:13px;line-height:1.7;padding:10px;border:1px solid #c9d2d8;border-radius:6px;resize:vertical;box-sizing:border-box" placeholder="自动生成方法说明...">'+esc(note)+'</textarea><div style="display:flex;gap:6px;margin-top:8px"><button type="button" id="regenMethodNote" class="ghost" style="padding:6px 12px;border:1px solid #c9d2d8;border-radius:5px;background:#f4f7f9;cursor:pointer;font-size:12px">重新自动生成</button><button type="button" id="copyMethodNote" class="ghost" style="padding:6px 12px;border:1px solid #c9d2d8;border-radius:5px;background:#f4f7f9;cursor:pointer;font-size:12px">复制全部</button></div><div class="hint">这段文字不画到图上，供你复制进论文「材料与方法」；直接在框里改字，点空白处自动保存。</div>';}
  $('#selectedObjectName').textContent=name||'未选择对象';$('#propertyEditor').innerHTML=html||'<div class="empty-state">在图中点击一个对象</div>';const badge=$('#propertyScopeBadge');if(badge){const special=['series','error','letters','axis-z','wf-axes','wf-rotate','wf-curves','b3-axes','b3-rotate','b3-colors','palette','style'].includes(id)||id.startsWith('annotation:');badge.textContent=special?'图形专属':'基础';badge.classList.toggle('chart-specific',special)}bindPropertyInputs();
  const mna=$('#methodNoteArea');if(mna)mna.oninput=()=>{state.chart.settings.methodNote=mna.value};
  const rg=$('#regenMethodNote');if(rg)rg.onclick=()=>{delete state.chart.settings.methodNote;renderProperties()};
  const cp=$('#copyMethodNote');if(cp)cp.onclick=()=>{const a=$('#methodNoteArea');if(a&&navigator.clipboard)navigator.clipboard.writeText(a.value).then(()=>toast('已复制方法说明')).catch(()=>{})};
  const aas=$('#applyAutoSub');if(aas)aas.onclick=()=>{const N=Math.max(1,Number(state.chart.settings.seriesSubAutoSize)||1);chartGroups().forEach((_,gi)=>setSeriesSetting(gi,'subGroup',Math.floor(gi/N)+1));state.chart.settings.seriesSubEnabled=true;renderProperties();renderChart();toast('已按每 '+N+' 个系列编号')};
  $$('[data-cpe]').forEach(inp=>{inp.addEventListener('input',()=>{const r=state.chartData[Number(inp.dataset.cpe)];if(!r)return;const k=r.x+'\u001f'+r.group;if(!state.chart.settings.customPointErrors)state.chart.settings.customPointErrors={};state.chart.settings.customPointErrors[k]=inp.value===''?0:Number(inp.value);prepareChartData();renderChart();})});
  const parsePaste=txt=>txt.split(/\r?\n/).map(line=>{const a=line.match(/-?\d+(\.\d+)?/g);return a?Number(a[a.length-1]):null;}).filter(v=>v!==null&&Number.isFinite(v));
  const cpb=$('#cpePasteBtn');if(cpb)cpb.onclick=()=>{const ta=$('#cpePaste'),nums=parsePaste(ta?ta.value:'');if(!nums.length){toast('没有识别到数字');return;}if(!state.chart.settings.customPointErrors)state.chart.settings.customPointErrors={};state.chartData.forEach((r,i)=>{if(i>=nums.length)return;const k=r.x+'\u001f'+r.group;state.chart.settings.customPointErrors[k]=nums[i];});prepareChartData();renderProperties();renderChart();toast('已填入 '+Math.min(nums.length,state.chartData.length)+' 个误差值')};
  const ccl=$('#cpeClearBtn');if(ccl)ccl.onclick=()=>{state.chart.settings.customPointErrors={};prepareChartData();renderProperties();renderChart();toast('已清空')};
}

function markerShapeGrid(index){
  const shapes=[['circle','圆'],['square','方'],['triangle','上三角'],['triangleDown','下三角'],['diamond','菱形'],['star','五角星'],['pentagon','五边形'],['hexagon','六边形'],['plus','加号'],['cross','叉号']];
  const current=getSeriesSetting(index,'markerShape');
  return `<div class="field marker-field"><label><span>本系列标记形状</span><output>${shapes.find(x=>x[0]===current)?.[1]||current}</output></label><div class="marker-grid">${shapes.map(([v,l])=>`<button type="button" class="marker-choice ${current===v?'active':''}" data-marker-series="${index}" data-marker-shape="${v}" title="${l}"><span class="marker-icon marker-${v}"></span><small>${l}</small></button>`).join('')}</div></div>`;
}

function annotationPropertyHtml(ann){
  const fonts=[['inherit','跟随图表字体'],['Arial','Arial'],['Times New Roman','Times New Roman'],['Calibri','Calibri'],['Georgia','Georgia'],['Microsoft YaHei','微软雅黑'],['SimSun','宋体'],['SimHei','黑体']];
  let fields='',tip='可直接在图中拖动标注。';
  if(ann.type==='text')fields=annTextField('text','文字内容')+annNumberField('x','水平位置',0,2000,1)+annNumberField('y','垂直位置',0,1400,1)+annSelectField('fontFamily','字体',fonts)+annRangeField('fontSize','字号',8,60,1)+annSelectField('fontWeight','字重',[[300,'细体'],[400,'常规'],[500,'中等'],[600,'半粗'],[700,'粗体']])+annColorField('color','文字颜色')+annColorField('background','文字框底色')+annRangeField('backgroundOpacity','底色透明度',0,1,.05)+annRangeField('padding','内边距',0,30,1)+annColorField('borderColor','边框颜色')+annRangeField('borderWidth','边框粗细',0,6,.1)+annRangeField('cornerRadius','圆角',0,20,1);
  else if(ann.type==='peak')fields=annTextField('customLabel','自定义文字（留空自动）')+annCheckField('showX','显示 X 值')+annCheckField('showY','同时显示 Y 值')+annSelectField('decimals','小数位',[['0','整数'],['1','1 位'],['2','2 位'],['3','3 位']])+annSelectField('guide','辅助虚线',[['none','不显示'],['vertical','垂直到 X 轴'],['horizontal','水平到 Y 轴']])+annNumberField('dx','文字水平偏移',-300,300,1)+annNumberField('dy','文字垂直偏移',-300,300,1)+annSelectField('fontFamily','字体',fonts)+annRangeField('fontSize','字号',8,48,1)+annSelectField('fontWeight','字重',[[300,'细体'],[400,'常规'],[500,'中等'],[600,'半粗'],[700,'粗体']])+annColorField('color','颜色')+annRangeField('width','线宽',.5,5,.1);
  else{fields=annTextField('text','线上文字')+annSelectField('fontFamily','字体',fonts)+annColorField('color','颜色')+annRangeField('width','线宽',.5,6,.1)+annSelectField('dash','线型',[['','实线'],['6 5','虚线'],['2 4','点线'],['10 4 2 4','点划线']])+annCheckField('arrowEnd','显示箭头')+annRangeField('fontSize','文字字号',8,40,1);tip='拖动箭头本体可整体移动；拖动两端圆形手柄可任意改变方向和长度。';}
  return `<div class="object-property-section"><h3>${annotationTypeLabel(ann.type)}设置</h3>${fields}<button id="deleteAnnotation" class="ghost danger wide" type="button">删除此标注</button></div><div class="annotation-drag-tip">${tip}</div>`;
}
function annWrap(k,l,input){const ann=annotationById(currentAnnotationState().selectedAnnotation),v=ann?.[k]??'';return `<div class="field"><label><span>${l}</span><output data-ann-out="${k}">${esc(paintLabel(v))}</output></label>${input}</div>`}
function annTextField(k,l){const ann=annotationById(currentAnnotationState().selectedAnnotation);return annWrap(k,l,`<input data-ann-setting="${k}" type="text" value="${escAttr(ann?.[k]??'')}">`)}
function annNumberField(k,l,min,max,step){const ann=annotationById(currentAnnotationState().selectedAnnotation);return annWrap(k,l,`<input data-ann-setting="${k}" type="number" min="${min}" max="${max}" step="${step}" value="${ann?.[k]??''}">`)}
function annRangeField(k,l,min,max,step){const ann=annotationById(currentAnnotationState().selectedAnnotation);return annWrap(k,l,`<input data-ann-setting="${k}" type="range" min="${min}" max="${max}" step="${step}" value="${ann?.[k]??0}">`)}
function annColorField(k,l){const ann=annotationById(currentAnnotationState().selectedAnnotation);return annWrap(k,l,`<input data-ann-setting="${k}" type="color" value="${ann?.[k]||'#20262b'}">`)}
function annSelectField(k,l,opts){const ann=annotationById(currentAnnotationState().selectedAnnotation),v=ann?.[k]??'';return annWrap(k,l,`<select data-ann-setting="${k}">${opts.map(([x,n])=>`<option value="${x}" ${String(v)===String(x)?'selected':''}>${n}</option>`).join('')}</select>`)}
function annCheckField(k,l){const ann=annotationById(currentAnnotationState().selectedAnnotation);return `<label class="check-row"><input data-ann-setting="${k}" type="checkbox" ${ann?.[k]?'checked':''}>${l}</label>`}

function fieldGroup(items){return items.join('')}
function fieldWrap(label,key,input){return`<div class="field"><label><span>${label}</span><output data-out="${key}">${displaySetting(key)}</output></label>${input}</div>`}
function getSettingValue(k){if(k==='errorBarVisible')return state.chart.settings.errorBarVisible!==false;
  if(k.startsWith('palette:'))return state.chart.palette[Number(k.split(':')[1])];
  if(k.startsWith('legend:'))return state.chart.legend[k.split(':')[1]];
  if(k.startsWith('legendFrame:'))return state.chart.legendFrame[k.split(':')[1]];
  if(k.startsWith('series:')){const [,idx,key]=k.split(':');return getSeriesSetting(Number(idx),key)}
  return state.chart.settings[k]??'';
}
function textField(k,n){return fieldWrap(n,k,`<input data-setting="${k}" type="text" value="${escAttr(getSettingValue(k)??'')}">`)}
function numberField(k,n,min,max,step=1,nullable=false){const v=getSettingValue(k);return fieldWrap(n,k,`<input data-setting="${k}" type="number" ${min!=null?`min="${min}"`:''} ${max!=null?`max="${max}"`:''} step="${step}" value="${v==null&&nullable?'':v??''}" placeholder="自动">`)}
function rangeField(k,n,min,max,step){return fieldWrap(n,k,`<input data-setting="${k}" type="range" min="${min}" max="${max}" step="${step}" value="${getSettingValue(k)}">`)}
function colorField(k,n){const v=getSettingValue(k);return fieldWrap(n,k,`<input data-setting="${k}" type="color" value="${v}">`)}
function selectField(k,n,options){const current=getSettingValue(k),cur=options.find(([v])=>String(v)===String(current));return`<div class="field"><label><span>${n}</span><output data-out="${k}">${cur?cur[1]:displaySetting(k)}</output></label><select data-setting="${k}">${options.map(([v,l])=>`<option value="${v}" ${String(current)===String(v)?'selected':''}>${l}</option>`).join('')}</select></div>`}
function orientationButtonField(k,n){const current=getSettingValue(k)||'horizontal';return `<div class="field"><label><span>${n}</span><output data-out="${k}">${current==='vertical'?'纵向':'横向'}</output></label><div class="orientation-buttons"><button type="button" data-orientation-setting="${k}" data-orientation-value="horizontal" class="${current==='horizontal'?'active':''}">横向</button><button type="button" data-orientation-setting="${k}" data-orientation-value="vertical" class="${current==='vertical'?'active':''}">纵向</button></div></div>`}
function gOrientationButtons(k,l){const current=state.gallery.settings[k]||'horizontal';return `<div class="field"><label><span>${l}</span><output data-gout="${k}">${current==='vertical'?'纵向':'横向'}</output></label><div class="orientation-buttons"><button type="button" data-gorientation="${k}" data-orientation-value="horizontal" class="${current==='horizontal'?'active':''}">横向</button><button type="button" data-gorientation="${k}" data-orientation-value="vertical" class="${current==='vertical'?'active':''}">纵向</button></div></div>`}
function checkField(k,n){return`<label class="check-row"><input data-setting="${k}" type="checkbox" ${getSettingValue(k)?'checked':''}>${n}</label>`}
function numberLegendField(k,n){return fieldWrap(`图例${n}`,`legend:${k}`,`<input data-setting="legend:${k}" type="number" step="1" value="${state.chart.legend[k]}">`)}
function numberLegendFrameField(k,n){return fieldWrap(`边框${n}`,`legendFrame:${k}`,`<input data-setting="legendFrame:${k}" type="number" step="1" value="${state.chart.legendFrame[k]??''}">`)}
function checkLegendFrameField(k,n){return`<label class="check-row"><input data-setting="legendFrame:${k}" type="checkbox" ${state.chart.legendFrame[k]?'checked':''}>${n}</label>`}
function displaySetting(k){const v=getSettingValue(k);if(v==null)return'';return paintLabel(v)}
function breakPropertyBlock(){const s=state.chart.settings;return `<div class="subhead">真实断轴</div><label class="check-row"><input id="breakFromProp" type="checkbox" ${state.chart.breakAxis?'checked':''}>启用断轴</label><div class="two-col">${numberField('lowerMin','下段最小值',null,null,.01)}${numberField('lowerMax','下段最大值',null,null,.01)}${numberField('upperMin','上段最小值',null,null,.01)}${numberField('upperMax','上段最大值',null,null,.01)}</div>${textField('yBreaksExtra','额外断轴区间（如 100-200，多段用逗号分隔）')}${selectField('breakMarkSlope','断轴斜杠方向',[['1','向右上 /'],['-1','向右下 \\']])}${rangeField('breakGap','两条断裂线间距',6,28,1)}${rangeField('lowerRatio','下段高度比例',.12,.42,.01)}<div class="hint">上面四个数字是主断口；需要多个断口时在「额外断轴区间」里按「下界-上界」填写，可写多段。所有图表共用同一套断轴算法。</div>`}
const SWATCH_GRAYS=['#ffffff','#d9d9d9','#bfbfbf','#999999','#666666','#333333','#000000'];
const SWATCH_HUES=[0,30,45,60,120,150,175,195,215,255,280,330];
const SWATCH_L=[88,77,65,53,42,32];
function swatchGrid(){
  const cell=hex=>`<button type="button" data-swatch="${hex}" title="${hex}" style="width:100%;aspect-ratio:1;border:1px solid #d2d8dc;border-radius:3px;background:${hex};cursor:pointer;padding:0"></button>`;
  const grays=`<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:3px;margin-bottom:5px">${SWATCH_GRAYS.map(cell).join('')}</div>`;
  const rows=SWATCH_L.map((L,li)=>{
    const t=li/(SWATCH_L.length-1),S=30+t*52;
    const cells=SWATCH_HUES.map(H=>cell(hslToHex(H,S,L))).join('');
    return `<div style="display:grid;grid-template-columns:repeat(12,1fr);gap:3px;margin-bottom:3px">${cells}</div>`;
  }).join('');
  return `<div style="margin:2px 0">${grays}${rows}</div>`;
}
// 当前系列颜色选择器：点击色块弹出含网格的浮层（原生 color picker 无法定制，故自建浮层）
function seriesColorPicker(idx){
  const key=`palette:${idx}`,v=getSettingValue(key),pat=isPatternPaint(v)?parsePatternPaint(v):null,base=patternColor(pat?pat.bg:paintSolid(v)||'#3C5488','#3C5488'),fg=pat?pat.fg:patternInk(base),bg=base;
  return `<div class="color-picker" data-picker="${key}">
    <div class="field"><label><span>当前系列颜色</span><output data-out="${key}">${displaySetting(key)}</output></label>
      <button type="button" class="color-trigger" data-color-trigger="${key}" style="background:${paintCss(v)}" title="点击选色或渐变色" aria-label="点击选色"></button></div>
    <div class="color-popover" data-color-popover="${key}">
      <div class="popover-title">选色（点击色块）</div>${swatchGrid()}
      <div class="popover-title" style="margin-top:6px">渐变色（点击即应用）</div>
      <div class="popover-grads">${PAINT_PRESETS.map(p=>`<button type="button" data-grad-swatch="grad:${p.id}" title="${p.name}" style="background:${paintCss('grad:'+p.id)}"></button>`).join('')}</div>
      <div class="popover-title" style="margin-top:6px">纹理填充（点击即应用）</div>
      <div class="popover-grads">${PATTERN_PRESETS.map(p=>{const spec=makePattern(p.id,bg,fg);return `<button type="button" data-pattern-swatch="${spec}" title="${p.name}" style="background:${paintCss(spec)}"></button>`}).join('')}</div>
      <div class="popover-custom"><span>精细自定义<br>可调纹理双色</span><input type="color" data-setting="${key}" value="${v}"></div>
    </div>
  </div>`;
}
function paletteBlock(){ensurePalette(chartGroups().length);const count=Math.max(6,chartGroups().length);return`<div class="subhead">全部系列配色</div><div class="palette-grid">${state.chart.palette.slice(0,count).map((c,i)=>`<input type="color" data-palette="${i}" value="${c}" title="系列 ${i+1}">`).join('')}</div>`}
function customPointErrorTable(){
  const cpe=state.chart.settings.customPointErrors||{};
  const body=state.chartData.map((r,i)=>{
    const k=r.x+'\u001f'+r.group,v=(k in cpe)?cpe[k]:'';
    const cell='style="padding:5px 7px;border-bottom:1px solid #e6ecef;white-space:nowrap"';
    return `<tr><td ${cell}>${esc(r.x)}</td><td ${cell}>${esc(r.group)}</td><td ${cell}>${r.mean}</td><td ${cell}><input data-cpe="${i}" type="number" min="0" step=".0001" value="${v}" style="width:84px"></td></tr>`;
  }).join('');
  const hcell='style="padding:6px 7px;text-align:left;position:sticky;top:0;background:#f4f7f9;border-bottom:1px solid #d8e0e4"';
  const pasteBox=`<div style="margin:6px 0"><textarea id="cpePaste" placeholder="从 Excel 复制一整列误差值粘贴到这里（每行一个数字，按下方表格顺序对应）" style="width:100%;min-height:78px;font-size:12px;box-sizing:border-box;border:1px solid #c9d2d8;border-radius:6px;padding:8px;resize:vertical"></textarea><div style="display:flex;gap:6px;margin-top:6px"><button type="button" id="cpePasteBtn" class="ghost" style="flex:1;padding:7px;border:1px solid #c9d2d8;border-radius:5px;background:#f4f7f9;cursor:pointer;font-size:12px">按顺序填入</button><button type="button" id="cpeClearBtn" class="ghost" style="padding:7px 12px;border:1px solid #c9d2d8;border-radius:5px;background:#f4f7f9;cursor:pointer;font-size:12px">全部清空</button></div></div>`;
  return pasteBox+`<div style="max-height:340px;overflow:auto;border:1px solid #d8e0e4;border-radius:6px;margin:6px 0"><table style="width:100%;border-collapse:collapse;font-size:12px"><thead><tr><th ${hcell}>类别</th><th ${hcell}>系列</th><th ${hcell}>均值</th><th ${hcell}>单侧误差</th></tr></thead><tbody>${body}</tbody></table></div>`;
}
function seriesSubGroupBlock(){
  const groups=chartGroups();
  const rows=groups.map((g,gi)=>{
    const k=`series:${gi}:subGroup`,v=getSettingValue(k)??1;
    return `<label class="check-row" style="display:flex;align-items:center;gap:8px"><span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(g)}</span><input data-setting="${k}" type="number" min="1" step="1" value="${v}" style="width:64px;flex:none"></label>`;
  }).join('');
  return '<div class="object-property-section"><h3>系列内分组</h3></div>'
    +fieldGroup([checkField('seriesSubEnabled','启用系列内分组（簇内再分小组）')])
    +fieldGroup([rangeField('seriesSubGap','小组间距',0,40,1),rangeField('seriesSubAutoSize','自动分组大小（每 N 个一组）',1,20,1)])
    +`<div style="border:1px solid #d8e0e4;border-radius:6px;padding:6px 8px;margin:6px 0">${rows}</div>`
    +'<button type="button" id="applyAutoSub" class="ghost" style="padding:6px 12px;border:1px solid #c9d2d8;border-radius:5px;background:#f4f7f9;cursor:pointer;font-size:12px;width:100%">按自动分组大小重新编号</button>'
    +'<div class="hint">编号相同的系列紧贴排列，相邻编号不同处插入小组间距；整个簇仍居中在 X 刻度上方。</div>';
}

function bindPropertyInputs(){
  const applyPropertyInput=el=>{
    const k=el.dataset.setting;let value=el.type==='checkbox'?el.checked:el.value;
    if(el.type==='range'||el.type==='number')value=el.value===''?null:Number(el.value);
    if(k.startsWith('palette:'))state.chart.palette[Number(k.split(':')[1])]=value;
    else if(k.startsWith('legend:'))state.chart.legend[k.split(':')[1]]=value;
    else if(k.startsWith('legendFrame:'))state.chart.legendFrame[k.split(':')[1]]=value;
    else if(k.startsWith('series:')){const [,idx,key]=k.split(':');setSeriesSetting(Number(idx),key,value)}
    else{
      if(k==='canvasWidth'||k==='canvasHeight'){
        const s=state.chart.settings;setCanvasSize(k==='canvasWidth'?value:s.canvasWidth,k==='canvasHeight'?value:s.canvasHeight);s.panelPreset='custom';
      }else{
        state.chart.settings[k]=value;
        if(k==='lineWidth'||k==='markerSize')chartGroups().forEach((_,i)=>setSeriesSetting(i,k,value));
        if(k==='panelPreset')applyCanvasPreset(value);
      }
    }
    if(k==='legendOrientation'){
      state.chart.settings.legendColumns=value==='vertical'?1:Math.max(2,Math.min(chartGroups().length||3,3));
      renderProperties();
    }
    const o=$(`[data-out="${cssEscape(k)}"]`);if(o)o.textContent=el.tagName==='SELECT'?(el.selectedOptions?.[0]?.textContent??value):paintLabel(value??'');if(k==='letterScheme'||k==='errorType'||k==='errorCustomValue'||k==='postHoc')prepareChartData();renderChart();
    // 下拉选项可能决定后面是否出现新控件（如误差棒“自定义固定值”、柱边框“自定义颜色”），
    // 面板不会自动重建，所以这里主动重绘一次属性面板。
    if(el.tagName==='SELECT'&&k!=='legendOrientation')renderProperties();
  };
  $$('[data-setting]').forEach(el=>{el.addEventListener('input',()=>applyPropertyInput(el));el.addEventListener('change',()=>applyPropertyInput(el))});
  $$('[data-orientation-setting]').forEach(btn=>btn.addEventListener('click',()=>{
    const key=btn.dataset.orientationSetting,value=btn.dataset.orientationValue;state.chart.settings[key]=value;state.chart.settings.legendColumns=value==='vertical'?1:Math.max(2,Math.min(chartGroups().length||3,3));renderProperties();renderChart();
  }));
  $$('[data-palette]').forEach(el=>el.addEventListener('input',()=>{state.chart.palette[Number(el.dataset.palette)]=el.value;renderChart()}));
  $$('[data-marker-shape]').forEach(btn=>btn.addEventListener('click',()=>{setSeriesSetting(Number(btn.dataset.markerSeries),'markerShape',btn.dataset.markerShape);renderChartStudio()}));
  bindCurrentAnnotationInputs();
  const br=$('#breakFromProp');if(br)br.addEventListener('change',()=>{state.chart.breakAxis=br.checked;if(br.checked)autoBreakScale();renderChartStudio()});
  $$('[data-action]').forEach(el=>el.addEventListener('click',()=>{
    const act=el.dataset.action;
    if(act==='save-palette')exportPalette();
    else if(act==='b3ResetView'){const ss=state.chart.settings;ss.b3Azim=-34;ss.b3Elev=26;ss.b3LegendX=null;ss.b3LegendY=null;ss.wfLegendX=null;ss.wfLegendY=null;renderChart();renderProperties();}
    else if(act==='load-palette')$('#paletteFile').click();
    else if(act==='paste-hex')applyHexString(prompt('粘贴一行 HEX（逗号分隔，例：#7B95C6,#49C2D9）：')||'');
    else if(act==='save-style')exportStyle();
    else if(act==='load-style')$('#styleFile').click();
  }));
  const closeAllPopovers=()=>$$('.color-popover.open').forEach(p=>p.classList.remove('open'));
  $$('[data-color-trigger]').forEach(trg=>trg.addEventListener('click',ev=>{
    ev.stopPropagation();
    const key=trg.dataset.colorTrigger,pop=document.querySelector(`[data-color-popover="${cssEscape(key)}"]`);
    const willOpen=!(pop&&pop.classList.contains('open'));closeAllPopovers();
    if(pop&&willOpen)pop.classList.add('open');
  }));
  $$('[data-swatch]').forEach(btn=>btn.addEventListener('click',()=>{
    const hex=btn.dataset.swatch,picker=btn.closest('.color-picker');if(!picker)return;
    const idx=Number(picker.dataset.picker.split(':')[1]);
    state.chart.palette[idx]=hex;ensurePalette(chartGroups().length);rememberPalette(state.chart.palette);
    const trg=picker.querySelector('.color-trigger');if(trg)trg.style.background=hex;
    const custom=picker.querySelector('.popover-custom input.paint-native');if(custom)commitPaintValue(custom,hex);
    const out=picker.querySelector(`[data-out="${cssEscape(picker.dataset.picker)}"]`);if(out)out.textContent=hex;
    closeAllPopovers();renderChart();
  }));
  $$('[data-grad-swatch],[data-pattern-swatch]').forEach(btn=>btn.addEventListener('click',()=>{
    const spec=btn.dataset.gradSwatch||btn.dataset.patternSwatch,picker=btn.closest('.color-picker');if(!picker)return;
    const idx=Number(picker.dataset.picker.split(':')[1]);
    state.chart.palette[idx]=spec;ensurePalette(chartGroups().length);rememberPalette(state.chart.palette);
    const trg=picker.querySelector('.color-trigger');if(trg)trg.style.background=paintCss(spec);
    const custom=picker.querySelector('.popover-custom input.paint-native');if(custom)commitPaintValue(custom,spec);
    const out=picker.querySelector(`[data-out="${cssEscape(picker.dataset.picker)}"]`);if(out)out.textContent=paintLabel(spec);
    closeAllPopovers();renderChart();
  }));
  $$('.popover-custom input.paint-native').forEach(inp=>inp.addEventListener('input',()=>{
    const picker=inp.closest('.color-picker'),trg=picker?picker.querySelector('.color-trigger'):null;
    if(trg)trg.style.background=paintCss(inp.value);
  }));
  if(!window._colorPopoverBound){window._colorPopoverBound=true;
    document.addEventListener('click',ev=>{if(!ev.target.closest('.color-picker'))$$('.color-popover.open').forEach(p=>p.classList.remove('open'));});
    document.addEventListener('keydown',ev=>{if(ev.key==='Escape')$$('.color-popover.open').forEach(p=>p.classList.remove('open'));});
  }
  $('#paletteFile')?.addEventListener('change',async e=>{const f=e.target.files[0];if(f)await importPalette(f);e.target.value=''});
  $('#styleFile')?.addEventListener('change',async e=>{const f=e.target.files[0];if(f)await importStyle(f);e.target.value=''});
}

function bindCurrentAnnotationInputs(){
  $$('[data-ann-setting]').forEach(el=>{const fn=()=>{const store=currentAnnotationState(),ann=store.annotations.find(a=>a.id===store.selectedAnnotation);if(!ann)return;let v=el.type==='checkbox'?el.checked:el.value;if(['number','range'].includes(el.type))v=Number(v);ann[el.dataset.annSetting]=v;const out=$(`[data-ann-out="${el.dataset.annSetting}"]`);if(out)out.textContent=paintLabel(v);renderChartStudio()};el.addEventListener('input',fn);el.addEventListener('change',fn)});
  $('#deleteAnnotation')?.addEventListener('click',removeSelectedAnnotation);
}

function cleanAnnotationEditorArtifacts(root){root.querySelectorAll('.annotation-endpoint-control,.annotation-edit-handle,.annotation-hit-line').forEach(el=>el.remove());return root}
// v1.3.4: 导出与拼图共用的“留白”取值与 viewBox 解析工具。
function exportPaddingValue(){const v=Number(state.chart.settings.exportPadding);return Number.isFinite(v)&&v>=0?v:8;}
function parseSvgViewBox(str){const m=String(str).match(/<svg[^>]*viewBox="([^"]+)"/);if(!m)return null;const p=m[1].trim().split(/[\s,]+/).map(Number);return p.length===4&&p.every(Number.isFinite)?p:null;}
// v1.3.5: 用真实渲染的 getBBox 计算内容紧致包围盒。旧的正则扫描无法处理 <g transform>，
// 会把带坐标轴留白的图表裁偏——这正是“图表导出/加入拼图后不居中”的根因。
// 先临时移除整幅背景矩形（否则 bbox 会等于整张画布），测得后再原位插回。
function computeSvgContentBox(svg,pad){
  try{
    if(!svg||typeof svg.getBBox!=='function')return null;
    const bgs=[...svg.querySelectorAll('[data-object="background"],[data-gobject="background"]')];
    const removed=bgs.map(el=>({el,parent:el.parentNode,next:el.nextSibling}));
    removed.forEach(x=>x.parent&&x.parent.removeChild(x.el));
    let bb;try{bb=svg.getBBox()}finally{removed.forEach(x=>{if(x.parent)x.parent.insertBefore(x.el,x.next)})}
    if(!bb||!Number.isFinite(bb.x)||!Number.isFinite(bb.y)||!(bb.width>0)||!(bb.height>0))return null;
    const p=Math.max(0,Number(pad)||0);
    return [Math.floor(bb.x-p),Math.floor(bb.y-p),Math.ceil(bb.width+2*p),Math.ceil(bb.height+2*p)];
  }catch(_e){return null}
}
// 从字符串形式的 SVG 计算同样的包围盒：临时挂到屏幕外容器以触发渲染测量。
function computeSvgContentBoxFromString(str,pad){
  let holder=null;
  try{
    const doc=new DOMParser().parseFromString(String(str),'image/svg+xml'),root=doc.documentElement;
    if(!root||root.nodeName.toLowerCase()!=='svg'||doc.querySelector('parsererror'))return null;
    holder=document.createElement('div');holder.setAttribute('aria-hidden','true');
    holder.style.cssText='position:absolute;left:-99999px;top:-99999px;width:0;height:0;overflow:hidden;pointer-events:none';
    document.body.appendChild(holder);holder.appendChild(document.importNode(root,true));
    return computeSvgContentBox(holder.querySelector('svg'),pad);
  }catch(_e){return null}finally{if(holder&&holder.parentNode)holder.parentNode.removeChild(holder)}
}
function exportSvg(){const svg=$('#paperSvg');if(!svg)return;const copy=cleanAnnotationEditorArtifacts(svg.cloneNode(true));copy.setAttribute('xmlns','http://www.w3.org/2000/svg');if(state.chart.settings.tightExport!==false){try{const vb=computeSvgContentBox(svg,exportPaddingValue());if(vb)copy.setAttribute('viewBox',vb.join(' '))}catch(_e){}}const name=state.chart.mode==='gallery'?workflowChartLabel(state.workflow.chartType):state.design.metricName;download(new Blob([new XMLSerializer().serializeToString(copy)],{type:'image/svg+xml;charset=utf-8'}),`${safeFile(state.design.experimentName)}_${safeFile(name)}.svg`)}
function chartExportFileName(){const name=state.chart.mode==='gallery'?workflowChartLabel(state.workflow.chartType):state.design.metricName;return `${safeFile(state.design.experimentName)}_${safeFile(name)}`}
function exportCurrentChart(){const fmt=($('#exportFormat')?.value)||'png';if(fmt==='svg'){exportSvg();return}if(fmt==='tiff'){exportTiff();return}if(fmt==='eps'){exportEps();return}if(fmt==='pdf'){exportPdf();return}exportPng()}
// 把当前画布按导出的 DPI 栅格化，供 PNG/TIFF/EPS/PDF 共用。
function chartRasterCanvas(cb){
  const svg=$('#paperSvg');if(!svg){cb(null);return}
  const galleryMode=state.chart.mode==='gallery',W=galleryMode?Number(state.gallery.settings.width):chartDimensions().W,H=galleryMode?Number(state.gallery.settings.height):chartDimensions().H,dpi=galleryMode?Number(state.gallery.settings.dpi||300):Number(state.chart.settings.pngDpi||300),scale=dpi/96;
  let cw=W,ch=H;const copy=cleanAnnotationEditorArtifacts(svg.cloneNode(true));
  if(state.chart.settings.tightExport!==false){try{const vb=computeSvgContentBox(svg,exportPaddingValue());if(vb){cw=vb[2];ch=vb[3];copy.setAttribute('viewBox',vb.join(' '))}}catch(_e){}}
  copy.setAttribute('width',cw);copy.setAttribute('height',ch);
  const xml=new XMLSerializer().serializeToString(copy),blob=new Blob([xml],{type:'image/svg+xml;charset=utf-8'}),url=URL.createObjectURL(blob),img=new Image();
  img.onload=()=>{const canvas=document.createElement('canvas');canvas.width=Math.round(cw*scale);canvas.height=Math.round(ch*scale);const ctx=canvas.getContext('2d');ctx.fillStyle=paintSolid(galleryMode?state.gallery.settings.background:state.chart.settings.background);ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);URL.revokeObjectURL(url);cb(canvas,{dpi,cw,ch})};
  img.onerror=()=>{URL.revokeObjectURL(url);cb(null);toast('栅格化失败，请改用 SVG 导出')};
  img.src=url;
}
function chartExportDpi(){return state.chart.mode==='gallery'?Number(state.gallery.settings.dpi||300):Number(state.chart.settings.pngDpi||300)}
function exportPng(){if(!$('#paperSvg')){toast('请先生成图形');return}const name=`${chartExportFileName()}_${chartExportDpi()}dpi.png`,pick=beginSavePicker(name,'image/png');chartRasterCanvas((canvas)=>{if(!canvas)return;canvas.toBlob(b=>{if(b)saveViaPicker(pick,b,name)},'image/png')})}
// 无压缩 RGB TIFF（期刊通用的无损位图格式）。
function encodeTiffBlob(canvas,dpi){
  const w=canvas.width,h=canvas.height,src=canvas.getContext('2d').getImageData(0,0,w,h).data,px=new Uint8Array(w*h*3);
  for(let i=0,j=0;i<src.length;i+=4,j+=3){px[j]=src[i];px[j+1]=src[i+1];px[j+2]=src[i+2]}
  const count=13,ifd=8,data=ifd+2+count*12+4,bits=data,xres=bits+6,yres=xres+8,pix=yres+8,size=pix+w*h*3;
  const buf=new ArrayBuffer(size),v=new DataView(buf),u=new Uint8Array(buf);
  u[0]=73;u[1]=73;v.setUint16(2,42,true);v.setUint32(4,ifd,true);
  let p=ifd;v.setUint16(p,count,true);p+=2;
  const put=(tag,type,cnt,val)=>{v.setUint16(p,tag,true);v.setUint16(p+2,type,true);v.setUint32(p+4,cnt,true);if(type===3&&cnt===1)v.setUint16(p+8,val,true);else v.setUint32(p+8,val,true);p+=12};
  put(256,3,1,w);put(257,3,1,h);put(258,3,3,bits);put(259,3,1,1);put(262,3,1,2);put(273,4,1,pix);put(277,3,1,3);put(278,4,1,h);put(279,4,1,w*h*3);put(282,5,1,xres);put(283,5,1,yres);put(284,3,1,1);put(296,3,1,2);
  v.setUint32(p,0,true);
  v.setUint16(bits,8,true);v.setUint16(bits+2,8,true);v.setUint16(bits+4,8,true);
  const rd=Math.max(1,Math.round(dpi||300));v.setUint32(xres,rd,true);v.setUint32(xres+4,1,true);v.setUint32(yres,rd,true);v.setUint32(yres+4,1,true);
  u.set(px,pix);
  return new Blob([buf],{type:'image/tiff'});
}
function exportTiff(){if(!$('#paperSvg')){toast('请先生成图形');return}const name=chartExportFileName()+'.tiff',pick=beginSavePicker(name,'image/tiff');chartRasterCanvas((canvas,meta)=>{if(!canvas)return;try{saveViaPicker(pick,encodeTiffBlob(canvas,meta.dpi),name)}catch(_e){toast('TIFF 导出失败')}})}
function canvasToJpegBytes(canvas,quality){return new Promise(resolve=>canvas.toBlob(b=>{if(!b){resolve(null);return}const fr=new FileReader();fr.onload=()=>resolve(new Uint8Array(fr.result));fr.onerror=()=>resolve(null);fr.readAsArrayBuffer(b)},'image/jpeg',quality))}
// EPS：把高分辨率 JPEG 以 DCTDecode 滤镜嵌入 PostScript（图像数据必须紧跟 colorimage 之后）。
function encodeEpsBlob(jpeg,w,h){const head=`%!PS-Adobe-3.0 EPSF-3.0\n%%BoundingBox: 0 0 ${w} ${h}\n%%HiResBoundingBox: 0 0 ${w} ${h}\n%%Creator: SimpleSciPlot Studio\n%%Title: (chart)\n%%EndComments\n%%BeginBinary: ${jpeg.length}\ngsave\n${w} ${h} 8 [${w} 0 0 -${h} 0 ${h}] currentfile /DCTDecode filter false 3 colorimage\n`,tail=`\ngrestore\nshowpage\n%%EndBinary\n%%EOF\n`;return new Blob([head,jpeg,tail],{type:'application/postscript'})}
function exportEps(){if(!$('#paperSvg')){toast('请先生成图形');return}const name=chartExportFileName()+'.eps',pick=beginSavePicker(name,'application/postscript');chartRasterCanvas(async(canvas)=>{if(!canvas)return;const bytes=await canvasToJpegBytes(canvas,0.92);if(!bytes){toast('EPS 导出失败');return}saveViaPicker(pick,encodeEpsBlob(bytes,canvas.width,canvas.height),name)})}
// PDF：单页，页面尺寸按 DPI 换算成 pt，图像以 DCTDecode 嵌入。
function buildPdfBlob(jpeg,w,h,dpi){
  const d=Math.max(1,dpi||300),pw=Math.round(w*72/d*100)/100,ph=Math.round(h*72/d*100)/100;
  const enc=s=>new TextEncoder().encode(s),chunks=[],offsets=[];let off=0;
  const push=b=>{chunks.push(b);off+=b.length};
  const start=n=>{offsets[n]=off;push(enc(`${n} 0 obj\n`))};
  push(enc('%PDF-1.4\n'));
  start(1);push(enc('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n'));
  start(2);push(enc('<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n'));
  start(3);push(enc(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`));
  start(4);push(enc(`<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`));push(jpeg);push(enc('\nendstream\nendobj\n'));
  const content=`q ${pw} 0 0 ${ph} 0 0 cm /Im0 Do Q\n`;
  start(5);push(enc(`<< /Length ${content.length} >>\nstream\n${content}endstream\nendobj\n`));
  const xrefPos=off;let table='xref\n0 6\n0000000000 65535 f \n';
  for(let i=1;i<=6;i++)table+=String(offsets[i]).padStart(10,'0')+' 00000 n \n';
  push(enc(table));push(enc(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`));
  return new Blob(chunks,{type:'application/pdf'});
}
function exportPdf(){if(!$('#paperSvg')){toast('请先生成图形');return}const name=chartExportFileName()+'.pdf',pick=beginSavePicker(name,'application/pdf');chartRasterCanvas(async(canvas,meta)=>{if(!canvas)return;const bytes=await canvasToJpegBytes(canvas,0.92);if(!bytes){toast('PDF 导出失败');return}saveViaPicker(pick,buildPdfBlob(bytes,canvas.width,canvas.height,meta.dpi),name)})}

/* ===== v1.9.32 综合导出：一个 .docx 内含论文图片 + 原始数据表 + 统计学分析 ===== */
function bundleXmlEsc(v){return String(v==null?'':v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}
let _bundleCrcTable=null;
function bundleCrc32(bytes){
  if(!_bundleCrcTable){_bundleCrcTable=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=(c&1)?(0xEDB88320^(c>>>1)):(c>>>1);_bundleCrcTable[n]=c>>>0}}
  let c=0xFFFFFFFF;for(let i=0;i<bytes.length;i++)c=_bundleCrcTable[(c^bytes[i])&0xFF]^(c>>>8);return (c^0xFFFFFFFF)>>>0;
}
// 以 STORE（不压缩）方式写 ZIP，避免依赖任何 zip 库
function bundleZip(entries){
  const enc=new TextEncoder(),parts=[],central=[];let off=0;
  const dosTime=0x6000,dosDate=0x5021;
  entries.forEach(e=>{
    const name=enc.encode(e.name),data=e.data instanceof Uint8Array?e.data:enc.encode(String(e.data)),crc=bundleCrc32(data);
    const lh=new Uint8Array(30+name.length),lv=new DataView(lh.buffer);
    lv.setUint32(0,0x04034b50,true);lv.setUint16(4,20,true);lv.setUint16(6,0x0800,true);lv.setUint16(8,0,true);
    lv.setUint16(10,dosTime,true);lv.setUint16(12,dosDate,true);lv.setUint32(14,crc,true);
    lv.setUint32(18,data.length,true);lv.setUint32(22,data.length,true);lv.setUint16(26,name.length,true);lv.setUint16(28,0,true);
    lh.set(name,30);
    const cd=new Uint8Array(46+name.length),cv=new DataView(cd.buffer);
    cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);cv.setUint16(8,0x0800,true);cv.setUint16(10,0,true);
    cv.setUint16(12,dosTime,true);cv.setUint16(14,dosDate,true);cv.setUint32(16,crc,true);
    cv.setUint32(20,data.length,true);cv.setUint32(24,data.length,true);cv.setUint16(28,name.length,true);cv.setUint16(30,0,true);
    cv.setUint16(32,0,true);cv.setUint16(34,0,true);cv.setUint16(36,0,true);cv.setUint32(38,0,true);cv.setUint32(42,off,true);
    cd.set(name,46);
    parts.push(lh,data);central.push(cd);off+=lh.length+data.length;
  });
  const cdSize=central.reduce((s,c)=>s+c.length,0),end=new Uint8Array(22),ev=new DataView(end.buffer);
  ev.setUint32(0,0x06054b50,true);ev.setUint16(8,entries.length,true);ev.setUint16(10,entries.length,true);
  ev.setUint32(12,cdSize,true);ev.setUint32(16,off,true);
  return new Blob(parts.concat(central,[end]),{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
}
const BUNDLE_TEXT_W=9026;
function bundleRun(text,opt){
  const o=opt||{};
  const rPr='<w:rPr>'+(o.bold?'<w:b/>':'')+(o.size?'<w:sz w:val="'+o.size+'"/>':'')+'<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="宋体"/>'+(o.color?'<w:color w:val="'+o.color+'"/>':'')+'</w:rPr>';
  return '<w:r>'+rPr+'<w:t xml:space="preserve">'+bundleXmlEsc(text)+'</w:t></w:r>';
}
function bundlePara(text,opt){
  const o=opt||{};
  return '<w:p><w:pPr>'+(o.align?'<w:jc w:val="'+o.align+'"/>':'')+'</w:pPr>'+(text==null?'':bundleRun(text,o))+'</w:p>';
}
function bundleTable(headers,rows){
  const n=Math.max(1,headers.length),w=Math.floor(BUNDLE_TEXT_W/n);
  const border='<w:tblBorders><w:top w:val="single" w:sz="4" w:space="0" w:color="BFBFBF"/><w:left w:val="single" w:sz="4" w:space="0" w:color="BFBFBF"/><w:bottom w:val="single" w:sz="4" w:space="0" w:color="BFBFBF"/><w:right w:val="single" w:sz="4" w:space="0" w:color="BFBFBF"/><w:insideH w:val="single" w:sz="4" w:space="0" w:color="BFBFBF"/><w:insideV w:val="single" w:sz="4" w:space="0" w:color="BFBFBF"/></w:tblBorders>';
  const cell=(v,h)=>'<w:tc><w:tcPr><w:tcW w:w="'+w+'" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="'+(h?'F1F5F4':'FFFFFF')+'"/></w:tcPr><w:p>'+(h?'<w:pPr><w:jc w:val="center"/></w:pPr>':'')+bundleRun(v,{bold:h,size:18})+'</w:p></w:tc>';
  let out='<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/>'+border+'</w:tblPr><w:tblGrid>'+headers.map(()=>'<w:gridCol w:w="'+w+'"/>').join('')+'</w:tblGrid>';
  out+='<w:tr><w:trPr><w:tblHeader/></w:trPr>'+headers.map(h=>cell(h,true)).join('')+'</w:tr>';
  rows.forEach(r=>{out+='<w:tr>'+headers.map((_,i)=>cell(r[i],false)).join('')+'</w:tr>'});
  return out+'</w:tbl>';
}
function bundleImageXml(cx,cy){
  return '<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0">'
    +'<wp:extent cx="'+cx+'" cy="'+cy+'"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:docPr id="1" name="Figure 1"/>'
    +'<wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr>'
    +'<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic>'
    +'<pic:nvPicPr><pic:cNvPr id="0" name="figure.png"/><pic:cNvPicPr/></pic:nvPicPr>'
    +'<pic:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>'
    +'<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="'+cx+'" cy="'+cy+'"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>'
    +'</pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>';
}
function bundleDomTable(sel){
  try{
    const t=document.querySelector(sel);if(!t)return null;
    const heads=[...t.querySelectorAll('thead th,thead td')].map(c=>c.textContent.trim()).filter(Boolean);
    const rows=[...t.querySelectorAll('tbody tr')].map(tr=>[...tr.querySelectorAll('td,th')].map(c=>c.textContent.trim()));
    const clean=rows.filter(r=>r.length>1||(r[0]&&!/empty-row|尚未|仅预览|暂无/.test(r[0])));
    if(!clean.length)return null;
    if(!heads.length)return {heads:clean[0].map((_,i)=>'列'+(i+1)),rows:clean};
    return {heads,rows:clean};
  }catch(_e){return null}
}
function bundleRawTable(){
  try{
    const type=state.workflow.chartType,ser=state.spectrum&&state.spectrum.data&&state.spectrum.data.series;
    if(type==='spectrum'&&ser&&ser.length){
      const rows=[];
      ser.forEach((s,si)=>(s.points||[]).forEach(p=>rows.push([s.name||('曲线 '+(si+1)),s.group||'',formatNumber(p.x,4),formatNumber(p.y,4)])));
      return {title:'原始数据（光谱曲线）',headers:['曲线名称','分组','X','Y'],rows};
    }
    if(state.workflow.mode==='experiment'&&state.rawData&&state.rawData.length){
      const two=state.design.designType==='two';
      const headers=['样品编号',state.design.factorAName||'变量 1',...(two?[state.design.factorBName||'变量 2']:[]),'平行样本','重复测定',(state.design.metricName||'数值')+(state.design.metricUnit?' ('+state.design.metricUnit+')':'')];
      const rows=state.rawData.map(r=>[r.sampleId,r.a,...(two?[r.b]:[]),r.parallel==null?'':r.parallel,r.technical==null?'':r.technical,formatNumber(r.value,4)]);
      return {title:'原始数据',headers,rows};
    }
    const g=state.gallery&&state.gallery.rows;
    if(g&&g.length){
      const headers=Object.keys(g[0]);
      return {title:'原始数据',headers,rows:g.map(r=>headers.map(h=>r[h]==null?'':String(r[h]))).slice(0,20000)};
    }
  }catch(_e){}
  const preview=bundleDomTable('#dataPreviewTable');
  return preview?{title:'原始数据（预览）',headers:preview.heads,rows:preview.rows}:null;
}
function buildBundleDocx(png,pxW,pxH,dpi){
  const pad=n=>String(n).padStart(2,'0'),now=new Date();
  const stamp=now.getFullYear()+'-'+pad(now.getMonth()+1)+'-'+pad(now.getDate())+' '+pad(now.getHours())+':'+pad(now.getMinutes());
  const project=(state.design&&state.design.experimentName)||'未命名项目';
  const chartName=state.chart.mode==='gallery'?workflowChartLabel(state.workflow.chartType):(state.design.metricName||'图表');
  const raw=bundleRawTable(),desc=bundleDomTable('#descriptiveTable'),test=bundleDomTable('#anovaTable');
  const assumption=bundleDomTable('#assumptionTable'),effect=bundleDomTable('#effectTable'),np=bundleDomTable('#nonparamTable'),npPair=bundleDomTable('#nonparamPairTable');
  const noteA=(document.querySelector('#assumptionNoteLine')?.textContent||'').trim();
  const noteE=(document.querySelector('#effectNoteLine')?.textContent||'').trim();
  const noteN=(document.querySelector('#nonparamNoteLine')?.textContent||'').trim();
  const method=(document.querySelector('#anovaMethodText')?.textContent||'').trim();
  const interp=(document.querySelector('#interpretationText')?.textContent||'').trim();
  const d=Math.max(72,Number(dpi)||300);
  const cx=5760000,cy=Math.max(1,Math.round(cx*pxH/Math.max(1,pxW)));
  let body='';
  body+=bundlePara(project+' · '+chartName,{align:'center',bold:true,size:32});
  body+=bundlePara('导出时间 '+stamp+'　|　图形 '+pxW+' × '+pxH+' px @ '+d+' dpi',{align:'center',size:18,color:'6B7280'});
  body+=bundlePara('');
  body+=bundlePara('一、论文图片',{bold:true,size:24});
  body+=bundleImageXml(cx,cy);
  body+=bundlePara('图 1　'+chartName,{align:'center',size:18,color:'6B7280'});
  body+=bundlePara('');
  body+=bundlePara('二、原始数据',{bold:true,size:24});
  if(raw&&raw.rows.length){
    body+=bundlePara(raw.title+'（共 '+raw.rows.length+' 行）',{size:18,color:'6B7280'});
    body+=bundleTable(raw.headers,raw.rows);
  }else body+=bundlePara('当前图形没有可导出的原始数据。',{size:18,color:'6B7280'});
  body+=bundlePara('');
  body+=bundlePara('三、统计学分析',{bold:true,size:24});
  if(desc&&desc.rows.length){body+=bundlePara('描述统计 / 数据摘要',{size:18,color:'6B7280'});body+=bundleTable(desc.heads,desc.rows);}
  if((test&&test.rows.length)||method){
    body+=bundlePara('检验或模型结果'+(method?('：'+method):''),{size:18,color:'6B7280'});
    if(test&&test.rows.length)body+=bundleTable(test.heads,test.rows);
  }
  if(assumption&&assumption.rows.length){
    body+=bundlePara('统计假设与诊断',{size:18,color:'6B7280'});
    body+=bundleTable(assumption.heads,assumption.rows);
    if(noteA)body+=bundlePara(noteA,{size:16,color:'6B7280'});
  }
  if(effect&&effect.rows.length){
    body+=bundlePara('效应量',{size:18,color:'6B7280'});
    body+=bundleTable(effect.heads,effect.rows);
    if(noteE)body+=bundlePara(noteE,{size:16,color:'6B7280'});
  }
  if(np&&np.rows.length){
    body+=bundlePara('非参数检验',{size:18,color:'6B7280'});
    body+=bundleTable(np.heads,np.rows);
    if(npPair&&npPair.rows.length)body+=bundleTable(npPair.heads,npPair.rows);
    if(noteN)body+=bundlePara(noteN,{size:16,color:'6B7280'});
  }
  if(interp&&interp!=='暂无可解释结果。'){
    body+=bundlePara('自动文字解读',{size:18,color:'6B7280'});
    interp.split(/\n+/).map(s=>s.trim()).filter(Boolean).forEach(s=>body+=bundlePara(s,{size:20}));
  }
  if(!(desc&&desc.rows.length)&&!(test&&test.rows.length)&&!method&&(!interp||interp==='暂无可解释结果。'))body+=bundlePara('当前图形暂无统计学分析结果。',{size:18,color:'6B7280'});
  body+=bundlePara('');
  body+=bundlePara('本文件由 SimpleSciPlot 自动生成；统计结果用于初筛，正式投稿前请复核统计假设、独立性与样本量。',{size:16,color:'9CA3AF'});
  body+='<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="851" w:footer="992" w:gutter="0"/></w:sectPr>';

  const docXml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    +'<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><w:body>'+body+'</w:body></w:document>';
  return bundleZip([
    {name:'[Content_Types].xml',data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'},
    {name:'_rels/.rels',data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'},
    {name:'word/document.xml',data:docXml},
    {name:'word/_rels/document.xml.rels',data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image1.png"/></Relationships>'},
    {name:'word/media/image1.png',data:png}
  ]);
}
async function exportBundle(){
  if(!$('#paperSvg')){toast('请先生成图形');return}
  const bundleName=chartExportFileName()+'_综合导出.docx',bundlePick=beginSavePicker(bundleName,'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
  let shot=null;
  try{shot=await new Promise(res=>{chartRasterCanvas((canvas,meta)=>res(canvas?{canvas,meta}:null))})}catch(_e){shot=null}
  if(!shot){toast('综合导出失败：图形尚未生成');return}
  const png=await new Promise(res=>{shot.canvas.toBlob(b=>{if(!b){res(null);return}Promise.resolve(b.arrayBuffer()).then(x=>res(new Uint8Array(x)),()=>res(null))},'image/png')});
  if(!png||!png.length){toast('综合导出失败：图片编码出错');return}
  try{
    saveViaPicker(bundlePick,buildBundleDocx(png,shot.canvas.width,shot.canvas.height,(shot.meta&&shot.meta.dpi)||state.chart.settings.pngDpi||300),bundleName);
    toast('已导出综合文件：论文图片 + 原始数据 + 统计学分析');
  }catch(err){console.error(err);toast('综合导出失败，请重试')}
}

function saveProject(){
  const payload={version:'1.8.7',savedAt:new Date().toISOString(),workflow:state.workflow,design:state.design,rawData:state.rawData,gallery:state.gallery,chart:state.chart,figureBoard:state.figureBoard};
  let localSaved=true;
  try{localStorage.setItem('foodlab-project',JSON.stringify(payload))}catch(_err){localSaved=false}
  download(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}),`${safeFile(state.design.experimentName)}_SimpleSciPlot项目.json`);
  toast(localSaved?'项目已保存为 JSON，并同步保存在当前浏览器':'项目 JSON 已导出；浏览器本地存储不可用（配额已满或无痕模式），本次未同步到本机')
}
function paletteTools(){var st='padding:4px 10px;font-size:12px;cursor:pointer;border:1px solid #c9d2d8;border-radius:4px;background:#f4f7f9';
  return '<div class="subhead">配色与参数管理</div><div style="display:flex;gap:6px;flex-wrap:wrap;margin:4px 0">'
  +'<button type="button" data-action="save-palette" style="'+st+'">保存配色</button>'
  +'<button type="button" data-action="load-palette" style="'+st+'">导入配色</button>'
  +'<button type="button" data-action="paste-hex" style="'+st+'">粘贴HEX</button>'
  +'<button type="button" data-action="save-style" style="'+st+'">保存此图参数</button>'
  +'<button type="button" data-action="load-style" style="'+st+'">导入图参数</button>'
  +'<input type="file" id="paletteFile" accept=".json" style="display:none"><input type="file" id="styleFile" accept=".json" style="display:none"></div>'}
function paletteButtons(){var st='padding:4px 10px;font-size:12px;cursor:pointer;border:1px solid #c9d2d8;border-radius:4px;background:#f4f7f9';
  return '<div class="subhead">配色管理</div><div style="display:flex;gap:6px;flex-wrap:wrap;margin:4px 0">'
  +'<button type="button" data-action="save-palette" style="'+st+'">保存配色</button>'
  +'<button type="button" data-action="load-palette" style="'+st+'">导入配色</button>'
  +'<button type="button" data-action="paste-hex" style="'+st+'">粘贴HEX</button>'
  +'<input type="file" id="paletteFile" accept=".json" style="display:none"></div>'
  +'<div class="hint">配色保存后会自动记住，下次打开自动套用；粘贴HEX 支持逗号、空格或换行分隔的 #RRGGBB。</div>'}
function styleButtons(){var st='padding:4px 10px;font-size:12px;cursor:pointer;border:1px solid #c9d2d8;border-radius:4px;background:#f4f7f9';
  return '<div class="subhead">图参数管理</div><div style="display:flex;gap:6px;flex-wrap:wrap;margin:4px 0">'
  +'<button type="button" data-action="save-style" style="'+st+'">保存此图参数</button>'
  +'<button type="button" data-action="load-style" style="'+st+'">导入图参数</button>'
  +'<input type="file" id="styleFile" accept=".json" style="display:none"></div>'
  +'<div class="hint">把当前图的颜色、坐标、字体、误差棒等参数存成 JSON，下次画同类图直接导入，不用逐个重调。</div>'}
function buildMethodNote(){const s=state.chart.settings;const et=s.errorType||'sd';
  const etxt=et==='se'?'标准误（SEM）':et==='ci'?'95% 置信区间（CI）':et==='custom-point'?'逐点自定义误差':et==='custom'?('固定误差（单侧 '+s.errorCustomValue+'）'):'标准差（SD）';
  const pm={duncan:'Duncan',tukey:'Tukey HSD',snk:'S-N-K',lsd:'LSD',bonferroni:'Bonferroni',gameshowell:'Games-Howell'}[s.postHoc]||'Duncan';
  const ltx=s.letterScheme==='twoWay'?'双因素主效应比较（大写字母对应横轴因素、小写对应分组因素，如 Aa、Bb）':'单因素组内比较（每个横轴分组内比较各系列）';
  return '数据以平均值±'+etxt+'表示。采用方差分析（ANOVA）进行多组比较，事后多重比较采用 '+pm+' 法，显著性水平 α=0.05。柱（点）上不同字母表示组间差异显著（P<0.05），相同字母表示差异不显著。本图显著性分析方式：'+ltx+'。';}
function rememberPalette(colors){try{localStorage.setItem('foodlab-last-palette',JSON.stringify(colors))}catch(_e){}}
function exportPalette(){var colors=state.chart.palette.filter(isPaintValue);if(!colors.length){toast('当前没有可用颜色');return}
  var name=prompt('给这套配色起个名字：','我的配色')||'我的配色';rememberPalette(colors);
  download(new Blob([JSON.stringify({type:'foodlab-palette',name:name,colors:colors},null,2)],{type:'application/json'}),safeFile(name)+'_配色.json');toast('配色已保存，并记住为下次默认')}
async function importPalette(file){try{var obj=JSON.parse(await readAsText(file));var colors=Array.isArray(obj)?obj:obj.colors;if(!Array.isArray(colors)||!colors.length)throw new Error('格式不对');
    colors=colors.filter(function(c){return typeof c==='string'}).map(function(c){return isPaintValue(c)?c:'#'+c});if(!colors.length)throw new Error('没有颜色');
    state.chart.palette=colors;ensurePalette(chartGroups().length);rememberPalette(colors);renderProperties();renderChart();toast('配色已导入')}
  catch(err){toast('导入失败：'+(err.message||'格式错误'))}}
function applyHexString(txt){if(!txt||!txt.trim())return;var m=txt.match(/#[0-9a-fA-F]{3,8}/g)||[];var colors=m.map(function(h){h=h.toLowerCase();return h.length===4?'#'+h[1]+h[1]+h[2]+h[2]+h[3]+h[3]:h});
  if(colors.length<2){toast('没识别到颜色，示例：#7B95C6,#49C2D9');return}
  state.chart.palette=colors;ensurePalette(chartGroups().length);rememberPalette(colors);renderProperties();renderChart();toast('已应用 '+colors.length+' 个颜色')}
function exportStyle(){var s=state.chart.settings||{};var deep=function(x){return x?JSON.parse(JSON.stringify(x)):{}};var payload={type:'foodlab-style',version:2,palette:state.chart.palette.filter(isPaintValue),settings:deep(s),seriesStyles:deep(state.chart.seriesStyles),legend:deep(state.chart.legend),legendFrame:deep(state.chart.legendFrame),annotations:deep(state.chart.annotations),pieLabelPos:deep(state.chart.pieLabelPos),pieOutLabelPos:deep(state.chart.pieOutLabelPos)};
  download(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}),'SimpleSciPlot_图参数.json');toast('图参数已导出（风格类设置，不含数据）')}
async function importStyle(file){try{var obj=JSON.parse(await readAsText(file));
    if(obj.protocol==='sp1'||(obj.meta&&obj.meta.chartType&&obj.colors&&Array.isArray(obj.colors.series))){
      applySp1Spec(obj);prepareChartData();renderProperties();renderChart();toast('已套用 StyleGrab 样式（sp1）');return;
    }
    if(obj.type!=='foodlab-style'||!obj.settings)throw new Error('不是图参数文件');
    Object.assign(state.chart.settings,obj.settings);if(Array.isArray(obj.palette)&&obj.palette.length){state.chart.palette=obj.palette;ensurePalette(chartGroups().length)}
    if(obj.seriesStyles&&typeof obj.seriesStyles==='object'){if(!state.chart.seriesStyles)state.chart.seriesStyles={};Object.assign(state.chart.seriesStyles,obj.seriesStyles)}
    if(obj.legend)Object.assign(state.chart.legend,obj.legend);if(obj.legendFrame)Object.assign(state.chart.legendFrame,obj.legendFrame);
    // v1.9.163：标注、饼图标签位置属于图片参数，随文件一起恢复；断轴属于数据相关设置，不写入参数文件。
    if(obj.annotations!==undefined)state.chart.annotations=JSON.parse(JSON.stringify(obj.annotations||[]));
    if(obj.pieLabelPos&&typeof obj.pieLabelPos==='object')state.chart.pieLabelPos=JSON.parse(JSON.stringify(obj.pieLabelPos));
    if(obj.pieOutLabelPos&&typeof obj.pieOutLabelPos==='object')state.chart.pieOutLabelPos=JSON.parse(JSON.stringify(obj.pieOutLabelPos));
    prepareChartData();renderProperties();renderChart();toast('图参数已套用')}
  catch(err){toast('导入失败：'+(err.message||''))}}
// 将 StyleGrab 的 sp1 spec 映射到 SimpleSciPlot 图参数（sp1 长度单位=画布宽比例 → 主站 px）
function applySp1Spec(spec){
  // sp1 样式不含断轴概念，导入时关闭断轴避免意外出现锯齿
  state.chart.breakAxis=false;
  var s=state.chart.settings,W=Number(s.canvasWidth)||980;
  var c=spec.colors||{},st=spec.strokes||{},t=spec.text||{},tk=spec.ticks||{},g=spec.grid||{},lg=spec.legend||{},fr=spec.frame||{},mk=spec.markers||{},sp=spec.specific||{};
  function px(u,d){var n=Number(u);return isFinite(n)?Math.round(n*W*100)/100:d}
  if(Array.isArray(c.series)&&c.series.length){state.chart.palette=c.series.slice(0,12).map(String);ensurePalette(chartGroups().length)}
  if(c.background)s.background=c.background;
  if(c.axis){s.axisColor=c.axis;s.frameColor=c.axis}
  if(c.text){s.titleColor=c.text;s.xTitleColor=c.text;s.yTitleColor=c.text;s.xTickColor=c.text;s.yTickColor=c.text}
  if(c.grid)s.gridColor=c.grid;
  if(st.axis!=null)s.axisWidth=px(st.axis,s.axisWidth);
  if(st.series!=null)s.lineWidth=px(st.series,s.lineWidth);
  if(st.errorbar!=null)s.errorWidth=px(st.errorbar,s.errorWidth);
  if(st.grid!=null)s.gridWidth=px(st.grid,s.gridWidth);
  if(st.markerEdge!=null)s.barBorderWidth=px(st.markerEdge,s.barBorderWidth);
  if(t.title!=null)s.titleSize=px(t.title,s.titleSize);
  if(t.axisTitle!=null){s.xTitleSize=px(t.axisTitle,s.xTitleSize);s.yTitleSize=px(t.axisTitle,s.yTitleSize)}
  if(t.tickLabel!=null){s.xTickSize=px(t.tickLabel,s.xTickSize);s.yTickSize=px(t.tickLabel,s.yTickSize)}
  if(t.legend!=null)s.legendSize=px(t.legend,s.legendSize);
  if(t.family==='serif')s.fontEnglish='Times New Roman';else if(t.family==='condensed')s.fontEnglish='Arial Narrow';else if(t.family)s.fontEnglish='Arial';
  if(tk.length!=null)s.tickLength=px(tk.length,s.tickLength);
  if(g.mode){s.gridEnabled=(g.mode==='h'||g.mode==='both');s.gridVertical=(g.mode==='v'||g.mode==='both')}
  // 只在明确检测到图例时开启；false 不强制关闭，避免覆盖用户手动开启的图例
  if(lg.visible===true){
    s.legendVisible=true;
    // 按 sp1 的 position 把图例摆到画布内的可见位置，避免沿用旧坐标跑到画布外
    var _lp=lg.position||'top-right',_lx,_ly;
    if(_lp==='top-left'){_lx=W*0.06;_ly=40}
    else if(_lp==='top-center'||_lp==='top'){_lx=W*0.40;_ly=36}
    else if(_lp==='bottom-left'){_lx=W*0.06;_ly=H-80}
    else if(_lp==='bottom-center'||_lp==='bottom'){_lx=W*0.40;_ly=H-72}
    else{_lx=W*0.62;_ly=40}
    if(state.chart.legend){state.chart.legend.x=_lx;state.chart.legend.y=_ly}
  }
  if(fr.border!=null)s.frameMode=fr.border?'box':'lb';
  if(mk.shape)s.markerShape=mk.shape;
  if(mk.radius!=null)s.markerSize=px(mk.radius,s.markerSize);
  if(sp.bar){
    if(sp.bar.widthRatio!=null){var _cw=Number(sp.bar.widthRatio);if(isFinite(_cw))s.categoryWidth=clamp(_cw,0.15,0.95)}
    if(sp.bar.gap!=null)s.barGap=px(sp.bar.gap,s.barGap);
  }
  if(sp.errorbar&&sp.errorbar.capWidth!=null)s.errorCap=px(sp.errorbar.capWidth,s.errorCap);
  if(spec.letters){
    if(spec.letters.size!=null)s.letterSize=px(spec.letters.size,s.letterSize);
    if(spec.letters.weight)s.letterWeight=spec.letters.weight==='bold'?700:spec.letters.weight==='medium'?500:400;
  }
  if(sp.line){
    if(sp.line.smooth!=null)s.lineMode=sp.line.smooth?'smooth':'straight';
    else if(sp.line.lineMode)s.lineMode=sp.line.lineMode;
    if(sp.line.markerFill)s.markerFill=sp.line.markerFill;
    if(sp.line.lineOffset!=null)s.lineOffset=px(sp.line.lineOffset,s.lineOffset);
  }
}
function applyLastPalette(){try{var raw=localStorage.getItem('foodlab-last-palette');if(!raw)return;var colors=JSON.parse(raw);if(!Array.isArray(colors)||!colors.length)return;
  state.chart.palette=colors;}catch(_e){}}

function mean(a){return a.reduce((s,v)=>s+v,0)/a.length}function sampleSd(a){if(a.length<2)return 0;const m=mean(a);return Math.sqrt(a.reduce((s,v)=>s+(v-m)**2,0)/(a.length-1))}
function levelIndex(v,arr){const i=arr.indexOf(v);return i<0?999:i}
function logGamma(z){const c=[676.5203681218851,-1259.1392167224028,771.32342877765313,-176.61502916214059,12.507343278686905,-.13857109526572012,9.9843695780195716e-6,1.5056327351493116e-7];if(z<.5)return Math.log(Math.PI)-Math.log(Math.sin(Math.PI*z))-logGamma(1-z);z-=1;let x=.99999999999980993;for(let i=0;i<c.length;i++)x+=c[i]/(z+i+1);const t=z+c.length-.5;return .5*Math.log(2*Math.PI)+(z+.5)*Math.log(t)-t+Math.log(x)}
function betaCf(a,b,x){const MAX=200,EPS=3e-10,FPMIN=1e-30;let qab=a+b,qap=a+1,qam=a-1,c=1,d=1-qab*x/qap;if(Math.abs(d)<FPMIN)d=FPMIN;d=1/d;let h=d;for(let m=1;m<=MAX;m++){let m2=2*m,aa=m*(b-m)*x/((qam+m2)*(a+m2));d=1+aa*d;if(Math.abs(d)<FPMIN)d=FPMIN;c=1+aa/c;if(Math.abs(c)<FPMIN)c=FPMIN;d=1/d;h*=d*c;aa=-(a+m)*(qab+m)*x/((a+m2)*(qap+m2));d=1+aa*d;if(Math.abs(d)<FPMIN)d=FPMIN;c=1+aa/c;if(Math.abs(c)<FPMIN)c=FPMIN;d=1/d;const del=d*c;h*=del;if(Math.abs(del-1)<EPS)break}return h}
function regIncompleteBeta(x,a,b){if(x<=0)return 0;if(x>=1)return 1;const bt=Math.exp(logGamma(a+b)-logGamma(a)-logGamma(b)+a*Math.log(x)+b*Math.log(1-x));return x<(a+1)/(a+b+2)?bt*betaCf(a,b,x)/a:1-bt*betaCf(b,a,1-x)/b}
function fSurvival(F,df1,df2){if(!Number.isFinite(F)||F<0)return NaN;const x=df2/(df2+df1*F);return clamp(regIncompleteBeta(x,df2/2,df1/2),0,1)}
function tCdf(t,df){if(t===0)return .5;const x=df/(df+t*t),ib=regIncompleteBeta(x,df/2,.5);return t>0?1-.5*ib:.5*ib}
function tQuantile(target,df){let lo=-12,hi=12;for(let i=0;i<44;i++){const m=(lo+hi)/2;if(tCdf(m,df)<target)lo=m;else hi=m}return(lo+hi)/2}
function srTrap(x0,x1,N,f){const h=(x1-x0)/N;let z=.5*(f(x0)+f(x1));for(let i=1;i<N;i++)z+=f(x0+i*h);return z*h}
function srNcdf(x){const sg=x<0?-1:1,a=Math.abs(x)/Math.SQRT2,t=1/(1+0.3275911*a);
 const p=(((((1.061405429*t-1.453152027)*t+1.421413741)*t-0.284496736)*t+0.254829592)*t);
 return .5*(1+sg*(1-p*Math.exp(-a*a)))}
function srRangeProb(k,r){if(r<=0)return 0;return srTrap(-6,6,150,x=>{const pdf=Math.exp(-x*x/2)/2.50662827463;return k*pdf*Math.pow(srNcdf(x+r)-srNcdf(x),k-1)})}
const SR_QCACHE=new Map();
function srQuantile(k,df,target){
 const key=k+'|'+df+'|'+(+target.toFixed(5));if(SR_QCACHE.has(key))return SR_QCACHE.get(key);
 const cdf=q=>{if(!isFinite(df)||df>2000)return srRangeProb(k,q);
  const C=Math.pow(df,df/2)/(Math.pow(2,df/2-1)*Math.exp(logGamma(df/2))),B2=df<6?9:6,N=df<6?110:80;
  return srTrap(1e-4,B2,N,u=>C*Math.pow(u,df-1)*Math.exp(-df*u*u/2)*srRangeProb(k,q*u))};
 let lo=0,hi=12;for(let i=0;i<26;i++){const m=(lo+hi)/2;if(cdf(m)<target)lo=m;else hi=m}
 const q=(lo+hi)/2;SR_QCACHE.set(key,q);return q}
function tCritical975(df){if(!Number.isFinite(df)||df<=0)return 1.96;let lo=0,hi=20;for(let i=0;i<70;i++){const mid=(lo+hi)/2;if(tCdf(mid,df)<.975)lo=mid;else hi=mid}return(lo+hi)/2}
function erfApprox(x){const sign=x<0?-1:1,a=Math.abs(x),t=1/(1+.3275911*a),y=1-(((((1.061405429*t-1.453152027)*t+1.421413741)*t-.284496736)*t+.254829592)*t)*Math.exp(-a*a);return sign*y}
function normalCdf(x){return .5*(1+erfApprox(x/Math.SQRT2))}
function gammaSeries(a,x){let sum=1/a,del=sum,ap=a;for(let n=1;n<=200;n++){ap++;del*=x/ap;sum+=del;if(Math.abs(del)<Math.abs(sum)*3e-10)break}return sum*Math.exp(-x+a*Math.log(x)-logGamma(a))}
function gammaContinuedFraction(a,x){const FPMIN=1e-30;let b=x+1-a,c=1/FPMIN,d=1/b,h=d;for(let i=1;i<=200;i++){const an=-i*(i-a);b+=2;d=an*d+b;if(Math.abs(d)<FPMIN)d=FPMIN;c=b+an/c;if(Math.abs(c)<FPMIN)c=FPMIN;d=1/d;const del=d*c;h*=del;if(Math.abs(del-1)<3e-10)break}return Math.exp(-x+a*Math.log(x)-logGamma(a))*h}
function chiSquareSurvival(x,df){if(!(x>=0)||!(df>0))return NaN;const a=df/2,z=x/2;return clamp(z<a+1?1-gammaSeries(a,z):gammaContinuedFraction(a,z),0,1)}
function averageRanks(values){const indexed=values.map((v,i)=>({v,i})).sort((a,b)=>a.v-b.v),ranks=Array(values.length),ties=[];for(let i=0;i<indexed.length;){let j=i+1;while(j<indexed.length&&indexed[j].v===indexed[i].v)j++;const rank=(i+1+j)/2;for(let k=i;k<j;k++)ranks[indexed[k].i]=rank;if(j-i>1)ties.push(j-i);i=j}return{ranks,ties}}
function holmAdjust(items){const sorted=items.map((x,i)=>({i,p:clamp(Number(x.pRaw??x.p),0,1)})).sort((a,b)=>a.p-b.p);let prev=0;sorted.forEach((x,rank)=>{const adj=Math.max(prev,Math.min(1,(sorted.length-rank)*x.p));items[x.i].pAdjusted=adj;items[x.i].p=adj;prev=adj});return items}
function starsForP(p){return p<.001?'***':p<.01?'**':p<.05?'*':'ns'}
function welchAnova(groups){
  const usable=groups.filter(g=>g.n>1),k=usable.length;if(k<2)return null;
  const weighted=usable.map(g=>{const variance=sampleSd(g.values)**2;return{...g,variance,w:g.n/Math.max(variance,1e-12)}}),W=weighted.reduce((s,g)=>s+g.w,0),mw=weighted.reduce((s,g)=>s+g.w*g.mean,0)/W;
  const A=weighted.reduce((s,g)=>s+g.w*(g.mean-mw)**2,0)/(k-1),term=weighted.reduce((s,g)=>s+((1-g.w/W)**2)/(g.n-1),0),den=1+2*(k-2)/(k*k-1)*term,F=A/den,df1=k-1,df2=(k*k-1)/(3*term),p=fSurvival(F,df1,df2);
  return{kind:'welch',methodName:'Welch ANOVA',groups:weighted,pMain:p,statistic:F,statName:'F',df1,df2,rows:[{source:'组间（Welch）',ss:null,df:df1,ms:null,F,p},{source:'近似误差自由度',ss:null,df:df2,ms:null,F:null,p:null}]};
}
function welchPairwise(groups){const out=[];for(let i=0;i<groups.length;i++)for(let j=i+1;j<groups.length;j++){const a=groups[i],b=groups[j],va=sampleSd(a.values)**2,vb=sampleSd(b.values)**2,se=Math.sqrt(va/a.n+vb/b.n),t=se?Math.abs(a.mean-b.mean)/se:Infinity,df=(va/a.n+vb/b.n)**2/(((va/a.n)**2)/(a.n-1||1)+((vb/b.n)**2)/(b.n-1||1)),pRaw=Number.isFinite(t)?clamp(2*(1-tCdf(t,df)),0,1):0;out.push({i,j,a:a.label,b:b.label,meanDiff:a.mean-b.mean,t,df,pRaw,p:pRaw})}holmAdjust(out);out.forEach(x=>x.stars=starsForP(x.p));return out}
function kruskalWallis(groups){
  const values=[],owners=[];groups.forEach((g,gi)=>g.values.forEach(v=>{values.push(v);owners.push(gi)}));const N=values.length,k=groups.length;if(k<2||N<3)return null;const {ranks,ties}=averageRanks(values),rankSums=Array(k).fill(0);ranks.forEach((r,i)=>rankSums[owners[i]]+=r);let H=12/(N*(N+1))*groups.reduce((s,g,i)=>s+rankSums[i]**2/g.n,0)-3*(N+1);const tieC=1-ties.reduce((s,t)=>s+(t**3-t),0)/(N**3-N||1);H/=Math.max(tieC,1e-12);const df1=k-1,p=chiSquareSurvival(H,df1);return{kind:'kruskal',methodName:'Kruskal–Wallis',groups,pMain:p,statistic:H,statName:'H',df1,df2:null,rows:[{source:'Kruskal–Wallis',ss:null,df:df1,ms:null,F:H,p}]};
}
function mannWhitneyPairwise(groups){const out=[];for(let i=0;i<groups.length;i++)for(let j=i+1;j<groups.length;j++){const a=groups[i],b=groups[j],values=[...a.values,...b.values],{ranks,ties}=averageRanks(values),R1=ranks.slice(0,a.n).reduce((s,v)=>s+v,0),U1=R1-a.n*(a.n+1)/2,U2=a.n*b.n-U1,U=Math.min(U1,U2),N=a.n+b.n,meanU=a.n*b.n/2,tieTerm=ties.reduce((s,t)=>s+t**3-t,0),variance=a.n*b.n/12*((N+1)-tieTerm/(N*(N-1)||1)),z=variance>0?(Math.abs(U-meanU)-.5)/Math.sqrt(variance):0,pRaw=clamp(2*(1-normalCdf(Math.abs(z))),0,1);out.push({i,j,a:a.label,b:b.label,meanDiff:a.mean-b.mean,U,z,pRaw,p:pRaw})}holmAdjust(out);out.forEach(x=>x.stars=starsForP(x.p));return out}
function lettersFromPairwise(groups,pairs){const labels=groups.map(g=>g.label),sig=Array.from({length:labels.length},()=>Array(labels.length).fill(false));pairs.forEach(r=>{if(r.p<.05)sig[r.i][r.j]=sig[r.j][r.i]=true});const sorted=groups.map((g,i)=>({...g,original:i})).sort((a,b)=>b.mean-a.mean),sortedSig=sorted.map(a=>sorted.map(b=>sig[a.original][b.original]));return compactLetterDisplay(sorted.map(g=>g.label),sortedSig)}
function runUnivariateInference(rows){
  const mapped=rows.map(r=>({a:r.Group,value:r.Value})),base=oneWayAnova(mapped,'a'),groups=base.groups,method=state.gallery.settings.statMethod;
  if(method==='welchHolm'){const omnibus=welchAnova(groups),pairwise=welchPairwise(groups);return{anova:omnibus,pairwise,letters:lettersFromPairwise(groups,pairwise),methodName:statisticalMethodLabel(method)}}
  if(method==='kruskalHolm'){const omnibus=kruskalWallis(groups),pairwise=mannWhitneyPairwise(groups);return{anova:omnibus,pairwise,letters:lettersFromPairwise(groups,pairwise),methodName:statisticalMethodLabel(method)}}
  const pairwise=fisherLsdPairwise(base.groups,base.mse,base.dfError);return{anova:base,pairwise,letters:lettersForComparisons(base.groups.map(g=>({label:g.label,mean:g.mean,n:g.n})),base.mse,base.dfError),methodName:statisticalMethodLabel('anovaLsd')};
}


function makeTicks(min,max,step,count=6){
  if(!(max>min))return[min];let st=Number(step);if(!(st>0))st=niceStep((max-min)/(count-1));const start=Math.ceil((min-1e-10)/st)*st,end=Math.floor((max+1e-10)/st)*st,t=[];for(let v=start,n=0;v<=end+st*1e-8&&n<30;v+=st,n++)t.push(Number(v.toPrecision(12)));if(t.length<2)return[min,max];return t;
}
function niceStep(raw){const exp=Math.floor(Math.log10(Math.abs(raw)||1)),f=raw/10**exp,n=f<=1?1:f<=2?2:f<=2.5?2.5:f<=5?5:10;return n*10**exp}
function niceFloor(v){const st=niceStep(Math.abs(v||1)/5);return Math.floor(v/st)*st}function niceCeil(v){const st=niceStep(Math.abs(v||1)/5);return Math.ceil(v/st)*st}
function formatTick(v){const a=Math.abs(v);return a>=100?formatNumber(v,0):a>=10?formatNumber(v,1):a>=1?formatNumber(v,2):formatNumber(v,3)}

/* ===== v0.17.0 axis scales: linear / log10 =====
 * A log axis only changes how value becomes pixel position:
 *   linear: (v-min)/(max-min)
 *   log:    (log v - log min)/(log max - log min)
 * Statistics, error bars and exported numbers keep working on raw values.
 */
const SUP_DIGITS='⁰¹²³⁴⁵⁶⁷⁸⁹';
function superscriptNumber(n){return String(n).split('').map(c=>c==='-'?'⁻':(SUP_DIGITS[Number(c)]??c)).join('')}
function formatLogTick(v){const n=Number(v);if(!Number.isFinite(n)||n<=0)return String(v);const e=Math.round(Math.log10(n));if(Math.abs(10**e-n)<=Math.abs(n)*1e-9){if(e<=-4||e>=4)return `10${superscriptNumber(e)}`;return String(Number(n.toPrecision(12)))}return formatTick(n)}
function isPowerOfTen(v){const n=Number(v);if(!Number.isFinite(n)||n<=0)return false;const e=Math.round(Math.log10(n));return Math.abs(10**e-n)<=Math.abs(n)*1e-9}
// Decade ticks spanning [min,max], thinned out when the span is very wide.
function logTicksWithin(min,max,maxTicks=9){const lo=Number(min),hi=Number(max);if(!(hi>lo&&lo>0))return[lo];const e0=Math.floor(Math.log10(lo)),e1=Math.ceil(Math.log10(hi)),all=[];for(let e=e0;e<=e1;e++)all.push(10**e);const stride=Math.max(1,Math.ceil(all.length/Math.max(2,maxTicks)));return stride>1?all.filter((_,i)=>i%stride===0):all}
// Log axes cannot show 0 or negatives: log(0) is -Infinity.
function axisLogUnusableValues(values){return(values||[]).filter(v=>{const n=Number(v);return !Number.isFinite(n)||n<=0})}
function axisLogBlockReason(values){
  if(!values||!values.length)return '当前没有可用于判断的数据';
  const bad=axisLogUnusableValues(values);if(!bad.length)return '';
  if(bad.some(v=>Number(v)===0))return '数据中包含 0，对数轴无法显示（log 0 无定义）';
  return '数据中包含负数或空值，对数轴无法显示';
}
function axisLogExtent(values,minOverride,maxOverride){
  const positive=(values||[]).map(Number).filter(v=>Number.isFinite(v)&&v>0);
  if(!positive.length)return null;
  const dmin=Math.min(...positive),dmax=Math.max(...positive);
  let lo=Number.isFinite(Number(minOverride))&&Number(minOverride)>0?Number(minOverride):10**Math.floor(Math.log10(dmin));
  let hi=Number.isFinite(Number(maxOverride))&&Number(maxOverride)>0?Number(maxOverride):10**Math.ceil(Math.log10(dmax));
  if(!(hi>lo))hi=lo*10;
  return{min:lo,max:hi};
}
// Read a "刻度间隔" field that may be empty (= automatic) or a string.
function axisStepFromSetting(raw){if(raw===null||raw===undefined||String(raw).trim()==='')return null;const n=Number(raw);return Number.isFinite(n)&&n>0?n:null}
function formatNumber(v,d=3){const n=Number(v);if(!Number.isFinite(n))return'—';if(Number(d)<=0)return Math.round(n).toString();return n.toFixed(d).replace(/(\.\d*?[1-9])0+$|\.0+$/,'$1')}
function formatP(p){if(!Number.isFinite(p))return'—';if(p<.001)return'<0.001';return p.toFixed(3)}function formatPText(p){return`p ${p<.001?'< 0.001':`= ${p.toFixed(3)}`}`}
function darken(hex,amount=.2){const h=hex.replace('#','');if(h.length!==6)return hex;const n=parseInt(h,16),r=(n>>16)&255,g=(n>>8)&255,b=n&255;return'#'+[r,g,b].map(v=>Math.round(v*(1-amount)).toString(16).padStart(2,'0')).join('')}
// 导出统一走这里：支持“另存为”选目录（Chromium 系浏览器），
// 其他浏览器或没有用户手势时自动退回浏览器默认下载目录。
const SSP_SAVE_MIME_EXT={'image/png':'png','image/svg+xml':'svg','image/tiff':'tiff','image/jpeg':'jpg','application/pdf':'pdf','application/postscript':'eps','text/csv':'csv','application/json':'json','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':'xlsx','application/vnd.openxmlformats-officedocument.wordprocessingml.document':'docx'};
function beginSavePicker(name,type){
  if(typeof window==='undefined'||typeof window.showSaveFilePicker!=='function')return null;
  const mime=String(type||'').split(';')[0].trim().toLowerCase(),ext=SSP_SAVE_MIME_EXT[mime]||'';
  const opts={suggestedName:name,id:'simplesciplot-export'};
  if(ext)opts.types=[{description:'SimpleSciPlot 导出',accept:{[mime]:['.'+ext]}}];
  try{return window.showSaveFilePicker(opts)}catch(_e){return null}
}
function fallbackDownload(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1200)}
async function saveViaPicker(pending,blob,name){
  if(pending){
    let handle=null;
    try{handle=await pending}catch(err){if(err&&err.name==='AbortError')return true}
    if(handle){
      try{const w=await handle.createWritable();await w.write(blob);await w.close();return true}
      catch(err){if(err&&err.name==='AbortError')return true}
    }
  }
  fallbackDownload(blob,name);return false;
}
function download(blob,name){saveViaPicker(beginSavePicker(name,blob&&blob.type),blob,name)}
// Excel 工作簿同样先转成 Blob 再走统一下载，这样也能选择保存位置。
function downloadWorkbook(wb,name){try{const buf=XLSX.write(wb,{bookType:'xlsx',type:'array'});download(new Blob([buf],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),name)}catch(_e){try{XLSX.writeFile(wb,name)}catch(_err){toast('Excel 导出失败')}}}
function csvCell(v){const s=String(v??'');return/[",\r\n]/.test(s)?`"${s.replace(/"/g,'""')}"`:s}
function safeFile(s){return String(s||'SimpleSciPlot').replace(/[\\/:*?"<>|]/g,'_').trim()||'SimpleSciPlot'}
function toast(text,duration){const el=$('#toast');el.textContent=text;el.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove('show'),duration||1900)}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}function escAttr(s){return esc(s)}
function cssEscape(s){return String(s).replace(/([:\.])/g,'\\$1')}

// ===== v0.5.0 通用图表库：模板、初步分析与首批通用图形 =====
const GALLERY_SCHEMAS={
  univariate:{name:'单变量长表',columns:['Group','Value'],description:'每行一个原始观测值。Group 可用于多组叠加或比较；只有一组时也保留 Group 列。组名末尾写 -1 / _1 / R1 / 重复1（如 A-1、A-2、A-3）会按 A 组的平行样本自动合并；完全相同的组名视为重复测定，都只显示一组 A。'},
  xy:{name:'XY 关系长表',columns:['Group','X','Y','Size'],description:'X、Y 为两个连续变量；Size 仅气泡图使用，普通散点图可以留空。Group 末尾带 -1 / _1 / R1 时按平行样本归入同一组。'},
  composition:{name:'组成数据长表',columns:['Category','Component','Value','Error'],description:'Category 为横坐标类别，Component 为类别内部组成；Error 为误差（SD/SE），用于堆叠图的误差棒，可留空；饼图可将 Category 全部填写为 Overall。列名写成 A-1、A-2、A-3 时视为 A 组的平行样本，堆叠图默认取平均并只画一根 A 柱子；完全相同的列名视为重复测定。'},
  matrix:{name:'多指标矩阵',columns:['Group','Moisture','pH','TBARS','Color_a','Texture'],description:'每行一个样本，每个数值指标占一列。用于相关性热图，并为后续 PCA、HCA 共用。列名末尾带 -1 / _1 / R1 的平行指标列会自动取平均合并为一列。'},
  radar:{name:'雷达图宽表',columns:['Group','Indicator 1','Indicator 2','Indicator 3','…'],description:'第一列始终是分组名 / 样品名，第一行其余列都是测得指标。导入时会自动把宽表转为雷达图数据；也兼容旧版 Group-Indicator-Value 长表。组名末尾带 -1 / _1 / R1 时按平行样本取平均合并为一组。'},
  volcano:{name:'差异分析长表',columns:['Feature','FC','logFC','Pvalue','Padj'],description:'每行一个特征（基因、代谢物、蛋白或指标）。Feature 为名称；FC 为原始差异倍数，logFC 为已取 log₂ 的值（二选一，只填 FC 会自动计算 log₂）；Pvalue 为原始 P 值；Padj 为校正 P 值 / FDR（可留空，留空时使用 Pvalue）。'},
  sankey:{name:'流向长表（桑基图）',columns:['Source','Target','Value','Layer','Group'],description:'每行一条流向：物质/能量/数量从 Source 流向 Target，Value 为流量，连线宽度与它成正比。Layer 可留空（按连接关系自动分层），填 1、2、3 表示该行的 Source 在第 1、2、3 层，Target 在下一层；Group 可留空，仅用于区分流向的分组（可选）。也支持矩阵宽表：第一列是来源、其余列是去向、单元格填流量（0 表示无流向），可直接粘贴两类关系矩阵。'}
};

const GALLERY_CHARTS=[
  {id:'hist',category:'数据分布',name:'直方图',schema:'univariate',desc:'观察连续数据的频数或概率密度分布，可按组叠加。'},
  {id:'kde',category:'数据分布',name:'核密度图 KDE',schema:'univariate',desc:'以平滑密度曲线显示分布形态、偏态和多峰特征。'},
  {id:'box',category:'数据分布',name:'箱线图',schema:'univariate',desc:'展示中位数、四分位数、须线与异常值，可叠加原始散点。'},
  {id:'violin',category:'数据分布',name:'小提琴图',schema:'univariate',desc:'结合核密度和箱线统计，同时观察分布形状与分位数。'},
  {id:'scatter',category:'变量关系',name:'回归散点图',schema:'xy',desc:'分析两个连续变量的关系，显示拟合线、95% 置信带、Pearson 相关与 R²。'},
  {id:'stacked',category:'组间比较',name:'堆叠条形图',schema:'composition',desc:'展示各类别内部组分构成，可切换原始值或百分比。'},
  {id:'pie',category:'组成比例',name:'饼图 / 圆环图',schema:'composition',desc:'展示少量组分占比。学术论文中应谨慎使用。'},
  {id:'heatmap',category:'多指标关系',name:'相关性热力图',schema:'matrix',desc:'计算数值指标的 Pearson 相关矩阵，并用色阶展示。'},
  {id:'radar',category:'综合评价',name:'雷达图',schema:'radar',desc:'同步比较多项感官或理化指标，可进行组内归一化。'},
  {id:'volcano',category:'差异分析',name:'火山图',schema:'volcano',desc:'同时展示变化幅度（log₂FC）与统计显著性（−log₁₀P），快速筛选组间差异显著的特征。'},
  {id:'sankey',category:'流向与过程',name:'桑基图',schema:'sankey',desc:'展示物质、能量或数量的多级流向与分流比例，连线宽度与流量成正比。'}
];
const GALLERY_GOALS=[
  {id:'dist',name:'看一组数据的分布',desc:'查看偏态、多峰、离群值或分布宽窄。',recommend:[{kind:'gallery',id:'box',reason:'最适合查看中位数、四分位数和异常值。'},{kind:'gallery',id:'violin',reason:'样本量较多时同时展示密度与分位数。'},{kind:'gallery',id:'hist',reason:'需要看频数分布和分箱时使用。'},{kind:'gallery',id:'kde',reason:'需要更平滑地观察分布形态时使用。'}]},
  {id:'compare',name:'比较不同处理组',desc:'看组间差异、离散程度和均值比较。',recommend:[{kind:'gallery',id:'box',reason:'优先推荐，信息量比柱状图更高。'},{kind:'gallery',id:'violin',reason:'适合样本量较多或想看分布形态时使用。'},{kind:'route',id:'bar',name:'分组柱状图',schema:'3平行×技术重复模板',reason:'均值±SD/SE 与显著性字母的常规论文图。'}]},
  {id:'trend',name:'看时间/浓度变化趋势',desc:'适用于储藏时间、处理浓度、温度变化等连续趋势。',recommend:[{kind:'route',id:'line',name:'折线图 / 误差棒折线图',schema:'3平行×技术重复模板',reason:'食品论文中最常见的动态变化图。'},{kind:'route',id:'curve',name:'平滑曲线图',schema:'连续趋势数据',reason:'数据点较密时用平滑曲线表达整体趋势。'},{kind:'route',id:'bar',name:'分组柱状图',schema:'3平行×技术重复模板',reason:'如果更想强调离散时点比较，也可用柱状图。'}]},
  {id:'diff',name:'筛选差异指标',desc:'从大量特征中挑出组间变化显著的目标。',recommend:[{kind:'gallery',id:'volcano',reason:'差异分析结果的标准图：横轴看变化幅度，纵轴看显著性。'},{kind:'route',id:'bar',name:'分组柱状图',schema:'3平行×技术重复模板',reason:'已选定少数指标后，再用柱状图展示均值±误差。'}]},
  {id:'relation',name:'分析变量之间的关系',desc:'看两个或多个指标是否相关。',recommend:[{kind:'gallery',id:'scatter',reason:'两个连续变量关系的首选图。'},{kind:'gallery',id:'heatmap',reason:'要同时查看多个指标相关性矩阵时使用。'}]},
  {id:'multi',name:'做综合评价或样本区分',desc:'多个指标共同分析样本差异与综合表现。',recommend:[{kind:'gallery',id:'radar',reason:'多指标综合展示，适合感官或理化综合评价。'},{kind:'gallery',id:'heatmap',reason:'多个指标的高低模式与相关关系。'},{kind:'view',id:'multivar',name:'PCA / PLS-DA',schema:'多指标矩阵',reason:'需要更正式的多元统计区分样本时进入高级分析。'},{kind:'view',id:'cluster',name:'HCA / 热图',schema:'多指标矩阵',reason:'查看样品或指标的聚类关系。'}]},
  {id:'composition',name:'看组分构成或占比',desc:'比较配方、组分或构成比例。',recommend:[{kind:'gallery',id:'stacked',reason:'论文中优先使用堆叠条形图展示组分构成。'},{kind:'gallery',id:'sankey',reason:'需要展示原料→加工→产品的多级流向与分流比例时使用。'},{kind:'gallery',id:'pie',reason:'仅类别较少时可用，学术论文谨慎使用。'}]}
];

function bindGallery(){
  $('#galleryDownloadXlsx')?.addEventListener('click',downloadGalleryXlsx);
  $('#galleryDownloadCsv')?.addEventListener('click',downloadGalleryCsv);
  $('#galleryLoadDemo')?.addEventListener('click',loadGalleryDemo);
  $('#galleryChooseFile')?.addEventListener('click',()=>$('#galleryFileInput').click());
  $('#galleryFileInput')?.addEventListener('change',e=>{if(e.target.files[0])handleGalleryFile(e.target.files[0])});
  $('#galleryClearData')?.addEventListener('click',()=>{state.gallery.rows=[];state.gallery.analysis=null;state.gallery.sourceName='';renderGallery()});
  $('#galleryExportSvg')?.addEventListener('click',exportGallerySvg);
  $('#galleryExportPng')?.addEventListener('click',exportGalleryPng);
  $('#galleryShowAll')?.addEventListener('click',()=>{state.gallery.showAll=!state.gallery.showAll;renderGallery()});
  $('#galleryOpenStudio')?.addEventListener('click',()=>{state.workflow.goal=state.gallery.goal;setWorkflowChart(state.gallery.type,{keepData:true});state.chart.mode='gallery';showView('chart')});
}

function galleryDef(){return GALLERY_CHARTS.find(x=>x.id===state.gallery.type)||GALLERY_CHARTS[2]}
function gallerySchema(){return GALLERY_SCHEMAS[galleryDef().schema]}
// v0.21.0: stacked bar templates, the inline editor and the preview table all
// use this wide layout (one row per category). v0.22.0 dropped the Total
// helper column per user request; a Total column in imported data is still
// recognised and never parsed into a component segment.
function compositionWideHeaders(){
  return ['Category','Component 1','Component 2','Component 3','Component 4','Component 5'];
}
function inlineEditorColumns(){
  if(galleryDef().id!=='stacked')return gallerySchema().columns;
  const comps=[...new Set(state.gallery.rows.map(r=>r.Component))].filter(Boolean);
  // Wide layout: reuse the real component names when data already exists,
  // otherwise fall back to the template's Component 1..N headers. No Total.
  return comps.length?['Category',...comps]:compositionWideHeaders();
}
function galleryGoal(){return GALLERY_GOALS.find(x=>x.id===state.gallery.goal)||GALLERY_GOALS[1]}
function galleryRecommendations(){return galleryGoal().recommend}
function matchesGoal(chartId){return galleryRecommendations().some(x=>x.kind==='gallery'&&x.id===chartId)}

function renderGallery(){
  if(!$('#galleryChartList'))return;
  const goal=galleryGoal();
  $('#galleryShowAll').textContent=state.gallery.showAll?'只看推荐图形':'显示全部图形';
  $('#galleryGoalChips').innerHTML=GALLERY_GOALS.map(g=>`<button class="goal-chip ${state.gallery.goal===g.id?'active':''}" data-gallery-goal="${g.id}"><b>${esc(g.name)}</b><span>${esc(g.desc)}</span></button>`).join('');
  $$('[data-gallery-goal]').forEach(btn=>btn.addEventListener('click',()=>{state.gallery.goal=btn.dataset.galleryGoal;state.gallery.showAll=false;const rec=galleryRecommendations().find(x=>x.kind==='gallery'); if(rec){state.gallery.type=rec.id; resetGallerySettings();} renderGallery()}));
  $('#galleryRecommendList').innerHTML=galleryRecommendations().map(item=>{
    const name=item.kind==='gallery'?(GALLERY_CHARTS.find(x=>x.id===item.id)?.name||item.id):item.name;
    const schema=item.kind==='gallery'?(GALLERY_SCHEMAS[(GALLERY_CHARTS.find(x=>x.id===item.id)||{}).schema]?.name||''):(item.schema||'');
    const badge=item.kind==='gallery'?'推荐图形':item.kind==='route'?'已有实验图':'高级分析';
    return `<div class="recommend-card ${item.kind}"><span class="recommend-badge">${badge}</span><h3>${esc(name)}</h3><p>${esc(item.reason)}</p><small>${esc(schema)}</small><div class="recommend-actions">${item.kind==='gallery'?`<button class="primary" data-gallery-type="${item.id}">选择此图</button>`:item.kind==='route'?`<button class="primary" data-route-chart="${item.id}">进入绘图</button>`:`<button class="secondary" data-route-view="${item.id}">打开模块</button>`}</div></div>`;
  }).join('');
  const categories=[...new Set(GALLERY_CHARTS.map(x=>x.category))];
  const filtered=state.gallery.showAll?GALLERY_CHARTS:GALLERY_CHARTS.filter(x=>matchesGoal(x.id));
  $('#galleryChartList').innerHTML=categories.map(cat=>{
    const items=filtered.filter(x=>x.category===cat);
    if(!items.length)return '';
    return `<div class="gallery-category"><b>${esc(cat)}</b>${items.map(x=>`<button data-gallery-type="${x.id}" class="gallery-chart-button ${state.gallery.type===x.id?'active':''}"><span>${esc(x.name)}</span><small>${esc(GALLERY_SCHEMAS[x.schema].name)}</small></button>`).join('')}</div>`;
  }).join('')+`<div class="gallery-category"><b>已有实验图</b><button data-route-chart="line" class="gallery-chart-button"><span>折线图 / 误差线图</span><small>3平行×技术重复模板</small></button><button data-route-chart="curve" class="gallery-chart-button"><span>平滑曲线图</span><small>连续趋势数据</small></button><button data-route-chart="bar" class="gallery-chart-button"><span>分组柱状图</span><small>ANOVA 与显著性字母</small></button></div>`;
  $$('[data-gallery-type]').forEach(btn=>btn.addEventListener('click',()=>{state.gallery.type=btn.dataset.galleryType;state.workflow.goal=state.gallery.goal;setWorkflowChart(btn.dataset.galleryType);resetGallerySettings();renderGallery()}));
  $$('[data-route-chart]').forEach(btn=>btn.addEventListener('click',()=>{state.workflow.goal=state.gallery.goal;setWorkflowChart(btn.dataset.routeChart,{keepData:true});const has=state.rawData.length;if(has)showView('chart');else{toast('请先在数据导入步骤加载当前项目模板。');showView('data')}}));
  $$('[data-route-view]').forEach(btn=>btn.addEventListener('click',()=>showView(btn.dataset.routeView)));
  const def=galleryDef(),schema=gallerySchema();
  $('#galleryCategory').textContent=def.category;
  $('#galleryTitle').textContent=def.name;
  $('#galleryDescription').textContent=def.desc;
  $('#gallerySchemaBadge').textContent=schema.name;
  $('#galleryTemplateDescription').textContent=schema.description;
  $('#galleryColumnChips').innerHTML=schema.columns.map(c=>`<span>${esc(c)}</span>`).join('');
  $('#galleryDataStatus').textContent=state.gallery.rows.length?`${state.gallery.sourceName||'数据'} · ${state.gallery.rows.length} 行`:'尚未导入数据';
  analyzeGalleryData();
  renderGalleryAnalysis();
  renderGallerySettings();
  renderGalleryChart();
}

function resetGallerySettings(){
  const def=galleryDef(),s=state.gallery.settings;
  s.title=def.name;s.titleVisible=true;s.subtitle='';s.subtitleEnabled=false;s.xTitle=def.schema==='xy'?'X':def.schema==='composition'?'Category':'';s.yTitle=def.schema==='xy'?'Y':def.schema==='univariate'?'Value':def.id==='stacked'?'Value':'';
  s.normalize=false;s.donut=false;s.orientation='vertical';s.showRegression=true;s.showCorrelation=true;s.heatmapShowValues=true;
  // v1.9.119：切换图形时先给所有系列一个可见的默认线宽 2。
  // 之前从饼图（lineWidth=0）切到雷达图会沿用 0，导致雷达多边形整条线看不见。
  s.lineWidth=2;
  // v1.9.113：切换图形时图例符号回到“自动”。旧默认值会把“点线”存进项目，
  // 之后反复导入数据都沿用点线，柱状/饼图图例看起来就是错的。
  s.legendSymbol='auto';
  // 饼图默认不加描边：旧版渲染把未设置的边框画成白色分隔线，会和用户自己设置的边框冲突。
  if(def.id==='pie'){s.lineWidth=0;s.pieLabelMode='inside';s.pie3d=false;s.pieBorderWidth=0;s.pieBorderColor='';state.gallery.pieLabelPos={};state.gallery.pieOutLabelPos={};}
  if(def.id==='radar'){s.title='Radar chart';s.titleVisible=false;s.legendOrientation='horizontal';s.legendColumns=3;s.legendX=78;s.legendY=45;s.radarFill=true;s.radarShowMarkers=true;s.radarLevels=4;s.radarMin='auto';s.radarMax='auto';s.radarLabelOffset=32;s.radarShowTickLabels=true;s.radarTickDecimals='auto';s.radarTickLabelSize=11;s.radarTickLabelPosition='top';s.radarTickLabelOffset=10;s.radarTheme='rose';s.radarGradientMode='radial';s.radarGridColor='#c8aebc';s.radarSpokeColor='#9e8794';s.radarGridWidth=.9;s.radarSpokeWidth=1.15;s.radarBandMode='theme-gradient';s.radarSmartHighlight=true;s.radarHighlightThreshold=0;s.radarHighlightStrength=.24;}
  if(def.id==='sankey'){s.title='Sankey diagram';s.titleVisible=false;s.legend=false;s.legendOrientation='vertical';s.legendColumns=1;s.legendX=78;s.legendY=52;s.sankeyLinkColorMode='source';s.sankeyLinkOpacity=.35;s.sankeyNodeFillMode='layer';s.sankeyNodeOrder='input';s.sankeyNodeWidth=16;s.sankeyNodePadding=16;s.sankeyCurvature=.5;s.sankeyShowNodeName=true;s.sankeyShowNodeValue=false;s.sankeyShowLinkValue=false;s.sankeyShowLayerTitles=true;s.sankeyLayerTitles='';s.sankeyNodeNameSize=12;s.sankeyNodeValueSize=10;s.sankeyLinkValueDecimals=1;}
  s.heatmapCluster='none';s.heatmapShowDendrogram=false;state.gallery.seriesStyles={};applyGalleryStylePreset(state.gallery.type||def.id);state.gallery.selected=def.id==='radar'?'radar-grid':def.id==='sankey'?'sankey-layout':'title';state.gallery.selectedSeries=0;
}

function galleryTemplateRows(type=state.gallery.type){
  if(['hist','kde','box','violin'].includes(type))return [
    {Group:'Control',Value:5.42},{Group:'Control',Value:5.55},{Group:'Control',Value:5.61},
    {Group:'Treatment A',Value:5.74},{Group:'Treatment A',Value:5.81},{Group:'Treatment A',Value:5.88},
    {Group:'Treatment B',Value:5.63},{Group:'Treatment B',Value:5.70},{Group:'Treatment B',Value:5.76}
  ];
  if(type==='scatter')return Array.from({length:15},(_,i)=>({Group:i<8?'Control':'Treatment',X:Number((1+i*.45).toFixed(2)),Y:Number((2.1+i*.34+(i%3-.8)*.18).toFixed(2)),Size:''}));
  if(type==='stacked')return [
    {Category:'0 d',Component:'Protein',Value:22,Error:1.4},{Category:'0 d',Component:'Fat',Value:12,Error:1.1},{Category:'0 d',Component:'Moisture',Value:66,Error:2.2},
    {Category:'5 d',Component:'Protein',Value:23,Error:1.6},{Category:'5 d',Component:'Fat',Value:13,Error:1.2},{Category:'5 d',Component:'Moisture',Value:64,Error:2.5},
    {Category:'10 d',Component:'Protein',Value:24,Error:1.5},{Category:'10 d',Component:'Fat',Value:14,Error:1.3},{Category:'10 d',Component:'Moisture',Value:62,Error:2.0}
  ];
  if(type==='pie')return [{Category:'Overall',Component:'Protein',Value:22},{Category:'Overall',Component:'Fat',Value:14},{Category:'Overall',Component:'Moisture',Value:60},{Category:'Overall',Component:'Ash',Value:4}];
  if(type==='heatmap')return Array.from({length:12},(_,i)=>({Group:i<6?'Control':'Treatment',Moisture:Number((72-i*.35+(i%2)*.2).toFixed(2)),pH:Number((5.55+i*.035).toFixed(2)),TBARS:Number((.21+i*.045).toFixed(3)),Color_a:Number((12.2-i*.25).toFixed(2)),Texture:Number((34+i*1.8).toFixed(2))}));
  if(type==='radar')return [
    {Group:'Control',Color:6.2,Aroma:6.5,Taste:5.8,Tenderness:6.7,Juiciness:6.1,'Overall acceptability':6.3},
    {Group:'Treatment A',Color:7.5,Aroma:7.2,Taste:7.0,Tenderness:7.8,Juiciness:7.4,'Overall acceptability':7.6},
    {Group:'Treatment B',Color:8.1,Aroma:7.9,Taste:7.7,Tenderness:8.3,Juiciness:8.0,'Overall acceptability':8.2}
  ];
  if(type==='volcano')return [
    {Feature:'Limonene',FC:6.2,logFC:'',Pvalue:0.00004,Padj:0.0003},
    {Feature:'Linalool',FC:4.8,logFC:'',Pvalue:0.0002,Padj:0.0012},
    {Feature:'Hexanal',FC:3.1,logFC:'',Pvalue:0.0011,Padj:0.006},
    {Feature:'Eugenol',FC:2.6,logFC:'',Pvalue:0.0035,Padj:0.014},
    {Feature:'Myrcene',FC:2.2,logFC:'',Pvalue:0.008,Padj:0.03},
    {Feature:'Vanillin',FC:1.7,logFC:'',Pvalue:0.021,Padj:0.06},
    {Feature:'Furfural',FC:1.3,logFC:'',Pvalue:0.11,Padj:0.18},
    {Feature:'Acetoin',FC:1.1,logFC:'',Pvalue:0.42,Padj:0.51},
    {Feature:'Nonanal',FC:0.95,logFC:'',Pvalue:0.63,Padj:0.7},
    {Feature:'Ethyl acetate',FC:0.42,logFC:'',Pvalue:0.0009,Padj:0.005},
    {Feature:'1-Octen-3-ol',FC:0.33,logFC:'',Pvalue:0.00003,Padj:0.0002},
    {Feature:'Acetaldehyde',FC:0.27,logFC:'',Pvalue:0.0006,Padj:0.0035},
    {Feature:'Diacetyl',FC:0.22,logFC:'',Pvalue:0.004,Padj:0.016},
    {Feature:'Dimethyl sulfide',FC:0.18,logFC:'',Pvalue:0.017,Padj:0.05},
    {Feature:'Acetic acid',FC:0.5,logFC:'',Pvalue:0.07,Padj:0.12},
    {Feature:'Maltol',FC:0.72,logFC:'',Pvalue:0.24,Padj:0.32},
    {Feature:'Pyrazine',FC:1.05,logFC:'',Pvalue:0.55,Padj:0.62},
    {Feature:'Octanoic acid',FC:0.88,logFC:'',Pvalue:0.78,Padj:0.82}
  ];
  // v1.9.168：桑基图示例按“原料 → 前处理 → 成型 → 干燥/油炸 → 成品”五层组织，
  // 每个节点进出流量守恒（允许少量损耗支路），便于直接替换成自己的数据。
  if(type==='sankey')return [
    {Source:'Raw material',Target:'Cleaning',Value:100,Layer:1,Group:'Pretreatment'},
    {Source:'Raw material',Target:'Sorting',Value:32,Layer:1,Group:'Pretreatment'},
    {Source:'Cleaning',Target:'Cutting',Value:96,Layer:2,Group:'Processing'},
    {Source:'Cleaning',Target:'Cleaning loss',Value:4,Layer:2,Group:'Loss'},
    {Source:'Sorting',Target:'Cutting',Value:30,Layer:2,Group:'Processing'},
    {Source:'Cutting',Target:'Drying',Value:74,Layer:3,Group:'Processing'},
    {Source:'Cutting',Target:'Frying',Value:52,Layer:3,Group:'Processing'},
    {Source:'Drying',Target:'Packing',Value:66,Layer:4,Group:'Product'},
    {Source:'Drying',Target:'Drying loss',Value:8,Layer:4,Group:'Loss'},
    {Source:'Frying',Target:'Packing',Value:46,Layer:4,Group:'Product'},
    {Source:'Frying',Target:'Frying loss',Value:6,Layer:4,Group:'Loss'}
  ];
  return [];
}

function downloadGalleryXlsx(){
  if(!window.XLSX){downloadGalleryCsv();toast('Excel 组件未加载，已下载 CSV 模板');return}
  const def=galleryDef(),schema=gallerySchema(),wb=XLSX.utils.book_new();
  let ws,guide;
  if(def.id==='radar'){
    const rows=galleryTemplateRows();
    const headers=Object.keys(rows[0]||{Group:'Sample','Indicator 1':'','Indicator 2':''});
    ws=XLSX.utils.json_to_sheet(rows,{header:headers});
    ws['!cols']=headers.map(c=>({wch:Math.max(14,String(c).length+4)}));
    guide=XLSX.utils.aoa_to_sheet([
      ['SimpleSciPlot Studio Chart Template'],['Chart type','Radar chart'],['Template structure','The first column contains group or sample names. Every remaining header in the first row is a measured variable.'],['Entry rule','Enter values directly in the wide table. SimpleSciPlot automatically treats the first column as Group and converts every numeric column into a radar dimension.'],
      ['Compatibility','Legacy Group / Indicator / Value long tables are still supported.'],['Numeric columns','Use numeric values only; missing values may be left blank.'],['Group column','Keep group names consistent and avoid extra spaces.']
    ]);
  }else{
    const empty=galleryTemplateRows().map(r=>Object.fromEntries(schema.columns.map(c=>[c,r[c]??''])));
    ws=XLSX.utils.json_to_sheet(empty,{header:schema.columns});
    ws['!cols']=schema.columns.map(c=>({wch:Math.max(13,c.length+4)}));
    guide=XLSX.utils.aoa_to_sheet([
      ['SimpleSciPlot Studio Chart Template'],['Chart type',workflowChartEnglishLabel(def.id)],['Template structure',gallerySchemaEnglishName(def.schema)],['Entry rule','Enter raw observations. SimpleSciPlot also accepts common wide-table layouts when the first column identifies the group, category, sample, or X variable.'],...(def.id==='sankey'?[['Matrix layout','A wide matrix is also accepted: first column = source, remaining columns = targets, cell = flow value. A zero or blank cell means no flow; no need to split it into a long table.']]:[]),['Error bars','Stacked bars read the Error column (long table) or a wide-table Error total column.'],
      ['Important','Do not place mean ± SD in a single numeric cell.'],['Numeric columns','Use numeric values only; missing values may be left blank.'],['Grouping','Same column name = replicate measurement (merged automatically). Names ending in -1 / -2 / -3 (for example A-1, A-2, A-3) are independent parallels of group A; stacked bars average them and label the bar A.']
    ]);
  }
  // v0.21.0: stacked bars are exported as a wide table; this replaces the
  // generic long-table template generated above.
  if(def.id==='stacked'){
    const headers=compositionWideHeaders();
    ws=XLSX.utils.aoa_to_sheet([headers,headers.map(()=>'')]);
    ws['!cols']=headers.map(c=>({wch:Math.max(13,c.length+4)}));
    guide=XLSX.utils.aoa_to_sheet([
      ['SimpleSciPlot Studio Chart Template'],['Chart type','Stacked bar chart'],['Template structure','Composition wide table'],['Entry rule','One row per category. Each remaining column is one bar (component/group) and holds its raw value.'],
      ['Parallel samples','Write A-1 / A-2 / A-3 for parallel samples of group A. By default they are averaged into one bar labelled A; switch 平行样本处理 to 分别显示 to plot every parallel separately.'],
      ['Error bars','Choose the error source in 误差棒与数值标注: SD/SEM computed from parallels, manually filled cell by cell, or the Error column.'],['Compatibility','Legacy Category / Component / Value long tables are still supported; a helper Total column is never plotted.'],['Numeric columns','Use numeric values only; missing values may be left blank.'],['Category column','Keep category names consistent and avoid extra spaces.']
    ]);
  }
  guide['!cols']=[{wch:18},{wch:85}];
  XLSX.utils.book_append_sheet(wb,ws,'Data');XLSX.utils.book_append_sheet(wb,guide,'Instructions');
  downloadWorkbook(wb,`SimpleSciPlot_${safeFile(workflowChartEnglishLabel(def.id))}_${safeFile(gallerySchemaEnglishName(def.schema))}.xlsx`);toast('图表模板已生成');
}
function downloadGalleryCsv(){
  const def=galleryDef(),schema=gallerySchema(),rows=galleryTemplateRows(),headers=def.id==='radar'?Object.keys(rows[0]||{Group:'Sample'}):(def.id==='stacked'?compositionWideHeaders():schema.columns);
  // v0.21.0: the stacked template is wide (one row per category); rows here are
  // long-table sample data, so only the header (plus one empty row) is written.
  const body=def.id==='stacked'?[headers.map(()=>'')]:rows.map(r=>headers.map(c=>r[c]??''));
  const csv='\ufeff'+[headers,...body].map(row=>row.map(csvCell).join(',')).join('\r\n');
  download(new Blob([csv],{type:'text/csv;charset=utf-8'}),`SimpleSciPlot_${safeFile(workflowChartEnglishLabel(def.id))}_template.csv`);toast('CSV 模板已生成');
}
function volcanoDemoRows(){
  let seed=20251126;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
  const gauss=()=>{let u=0,v=0;while(!u)u=rnd();while(!v)v=rnd();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v)};
  const names=['Limonene','Linalool','Hexanal','Eugenol','Myrcene','Vanillin','Furfural','Acetoin','Nonanal','Ethyl acetate','1-Octen-3-ol','Acetaldehyde','Diacetyl','Dimethyl sulfide','Acetic acid','Maltol','Pyrazine','Octanoic acid','Geraniol','Nerol','Terpinen-4-ol','α-Terpineol','Citral','Decanal','Benzaldehyde','Phenylacetaldehyde','2-Phenylethanol','γ-Butyrolactone','δ-Decalactone','γ-Nonalactone','Methyl salicylate','Anethole','Carvacrol','Thymol','Camphor','β-Pinene','α-Pinene','Sabinene','Camphene','Limonene oxide','Hexyl acetate','Butyl acetate','Isoamyl acetate','Ethyl butyrate','Ethyl hexanoate','Methyl butyrate','Propyl acetate','Furan'];
  const rows=[];
  for(let i=0;i<1200;i++){
    let x=gauss()*1.05,y=Math.abs(x)*1.15+Math.abs(gauss())*.75-.12;
    if(rnd()<.05)y+=1.6;
    if(rnd()<.04)x*=.35;
    y=Math.max(.02,Math.min(7.2,y));x=Math.max(-6,Math.min(6,x));
    const base=names[i%names.length],round=Math.floor(i/names.length)+1;
    rows.push({Feature:round>1?`${base} ${round}`:base,FC:Number(Math.pow(2,x).toFixed(3)),logFC:'',Pvalue:Number(Math.pow(10,-y).toPrecision(4)),Padj:Number(Math.min(1,Math.pow(10,-y)*2.4).toPrecision(4))});
  }
  return rows;
}
function loadGalleryDemo(){let rows=galleryDef().id==='volcano'?volcanoDemoRows():galleryTemplateRows();const sch=galleryDef().schema;if(['radar','volcano','sankey'].includes(sch))rows=normalizeGalleryRows(rows,sch);state.gallery.rows=rows;state.gallery.sourceName='内置示例';renderGallery();toast('已载入示例数据')}

async function handleGalleryFile(file){
  try{
    let rows;if(/\.(csv|tsv)$/i.test(file.name))rows=parseDelimited(await file.text());else{
      if(!window.XLSX)throw new Error('Excel 组件未加载');const wb=XLSX.read(await file.arrayBuffer(),{type:'array'});rows=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{defval:''});
    }
    const normalized=normalizeGalleryRows(rows,galleryDef().schema);if(!normalized.length)throw new Error('没有读取到符合模板的有效数据');
    state.gallery.rows=normalized;state.gallery.sourceName=file.name;renderGallery();toast(`已导入 ${normalized.length} 行数据`);
  }catch(err){toast(err.message||'数据导入失败')}
}
function pickAlias(row,aliases){const keys=Object.keys(row);for(const a of aliases){const key=keys.find(k=>String(k).trim().toLowerCase()===a.toLowerCase());if(key!=null)return row[key]}return''}
function numOrNull(v){if(v==null||String(v).trim()==='')return null;const n=Number(String(v).trim());return Number.isFinite(n)?n:null}
// v1.9.136：所有模板统一识别列名末尾的 -1 / _1 / R1 / 重复1 为同一组的平行样本；
// 完全相同的列名/组名视为重复测定。两者都按平均值合并，默认只画一组。
const GALLERY_PARALLEL_RE=/^(.*?)(?:[\s_\-–—]+)(?:R|Rep(?:licate)?|重复)?\s*(\d+)$/i;
function galleryParallelBase(name){
  const raw=String(name??'').trim();
  const dup=raw.match(/^(.*)_(\d+)$/);
  const base=dup&&String(dup[1]||'').trim()?dup[1].trim():raw;
  const m=base.match(GALLERY_PARALLEL_RE);
  return m&&String(m[1]||'').trim()?m[1].trim():raw;
}
function galleryAverageByKey(rows,keyFn,buildFn){
  const acc=new Map();
  rows.forEach(r=>{const key=keyFn(r);if(!acc.has(key))acc.set(key,[]);acc.get(key).push(r)});
  return [...acc.values()].map(buildFn);
}
function normalizeGalleryRows(rows,schema){
  const textKey=(k)=>String(k??'').trim();
  const firstKey=(r)=>Object.keys(r||{})[0];
  if(schema==='radar'){
    const out=[];
    const finish=()=>galleryAverageByKey(out,r=>`${galleryParallelBase(r.Group)}\u0001${r.Indicator}`,rs=>({Group:galleryParallelBase(rs[0].Group),Indicator:rs[0].Indicator,Value:rs.reduce((s,r)=>s+Number(r.Value),0)/rs.length})).filter(r=>r.Group&&r.Indicator&&r.Value!=null);
    rows.forEach((r,i)=>{
      const group=String(pickAlias(r,['Group','Sample','Sample name','Treatment','Condition','组别','处理','分组','样品','样品名','样本','样本名'])||'').trim();
      const indicator=String(pickAlias(r,['Indicator','Variable','Metric','指标','变量'])||'').trim();
      const longValue=numOrNull(pickAlias(r,['Value','Score','Measurement','数值','评分','值']));
      if(group&&indicator&&longValue!=null){out.push({Group:group,Indicator:indicator,Value:longValue});return;}
    });
    if(out.length)return finish();
    const keys=Object.keys(rows[0]||{});
    if(rows.length>keys.length){
      const indCol=keys[0],groups=keys.slice(1);
      const buckets=new Map();
      groups.forEach(g=>{const b=galleryParallelBase(textKey(g));if(!buckets.has(b))buckets.set(b,[]);buckets.get(b).push(g)});
      rows.forEach(r=>{const ind=String(r[indCol]??'').trim();buckets.forEach((cols,base)=>{const vals=cols.map(g=>numOrNull(r[g])).filter(v=>v!=null);if(ind&&vals.length)out.push({Group:base,Indicator:ind,Value:mean(vals)})})});
    }else{
      rows.forEach((r,i)=>{const gKey=keys.find(k=>['group','sample','sample name','treatment','condition','组别','处理','分组','样品','样品名','样本','样本名'].includes(textKey(k).toLowerCase()))||firstKey(r);const gName=String(r[gKey]??`Group ${i+1}`).trim();keys.forEach(k=>{if(k===gKey)return;const v=numOrNull(r[k]);if(v!=null)out.push({Group:gName,Indicator:textKey(k),Value:v})})});
    }
    return finish();
  }
  if(schema==='volcano'){
    const out=[];
    rows.forEach((r,i)=>{
      const feature=String(pickAlias(r,['Feature','Gene','Symbol','Name','ID','Metabolite','Protein','特征','名称','基因','代谢物','蛋白','指标'])||'').trim()||`Feature ${i+1}`;
      const fc=numOrNull(pickAlias(r,['FC','FoldChange','Fold Change','Fold change','Ratio','倍数','差异倍数','变化倍数']));
      let logfc=numOrNull(pickAlias(r,['logFC','Log2FC','log2FC','log2FC值','log2(FC)','log2FC (log2)']));
      if(logfc==null&&fc!=null&&fc>0)logfc=Math.log2(fc);
      const p=numOrNull(pickAlias(r,['Pvalue','P-value','pvalue','p-value','P','rawP','原始p值','P值']));
      const padj=numOrNull(pickAlias(r,['Padj','AdjP','Adjusted P','FDR','qvalue','q-value','q值','校正p值','校正P值']));
      if(logfc!=null&&p!=null)out.push({Feature:feature,logFC:logfc,Pvalue:p,Padj:padj});
    });
    return out.filter(r=>Number.isFinite(r.logFC)&&Number.isFinite(r.Pvalue));
  }
  if(schema==='sankey'){
    const keys=Object.keys(rows[0]||{});
    const findKey=list=>{for(const a of list){const k=keys.find(x=>String(x).trim().toLowerCase()===a.toLowerCase());if(k!=null)return k}return null};
    const sourceKey=findKey(['source','from','origin','start','来源','起点','源','上游']);
    const targetKey=findKey(['target','to','destination','end','去向','终点','汇','下游']);
    const dedupe=arr=>{const acc=new Map();arr.forEach(r=>{const k=`${r.Source}\u0001${r.Target}\u0001${r.Layer}\u0001${r.Group}`;if(acc.has(k))acc.get(k).Value+=r.Value;else acc.set(k,{...r})});return[...acc.values()]};
    // 矩阵宽表：第一列（或 Source 列）是来源，其余数值列是去向，单元格即流量。
    // 这样可以直接把文章里的 10×8 关系矩阵粘进来，无需先拆成长表。
    if(!targetKey){
      const matrixSource=sourceKey||keys[0];
      const valueKeys=keys.filter(k=>k!==matrixSource&&!/^(layer|stage|step|level|group|category|note|层|阶段|层级|分组|类别|备注)$/i.test(String(k).trim())&&rows.some(r=>numOrNull(r[k])!=null));
      if(!matrixSource||!valueKeys.length)return[];
      const out=[];
      rows.forEach(r=>{
        const src=String(r[matrixSource]??'').trim();
        if(!src)return;
        valueKeys.forEach(k=>{const v=numOrNull(r[k]);if(v!=null&&v>0)out.push({Source:src,Target:String(k).trim(),Value:v,Layer:'',Group:''})});
      });
      return dedupe(out);
    }
    const out=[];
    rows.forEach(r=>{
      const source=String(pickAlias(r,['Source','From','Origin','Start','来源','起点','源','上游'])||'').trim();
      const target=String(pickAlias(r,['Target','To','Destination','End','去向','终点','汇','下游'])||'').trim();
      const value=numOrNull(pickAlias(r,['Value','Flow','Amount','Weight','Count','流量','数量','值','数值','质量','能量']));
      const layer=numOrNull(pickAlias(r,['Layer','Stage','Step','Level','层','阶段','层级']));
      if(!source||!target||source===target||value==null||value<=0)return;
      out.push({Source:source,Target:target,Value:value,Layer:layer==null?'':Math.max(1,Math.round(layer)),Group:String(pickAlias(r,['Group','Category','Path','分组','类别','路径'])||'').trim()});
    });
    return dedupe(out);
  }
  if(schema==='univariate'){
    const out=[];
    rows.forEach((r,i)=>{
      const val=numOrNull(pickAlias(r,['Value','Measurement','Result','数值','测定值','值']));
      if(val!=null){out.push({SampleID:String(pickAlias(r,['SampleID','Sample','ID','样品编号','样本编号'])||`S${i+1}`),Group:String(pickAlias(r,['Group','Treatment','Condition','组别','分组','处理'])||'All'),Value:val});return;}
      const keys=Object.keys(r||{}),gKey=keys.find(k=>['group','treatment','condition','sample','sample name','组别','分组','处理','样品','样本'].includes(textKey(k).toLowerCase()))||firstKey(r),g=String(r[gKey]??`Group ${i+1}`).trim();
      keys.forEach(k=>{if(k===gKey)return;const v=numOrNull(r[k]);if(v!=null)out.push({SampleID:`${g}-${textKey(k)}`,Group:g,Value:v})});
    });
    // 平行样本/同名组按平均值合成一组，盒图、小提琴图、直方图、KDE 都只画一组。
    return out.map(r=>({...r,Group:galleryParallelBase(r.Group)}));
  }
  if(schema==='composition'){
    const out=[];
    rows.forEach((r,i)=>{
      const v=numOrNull(pickAlias(r,['Value','Amount','Percent','数值','含量','比例'])),comp=String(pickAlias(r,['Component','Composition','组分','成分','系列'])||'').trim();
      if(comp&&v!=null){out.push({Category:String(pickAlias(r,['Category','Sample','Time','Condition','类别','时间','横坐标'])||'Overall'),Component:comp,Value:v,Error:numOrNull(pickAlias(r,['Error','SD','SE','Std','StdDev','误差','标准差','标准误']))});return;}
      const keys=Object.keys(r||{}),cKey=keys.find(k=>['category','sample','time','condition','类别','时间','横坐标'].includes(textKey(k).toLowerCase()))||firstKey(r),cat=String(r[cKey]??`Category ${i+1}`).trim();
      // v0.21.0: wide-table composition data (Category + Component 1..N + Total).
      // Every numeric column becomes a component except the Category column and
      // the Total column (合计/总量/总计/sum) which is a helper sum, never a
      // segment. Blank header columns are ignored too.
      const errorKey=keys.find(k=>['error','sd','se','std','stddev','误差','标准差','标准误'].includes(textKey(k).toLowerCase())),rowError=errorKey?numOrNull(r[errorKey]):null;
      keys.forEach(k=>{if(k===cKey||k===errorKey)return;const kk=textKey(k);if(!kk)return;if(['total','合计','总量','总和','总计','sum'].includes(kk.toLowerCase()))return;const n=numOrNull(r[k]);if(n!=null)out.push({Category:cat,Component:kk,Value:n,totalError:rowError})});
    });
    // 饼图没有“平行/分别显示”开关，平行组分直接合并为平均值；堆叠图保留原始行，
    // 由堆叠模型负责合并、计算 SD 和“平行样本处理”切换。
    if(state.gallery.type==='pie'){
      return galleryAverageByKey(out,r=>`${r.Category}\u0001${galleryParallelBase(r.Component)}`,rs=>{
        const errs=rs.map(r=>r.Error).filter(v=>v!=null);
        return {...rs[0],Component:galleryParallelBase(rs[0].Component),Value:rs.reduce((s,r)=>s+Number(r.Value),0)/rs.length,Error:errs.length?errs.reduce((a,b)=>a+b,0)/errs.length:null};
      }).filter(r=>Number.isFinite(r.Value));
    }
    return out;
  }
  if(schema==='xy'){
    const out=[];
    rows.forEach((r,i)=>{
      const x=numOrNull(pickAlias(r,['X','Time','Wavelength','Concentration','Temperature','x','变量X','横坐标'])),y=numOrNull(pickAlias(r,['Y','Value','Response','y','变量Y','纵坐标']));
      if(x!=null&&y!=null){out.push({SampleID:String(pickAlias(r,['SampleID','Sample','ID','样品编号','样本编号'])||`S${i+1}`),Group:String(pickAlias(r,['Group','Treatment','Condition','组别','分组','处理'])||'All'),X:x,Y:y,Size:numOrNull(pickAlias(r,['Size','大小']))});return;}
      const keys=Object.keys(r||{}),xKey=keys.find(k=>['x','time','wavelength','concentration','temperature','变量x','横坐标'].includes(textKey(k).toLowerCase()))||firstKey(r),xv=numOrNull(r[xKey]);if(xv==null)return;
      keys.forEach(k=>{if(k===xKey)return;const yv=numOrNull(r[k]);if(yv!=null)out.push({SampleID:`S${i+1}-${textKey(k)}`,Group:textKey(k),X:xv,Y:yv,Size:null})});
    });
    // 散点保留每个点，只把 A-1 / A-2 / A-3 归到同一组 A。
    return out.map(r=>({...r,Group:galleryParallelBase(r.Group)}));
  }
  return rows.map((r,i)=>{
    const out={SampleID:String(pickAlias(r,['SampleID','Sample','ID','样品编号','样本编号'])||`S${i+1}`),Group:String(pickAlias(r,['Group','Treatment','Condition','组别','分组','处理'])||'All')};
    // 热图/相关矩阵：A-1、A-2、A-3 列按平均值合并为 A 列；同名数值列同样按重复取平均。
    const buckets=new Map();
    Object.keys(r).forEach(k=>{if(['sampleid','sample','id','样品编号','样本编号','group','treatment','condition','组别','分组','处理'].includes(textKey(k).toLowerCase()))return;const n=numOrNull(r[k]);if(n==null)return;const base=galleryParallelBase(textKey(k));if(!buckets.has(base))buckets.set(base,[]);buckets.get(base).push(n)});
    buckets.forEach((vals,base)=>{out[base]=vals.reduce((a,b)=>a+b,0)/vals.length});
    return out;
  }).filter(r=>Object.keys(r).some(k=>!['SampleID','Group'].includes(k)&&Number.isFinite(r[k])));
}

function analyzeVolcano(rows){return {hasPadj:rows.some(r=>r.Padj!=null),total:rows.length}}
// ===== v1.9.168 桑基图：分层、节点排序、流量守恒 =====
// 参考 d3-sankey 的通用做法：节点高度取 max(入流量, 出流量)，同层节点按相邻层
// 的平均位置（重心）排序以减少连线交叉，连线从节点边缘按流量比例依次排开。
function sankeyLayerLabels(layerCount){
  const titles=String(state.gallery.settings.sankeyLayerTitles||'').split(/[,，;；\/|]+/).map(t=>t.trim()).filter(Boolean);
  return Array.from({length:Math.max(1,Number(layerCount)||1)},(_,i)=>titles[i]||`Stage ${i+1}`);
}
function buildSankeyModel(rows){
  const nodes=[],nodeMap=new Map(),links=[];
  const nodeOf=name=>{
    if(!nodeMap.has(name)){const n={name,layer:null,order:nodeMap.size,in:0,out:0,value:0,inLinks:[],outLinks:[]};nodeMap.set(name,n);nodes.push(n)}
    return nodeMap.get(name);
  };
  (rows||[]).forEach(r=>{
    const source=String(r.Source||'').trim(),target=String(r.Target||'').trim(),value=Number(r.Value);
    if(!source||!target||source===target||!Number.isFinite(value)||value<=0)return;
    const a=nodeOf(source),b=nodeOf(target),raw=Number(r.Layer);
    const layer=Number.isFinite(raw)&&raw>0?Math.round(raw):null;
    const link={source:a,target:b,value,group:String(r.Group||'').trim(),layer,index:links.length,sy:0,ty:0,h:0};
    a.outLinks.push(link);b.inLinks.push(link);a.out+=value;b.in+=value;links.push(link);
  });
  if(!links.length)return{nodes:[],links:[],layers:0,layersArr:[],total:0,rootTotal:0};
  // 显式 Layer：该行 Source 在第 N 层、Target 在第 N+1 层。取最靠后的要求，避免冲突。
  links.forEach(l=>{
    if(l.layer==null)return;
    const base=l.layer-1;
    if(l.source.layer==null||l.source.layer<base)l.source.layer=base;
    if(l.target.layer==null||l.target.layer<base+1)l.target.layer=base+1;
  });
  // 没有 Layer 的节点：无入边者作为起点，其余按上游最长路径逐轮推进。
  let guard=0;
  while(nodes.some(n=>n.layer==null)&&guard++<nodes.length+4){
    nodes.forEach(n=>{
      if(n.layer!=null)return;
      if(!n.inLinks.length){n.layer=0;return}
      const ups=n.inLinks.map(l=>l.source.layer).filter(v=>v!=null);
      if(ups.length)n.layer=Math.max(...ups)+1;
    });
  }
  nodes.forEach(n=>{if(n.layer==null)n.layer=0});
  // 环或倒流：保证 Target 始终比 Source 深一层，最多迭代节点数轮。
  for(let pass=0;pass<nodes.length;pass++){
    let changed=false;
    links.forEach(l=>{if(l.target.layer<=l.source.layer){l.target.layer=l.source.layer+1;changed=true}});
    if(!changed)break;
  }
  const used=[...new Set(nodes.map(n=>n.layer))].sort((a,b)=>a-b),remap=new Map(used.map((v,i)=>[v,i]));
  nodes.forEach(n=>{n.layer=remap.get(n.layer);n.value=Math.max(n.in,n.out)});
  const layerCount=used.length,layersArr=Array.from({length:layerCount},()=>[]);
  nodes.forEach(n=>layersArr[n.layer].push(n));
  const baryOf=(n,pos)=>{let sum=0,c=0;n.inLinks.concat(n.outLinks).forEach(l=>{const o=l.source===n?l.target:l.source;if(pos.has(o.name)){sum+=pos.get(o.name);c++}});return c?sum/c:n.order};
  const sortPass=dir=>{
    for(let li=dir>0?1:layerCount-2;li>=0&&li<layerCount;li+=dir){
      const ref=layersArr[li-dir];if(!ref||!ref.length)continue;
      const pos=new Map(ref.map((n,i)=>[n.name,i]));
      layersArr[li].sort((a,b)=>{const ba=baryOf(a,pos),bb=baryOf(b,pos);return ba-bb||a.order-b.order});
    }
  };
  // 默认保持用户输入顺序（矩阵行/列顺序可预期）；需要减少交叉时再切换为自动排序。
  if(state.gallery.settings.sankeyNodeOrder==='auto')for(let k=0;k<4;k++)sortPass(k%2?-1:1);
  const rootTotal=links.filter(l=>l.source.layer===0).reduce((s,l)=>s+l.value,0);
  const total=rootTotal||links.reduce((s,l)=>s+l.value,0);
  return{nodes,links,layers:layerCount,layersArr,total,rootTotal};
}
function analyzeSankey(rows){
  const m=buildSankeyModel(rows),total=m.rootTotal||m.links.reduce((s,l)=>s+l.value,0);
  const table=m.links.map(l=>({Source:l.source.name,Target:l.target.name,Value:l.value,Percent:total?l.value/total*100:0})).sort((a,b)=>b.Value-a.Value||a.Source.localeCompare(b.Source));
  const top=table[0],parts=[`共 ${m.nodes.length} 个节点、${m.links.length} 条流向，分 ${m.layers} 层，总流量 ${formatNumber(total,3)}。`];
  if(top)parts.push(`最大流向为 ${top.Source} → ${top.Target}（${formatNumber(top.Value,3)}，占 ${formatNumber(top.Percent,1)}%）。`);
  parts.push('连线宽度与流量成正比；节点流量取进出流量的较大者，进出不完全相等时较小一侧会在节点内留白，属于正常现象。');
  return{kind:'sankey',table,summary:[['节点数',m.nodes.length],['流向数',m.links.length],['层级数',m.layers],['总流量',formatNumber(total,3)]],text:parts.join('')};
}

function analyzeGalleryData(){
  const rows=state.gallery.rows,def=galleryDef();if(!rows.length){state.gallery.analysis=null;return}
  if(def.schema==='volcano')state.gallery.analysis=analyzeVolcano(rows);
  else if(def.schema==='sankey')state.gallery.analysis=analyzeSankey(rows);
  else if(def.schema==='univariate')state.gallery.analysis=analyzeUnivariate(rows);
  else if(def.schema==='xy')state.gallery.analysis=analyzeXY(rows);
  else if(def.schema==='composition')state.gallery.analysis=analyzeComposition(rows);
  else if(def.schema==='matrix')state.gallery.analysis=analyzeMatrix(rows);
  else state.gallery.analysis=analyzeRadar(rows);
}
function groupValues(rows,key='Group'){const map=new Map();rows.forEach(r=>{const k=String(r[key]||'All');if(!map.has(k))map.set(k,[]);map.get(k).push(r)});return map}
function quantile(values,p){return quantileByMethod(values,p,'linear7')}
function quantileByMethod(values,p,method='linear7'){
  const a=values.filter(Number.isFinite).sort((x,y)=>x-y),n=a.length;if(!n)return NaN;if(n===1)return a[0];
  if(method==='exclusive'){
    const h=(n+1)*p;if(h<=1)return a[0];if(h>=n)return a[n-1];const i=Math.floor(h)-1,f=h-Math.floor(h);return a[i]+(a[i+1]-a[i])*f;
  }
  if(method==='tukey'){
    if(p===.5)return medianBySorted(a);const mid=Math.floor(n/2),lower=a.slice(0,mid),upper=a.slice(n%2?mid+1:mid);return p<.5?medianBySorted(lower):medianBySorted(upper);
  }
  const h=(n-1)*p,i=Math.floor(h),f=h-i;return a[i]+(a[Math.min(i+1,n-1)]-a[i])*f;
}
function medianBySorted(a){const n=a.length;if(!n)return NaN;const m=Math.floor(n/2);return n%2?a[m]:(a[m-1]+a[m])/2}
function median(values){return quantileByMethod(values,.5,'linear7')}
function boxMethodLabels(){
  const s=state.gallery.settings;
  const q={linear7:'线性插值（R type 7 / Excel QUARTILE.INC）',tukey:'Tukey hinges（上下半区中位数）',exclusive:'排除端点插值（Excel QUARTILE.EXC）'}[s.boxQuartileMethod]||s.boxQuartileMethod;
  const w={iqr15:'1.5×IQR',iqr30:'3×IQR',minmax:'最小值–最大值',percentile:`${s.boxWhiskerPercentile||5}–${100-(s.boxWhiskerPercentile||5)}百分位`}[s.boxWhiskerMethod]||s.boxWhiskerMethod;
  return{quartile:q,whisker:w};
}
function statisticalMethodLabel(method=state.gallery.settings.statMethod){return({anovaLsd:'单因素 ANOVA + Fisher LSD',welchHolm:'Welch ANOVA + Welch t 检验（Holm校正）',kruskalHolm:'Kruskal–Wallis + Mann–Whitney U（Holm校正）'}[method]||method)}
function correlationMethodLabel(method=state.gallery.settings.correlationMethod){return method==='spearman'?'Spearman 秩相关':'Pearson 线性相关'}
function analyzeUnivariate(rows){
  const s=state.gallery.settings,groups=groupValues(rows),table=[];
  groups.forEach((rs,g)=>{
    const v=rs.map(r=>r.Value),st=boxStats(v);
    table.push({Group:g,n:v.length,Mean:mean(v),SD:sampleSd(v),Median:st.q2,Q1:st.q1,Q3:st.q3,WhiskerLow:st.low,WhiskerHigh:st.high,Min:Math.min(...v),Max:Math.max(...v),Outliers:st.out.length});
  });
  const all=rows.map(r=>r.Value),highest=table.reduce((a,b)=>a.Mean>b.Mean?a:b),lowest=table.reduce((a,b)=>a.Mean<b.Mean?a:b);
  let anova=null,pairwise=[],letters={},methodName='—';
  if(groups.size>1){const result=runUnivariateInference(rows);anova=result.anova;pairwise=result.pairwise;letters=result.letters;methodName=result.methodName}
  const sigCount=pairwise.filter(x=>x.p<.05).length,method=boxMethodLabels(),omnibus=anova?`${anova.methodName||methodName} ${anova.pMain<.05?'检出':'未检出'}总体组间差异（${formatPText(anova.pMain)}）`:'未执行组间检验',pairText=pairwise.length?`；${methodName} 中有 ${sigCount} 组两两比较达到校正后 p<0.05` : '';
  const chartType = String(state.gallery.type || '');
  let tailNote = '';
  if (chartType === 'box') {
    tailNote = `箱线图四分位数采用“${method.quartile}”，须线采用“${method.whisker}”。`;
  } else if (chartType === 'violin') {
    tailNote = '小提琴图以 KDE 曲线描绘每组密度，默认叠加箱线统计。';
  } else if (chartType === 'kde') {
    const bwMode = s.kdeBandwidthMode === 'manual' ? '手动' : 'Silverman 规则自动';
    tailNote = `KDE 带宽为 ${bwMode}，曲线采用高斯核函数平滑。`;
  } else if (chartType === 'hist') {
    const binRule = s.histAutoBins !== false ? 'Freedman–Diaconis 规则自动' : `手动 ${s.bins || 8} 组`;
    tailNote = `直方图分箱为 ${binRule}，柱体高度为原始频数。`;
  }
  return {kind:'univariate',table,anova,pairwise,letters,methodName,boxMethod:method,summary:[['有效观测',all.length],['组别数',table.length],['总体均值',formatNumber(mean(all),3)],['总体检验 p',anova?formatP(anova.pMain):'—']],text:`共分析 ${all.length} 个原始观测，包含 ${table.length} 个组。${table.length>1?`${highest.Group} 的均值最高，${lowest.Group} 的均值最低。`:''} ${omnibus}${pairText}${tailNote?`。${tailNote}`:''}`};
}

function fisherLsdPairwise(groups,mse,df){
  if(!Number.isFinite(mse)||mse<0||!Number.isFinite(df)||df<=0)return[];const out=[];
  for(let i=0;i<groups.length;i++)for(let j=i+1;j<groups.length;j++){
    const a=groups[i],b=groups[j],se=Math.sqrt(mse*(1/a.n+1/b.n)),t=se?Math.abs(a.mean-b.mean)/se:Infinity,p=Number.isFinite(t)?clamp(2*(1-tCdf(t,df)),0,1):0;
    out.push({i,j,a:a.label,b:b.label,meanDiff:a.mean-b.mean,t,p,stars:p<.001?'***':p<.01?'**':p<.05?'*':'ns'});
  }
  return out;
}
function pearson(x,y){const mx=mean(x),my=mean(y),num=x.reduce((s,v,i)=>s+(v-mx)*(y[i]-my),0),dx=Math.sqrt(x.reduce((s,v)=>s+(v-mx)**2,0)),dy=Math.sqrt(y.reduce((s,v)=>s+(v-my)**2,0));return dx&&dy?num/(dx*dy):NaN}
function spearman(x,y){const rx=averageRanks(x).ranks,ry=averageRanks(y).ranks;return pearson(rx,ry)}
function regression(x,y){const mx=mean(x),my=mean(y),ssx=x.reduce((s,v)=>s+(v-mx)**2,0),sxy=x.reduce((s,v,i)=>s+(v-mx)*(y[i]-my),0),slope=ssx?sxy/ssx:0,intercept=my-slope*mx,r=pearson(x,y);return{slope,intercept,r,r2:r*r}}
function analyzeXY(rows){
  const method=state.gallery.settings.correlationMethod||'pearson',corrFn=method==='spearman'?spearman:pearson,label=correlationMethodLabel(method),table=[];
  groupValues(rows).forEach((rs,g)=>{const x=rs.map(r=>r.X),y=rs.map(r=>r.Y),m=regression(x,y),r=corrFn(x,y);table.push({Group:g,n:rs.length,Correlation:r,Method:label,Slope:m.slope,Intercept:m.intercept,R2:m.r2})});
  const x=rows.map(r=>r.X),y=rows.map(r=>r.Y),m=regression(x,y),association=corrFn(x,y);
  // v1.5.0：把已算好的 r、n 翻译成带显著性、效应量与样本量提示的解读。
  const nXY=rows.length,dfXY=nXY-2,denXY=1-association*association;
  const tXY=(dfXY>0&&denXY>0)?Math.abs(association)*Math.sqrt(dfXY/denXY):NaN;
  const pXY=Number.isFinite(tXY)&&dfXY>0?clamp(2*(1-tCdf(tXY,dfXY)),0,1):NaN;
  const symbolXY=method==='spearman'?'ρ':'r',strengthXY=correlationStrengthLabel(association);
  const pPartXY=Number.isFinite(pXY)?`该相关达到统计显著（${formatPText(pXY)}），效应量 |${symbolXY}| = ${formatNumber(Math.abs(association),3)}，属${strengthXY}相关。${nXY<5?`注意：有效观测量 n = ${nXY}（< 5），样本量不足以支持该判断，以上显著性仅供参考。`:''}`:`有效观测不足（n = ${nXY}），无法检验该相关的统计显著性，不给出显著性结论。`;
  return{kind:'xy',table,overall:{...m,association,method,label,n:nXY,p:pXY},summary:[['有效样本',nXY],['组别数',table.length],[`总体 ${method==='spearman'?'Spearman ρ':'Pearson r'}`,formatNumber(association,3)],['线性回归 R²',formatNumber(m.r2,3)]],text:`共 ${nXY} 个有效 X–Y 观测对，来自 ${table.length} 个组。总体${label}系数为 ${formatNumber(association,3)}，线性拟合模型 R² 为 ${formatNumber(m.r2,3)}。${pPartXY}相关刻画的是同步变化程度，回归模型刻画的是预测关系，两者并不等同，相关也不代表因果。`}
}

function analyzeComposition(rows){
  const cats=groupValues(rows,'Category'),table=[],dominants=[];
  cats.forEach((rs,c)=>{
    const total=rs.reduce((s,r)=>s+r.Value,0);
    rs.forEach(r=>table.push({Category:c,Component:r.Component,Value:r.Value,Percent:total?r.Value/total*100:0}));
    // v1.5.0：用已算的百分比直接生成「主导组分」结论，不再只给方法说明。
    const top=rs.slice().sort((a,b)=>Number(b.Value)-Number(a.Value))[0];
    if(top)dominants.push(`${c} 以 ${top.Component} 为主（${formatNumber(total?top.Value/total*100:0,1)}%，${formatNumber(top.Value,3)}）`);
  });
  const componentCount=new Set(rows.map(r=>r.Component)).size,grand=rows.reduce((s,r)=>s+Number(r.Value||0),0);
  const caveat=cats.size<2?'当前仅一个类别，无法比较类别之间的组分构成差异。':'';
  return{kind:'composition',table,summary:[['类别数',cats.size],['组分数',componentCount],['数据行',rows.length],['总量',formatNumber(grand,3)]],text:`共 ${cats.size} 个类别、${componentCount} 种组分，合计 ${formatNumber(grand,3)}。${dominants.length?dominants.join('；')+'。':''}以上百分比均为类别内部占比，百分比堆叠图与饼图直接使用该口径；比重接近（差距小于 3 个百分点）时不宜强调主导组分。${caveat}`}}

function analyzeMatrix(rows){
  const method=state.gallery.settings.correlationMethod||'pearson',corrFn=method==='spearman'?spearman:pearson,label=correlationMethodLabel(method),vars=[...new Set(rows.flatMap(r=>Object.keys(r).filter(k=>!['SampleID','Group'].includes(k)&&Number.isFinite(r[k]))))],corr={},corrN={};
  vars.forEach(a=>{corr[a]={};corrN[a]={};vars.forEach(b=>{const pairs=rows.filter(r=>Number.isFinite(r[a])&&Number.isFinite(r[b]));corrN[a][b]=pairs.length;corr[a][b]=pairs.length>1?corrFn(pairs.map(r=>r[a]),pairs.map(r=>r[b])):NaN})});
  // v1.5.0：把已算好的相关矩阵翻译成最强正/负相关对与强相关对数，并带样本量提示。
  const offPairs=[];
  for(let i=0;i<vars.length;i++)for(let j=i+1;j<vars.length;j++){const x=vars[i],y=vars[j],r=corr[x][y];if(Number.isFinite(r))offPairs.push({a:x,b:y,r,n:corrN[x][y]||0})}
  const strongCount=offPairs.filter(q=>Math.abs(q.r)>=.7).length;
  const strongestPos=offPairs.slice().sort((p,q)=>q.r-p.r)[0],strongestNeg=offPairs.slice().sort((p,q)=>p.r-q.r)[0];
  const meanN=offPairs.length?Math.round(offPairs.reduce((s,q)=>s+q.n,0)/offPairs.length):rows.length;
  const parts=[];
  if(strongestPos)parts.push(`最强正相关为 ${strongestPos.a} 与 ${strongestPos.b}（r = ${formatNumber(strongestPos.r,3)}，n = ${strongestPos.n}，${correlationStrengthLabel(strongestPos.r)}相关）`);
  if(strongestNeg&&strongestNeg!==strongestPos)parts.push(`最强负相关为 ${strongestNeg.a} 与 ${strongestNeg.b}（r = ${formatNumber(strongestNeg.r,3)}，n = ${strongestNeg.n}，${correlationStrengthLabel(strongestNeg.r)}相关）`);
  const caveat=meanN<5?'成对完整观测平均不足 5 个，相关系数不够稳定，上述强弱判断仅供参考。':'';
  return{kind:'matrix',vars,corr,corrN,method,label,summary:[['样本数',rows.length],['数值指标',vars.length],['组别数',new Set(rows.map(r=>r.Group)).size],['相关方法',label]],text:`共 ${rows.length} 个样本、${vars.length} 个数值指标，其中 ${strongCount} 对指标的 |r| ≥ 0.7。${parts.length?parts.join('；')+'。':''}强相关不自动代表指标之间存在直接机制关系，需结合机理与实验设计判断，也不代表因果。${caveat}`}
}

function analyzeRadar(rows){
  const groups=[...new Set(rows.map(r=>r.Group))],indicators=[...new Set(rows.map(r=>r.Indicator))];
  const table=groups.map(g=>({Group:g,Indicators:rows.filter(r=>r.Group===g).length,Mean:mean(rows.filter(r=>r.Group===g).map(r=>r.Value))}));
  const ranges=Object.fromEntries(indicators.map(ind=>{const vals=rows.filter(r=>r.Indicator===ind).map(r=>r.Value).filter(Number.isFinite);return[ind,{min:vals.length?Math.min(...vals):0,max:vals.length?Math.max(...vals):1}]}));
  const leaders=indicators.map(ind=>{
    const vals=groups.map(g=>({group:g,value:(rows.find(r=>r.Group===g&&r.Indicator===ind)||{}).Value})).filter(x=>Number.isFinite(x.value)).sort((a,b)=>b.value-a.value);
    const top=vals[0],second=vals[1];
    return {Indicator:ind,Leader:top?.group||'—',Top:top?.value??NaN,Gap:(top&&second)?top.value-second.value:NaN};
  });
  // v1.5.0：把已算好的 leaders（每指标领先组与与第二名差距）翻译成解读文字。
  const leadText=leaders.filter(x=>Number.isFinite(x.Top)&&x.Leader&&x.Leader!=='—').map(x=>{
    const rg=ranges[x.Indicator]||{},span=(Number.isFinite(rg.max)&&Number.isFinite(rg.min))?rg.max-rg.min:NaN;
    const clear=Number.isFinite(span)&&span>0&&Number.isFinite(x.Gap)&&x.Gap>=span*.1;
    return `${x.Indicator} 以 ${x.Leader} 最高（${formatNumber(x.Top,3)}）；${clear?`领先第二名 ${formatNumber(x.Gap,3)}，达该指标量程的 ${formatNumber(span?x.Gap/span*100:0,1)}%，属明显领先`:'与其余组的差距小于该指标量程的 10%，视为基本持平'}`;
  });
  return{kind:'radar',summary:[['组别数',groups.length],['指标数',indicators.length],['数据行',rows.length],['归一化',state.gallery.settings.normalize?'已开启':'未开启']],table,leaders,ranges,text:`雷达图共 ${groups.length} 组、${indicators.length} 个指标。${leadText.length?leadText.join('；')+'。':''}${groups.length<2?'当前仅 1 组，无法比较组间差异。':''}当前模板默认第一列为分组名、第一行为各测得指标；各指标单位或量纲不同时，应开启归一化后再比较形状，当前归一化${state.gallery.settings.normalize?'已开启':'未开启'}。`}
}

function renderGalleryAnalysis(){
  const a=state.gallery.analysis;if(!a){$('#gallerySummaryCards').innerHTML='';$('#galleryAnalysisTable').innerHTML='<tbody><tr><td class="empty-row">导入模板数据后显示初步分析</td></tr></tbody>';$('#galleryInterpretation').className='interpretation empty';$('#galleryInterpretation').textContent='暂无可解释结果。';return}
  $('#gallerySummaryCards').innerHTML=a.summary.map(([k,v])=>`<div><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('');
  let table=a.table;if(a.kind==='matrix')table=a.vars.map(v=>({Indicator:v,...Object.fromEntries(a.vars.map(w=>[w,a.corr[v][w]]))}));
  if(table?.length){const headers=Object.keys(table[0]);$('#galleryAnalysisTable').innerHTML=`<thead><tr>${headers.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${table.map(r=>`<tr>${headers.map(h=>`<td>${typeof r[h]==='number'?formatNumber(r[h],3):esc(r[h])}</td>`).join('')}</tr>`).join('')}</tbody>`}else $('#galleryAnalysisTable').innerHTML='';
  $('#galleryInterpretation').className='interpretation';$('#galleryInterpretation').textContent=a.text;
}

function renderGallerySettings(){
  const s=state.gallery.settings,def=galleryDef();
  const common=`<div class="subhead">图题与字体</div>${gText('title','图题')}${gText('xTitle','X轴标题')}${gText('yTitle','Y轴标题')}${gSelect('font','字体',[['Arial','Arial'],['Times New Roman','Times New Roman'],['Microsoft YaHei','微软雅黑'],['SimSun','宋体']])}${gRange('fontSize','字号',9,24,1)}${gSelect('fontWeight','字重',[[300,'细体'],[400,'常规'],[500,'中等'],[600,'半粗'],[700,'粗体']])}<div class="subhead">坐标与画布</div>${gRange('axisWidth','坐标轴粗细',.6,3,.1)}${gCheck('frame','显示完整边框')}${gNumber('width','画布宽度',500,1400,10)}${gNumber('height','画布高度',400,1000,10)}${gSelect('dpi','PNG清晰度',[[96,'96 dpi'],[150,'150 dpi'],[300,'300 dpi'],[600,'600 dpi']])}<div class="subhead">配色与图例</div>${gSelect('colorScheme','配色',[['foodchem','Food Chemistry'],['meatsci','Meat Science'],['nature','Nature-style'],['mono','黑白打印']])}${gCheck('legend','显示图例')}`;
  let specific='';
  if(def.id==='hist')specific=histPropertyHtml();
  if(def.id==='kde')specific=gNumber('bandwidth','带宽（0=自动）',0,100,.01)+gRange('lineWidth','曲线粗细',.8,5,.1)+gRange('opacity','填充透明度',0,1,.05);
  if(['box','violin'].includes(def.id))specific=gCheck('showPoints','叠加原始散点')+gCheck('showMean','显示均值')+gRange('pointSize','散点大小',1,9,.5)+gRange('opacity','填充透明度',.2,1,.05);
  if(def.id==='scatter')specific=gRange('pointSize','点大小',1,10,.5)+gRange('opacity','点透明度',.2,1,.05)+gCheck('showRegression','显示线性拟合')+gCheck('showCorrelation','显示相关系数');
  if(def.id==='stacked')specific=gCheck('normalize','百分比堆叠')+gSelect('orientation','方向',[['vertical','纵向'],['horizontal','横向']])+gCheck('stackedShowError','显示误差棒（Error 列）')+gCheck('stackedShowValue','在每段内标注数值')+gRange('stackedValueSize','数值字号',8,24,1)+gRange('stackedValueDecimals','数值小数位',0,4,1)+gRange('stackedErrorWidth','误差棒粗细',.5,4,.1)+gRange('stackedErrorCapWidth','误差棒端线宽',1,10,.5);
  if(def.id==='pie')specific=gCheck('donut','圆环图');
  if(def.id==='heatmap')specific=gCheck('showCorrelation','显示相关系数数字');
  if(def.id==='radar')specific=gCheck('normalize','按指标0–1归一化')+gCheck('radarShowMarkers','显示节点')+gSelect('radarTheme','雷达色系',Object.entries(RADAR_THEMES).map(([k,v])=>[k,v.name]))+gSelect('radarGradientMode','渐变方向',[['radial','中心→外圈'],['left-right','左→右'],['right-left','右→左'],['top-bottom','上→下'],['bottom-top','下→上'],['diag-down','左上→右下'],['diag-up','左下→右上']])+gRange('radarLabelOffset','标签距离',8,70,1);
  if(def.id==='sankey')specific=gRange('sankeyNodeWidth','节点宽度',6,48,1)+gRange('sankeyNodePadding','节点间距',2,48,1)+gSelect('sankeyLinkColorMode','连线颜色',[['gradient','来源→去向渐变'],['source','跟随来源'],['target','跟回去向'],['single','统一颜色']])+gRange('sankeyLinkOpacity','连线不透明度',.1,1,.05)+gSelect('sankeyNodeFillMode','节点颜色',[['layer','按层着色'],['source','按上游来源'],['single','统一颜色']])+gCheck('sankeyShowNodeName','显示节点名称')+gCheck('sankeyShowNodeValue','显示节点流量')+gCheck('sankeyShowLinkValue','标注连线流量');
  $('#gallerySettings').innerHTML=common+`<div class="subhead">当前图形</div>`+specific;
  $$('[data-gsetting]').forEach(el=>el.addEventListener('input',()=>{let v=el.type==='checkbox'?el.checked:el.value;if(['range','number'].includes(el.type))v=Number(v);state.gallery.settings[el.dataset.gsetting]=v;if(el.dataset.gsetting==='colorScheme')state.gallery.palette=[...(templates[v]?.colors||templates.foodchem.colors)];if(el.dataset.gsetting==='radarTheme')applyRadarTheme(v);analyzeGalleryData();renderGalleryAnalysis();renderGalleryChart();const out=$(`[data-gout="${el.dataset.gsetting}"]`);if(out)out.textContent=v}));
}
function gWrap(label,key,input){return`<div class="field"><label><span>${label}</span><output data-gout="${key}">${esc(paintLabel(state.gallery.settings[key]))}</output></label>${input}</div>`}
function gText(k,l){return gWrap(l,k,`<input data-gsetting="${k}" type="text" value="${escAttr(state.gallery.settings[k])}">`)}
function gNumber(k,l,min,max,step){return gWrap(l,k,`<input data-gsetting="${k}" type="number" min="${min}" max="${max}" step="${step}" value="${state.gallery.settings[k]}">`)}
function gRange(k,l,min,max,step,opt){const extra=opt&&opt.disabled?' disabled title="把「X 轴显示紧凑度」设为「手动范围」后可用"':'';return gWrap(l,k,`<input data-gsetting="${k}" type="range" min="${min}" max="${max}" step="${step}" value="${state.gallery.settings[k]}"${extra}>`)}
function gSelect(k,l,opts){return gWrap(l,k,`<select data-gsetting="${k}">${opts.map(([v,n])=>`<option value="${v}" ${String(state.gallery.settings[k])===String(v)?'selected':''}>${n}</option>`).join('')}</select>`)}
function gCheck(k,l){return`<label class="check-row"><input data-gsetting="${k}" type="checkbox" ${state.gallery.settings[k]?'checked':''}>${l}</label>`}

function galleryFontStack(){
  const s=state.gallery.settings,en=String(s.fontEnglish||'Arial').replace(/'/g,"\\'"),zh=String(s.fontChinese||'Microsoft YaHei').replace(/'/g,"\\'");return `'${en}','${zh}',sans-serif`;
}
function gallerySvgMarkup(svgId='gallerySvg',interactive=false){
  const s=state.gallery.settings,def=galleryDef(),W=clamp(Number(s.width)||980,500,1800),H=clamp(Number(s.height)||660,400,1200),font=galleryFontStack();
  const titleX=s.titleX??W/2,titleY=s.titleY??38,subtitleX=s.subtitleX??W/2,subtitleY=s.subtitleY??58;
  let body='';
  if(def.id==='hist')body=galleryHistogram(W,H);else if(def.id==='kde')body=galleryKde(W,H);else if(def.id==='box')body=galleryBox(W,H,false);else if(def.id==='violin')body=galleryBox(W,H,true);
  else if(def.id==='scatter')body=galleryScatter(W,H);else if(def.id==='stacked')body=galleryStacked(W,H);else if(def.id==='pie')body=galleryPie(W,H);
  else if(def.id==='heatmap')body=galleryHeatmap(W,H);else if(def.id==='radar')body=galleryRadar(W,H);else if(def.id==='volcano')body=galleryVolcano(W,H);
  else if(def.id==='sankey')body=gallerySankey(W,H);
  const cls=interactive?'chart-object':'';
  const shadow=`<filter id="galleryLegendShadow" x="-40%" y="-40%" width="190%" height="200%"><feDropShadow dx="${s.legendShadowX}" dy="${s.legendShadowY}" stdDeviation="${s.legendShadowBlur}" flood-color="#263238" flood-opacity="${s.legendShadowOpacity}"/></filter><marker id="chartAnnotationArrow" markerWidth="9" markerHeight="9" refX="7.2" refY="3.5" orient="auto" markerUnits="strokeWidth"><path d="M0,0 L0,7 L8,3.5 z" fill="context-stroke"/></marker>`;
  const title=s.titleVisible&&s.title?`<text data-gobject="title" data-gdrag="title" class="${cls} draggable" x="${titleX}" y="${titleY}" text-anchor="middle" font-size="${s.titleSize}" font-weight="${s.titleWeight}" fill="${s.titleColor}">${esc(s.title)}</text>`:'';
  const subtitle=s.subtitleEnabled&&s.subtitle?`<text data-gobject="subtitle" data-gdrag="subtitle" class="${cls} draggable" x="${subtitleX}" y="${subtitleY}" text-anchor="middle" font-size="${s.subtitleSize}" font-weight="${s.subtitleWeight}" fill="${s.subtitleColor}">${esc(s.subtitle)}</text>`:'';
  const methodNote=galleryMethodNoteSvg(W,H,interactive);
  const annotations=renderGalleryAnnotations(W,H,interactive);
  return `<svg id="${svgId}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" style="font-family:${escAttr(font)};background:${s.background}"><defs>${shadow}</defs><rect data-gobject="background" class="${cls}" width="${W}" height="${H}" fill="${s.background}"/>${title}${subtitle}${body}${methodNote}${annotations}</svg>`;
}
function galleryMethodNoteText(){
  const type=state.gallery.type,s=state.gallery.settings;
  if(['box','violin'].includes(type)){const m=boxMethodLabels();return `四分位：${m.quartile}；须线：${m.whisker}；检验：${statisticalMethodLabel(s.statMethod)}`}
  if(type==='scatter')return `相关：${correlationMethodLabel(s.correlationMethod)}；拟合：普通最小二乘线性回归`;
  if(type==='heatmap')return `相关矩阵：${correlationMethodLabel(s.correlationMethod)}`;
  if(type==='volcano'){const hasPadj=!!state.gallery.rows.some(r=>r.Padj!=null);return `差异阈值：|log₂FC| ≥ ${Number(s.volcanoFcThreshold)||1}，${hasPadj?'FDR':'P'} < ${Number(s.volcanoPThreshold)||.05}；Y 轴为 −log₁₀(${hasPadj?'校正 P':'P'})`}
  if(type==='sankey'){const m=buildSankeyModel(state.gallery.rows);return `桑基图：${m.layers} 层 · ${m.nodes.length} 节点 · ${m.links.length} 流向；线宽 ∝ 流量`}
  return '';
}
function galleryMethodNoteSvg(W,H,interactive=false){
  const s=state.gallery.settings,text=galleryMethodNoteText();if(!s.methodNoteVisible||!text)return'';const x=s.methodNoteX??(W-24),y=s.methodNoteY??(H-10),cls=interactive?'chart-object method-note draggable':'method-note';return `<text data-gobject="method-note" data-gdrag="methodNote" class="${cls}" x="${x}" y="${y}" text-anchor="end" font-size="${s.methodNoteSize}" font-weight="${s.methodNoteWeight||400}" fill="${s.methodNoteColor}">${esc(text)}</text>`;
}
function renderGalleryChart(){
  const stage=$('#galleryStage'),s=state.gallery.settings;if(!state.gallery.rows.length){stage.innerHTML='<div class="gallery-empty"><b>等待数据</b><span>下载匹配模板，填写并导入后即可绘图。</span></div>';$('#galleryChartMeta').textContent='';return}
  stage.innerHTML=gallerySvgMarkup('gallerySvg',false);$('#galleryChartMeta').textContent=`${s.width} × ${s.height} px · ${s.dpi} dpi`;
}
function galleryPlotBox(W,H){const top=state.gallery.settings.subtitleEnabled&&state.gallery.settings.subtitle?82:68;return{l:88,r:48,t:top,b:88,w:W-136,h:H-top-88}}
// v0.23.0: x tick label rotation, shared by every gallery chart with a
// category/numeric x axis (commonAxes and the stacked renderers). Auto mode
// tilts labels to −45° when the category slots get too narrow for the font;
// turning it off makes the manual angle and the staggered rows take effect.
function galleryXTickRotation(s,count,width){
  const manual=Number(s.xTickRotation)||0;
  if(manual!==0)return manual;
  if(s.xTickAutoRotate!==false){
    const slot=width/Math.max(1,count),need=Math.max(46,(Number(s.xTickSize)||12)*3);
    if(count>3&&slot<need)return -45;
  }
  return 0;
}
function scaleLinear(a,b,c,d){return v=>c+(v-a)/(b-a||1)*(d-c)}
/* ===== v1.9.130 统一断轴核心 =====
 * 一组函数被实验图表和全部 gallery 图共用：
 * parseYBreakRanges 解析断口区间（主断口 + 额外多断口），
 * yBreakModel 生成分段映射 / 刻度 / 裁剪矩形 / 断口位置。
 * 渲染端只需要使用 model.map 定位，再把数据层包进 model 的裁剪路径，
 * 跨断口的柱体、曲线、箱体会在断口处被干净裁掉，无需逐类型写两套坐标。 */
function parseYBreakRanges(s){
  const out=[];
  const push=(a,b)=>{a=Number(a);b=Number(b);if(Number.isFinite(a)&&Number.isFinite(b)&&b>a)out.push({lo:a,hi:b})};
  if(s.breakAxis)push(s.lowerMax,s.upperMin);
  String(s.yBreaksExtra||'').split(/[\n;,，；]+/).forEach(seg=>{
    const m=String(seg).trim().split(/\s*(?:-|~|—|–|至|到)\s*/).map(Number);
    if(m.length===2)push(m[0],m[1]);
  });
  out.sort((a,b)=>a.lo-b.lo);
  const merged=[];
  out.forEach(r=>{const last=merged[merged.length-1];if(last&&r.lo<=last.hi+1e-9)last.hi=Math.max(last.hi,r.hi);else merged.push({lo:r.lo,hi:r.hi})});
  return merged;
}
function yBreakModel(s,p,axisMin,axisMax){
  if(!s||!s.breakAxis)return null;
  if(!Number.isFinite(axisMin)||!Number.isFinite(axisMax)||axisMax<=axisMin)return null;
  const ranges=parseYBreakRanges(s).filter(r=>r.hi>axisMin&&r.lo<axisMax).map(r=>({lo:Math.max(axisMin,r.lo),hi:Math.min(axisMax,r.hi)}));
  if(!ranges.length)return null;
  const segs=[];let cur=axisMin;
  ranges.forEach(r=>{if(r.lo>cur)segs.push({min:cur,max:r.lo});cur=Math.max(cur,r.hi)});
  if(cur<axisMax)segs.push({min:cur,max:axisMax});
  if(segs.length<2)return null;
  const gap=clamp(Number(s.breakGap)||10,2,40),usable=Math.max(10,p.h-gap*(segs.length-1));
  const first=clamp(Number(s.lowerRatio)||.3,.12,.42),rest=(1-first)/(segs.length-1);
  const heights=segs.map((_,i)=>usable*(i===0?first:rest));
  const layout=[];let bottom=p.t+p.h;
  for(let i=0;i<segs.length;i++){const h=heights[i];layout.push({min:segs[i].min,max:segs[i].max,yBottom:bottom,yTop:bottom-h,h});bottom-=h+gap}
  const map=v=>{
    const n=Number(v);if(!Number.isFinite(n))return p.t+p.h;
    for(const L of layout){if(n>=L.min&&n<=L.max)return L.yBottom-(n-L.min)/((L.max-L.min)||1)*L.h}
    if(n<layout[0].min)return layout[0].yBottom;
    if(n>layout[layout.length-1].max)return layout[layout.length-1].yTop;
    for(let i=0;i<layout.length-1;i++){const a=layout[i],b=layout[i+1];if(n>a.max&&n<b.min)return (a.yTop+b.yBottom)/2}
    return p.t+p.h;
  };
  // 刻度数量随像素高度自适应；断口两侧一律不标数值（用户要求断口处不出现数字），
  // 只保证整条轴的上下端点各有一个刻度。
  const rawTicks=[];
  layout.forEach(L=>{
    const n=Math.max(2,Math.min(5,Math.round(L.h/40)+1));
    makeTicks(L.min,L.max,null,n).forEach(v=>rawTicks.push({v,y:map(v)}));
  });
  const edgeYs=layout.slice(1).flatMap((L,i)=>[layout[i].yTop,L.yBottom]);
  let ticks=rawTicks.filter(t=>Math.abs(t.v-axisMin)<1e-9||Math.abs(t.v-axisMax)<1e-9||!edgeYs.some(y=>Math.abs(y-t.y)<5));
  if(!ticks.some(t=>Math.abs(t.v-axisMin)<1e-9))ticks.unshift({v:axisMin,y:map(axisMin)});
  if(!ticks.some(t=>Math.abs(t.v-axisMax)<1e-9))ticks.push({v:axisMax,y:map(axisMax)});
  ticks.sort((a,b)=>a.v-b.v);
  return{ranges,segs:layout,map,ticks,gap,clipRects:layout.map(L=>({x:p.l,y:L.yTop,width:p.w,height:L.h})),breaks:layout.slice(1).map((L,i)=>({y1:layout[i].yTop,y2:L.yBottom,center:(layout[i].yTop+L.yBottom)/2}))};
}
function yBreakClipDefs(model,uid){
  if(!model)return'';
  return`<clipPath id="${uid}">${model.clipRects.map(r=>`<rect x="${r.x}" y="${r.y}" width="${r.width}" height="${r.height}"/>`).join('')}</clipPath>`;
}
function yBreakMarks(model,x,color,width,dir,slope){
  if(!model||!model.breaks.length)return'';
  // 斜杠正中穿过断口两端的轴线端点（向内外各伸一段），保证与 Y 轴连在一起。
  // slope>0 为「/」，slope<0 为「\」；左右轴使用同一方向，由面板统一控制。
  const sgn=Number(slope)<0?-1:1,dx=8,dy=5;
  const d=model.breaks.map(b=>`M${x-dx},${b.y1+sgn*dy} L${x+dx},${b.y1-sgn*dy} M${x-dx},${b.y2+sgn*dy} L${x+dx},${b.y2-sgn*dy}`).join(' ');
  return`<g stroke="${color}" stroke-width="${width}" fill="none" stroke-linecap="round"><path d="${d}"/></g>`;
}
function yBreakAxisPaths(model,x){
  if(!model)return'';
  return model.segs.map(L=>`M${x},${L.yTop} V${L.yBottom}`).join(' ');
}
// v0.23.0: broken Y axis for every gallery chart that uses a numeric Y.
// Returns {map,ticks} when 真实断轴 is on and the four bounds are valid,
// otherwise null. Renderers keep using the returned map for bars, points,
// error bars and letters, so everything follows the break automatically.
function galleryBrokenY(min,max,p){
  const model=yBreakModel(state.gallery.settings,p,min,max);
  return model?{map:model.map,ticks:model.ticks.map(t=>t.v),model}:null;
}
function commonAxes(W,H,p,xTicks,yTicks,xMap,yMap,axisLog,yTickFmt,yb){
  const s=state.gallery.settings,axis=s.axisColor||'#20262b',frame=s.frameColor||axis,sw=s.axisWidth||1.2,fw=s.frameWidth||sw;
  const xTitleX=s.xTitleX??(p.l+p.w/2),xTitleY=s.xTitleY??(H-24),yTitleX=s.yTitleX??28,yTitleY=s.yTitleY??(p.t+p.h/2),xTick=s.xTickSize||12,yTick=s.yTickSize||12;
  let out='';
  if(s.plotBgVisible)out+=`<rect data-gobject="plotbg" x="${p.l}" y="${p.t}" width="${p.w}" height="${p.h}" fill="${s.plotBg||'#f5f7f8'}"/>`;
  if(s.gridEnabled)out+=`<g stroke="${s.gridColor||'#e3e7eb'}" stroke-width="${s.gridWidth||1}">${yTicks.map(v=>{const yy=yMap(v);return `<line x1="${p.l}" x2="${p.l+p.w}" y1="${yy}" y2="${yy}"/>`}).join('')}</g>`;
  if(s.gridVertical)out+=`<g stroke="${s.gridColor||'#e3e7eb'}" stroke-width="${s.gridWidth||1}">${xTicks.map((v,i)=>{const xx=xMap(v,i);return `<line x1="${xx}" x2="${xx}" y1="${p.t}" y2="${p.t+p.h}"/>`}).join('')}</g>`;
  if(s.frameMode!=='none'){
    out+=`<g data-gobject="axis-y" class="chart-object" fill="none" stroke="${axis}" stroke-width="${sw}"><path d="${yb?yBreakAxisPaths(yb.model,p.l):`M${p.l},${p.t} V${p.t+p.h}`}"/></g><g data-gobject="axis-x" class="chart-object" fill="none" stroke="${axis}" stroke-width="${sw}"><path d="M${p.l},${p.t+p.h} H${p.l+p.w}"/></g>`;
    if(s.frameMode==='lbr'||s.frameMode==='box')out+=`<g data-gobject="frame" class="chart-object" fill="none" stroke="${frame}" stroke-width="${fw}"><path d="${yb?yBreakAxisPaths(yb.model,p.l+p.w):`M${p.l+p.w},${p.t} V${p.t+p.h}`}"/></g>`;
    if(s.frameMode==='box')out+=`<g data-gobject="frame" class="chart-object" fill="none" stroke="${frame}" stroke-width="${fw}"><path d="M${p.l},${p.t} H${p.l+p.w}"/></g>`;
    if(yb){out+=yBreakMarks(yb.model,p.l,axis,sw,'left',s.breakMarkSlope);if(s.frameMode==='lbr'||s.frameMode==='box')out+=yBreakMarks(yb.model,p.l+p.w,frame,fw,'right',s.breakMarkSlope)}
  }
  yTicks.forEach(v=>{const y=yMap(v);out+=`<g data-gobject="axis-y" class="chart-object">${s.showYTicks?`<line x1="${p.l-s.tickLength}" x2="${p.l+sw/2}" y1="${y}" y2="${y}" stroke="${axis}" stroke-width="${sw}"/>`:''}<text x="${p.l-s.tickLength-4}" y="${y+4}" text-anchor="end" font-size="${yTick}" font-weight="${s.yTickWeight}" fill="${s.yTickColor}">${axisLog&&axisLog.y?formatLogTick(v):(yTickFmt?yTickFmt(v):formatTick(v))}</text></g>`});
  xTicks.forEach((v,i)=>{
    const x=xMap(v,i);
    const rot=galleryXTickRotation(s,xTicks.length,p.w);
    const dy=(!s.xTickAutoRotate&&s.xTickStagger&&rot===0?(i%2)*14:0);
    const anchor=rot<0?'end':rot>0?'start':'middle';
    const yy=p.t+p.h+s.tickLength+16+dy;
    out+=`<g data-gobject="axis-x" class="chart-object">${s.showXTicks?`<line x1="${x}" x2="${x}" y1="${p.t+p.h-sw/2}" y2="${p.t+p.h+s.tickLength}" stroke="${axis}" stroke-width="${sw}"/>`:''}<text x="${x}" y="${yy}" text-anchor="${anchor}" font-size="${xTick}" font-weight="${s.xTickWeight}" fill="${s.xTickColor}" transform="rotate(${rot} ${x} ${yy})">${axisLog&&axisLog.x?formatLogTick(v):esc(v)}</text></g>`});
  if(s.xTitleVisible&&s.xTitle)out+=`<text data-gobject="axis-x" data-gdrag="xTitle" class="chart-object draggable" x="${xTitleX}" y="${xTitleY}" text-anchor="middle" font-size="${s.xTitleSize}" font-weight="${s.xTitleWeight}" fill="${s.xTitleColor}">${esc(s.xTitle)}</text>`;if(s.yTitleVisible&&s.yTitle)out+=`<text data-gobject="axis-y" data-gdrag="yTitle" class="chart-object draggable" transform="translate(${yTitleX} ${yTitleY}) rotate(-90)" text-anchor="middle" font-size="${s.yTitleSize}" font-weight="${s.yTitleWeight}" fill="${s.yTitleColor}">${esc(s.yTitle)}</text>`;return out;
}
/* ===== v0.19.0 legend layout =====
 * The old version sized every entry from `label.length * font * 0.62` and then
 * placed all entries on one uniform grid. A short label therefore ended up with
 * a visibly larger gap after it than a long one. Labels are now measured for
 * real and entries are spaced with a constant gap instead.
 */
let legendMeasureCanvas=null;
function measureLegendText(text,fontPx,weight){
  const value=String(text??'');
  try{
    if(!legendMeasureCanvas)legendMeasureCanvas=document.createElement('canvas');
    const ctx=legendMeasureCanvas.getContext('2d');
    if(ctx){
      const family=state.gallery?.settings?.fontEnglish||'Arial';
      ctx.font=`${weight||400} ${fontPx}px "${family}", "Microsoft YaHei", "Segoe UI", sans-serif`;
      const w=ctx.measureText(value).width;
      if(Number.isFinite(w)&&w>0)return w;
    }
  }catch(_err){}
  return value.length*fontPx*.62;
}
function legendUsesLineSymbol(){
  const t=state.gallery.type,s=state.gallery.settings;
  // v1.9.67：图例符号与主图共用同一组选项，可强制线条/色块
  if(s.legendSymbol==='line')return true;
  if(s.legendSymbol==='swatch')return false;
  // 自动模式下：散点/雷达/未填充密度图用点线，柱状、饼图、箱线等用色块。
  if(t==='scatter')return true;
  if(t==='radar')return true;
  if(t==='kde')return !s.kdeFillEnabled;
  if(t==='hist'){
    const requested=s.histDisplayMode||'smart';
    if(requested==='outline')return true;
    if(requested==='smart')return galleryStudioSeriesNames().length>1;
  }
  return false;
}
function galleryLegendLayout(groups){
  const s=state.gallery.settings,font=s.legendFontSize||12,orientation=s.legendOrientation||'horizontal',cols=Math.max(1,Number(s.legendColumns)||1),isRadar=state.gallery.type==='radar',symbol=isRadar?34:20,rowH=Math.max(isRadar?26:24,font+12),pad=10,gap=isRadar?22:18;
  const items=groups.map((g,i)=>{
    const textW=measureLegendText(g,font,s.legendWeight);
    return{name:String(g),color:getGallerySeriesStyle(i).color,textW,w:symbol+8+textW};
  });
  const positions=[];let width=0,height=0;
  if(orientation==='vertical'){
    items.forEach((it,i)=>positions.push({x:pad,y:pad+i*rowH,item:it,index:i}));
    width=pad*2+Math.max(...items.map(it=>it.w));
    height=pad*2+items.length*rowH;
  }else{
    const useCols=Math.max(1,Math.min(isRadar?items.length:cols,items.length));
    for(let start=0;start<items.length;start+=useCols){
      const rowItems=items.slice(start,start+useCols),rowIndex=start/useCols;
      let x=pad;
      rowItems.forEach((it,k)=>{
        positions.push({x,y:pad+rowIndex*rowH,item:it,index:start+k});
        x+=it.w+(k<rowItems.length-1?gap:0);
      });
      width=Math.max(width,x);
    }
    height=pad*2+Math.ceil(items.length/useCols)*rowH;
  }
  return{positions,width:Math.max(48,width),height:Math.max(30,height),symbol,font};
}
function galleryLegend(groups){
  const s=state.gallery.settings;if(!s.legend||!groups.length)return'';const l=galleryLegendLayout(groups),fx=s.legendFrameX??108,fy=s.legendFrameY??50,lx=s.legendX??120,ly=s.legendY??62;
  const fw=s.legendFrameAutoSize?l.width:s.legendFrameWidthBox,fh=s.legendFrameAutoSize?l.height:s.legendFrameHeightBox,style=s.legendFrameStyle||'none',dash=style==='dashed'?'8 5':style==='dotted'?'2 4':'',dbl=style==='double';
  let frame='';if(style!=='none'){frame=`<g data-gobject="legend-frame" data-gdrag="legendFrame" class="chart-object draggable" transform="translate(${fx} ${fy})"><rect width="${fw}" height="${fh}" rx="${s.legendFrameRadius}" fill="${s.legendFrameFill}" stroke="${s.legendFrameColor}" stroke-width="${s.legendFrameWidth}" ${dash?`stroke-dasharray="${dash}"`:''} ${s.legendShadow?'filter="url(#galleryLegendShadow)"':''}/>${dbl?`<rect x="4" y="4" width="${Math.max(0,fw-8)}" height="${Math.max(0,fh-8)}" rx="${Math.max(0,s.legendFrameRadius-2)}" fill="none" stroke="${s.legendFrameColor}" stroke-width="${Math.max(.5,s.legendFrameWidth*.7)}"/>`:''}</g>`}
  const isRadar=state.gallery.type==='radar',isVolcano=state.gallery.type==='volcano';
  const swRatio=clamp(Number(s.legendSwatchRatio)||1.6,.6,5),swH=Math.min(l.symbol/swRatio,Math.max(10,l.font*.9)),swW=swH*swRatio;
  const content=l.positions.map(({x,y,item,index})=>{
    const symMode=s.legendSymbol||'auto',useLine=symMode==='marker-line'||legendUsesLineSymbol(),st=getGallerySeriesStyle(index),symbol=isVolcano?markerShapeSvg('circle',x+l.symbol/2,y+l.font*.55,Math.max(3,Math.min(5.2,l.font*.4)),`fill="${item.color}"`):isRadar?(symMode==='marker-line'?`<line x1="${x}" y1="${y+10}" x2="${x+l.symbol}" y2="${y+10}" stroke="${item.color}" stroke-width="${Math.max(1.4,st.lineWidth)}"/>${markerShapeSvg(st.markerShape,x+l.symbol/2,y+10,Math.max(2.4,state.gallery.settings.radarPointSize||st.pointSize),`fill="${st.markerFill==='series'?item.color:'white'}" stroke="${item.color}" stroke-width="1.4"`)}`:`<rect x="${x+(l.symbol-swW)/2}" y="${y+l.font*.55-swH/2}" width="${swW}" height="${swH}" rx="1.5" fill="${item.color}" fill-opacity=".22" stroke="${item.color}" stroke-width="1.4"/>`):(useLine?`<line x1="${x}" y1="${y+l.font*.55}" x2="${x+l.symbol}" y2="${y+l.font*.55}" stroke="${item.color}" stroke-width="${Math.max(1.4,Number(st.lineWidth)||2)}"/>${symMode==='marker-line'?markerShapeSvg(st.markerShape,x+l.symbol/2,y+l.font*.55,Math.max(2.8,Math.min(6,Number(st.pointSize)||4)),`fill="${st.markerFill==='series'?item.color:'#ffffff'}" stroke="${item.color}" stroke-width="1.2"`):''}`:`<rect x="${x+(l.symbol-swW)/2}" y="${y+l.font*.55-swH/2}" width="${swW}" height="${swH}" fill="${item.color}" stroke="${s.legendSwatchBorder?(st.borderColor||st.boxBorderColor||item.color):'none'}" stroke-width="${s.legendSwatchBorder?Math.max(.6,Number(st.lineWidth)||Number(st.boxBorderWidth)||Number(st.borderWidth)||0):0}"/>`);
    const textX=x+l.symbol+8,textFill=s.legendColor||'#263238';
    return `<g data-gobject="series" data-gseries="${index}" class="chart-object">${symbol}<text x="${textX}" y="${y+l.font}" font-size="${l.font}" font-weight="${s.legendWeight}" fill="${textFill}">${esc(item.name)}</text></g>`
  }).join('');
  return `${frame}<g data-gobject="legend" data-gdrag="legend" class="chart-object draggable" transform="translate(${lx} ${ly})">${content}</g>`;
}

function galleryHistogram(W,H){
  const s=state.gallery.settings,p=galleryPlotBox(W,H),rows=state.gallery.rows,groups=[...new Set(rows.map(r=>r.Group))],vals=rows.map(r=>r.Value),min=Math.min(...vals),max=Math.max(...vals);
  const bins=Math.max(1,Math.round(Number(s.bins)||10)),step=((max-min)||1)/bins,counts=groups.map(()=>Array(bins).fill(0));
  rows.forEach(r=>{const gi=groups.indexOf(r.Group),bi=Math.min(bins-1,Math.max(0,Math.floor((r.Value-min)/(step||1))));counts[gi][bi]++});
  // v1.9.68：纵轴统计量（频数 / 密度 / 百分比）
  const stat=s.histStat||'count',groupN=groups.map(g=>rows.filter(r=>r.Group===g).length);
  const metric=(n,gi)=>{const N=groupN[gi]||1;return stat==='density'?(step>0?n/(N*step):0):stat==='percent'?(n/N*100):n};
  const mv=counts.map((arr,gi)=>arr.map(n=>metric(n,gi)));
  // v1.9.68：排列方式（并排 / 叠放 / 堆叠）与镜像（两组，第二条向下）
  const layout=s.histLayout||'side',stacked=layout==='stacked',overlay=layout==='overlay';
  const mirror=!!s.histMirror&&groups.length>=2&&!stacked;
  let ymax;
  if(mirror)ymax=Math.max(...mv.map(a=>Math.max(...a)));
  else if(stacked)ymax=Math.max(...Array.from({length:bins},(_,i)=>mv.reduce((t,a)=>t+a[i],0)));
  else ymax=Math.max(...mv.flat());
  ymax=ymax>0?ymax:1;
  const xMap=scaleLinear(min,max,p.l,p.l+p.w),yb=galleryBrokenY(mirror?-ymax:0,ymax,p);
  const yMap=yb?yb.map:(mirror?scaleLinear(-ymax,ymax,p.t+p.h,p.t):scaleLinear(0,ymax,p.t+p.h,p.t));
  const yTicks=yb?yb.ticks:(mirror?makeTicks(-ymax,ymax,null,5):makeTicks(0,ymax,null,5));
  const xTicks=makeTicks(min,max,null,6),baseY=yMap(0);
  let out=commonAxes(W,H,p,xTicks,yTicks,v=>xMap(v),yMap,null,mirror?(v=>formatTick(Math.abs(v))):null,yb)+galleryLegend(groups);
  const clipUid=yb?'gybh'+Math.random().toString(36).slice(2,7):'';
  if(yb)out+=`<defs>${yBreakClipDefs(yb.model,clipUid)}</defs><g clip-path="url(#${clipUid})">`;
  // v1.9.68：区间高亮（区间外统一用浅灰）
  const hlOn=!!s.histHighlight,hlMin=Number(s.histHlMin),hlMax=Number(s.histHlMax),hlColor=s.histHighlightColor||'#d0d0d0';
  const fillOf=(st,bi)=>{
    if(hlOn&&Number.isFinite(hlMin)&&Number.isFinite(hlMax)){const c0=min+bi*step,c1=c0+step;if(c1<hlMin||c0>hlMax)return hlColor}
    return st.color;
  };
  const rectSvg=(x,y,w,h,st,bi)=>h<=0?'':`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fillOf(st,bi)}" fill-opacity="${st.opacity}" stroke="${st.borderColor||st.color}" stroke-width="${st.lineWidth}"/>`;
  const nG=groups.length,groupRatio=.92;
  if(stacked){
    const acc=Array(bins).fill(0);
    counts.forEach((arr,gi)=>{const st=getGallerySeriesStyle(gi);let body='';arr.forEach((n,i)=>{
      const binL=xMap(min+i*step),binR=xMap(min+(i+1)*step),w=Math.max(1,(binR-binL)*.94),x=binL+((binR-binL)-w)/2,v=mv[gi][i];
      const y0=yMap(acc[i]),y1=yMap(acc[i]+v),top=Math.min(y0,y1),h=Math.abs(y1-y0);acc[i]+=v;
      body+=rectSvg(x,top,w,h,st,i);});
      out+=`<g data-gobject="series" data-gseries="${gi}" class="chart-object">${body}</g>`});
  }else if(overlay||mirror){
    counts.forEach((arr,gi)=>{const st=getGallerySeriesStyle(gi);let body='';arr.forEach((n,i)=>{
      const binL=xMap(min+i*step),binR=xMap(min+(i+1)*step),w=Math.max(1,(binR-binL)*.94),x=binL+((binR-binL)-w)/2;
      const v=(mirror&&gi===1)?-mv[gi][i]:mv[gi][i],y=yMap(v),top=Math.min(y,baseY),h=Math.abs(baseY-y);
      body+=rectSvg(x,top,w,h,st,i);});
      out+=`<g data-gobject="series" data-gseries="${gi}" class="chart-object">${body}</g>`});
  }else{
    counts.forEach((arr,gi)=>{const st=getGallerySeriesStyle(gi);let body='';arr.forEach((n,i)=>{
      const binL=xMap(min+i*step),binR=xMap(min+(i+1)*step),binW=binR-binL,slotW=binW/nG,w=Math.max(1,slotW*groupRatio),x=binL+gi*slotW+(slotW-w)/2;
      const v=(mirror&&gi===1)?-mv[gi][i]:mv[gi][i],y=yMap(v),top=Math.min(y,baseY),h=Math.abs(baseY-y);
      body+=rectSvg(x,top,w,h,st,i);});
      out+=`<g data-gobject="series" data-gseries="${gi}" class="chart-object">${body}</g>`});
  }
  if(yb)out+='</g>';
  return out;
}
function kdeFor(values,min,max,points=100,bw=0){const n=values.length,sd=sampleSd(values),h=bw>0?bw:Math.max(1e-9,1.06*(sd||((max-min)/6)||1)*Math.pow(n,-.2)),arr=[];for(let i=0;i<points;i++){const x=min+(max-min)*i/(points-1),d=values.reduce((sum,v)=>sum+Math.exp(-.5*((x-v)/h)**2),0)/(n*h*Math.sqrt(2*Math.PI));arr.push([x,d])}return arr}
function galleryKde(W,H){
  const s=state.gallery.settings,p=galleryPlotBox(W,H),groups=[...new Set(state.gallery.rows.map(r=>r.Group))],all=state.gallery.rows.map(r=>r.Value),pad=(Math.max(...all)-Math.min(...all)||1)*.08,min=Math.min(...all)-pad,max=Math.max(...all)+pad,curves=groups.map(g=>kdeFor(state.gallery.rows.filter(r=>r.Group===g).map(r=>r.Value),min,max,120,s.bandwidth)),ymax=Math.max(...curves.flatMap(c=>c.map(p=>p[1]))),xMap=scaleLinear(min,max,p.l,p.l+p.w),yb=galleryBrokenY(0,ymax,p),yMap=yb?yb.map:scaleLinear(0,ymax,p.t+p.h,p.t),yTicks=yb?yb.ticks:makeTicks(0,ymax,null,5);let out=commonAxes(W,H,p,makeTicks(min,max,null,6),yTicks,v=>xMap(v),yMap,null,null,yb)+galleryLegend(groups);
  const clipUid=yb?'gybk'+Math.random().toString(36).slice(2,7):'';
  if(yb)out+=`<defs>${yBreakClipDefs(yb.model,clipUid)}</defs><g clip-path="url(#${clipUid})">`;
  curves.forEach((curve,i)=>{const st=getGallerySeriesStyle(i),d=curve.map((q,j)=>(j?'L':'M')+xMap(q[0])+','+yMap(q[1])).join(' ');out+=`<g data-gobject="series" data-gseries="${i}" class="chart-object">${st.opacity>0?`<path d="${d} L${xMap(max)},${p.t+p.h} L${xMap(min)},${p.t+p.h} Z" fill="${st.color}" fill-opacity="${st.opacity*.32}"/>`:''}<path d="${d}" fill="none" stroke="${st.color}" stroke-width="${st.lineWidth}"/></g>`});if(yb)out+='</g>';return out;
}
function boxStats(v){
  const s=state.gallery.settings,method=s.boxQuartileMethod||'linear7',a=v.filter(Number.isFinite).sort((x,y)=>x-y),q1=quantileByMethod(a,.25,method),q2=quantileByMethod(a,.5,method),q3=quantileByMethod(a,.75,method),iqr=q3-q1;let low,high;
  if(s.boxWhiskerMethod==='minmax'){low=a[0];high=a[a.length-1]}
  else if(s.boxWhiskerMethod==='percentile'){const p=clamp(Number(s.boxWhiskerPercentile)||5,0,49)/100;low=quantileByMethod(a,p,'linear7');high=quantileByMethod(a,1-p,'linear7')}
  else{const factor=s.boxWhiskerMethod==='iqr30'?3:1.5,loFence=q1-factor*iqr,hiFence=q3+factor*iqr;low=a.find(x=>x>=loFence);high=[...a].reverse().find(x=>x<=hiFence);if(low==null)low=a[0];if(high==null)high=a[a.length-1]}
  return{q1,q2,q3,low,high,mean:mean(a),out:a.filter(x=>x<low||x>high)};
}
function significancePairsForGroups(groups){
  const s=state.gallery.settings,a=state.gallery.analysis;if(!s.significanceEnabled||s.significanceDisplay==='none'||!a?.pairwise?.length)return[];
  let pairs=a.pairwise.map(r=>({...r,i:groups.indexOf(r.a),j:groups.indexOf(r.b)})).filter(r=>r.i>=0&&r.j>=0);
  if(s.significancePairMode==='significant')pairs=pairs.filter(r=>r.p<.05);
  else if(s.significancePairMode==='control')pairs=pairs.filter(r=>r.i===0||r.j===0);
  pairs.sort((a,b)=>(a.j-a.i)-(b.j-b.i)||a.i-b.i);
  const levels=[];pairs.forEach(pair=>{let level=0;while(levels[level]?.some(q=>!(pair.j<q.i||pair.i>q.j)))level++;(levels[level]||(levels[level]=[])).push(pair);pair.level=level});
  return pairs;
}
function significanceLabel(pair){
  const s=state.gallery.settings;if(!pair)return'';
  if(s.significanceLabelMode==='pvalue')return formatPValueLabel(pair.p);
  return pair.stars||starsForP(pair.p);
}
// v1.9.89: 原实现把 p<0.001 一律写成「p < 0.001」，看起来不像算出来的具体值。
// 现在给到实际值：>=0.01 三位小数；0.0001~0.01 两位有效数字；更小用科学计数法。
function formatPValueLabel(p){
  const v=Number(p);
  if(!Number.isFinite(v))return 'p = —';
  if(v>=0.01)return `p = ${v.toFixed(3)}`;
  if(v>=0.0001)return `p = ${Number(v.toPrecision(2))}`;
  return `p = ${v.toExponential(1)}`;
}
// v0.20.0: 多层括号之间的间距 now really controls the vertical gap between
// bracket levels. The old code hard-coded 0.09 of the data range per level and
// only used significanceStep for the tiny end caps, so the control appeared to
// do nothing. Factor is significanceStep/200 — default 18 → 0.09 (identical to
// the previous fixed spacing), range 8–40 → 0.04–0.20.
function significanceStepFactor(){
  const s=state.gallery.settings;
  return clamp(Number(s.significanceStep)||18,8,40)/200;
}
function significanceBracketsSvg(groups,pairs,xAt,yMap,dataMax,range){
  const s=state.gallery.settings;if(!pairs.length)return'';let out='<g data-gobject="significance" class="chart-object">';
  const step=significanceStepFactor(),cap=Math.max(5,s.significanceLineWidth*5);
  pairs.forEach(pair=>{const x1=xAt(pair.i),x2=xAt(pair.j),value=dataMax+range*(.08+pair.level*step)+s.significanceOffset*range/220,y=yMap(value),label=significanceLabel(pair);out+=`<path d="M${x1},${y+cap} V${y} H${x2} V${y+cap}" fill="none" stroke="${s.significanceColor}" stroke-width="${s.significanceLineWidth}"/><text x="${(x1+x2)/2}" y="${y-4}" text-anchor="middle" font-size="${s.significanceFontSize}" font-weight="${s.significanceFontWeight==='auto'?500:(s.significanceFontWeight||500)}" fill="${s.significanceColor}">${esc(label)}</text>`});
  return out+'</g>';
}
function significanceLettersSvg(groups,xAt,yMap,dataMax,range){
  const s=state.gallery.settings,a=state.gallery.analysis;if(!s.significanceEnabled||s.significanceDisplay!=='letters'||!a?.letters)return'';
  // v1.9.90: 字母组也贴各自箱顶，不再统一吊在图表最上方。
  const gap=6+(Number(s.significanceOffset)||10),valsOf=g=>state.gallery.rows.filter(r=>r.Group===g).map(r=>r.Value);
  let out='<g data-gobject="significance" class="chart-object">';groups.forEach((g,i)=>{const label=a.letters[g]||'';if(!label)return;const y=yMap(boxStats(valsOf(g)).high)-gap;out+=`<text x="${xAt(i)}" y="${y}" text-anchor="middle" font-size="${s.significanceFontSize}" font-weight="${s.significanceFontWeight==='auto'?600:(s.significanceFontWeight||600)}" fill="${s.significanceColor}">${esc(label)}</text>`});return out+'</g>';
}
// v1.9.90: 须线虚实线样式。厚度随线宽缩放，端帽仍是实线，与论文常见画法一致。
function whiskerDashArray(style,lw){
  const w=Math.max(.8,Number(lw)||1.2);
  if(style==='dashed')return `${(w*3.2).toFixed(2)} ${(w*2.2).toFixed(2)}`;
  if(style==='dotted')return `${w.toFixed(2)} ${(w*2).toFixed(2)}`;
  if(style==='dashdot')return `${(w*4).toFixed(2)} ${(w*2).toFixed(2)} ${w.toFixed(2)} ${(w*2).toFixed(2)}`;
  return '';
}
// v1.9.87: 每箱上方直接标注（各箱对比第 1 组）。与括号模式不同，这里读原始 pairwise
// 记录而不是 significancePairsForGroups()，否则默认的“只标显著”过滤会把 ns 全部丢掉。
// v1.9.89: 标注改为贴着各自箱顶须线（间距由「偏移距离」控制），参照组也标 ref，
// 不再统一吊在数据顶部。
function significancePerBoxSvg(groups,xAt,yMap,dataMax,range){
  const s=state.gallery.settings,a=state.gallery.analysis;
  if(!s.significanceEnabled||s.significanceDisplay!=='perbox')return'';
  const pairs=a?.pairwise||[];
  if(!pairs.length||groups.length<2)return'';
  const ref=groups[0],gap=6+(Number(s.significanceOffset)||10);
  const valsOf=g=>state.gallery.rows.filter(r=>r.Group===g).map(r=>r.Value);
  let out='<g data-gobject="significance" class="chart-object">';
  groups.forEach((g,i)=>{
    const y=yMap(boxStats(valsOf(g)).high)-gap;
    if(i===0){out+=`<text x="${xAt(i)}" y="${y}" text-anchor="middle" font-size="${s.significanceFontSize}" font-weight="${s.significanceFontWeight==='auto'?600:(s.significanceFontWeight||600)}" fill="${s.significanceColor}">ref</text>`;return}
    const rec=pairs.find(r=>(r.a===ref&&r.b===g)||(r.a===g&&r.b===ref));
    if(!rec)return;
    out+=`<text x="${xAt(i)}" y="${y}" text-anchor="middle" font-size="${s.significanceFontSize}" font-weight="${s.significanceFontWeight==='auto'?600:(s.significanceFontWeight||600)}" fill="${s.significanceColor}">${esc(significanceLabel(rec))}</text>`;
  });
  return out+'</g>';
}
function galleryBox(W,H,violin){
  const s=state.gallery.settings,p=galleryPlotBox(W,H),groups=[...new Set(state.gallery.rows.map(r=>r.Group))],all=state.gallery.rows.map(r=>r.Value),dataMin=Math.min(...all),dataMax=Math.max(...all),range=(dataMax-dataMin)||1,pairs=significancePairsForGroups(groups),maxLevel=pairs.length?Math.max(...pairs.map(x=>x.level))+1:0;
  const step=significanceStepFactor(),showBrackets=s.significanceEnabled&&s.significanceDisplay==='brackets'&&pairs.length>0,extraTop=showBrackets?range*(.18+maxLevel*step):range*.12,min=dataMin-range*.12,max=dataMax+extraTop,yb=galleryBrokenY(min,max,p),yMap=yb?yb.map:scaleLinear(min,max,p.t+p.h,p.t),yTicks=yb?yb.ticks:makeTicks(min,max,null,6),xStep=p.w/groups.length,xAt=i=>p.l+(i+.5)*xStep;
  let out=commonAxes(W,H,p,groups,yTicks,(v,i)=>xAt(i),yMap,null,null,yb)+galleryLegend(groups);
  const clipUid=yb?'gybb'+Math.random().toString(36).slice(2,7):'';
  if(yb)out+=`<defs>${yBreakClipDefs(yb.model,clipUid)}</defs><g clip-path="url(#${clipUid})">`;
  groups.forEach((g,i)=>{const vals=state.gallery.rows.filter(r=>r.Group===g).map(r=>r.Value),stt=boxStats(vals),x=xAt(i),st=getGallerySeriesStyle(i),bw=Math.min(84,xStep*(s.boxWidth||.48));let body='';
    const sideViolin=violin&&s.violinLayout==='side',cx=sideViolin?x-bw*.28:x;
    let boxW=sideViolin?Math.max(10,bw*.46):bw,medianW=boxW;
    if(violin){const curve=kdeFor(vals,dataMin-range*.08,dataMax+range*.08,80,s.bandwidth),mx=Math.max(...curve.map(q=>q[1]))||1;
      if(sideViolin){const xv=x+bw*.26,half=curve.map(q=>[xv+(q[1]/mx)*bw*.44,yMap(q[0])]);body+=`<path d="M${half[0][0]},${half[0][1]} ${half.slice(1).map(q=>'L'+q[0]+','+q[1]).join(' ')} Z" fill="${st.color}" fill-opacity="${st.opacity}" stroke="${st.color}" stroke-width="${st.lineWidth}"/>`}
      else{const right=curve.map(q=>[x+(q[1]/mx)*bw/2,yMap(q[0])]),left=[...curve].reverse().map(q=>[x-(q[1]/mx)*bw/2,yMap(q[0])]);body+=`<path d="M${right[0][0]},${right[0][1]} ${right.slice(1).map(q=>'L'+q[0]+','+q[1]).join(' ')} ${left.map(q=>'L'+q[0]+','+q[1]).join(' ')} Z" fill="${st.color}" fill-opacity="${st.opacity}" stroke="${st.color}" stroke-width="${st.lineWidth}"/>`}
    }
    if(violin&&!sideViolin){
      if(s.violinShowBox!==false){boxW=Math.max(2,bw*.5);medianW=boxW;const bf=st.boxFill||'#ffffff',bbC=st.boxBorderColor||'#222222',bbW=(st.boxBorderWidth==null||st.boxBorderWidth==='')?1.1:Number(st.boxBorderWidth);body+=`<rect x="${cx-boxW/2}" y="${yMap(stt.q3)}" width="${boxW}" height="${Math.max(0,yMap(stt.q1)-yMap(stt.q3))}" fill="${bf}" stroke="${bbC}" stroke-width="${bbW}"/>`}
    }else body+=`<rect x="${cx-boxW/2}" y="${yMap(stt.q3)}" width="${boxW}" height="${Math.max(0,yMap(stt.q1)-yMap(stt.q3))}" fill="${st.color}" fill-opacity="${st.opacity}" stroke="${st.color}" stroke-width="${st.lineWidth}"/>`;
    const wdash=whiskerDashArray(st.whiskerLineStyle,s.whiskerWidth),dashAttr=wdash?` stroke-dasharray="${wdash}"`:'';
    body+=s.showWhiskerLine===false?`<line x1="${cx}" x2="${cx}" y1="${yMap(stt.q3)}" y2="${yMap(stt.high)}" stroke="#222" stroke-width="${s.whiskerWidth}"${dashAttr}/><line x1="${cx}" x2="${cx}" y1="${yMap(stt.low)}" y2="${yMap(stt.q1)}" stroke="#222" stroke-width="${s.whiskerWidth}"${dashAttr}/>`:`<line x1="${cx}" x2="${cx}" y1="${yMap(stt.low)}" y2="${yMap(stt.high)}" stroke="#222" stroke-width="${s.whiskerWidth}"${dashAttr}/>`;
    if(!violin||sideViolin||s.violinBoxCaps===true){const cap=Math.max(5,boxW*.25);body+=`<line x1="${cx-cap}" x2="${cx+cap}" y1="${yMap(stt.low)}" y2="${yMap(stt.low)}" stroke="#222" stroke-width="${s.whiskerWidth}"/><line x1="${cx-cap}" x2="${cx+cap}" y1="${yMap(stt.high)}" y2="${yMap(stt.high)}" stroke="#222" stroke-width="${s.whiskerWidth}"/>`}
    if(s.showMedian)body+=`<line x1="${cx-medianW/2}" x2="${cx+medianW/2}" y1="${yMap(stt.q2)}" y2="${yMap(stt.q2)}" stroke="#111" stroke-width="${s.medianWidth}"/>`;
    if(s.showMean)body+=`<circle cx="${cx}" cy="${yMap(stt.mean)}" r="3.5" fill="white" stroke="#111"/>`;
    if(s.showPoints)vals.forEach((v,j)=>{if(!s.showOutliers&&(v<stt.low||v>stt.high))return;const jitter=((j*37)%17-8)/8*boxW*.36,mc=st.markerColor||st.color,attrs=`fill="${st.markerFill==='white'?'white':mc}" stroke="${mc}" stroke-width="1.2"`;body+=markerShapeSvg(st.markerShape,cx+jitter,yMap(v),st.pointSize,attrs)});
    out+=`<g data-gobject="series" data-gseries="${i}" class="chart-object">${body}</g>`;
  });
  if(s.significanceDisplay==='letters')out+=significanceLettersSvg(groups,xAt,yMap,dataMax,range);else if(s.significanceDisplay==='perbox')out+=significancePerBoxSvg(groups,xAt,yMap,dataMax,range);else out+=significanceBracketsSvg(groups,pairs,xAt,yMap,dataMax,range);
  if(yb)out+='</g>';
  return out;
}
/* ===== v0.17.0 scatter/bubble axes =====
 * One setup used by the plot itself, the draggable annotation anchors and the
 * regression line, so all three always agree on the mapping. With both scales
 * linear and both interval fields empty this returns exactly what the previous
 * inline code produced.
 */
// Linear and log are the same call for the linear case, so a chart that never
// turns log on produces byte-identical output.
function galleryRangeMap(range,c,d){
  if(range&&range.log&&Number(range.min)>0){
    const lo=Math.log10(range.min),span=(Math.log10(range.max)-lo)||1;
    return v=>c+(Math.log10(Math.max(Number(v),range.min*1e-6))-lo)/span*(d-c);
  }
  if(range&&Number.isFinite(range.min)&&Number.isFinite(range.max))return scaleLinear(range.min,range.max,c,d);
  return scaleLinear(0,1,c,d);
}
function galleryScatterAxes(W,H){
  const p=galleryPlotBox(W,H),rows=state.gallery.rows,xs=rows.map(r=>r.X),ys=rows.map(r=>r.Y);
  // The v0.11.5 range/interval controls already own the X/Y ranges for scatter
  // and bubble, so the log option is layered on top of that section instead of
  // being a second, competing set of fields.
  const resolve=(axis,values,pad)=>{
    if(typeof resolveGalleryNumericRange==='function'){
      try{const r=resolveGalleryNumericRange(axis,values,{pad});if(r&&Number.isFinite(r.min)&&Number.isFinite(r.max))return r}
      catch(_err){}
    }
    const a=values.map(Number).filter(Number.isFinite);
    if(!a.length)return{min:0,max:1,ticks:[0,1],mode:'auto',log:false};
    const lo=Math.min(...a),hi=Math.max(...a),d=(hi-lo||Math.abs(hi)*.12||1);
    return{min:lo-d*pad,max:hi+d*pad,ticks:makeTicks(lo-d*pad,hi+d*pad,null,6),mode:'auto',log:false};
  };
  const xr=resolve('x',xs,.08),yr=resolve('y',ys,.10);
  return{p,xmin:xr.min,xmax:xr.max,ymin:yr.min,ymax:yr.max,
    xMap:galleryRangeMap(xr,p.l,p.l+p.w),yMap:galleryRangeMap(yr,p.t+p.h,p.t),
    xTicks:xr.ticks,yTicks:yr.ticks,logX:!!xr.log,logY:!!yr.log,xr,yr};
}
/* The fitted line y = a + b·x is only a straight segment when both axes are
 * linear. On a log axis it becomes a curve, so it is sampled and drawn as a
 * polyline. The fit itself is unchanged — it still comes from the analysis on
 * raw values. */
function galleryRegressionSvg(m,xmin,xmax,xMap,yMap,s,axisLog){
  if(!m||!Number.isFinite(Number(m.slope)))return '';
  const log=axisLog||{};
  if(!log.x&&!log.y){
    const y1=m.intercept+m.slope*xmin,y2=m.intercept+m.slope*xmax;
    return `<g data-gobject="regression" class="chart-object"><line x1="${xMap(xmin)}" y1="${yMap(y1)}" x2="${xMap(xmax)}" y2="${yMap(y2)}" stroke="#222" stroke-width="${s.lineWidth}" stroke-dasharray="6 4"/></g>`;
  }
  const N=48;let d='';
  for(let i=0;i<=N;i++){
    const t=i/N,x=log.x?xmin*Math.pow(xmax/xmin,t):xmin+(xmax-xmin)*t,yv=m.intercept+m.slope*x;
    if(!Number.isFinite(yv))continue;
    d+=(d?'L':'M')+xMap(x)+','+yMap(yv);
  }
  return d?`<g data-gobject="regression" class="chart-object"><path d="${d}" fill="none" stroke="#222" stroke-width="${s.lineWidth}" stroke-dasharray="6 4"/></g>`:'';
}
function galleryScatter(W,H){
  const s=state.gallery.settings,rows=state.gallery.rows,groups=[...new Set(rows.map(r=>r.Group))],ax=galleryScatterAxes(W,H),p=ax.p,xmin=ax.xmin,xmax=ax.xmax,xMap=ax.xMap,yb=(!ax.logY)?galleryBrokenY(ax.ymin,ax.ymax,p):null,yMap=yb?yb.map:ax.yMap,yTicks=yb?yb.ticks:ax.yTicks;let out=commonAxes(W,H,p,ax.xTicks,yTicks,v=>xMap(v),yMap,{x:ax.logX,y:ax.logY},null,yb)+galleryLegend(groups);
  const clipUid=yb?'gybs'+Math.random().toString(36).slice(2,7):'';
  if(yb)out+=`<defs>${yBreakClipDefs(yb.model,clipUid)}</defs><g clip-path="url(#${clipUid})">`;
  groups.forEach((g,gi)=>{const st=getGallerySeriesStyle(gi),body=rows.filter(r=>r.Group===g).map(r=>{const radius=st.pointSize,attrs=`fill="${st.markerFill==='white'?'white':st.color}" fill-opacity="${st.opacity}" stroke="${st.color}" stroke-width="1.1"`;return markerShapeSvg(st.markerShape,xMap(r.X),yMap(r.Y),radius,attrs)}).join('');out+=`<g data-gobject="series" data-gseries="${gi}" class="chart-object">${body}</g>`});
  if(s.showRegression){out+=galleryRegressionSvg(state.gallery.analysis.overall,xmin,xmax,xMap,yMap,s,{x:ax.logX,y:ax.logY})}if(s.showCorrelation){const m=state.gallery.analysis.overall,symbol=m.method==='spearman'?'ρ':'r';out+=`<text data-gobject="regression" class="chart-object" x="${p.l+p.w-8}" y="${p.t+20}" text-anchor="end" font-size="${s.annotationSize}" font-style="italic">${symbol} = ${formatNumber(m.association,3)}, R² = ${formatNumber(m.r2,3)}</text>`}if(yb)out+='</g>';return out;
}
function galleryStacked(W,H){
  const s=state.gallery.settings,p=galleryPlotBox(W,H),cats=[...new Set(state.gallery.rows.map(r=>r.Category))],comps=[...new Set(state.gallery.rows.map(r=>r.Component))],totals=Object.fromEntries(cats.map(c=>[c,state.gallery.rows.filter(r=>r.Category===c).reduce((a,b)=>a+b.Value,0)])),max=s.normalize?100:Math.max(...Object.values(totals)),yb=galleryBrokenY(0,max,p),yMap=yb?yb.map:scaleLinear(0,max,p.t+p.h,p.t),yTicks=yb?yb.ticks:makeTicks(0,max,null,6),xStep=p.w/cats.length;let out=commonAxes(W,H,p,cats,yTicks,(v,i)=>p.l+(i+.5)*xStep,yMap,null,null,yb)+galleryLegend(comps);
  const clipUid=yb?'gybst'+Math.random().toString(36).slice(2,7):'';
  if(yb)out+=`<defs>${yBreakClipDefs(yb.model,clipUid)}</defs><g clip-path="url(#${clipUid})">`;
  comps.forEach((comp,j)=>{const st=getGallerySeriesStyle(j);let body='';cats.forEach((cat,i)=>{const previous=comps.slice(0,j).reduce((sum,c)=>{const r=state.gallery.rows.find(x=>x.Category===cat&&x.Component===c);const v=r?r.Value:0;return sum+(s.normalize?(totals[cat]?v/totals[cat]*100:0):v)},0),row=state.gallery.rows.find(r=>r.Category===cat&&r.Component===comp),value=row?row.Value:0,v=s.normalize?(totals[cat]?value/totals[cat]*100:0):value,y1=yMap(previous+v),y0=yMap(previous),w=Math.min(78,xStep*.68),x=p.l+(i+.5)*xStep-w/2;body+=`<rect x="${x}" y="${y1}" width="${w}" height="${Math.max(0,y0-y1)}" fill="${st.color}" fill-opacity="${st.opacity}" stroke="${st.color}" stroke-width="${st.lineWidth}"/>`;
    if(s.stackedShowValue&&(y0-y1)>=9){const lum=hexLuminance(st.color),val=s.normalize?v:value;body+=`<text x="${x+w/2}" y="${(y0+y1)/2+Number(s.stackedValueSize||12)/3.2}" text-anchor="middle" font-size="${s.stackedValueSize||12}" font-weight="${s.stackedValueWeight||600}" fill="${s.stackedValueColorMode==='custom'?(s.stackedValueColor||'#ffffff'):(lum>.55?'#111111':'#ffffff')}">${formatNumber(val,s.stackedValueDecimals??1)}</text>`}
  });out+=`<g data-gobject="series" data-gseries="${j}" class="chart-object">${body}</g>`});
  if(s.stackedShowError){let eb='';cats.forEach((cat,i)=>{const x=p.l+(i+.5)*xStep,catRows=state.gallery.rows.filter(r=>r.Category===cat);
    const totalErr=(()=>{const te=Number(catRows.find(r=>r.totalError!=null)?.totalError)||0;if(te)return te;const segErr=comps.map(c=>{const r=catRows.find(x=>x.Component===c),e=Math.abs(Number(r?.Error)||0);return s.normalize?(totals[cat]?e/totals[cat]*100:0):e}).filter(Number.isFinite);return Math.sqrt(segErr.reduce((a,b)=>a+b*b,0))})();
    if(totalErr>0){const yT=yMap((s.normalize?100:totals[cat])+totalErr),yB=yMap(s.normalize?100:totals[cat]),ew=Number(s.stackedErrorWidth)||1,cap=Number(s.stackedErrorCapWidth)||ew*2.4,c=s.stackedErrorColor||'#263238';eb+=`<line data-gobject="error-bars" x1="${x}" y1="${yB}" x2="${x}" y2="${Math.min(yT,yB)}" stroke="${c}" stroke-width="${ew}"/><line data-gobject="error-bars" x1="${x-cap/2}" y1="${Math.min(yT,yB)}" x2="${x+cap/2}" y2="${Math.min(yT,yB)}" stroke="${c}" stroke-width="${ew}"/>`}
  });out+=`<g data-gobject="error-bars" class="chart-object">${eb}</g>`}
  if(s.stackConnector&&comps.length>1){const cc=s.stackConnectorColor||'#333333',clw=Math.max(.4,Number(s.stackConnectorWidth)||1),hb=Math.min(78,xStep*.68)/2;let cd='';for(let j=0;j<comps.length-1;j++){let d='';cats.forEach((cat,i)=>{const cum=comps.slice(0,j+1).reduce((sum,c)=>{const r=state.gallery.rows.find(x=>x.Category===cat&&x.Component===c);const v=r?r.Value:0;return sum+(s.normalize?(totals[cat]?v/totals[cat]*100:0):v)},0),y=yMap(cum).toFixed(2),cx=p.l+(i+.5)*xStep,xl=(cx-hb).toFixed(2),xr=(cx+hb).toFixed(2);d+=d?`L${xl},${y}L${xr},${y}`:`M${xl},${y}L${xr},${y}`});if(d)cd+=`<path d="${d}" fill="none" stroke="${cc}" stroke-width="${clw}" stroke-linejoin="round" stroke-linecap="butt"/>`}if(cd)out+=`<g data-gobject="stack-connector" class="chart-object">${cd}</g>`}
  if(yb)out+='</g>';
  return out;
}
function hexLuminance(hex){const h=hexRgb(hex).map(v=>v/255);return .2126*h[0]+.7152*h[1]+.0722*h[2]}
function pieArcSpans(a1,a2,front){
  const out=[],TAU=Math.PI*2;
  for(let k=-1;k<=1;k++){
    const lo=front?k*TAU:k*TAU+Math.PI,hi=lo+Math.PI,s=Math.max(a1,lo),e=Math.min(a2,hi);
    if(e-s>1e-4)out.push([s,e]);
  }
  return out;
}
function galleryPie(W,H){
  const s=state.gallery.settings,rows=state.gallery.rows.filter(r=>r.Category===state.gallery.rows[0].Category),total=rows.reduce((a,b)=>a+b.Value,0);
  const R=Math.min(W,H)*.3,r0=s.donut?R*.52:0,mode=s.pieLabelMode||'inside';
  // 2D 饼图是正圆（tilt=1），只有 3D 才把纵向压扁成椭圆。之前 2D 也乘了 0.55，
  // 会把百分比数字和外部引线压向中轴，看起来不在对应扇区里。
  const depth=s.pie3d?Math.max(0,Number(s.pie3dDepth)||0):0,tilt=s.pie3d?clamp(Number(s.pie3dTilt)||.55,.25,.8):1,ry=R*tilt,iry=r0*tilt;
  const cx=W*.42,cy=s.pie3d?H*.54-depth*.35:H*.54;
  const slices=[];let a=-Math.PI/2;
  rows.forEach((r,i)=>{const st=getGallerySeriesStyle(i),da=total?r.Value/total*Math.PI*2:0;slices.push({i,r,st,a1:a,a2:a+da,da,large:da>Math.PI?1:0});a+=da});
  let walls='',wallsInner='',faces='',lead='';const labels=[];
  // 3D 底部椭圆可见轮廓（下半圈）：当用户设置了边框时需要和顶面/侧壁保持一致粗细。
  let bottomRimOuter='',bottomRimInner='';
  slices.forEach(sl=>{
    const {i,r,st,a1,a2,da,large}=sl,mid=a1+da/2,c1=Math.cos(a1),s1=Math.sin(a1),c2=Math.cos(a2),s2=Math.sin(a2);
    const bw=Math.max(0,Number(st.lineWidth)||0),bc=st.borderColor||st.color;
    let d;
    if(depth>0){
      const t1=[cx+R*c1,cy+ry*s1],t2=[cx+R*c2,cy+ry*s2];
      d=r0?`M${t1} A${R},${ry} 0 ${large} 1 ${t2} L${cx+r0*c2},${cy+iry*s2} A${r0},${iry} 0 ${large} 0 ${cx+r0*c1},${cy+iry*s1} Z`:`M${cx},${cy} L${t1} A${R},${ry} 0 ${large} 1 ${t2} Z`;
      // 3D 侧壁按“圆弧是否位于下半圈”分段绘制，而不是整圈画完再裁。
      // 跨过半圈的扇区被整圈裁剪时会出现缺口；分段后只会保留真正可见的前半圈。
      // ov：侧壁顶边向上多探出 1.2px 塞进顶面下面（侧壁先画、顶面后画），避免拼缝处抗锯齿白缝。
      const ov=1.2;
      // 默认用户没设边框时，3D 侧壁完全不带描边（不再偷偷给默认描边），
      // 只靠侧壁自身的扇区描边和顶面描边来定义轮廓；用户设了边框则侧壁也用同样的描边。
      const wallStroke=bw>0?`stroke="${bc}" stroke-width="${bw}" stroke-linejoin="round"`:'stroke="none"';
      pieArcSpans(a1,a2,true).forEach(sp=>{
        const ax=[cx+R*Math.cos(sp[0]),cy+ry*Math.sin(sp[0])-ov],bx=[cx+R*Math.cos(sp[1]),cy+ry*Math.sin(sp[1])-ov];
        walls+=`<path d="M${ax} A${R},${ry} 0 0 1 ${bx} L${bx[0]},${bx[1]+depth+ov} A${R},${ry} 0 0 0 ${ax[0]},${ax[1]+depth+ov} Z" fill="${blendHex(st.color,'#000000',.26)}" fill-opacity="${st.opacity}" ${wallStroke}/>`;
        if(bw>0){
          // 把侧壁的底面弧段也拼成底部椭圆可见轮廓（下半圈），用用户设置的描边。
          bottomRimOuter+=`<path d="M${ax[0]},${ax[1]+depth+ov} A${R},${ry} 0 0 1 ${bx[0]},${bx[1]+depth+ov}" fill="none" stroke="${bc}" stroke-width="${bw}" stroke-linejoin="round"/>`;
        }
      });
      if(r0)pieArcSpans(a1,a2,false).forEach(sp=>{
        const ax=[cx+r0*Math.cos(sp[0]),cy+iry*Math.sin(sp[0])-ov],bx=[cx+r0*Math.cos(sp[1]),cy+iry*Math.sin(sp[1])-ov];
        wallsInner+=`<path d="M${ax} A${r0},${iry} 0 0 1 ${bx} L${bx[0]},${bx[1]+depth+ov} A${r0},${iry} 0 0 0 ${ax[0]},${ax[1]+depth+ov} Z" fill="${blendHex(st.color,'#000000',.4)}" fill-opacity="${st.opacity}" ${wallStroke}/>`;
        if(bw>0)bottomRimInner+=`<path d="M${ax[0]},${ax[1]+depth+ov} A${r0},${iry} 0 0 1 ${bx[0]},${bx[1]+depth+ov}" fill="none" stroke="${bc}" stroke-width="${bw}" stroke-linejoin="round"/>`;
      });
    }else{
      const p1=[cx+R*c1,cy+R*s1],p2=[cx+R*c2,cy+R*s2],q1=[cx+r0*c2,cy+r0*s2],q2=[cx+r0*c1,cy+r0*s1];
      d=r0?`M${p1} A${R},${R} 0 ${large} 1 ${p2} L${q1} A${r0},${r0} 0 ${large} 0 ${q2} Z`:`M${cx},${cy} L${p1} A${R},${R} 0 ${large} 1 ${p2} Z`;
    }
    // 描边：只有用户把「边框粗细」调到 0 以上才画，颜色默认跟随扇区色（边框颜色可单独设）。
    // 不再给 3D 顶面偷偷加默认描边——用户自己加才加。
    const edge=bw>0?`stroke="${bc}" stroke-width="${bw}" stroke-linejoin="round"`:'stroke="none"';
    let face=`<path d="${d}" fill="${st.color}" fill-opacity="${st.opacity}" ${edge}/>`;
    if(mode==='inside'&&da>.12){
      const lr=r0?(r0+R)/2:R*.6,off=(state.gallery.pieLabelPos||{})[i]||{};
      const tx=cx+lr*Math.cos(mid),ty=cy+lr*tilt*Math.sin(mid);
      face+=`<g data-gdrag="pieLabel" data-gseries="${i}" class="chart-object" transform="translate(${Number(off.dx)||0} ${Number(off.dy)||0})"><text x="${tx}" y="${ty}" text-anchor="middle" font-size="${s.pieLabelSize}" fill="${s.pieLabelColor||'#ffffff'}" font-weight="${s.pieLabelWeight||600}">${formatNumber(r.Value/total*100,1)}%</text></g>`;
    }
    faces+=`<g data-gobject="series" data-gseries="${i}" class="chart-object">${face}</g>`;
    if(mode==='outside'&&da>.06){
      const parts=[];if(s.pieOutsideShowName!==false)parts.push(esc(String(r.Component||'')));if(s.pieOutsideShowPercent&&total)parts.push(formatNumber(r.Value/total*100,1)+'%');
      if(parts.length)labels.push({i,mid,text:parts.join(' ')});
    }
  });
  // 外部引线：一段直线，起点固定在扇区圆弧中点，终点连到标签位置。
  // 拖动标签时起点不动，只有终点跟着走（一条线整体转方向，这是常识）。
  if(labels.length){
    const size=Number(s.pieOutsideSize)||12,gap=size+4,color=s.pieOutsideColor||'#20262b',weight=Number(s.pieOutsideWeight??400);
    const rawItems=labels.map(L=>{
      const right=Math.cos(L.mid)>=0;
      const sx=cx+R*Math.cos(L.mid), sy=cy+ry*Math.sin(L.mid); // 固定起点：圆弧中点
      // 自动标签位置：标签沿 mid 方向外推 38px，尽量贴边但不超画布
      const dirX=Math.cos(L.mid), dirY=tilt*Math.sin(L.mid);
      const autoLx=cx+(R+38)*dirX;
      const autoLy=cy+(R+38)*dirY;
      return{i:L.i,mid:L.mid,right,sx,sy,text:L.text,autoLx,autoLy};
    });
    // 防重叠：按左右两侧分别排序、纵向挤压
    ['right','left'].forEach(side=>{
      const arr=rawItems.filter(p=>p.right===(side==='right')).sort((p,q)=>p.autoLy-q.autoLy);
      const bottom=H-28,top=28;
      arr.forEach((p,k)=>{p.autoLy=Math.max(top,p.autoLy);if(k&&p.autoLy-arr[k-1].autoLy<gap)p.autoLy=arr[k-1].autoLy+gap});
      for(let k=arr.length-1;k>=0;k--){if(arr[k].autoLy>bottom)arr[k].autoLy=bottom;if(k<arr.length-1&&arr[k+1].autoLy-arr[k].autoLy<gap)arr[k].autoLy=arr[k+1].autoLy-gap}
    });
    rawItems.forEach(p=>{
      const pos=(state.gallery.pieOutLabelPos||{})[p.i];
      const lx=Number(pos?.lx)||p.autoLx, ly=Number(pos?.ly)||p.autoLy;
      lead+=`<g data-gobject="series" data-gdrag="pieOutLabel" data-gseries="${p.i}" class="chart-object"><path d="M${p.sx},${p.sy} L${lx},${ly}" fill="none" stroke="${s.pieLeaderColor||'#9aa5ab'}" stroke-width="${Number(s.pieLeaderWidth)||1}"/><text x="${lx+(p.right?5:-5)}" y="${ly+4}" text-anchor="${p.right?'start':'end'}" font-size="${size}" font-weight="${weight}" fill="${color}">${p.text}</text></g>`;
    });
  }
  return `${walls}${wallsInner}${bottomRimInner}${bottomRimOuter}${faces}${lead}${galleryLegend(rows.map(r=>r.Component))}`;
}
function gallerySankey(W,H){
  const s=state.gallery.settings,m=buildSankeyModel(state.gallery.rows);
  if(!m.links.length)return '';
  const nodeW=clamp(Number(s.sankeyNodeWidth)||16,6,48),pad=clamp(Number(s.sankeyNodePadding)||16,2,48);
  const L=m.layers,nameSize=Number(s.sankeyNodeNameSize)||12,nameWeight=s.sankeyNodeNameWeight||600,valueSize=Number(s.sankeyNodeValueSize)||10,valueWeight=s.sankeyNodeValueWeight||400;
  const valMode=s.sankeyNodeValueMode||'value',showVal=!!s.sankeyShowNodeValue;
  const valueOf=n=>valMode==='percent'?`${formatNumber(m.total?n.value/m.total*100:0,1)}%`:valMode==='both'?`${formatNumber(n.value,1)} (${formatNumber(m.total?n.value/m.total*100:0,1)}%)`:formatNumber(n.value,1);
  const fitTxt=(txt,maxW,size,weight)=>{if(measureLegendText(txt,size,weight)<=maxW)return txt;let out=txt;while(out.length>1&&measureLegendText(out+'…',size,weight)>maxW)out=out.slice(0,-1);return out+'…'};
  // 顶部为图题 / 副标题 / 层标题让位，底部为方法说明让位。
  const headerBottom=Math.max(s.titleVisible&&s.title?(Number(s.titleY)||38)+12:0,s.subtitleEnabled&&s.subtitle?(Number(s.subtitleY)||58)+10:0);
  const showTitles=s.sankeyShowLayerTitles!==false;
  // 参考常见的双列桑基图：首层名称放节点左侧、末层名称放右侧，按最长名称预留外侧空白，文字不再压在连线上。
  const labelGap=7,firstArr=m.layersArr[0]||[],lastArr=m.layersArr[L-1]||[];
  const labelW=n=>Math.max(measureLegendText(String(n.name),nameSize,nameWeight),showVal?measureLegendText(valueOf(n),valueSize,valueWeight):0);
  const firstLabelW=Math.max(0,...firstArr.map(labelW)),lastLabelW=L>1?Math.max(0,...lastArr.map(labelW)):0;
  const marginCap=Math.max(60,W*.27);
  const p={l:clamp(firstLabelW+labelGap+8,24,marginCap),r:clamp(lastLabelW+labelGap+8,26,marginCap),t:Math.max(20,headerBottom+(showTitles?26:6)),b:34};
  const availW=Math.max(60,W-p.l-p.r),availH=Math.max(60,H-p.t-p.b);
  const xOf=li=>L<=1?p.l+(availW-nodeW)/2:p.l+(availW-nodeW)*(li/(L-1));
  // 所有层共用一个“像素/流量”比例，保证任何一层都能完整放进画布。
  let ky=Infinity;
  m.layersArr.forEach(arr=>{const sum=arr.reduce((a,n)=>a+n.value,0),room=availH-pad*Math.max(0,arr.length-1);if(sum>0)ky=Math.min(ky,room/sum)});
  if(!Number.isFinite(ky)||ky<=0)ky=1;
  m.layersArr.forEach((arr,li)=>{
    const total=arr.reduce((a,n)=>a+n.value,0),height=total*ky+pad*Math.max(0,arr.length-1);
    let y=p.t+Math.max(0,(availH-height)/2);
    arr.forEach(n=>{n.x=xOf(li);n.y=y;n.h=Math.max(1,n.value*ky);y+=n.h+pad});
  });
  // 节点标签防重叠：同层上下中心过近时只保留先出现的名称，避免文字压字。
  m.layersArr.forEach(arr=>{
    const order=arr.slice().sort((a,b)=>(a.y+a.h/2)-(b.y+b.h/2));
    order.forEach((n,i)=>{
      const cy=n.y+n.h/2,prev=order[i-1],next=order[i+1];
      const gap=Math.min(prev?cy-(prev.y+prev.h/2):1e9,next?(next.y+next.h/2)-cy:1e9);
      n.labelOk=order.length===1||gap>=nameSize+2;
    });
  });
  const mode=s.sankeyNodeFillMode||'layer';
  const layerColor=i=>getGallerySeriesStyle(i).color;
  const nodeColor=n=>{
    if(mode==='single')return s.sankeyNodeColor||'#4f9c86';
    if(mode==='source'){
      const arr=m.layersArr[n.layer]||[],idx=Math.max(0,arr.indexOf(n)),base=layerColor(idx);
      // 左浅右深：首层用配色原色，下游节点用同一色系加深，和参考图一致。
      return n.layer===0?base:blendHex(base,'#000000',.4);
    }
    return layerColor(n.layer);
  };
  m.links.forEach(l=>{l.h=l.value*ky});
  m.layersArr.forEach(arr=>arr.forEach(n=>{
    n.outLinks.sort((a,b)=>a.target.y-b.target.y||a.index-b.index);
    n.inLinks.sort((a,b)=>a.source.y-b.source.y||a.index-b.index);
    const outH=n.outLinks.reduce((a,l)=>a+l.h,0),inH=n.inLinks.reduce((a,l)=>a+l.h,0);
    let oy=n.y+(n.h-outH)/2;n.outLinks.forEach(l=>{l.sy=oy;oy+=l.h});
    let iy=n.y+(n.h-inH)/2;n.inLinks.forEach(l=>{l.ty=iy;iy+=l.h});
  }));
  const curv=clamp(Number(s.sankeyCurvature)||.5,.15,.85),linkMode=s.sankeyLinkColorMode||'gradient',linkOpacity=clamp(Number(s.sankeyLinkOpacity)||.45,.05,1);
  const gradDefs=[],gradKey=new Map();
  const linkFill=l=>{
    if(linkMode==='source')return nodeColor(l.source);
    if(linkMode==='target')return nodeColor(l.target);
    if(linkMode==='single')return s.sankeyLinkColor||'#8fa3ad';
    const a=paintSolid(nodeColor(l.source)),b=paintSolid(nodeColor(l.target)),k=a+'|'+b;
    if(gradKey.has(k))return`url(#${gradKey.get(k)})`;
    const id='sspSankey'+gradKey.size+'_'+Math.random().toString(36).slice(2,6);
    gradKey.set(k,id);
    gradDefs.push(`<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`);
    return`url(#${id})`;
  };
  let linkSvg='';
  m.links.forEach(l=>{
    const sx=l.source.x+nodeW,tx=l.target.x,xm=sx+(tx-sx)*curv;
    const d=`M${sx.toFixed(1)},${l.sy.toFixed(1)} C${xm.toFixed(1)},${l.sy.toFixed(1)} ${xm.toFixed(1)},${l.ty.toFixed(1)} ${tx.toFixed(1)},${l.ty.toFixed(1)} L${tx.toFixed(1)},${(l.ty+l.h).toFixed(1)} C${xm.toFixed(1)},${(l.ty+l.h).toFixed(1)} ${xm.toFixed(1)},${(l.sy+l.h).toFixed(1)} ${sx.toFixed(1)},${(l.sy+l.h).toFixed(1)} Z`;
    linkSvg+=`<path d="${d}" fill="${linkFill(l)}" fill-opacity="${linkOpacity}" stroke="none"/>`;
    if(s.sankeyShowLinkValue&&l.h>=6){
      const lx=(sx+tx)/2,ly=(l.sy+l.ty)/2+l.h/2;
      linkSvg+=`<text x="${lx.toFixed(1)}" y="${(ly+3.5).toFixed(1)}" text-anchor="middle" font-size="${Number(s.sankeyLinkValueSize)||10}" font-weight="${s.sankeyLinkValueWeight||400}" fill="${s.sankeyLinkValueColor||'#5f6d75'}" paint-order="stroke" stroke="#ffffff" stroke-width="2.6" stroke-linejoin="round">${formatNumber(l.value,Number(s.sankeyLinkValueDecimals)||0)}</text>`;
    }
  });
  let nodeSvg='',labelSvg='';
  m.layersArr.forEach((arr,li)=>{
    let g='';
    arr.forEach(n=>{
      g+=`<rect x="${n.x.toFixed(1)}" y="${n.y.toFixed(1)}" width="${nodeW}" height="${n.h.toFixed(1)}" rx="1.6" fill="${nodeColor(n)}" stroke="${s.sankeyNodeBorderColor||'#ffffff'}" stroke-width="${clamp(Number(s.sankeyNodeBorderWidth)||0,0,6)}"/>`;
      if(!n.labelOk)return;
      const isFirst=li===0,cy=n.y+n.h/2;
      const nameText=isFirst?fitTxt(n.name,Math.max(18,p.l-labelGap-4),nameSize,nameWeight):li===L-1?fitTxt(n.name,Math.max(18,p.r-labelGap-4),nameSize,nameWeight):n.name;
      const tx=isFirst?n.x-labelGap:n.x+nodeW+labelGap,anchor=isFirst?'end':'start';
      const nameY=showVal?cy+valueSize*.25:cy+nameSize*.35;
      if(s.sankeyShowNodeName!==false)labelSvg+=`<text x="${tx.toFixed(1)}" y="${nameY.toFixed(1)}" text-anchor="${anchor}" font-size="${nameSize}" font-weight="${nameWeight}" fill="${s.sankeyNodeNameColor||'#20262b'}" paint-order="stroke" stroke="#ffffff" stroke-width="3" stroke-linejoin="round">${esc(nameText)}</text>`;
      if(showVal)labelSvg+=`<text x="${tx.toFixed(1)}" y="${(nameY+valueSize+1).toFixed(1)}" text-anchor="${anchor}" font-size="${valueSize}" font-weight="${s.sankeyNodeValueWeight||400}" fill="${s.sankeyNodeValueColor||'#5f6d75'}" paint-order="stroke" stroke="#ffffff" stroke-width="2.6" stroke-linejoin="round">${valueOf(n)}</text>`;
    });
    nodeSvg+=`<g data-gobject="series" data-gseries="${li}" class="chart-object">${g}</g>`;
  });
  const labels=sankeyLayerLabels(L);
  const maxTitleW=Math.max(30,availW/Math.max(1,L)-8);
  let titleSvg='';
  if(showTitles)m.layersArr.forEach((arr,li)=>{
    const size=Number(s.sankeyLayerTitleSize)||13,weight=s.sankeyLayerTitleWeight||600;
    const text=fitTxt(labels[li]||'',maxTitleW,size,weight),half=measureLegendText(text,size,weight)*.56;
    const cx=clamp(xOf(li)+nodeW/2,6+half,W-6-half);
    titleSvg+=`<text x="${cx.toFixed(1)}" y="${(p.t-10).toFixed(1)}" text-anchor="middle" font-size="${size}" font-weight="${weight}" fill="${s.sankeyLayerTitleColor||'#20262b'}">${esc(text)}</text>`;
  });
  const legendGroups=mode==='source'?(m.layersArr[0]||[]).map(n=>n.name):labels;
  const legend=s.legend&&mode!=='single'?galleryLegend(legendGroups):'';
  return `${gradDefs.length?`<defs>${gradDefs.join('')}</defs>`:''}${linkSvg}${nodeSvg}${labelSvg}${titleSvg}${legend}`;
}
function hexRgb(hex){const h=String(paintSolid(hex)||'#000000').replace('#','');if(!/^[0-9a-f]{6}$/i.test(h))return[0,0,0];const n=parseInt(h,16);return[(n>>16)&255,(n>>8)&255,n&255]}
function rgbHex(rgb){return'#'+rgb.map(v=>clamp(Math.round(v),0,255).toString(16).padStart(2,'0')).join('')}
function blendHex(a,b,t){const tt=clamp(t,0,1);if(tt===0)return a;if(tt===1)return b;const A=hexRgb(a),B=hexRgb(b),color=rgbHex(A.map((v,i)=>v+(B[i]-v)*tt)),pa=isPatternPaint(a),pb=isPatternPaint(b);if(!pa&&!pb)return color;const p=parsePatternPaint(pa&&(!pb||tt<=.5)?a:b);return makePattern(p.type,color,p.fg)}
function heatColor(v,diagonal=false){const s=state.gallery.settings;if(diagonal)return s.heatmapDiagonalColor||s.heatmapHighColor;const t=clamp((v+1)/2,0,1);return t<=.5?blendHex(s.heatmapLowColor,s.heatmapMidColor,t*2):blendHex(s.heatmapMidColor,s.heatmapHighColor,(t-.5)*2)}
function heatmapColorBar(W,H){const s=state.gallery.settings;if(!s.heatmapColorBar)return'';const x=s.legendX??120,y=s.legendY??62,horizontal=s.heatmapColorBarOrientation!=='vertical',steps=80;let out=`<g data-gobject="legend" data-gdrag="legend" class="chart-object draggable" transform="translate(${x} ${y})">`;if(horizontal){const w=180,h=14;for(let i=0;i<steps;i++){const v=-1+2*i/(steps-1);out+=`<rect x="${i*w/steps}" y="0" width="${w/steps+0.5}" height="${h}" fill="${heatColor(v)}"/>`}out+=`<rect width="${w}" height="${h}" fill="none" stroke="#58666d" stroke-width=".7"/><text x="0" y="${h+14}" font-size="${Math.max(9,s.legendFontSize-1)}">−1</text><text x="${w/2}" y="${h+14}" text-anchor="middle" font-size="${Math.max(9,s.legendFontSize-1)}">0</text><text x="${w}" y="${h+14}" text-anchor="end" font-size="${Math.max(9,s.legendFontSize-1)}">1</text>`}else{const w=14,h=160;for(let i=0;i<steps;i++){const v=1-2*i/(steps-1);out+=`<rect x="0" y="${i*h/steps}" width="${w}" height="${h/steps+0.5}" fill="${heatColor(v)}"/>`}out+=`<rect width="${w}" height="${h}" fill="none" stroke="#58666d" stroke-width=".7"/><text x="${w+7}" y="9" font-size="${Math.max(9,s.legendFontSize-1)}">1</text><text x="${w+7}" y="${h/2+4}" font-size="${Math.max(9,s.legendFontSize-1)}">0</text><text x="${w+7}" y="${h}" font-size="${Math.max(9,s.legendFontSize-1)}">−1</text>`}return out+'</g>'}
function clusterVarOrder(corr,vars){
  const dist=(a,b)=>1-Number(corr[a]?.[b]??0),mergeDist=(A,B)=>{let s=0,n=0;A.items.forEach(i=>B.items.forEach(j=>{s+=dist(i,j);n++}));return n?s/n:0};
  let clusters=vars.map(v=>({items:[v],name:v,tree:{name:v}}));
  if(clusters.length<2)return{order:vars,tree:null};
  while(clusters.length>1){let best=[0,1,Infinity];for(let i=0;i<clusters.length;i++)for(let j=i+1;j<clusters.length;j++){const d=mergeDist(clusters[i],clusters[j]);if(d<best[2])best=[i,j,d]}const [i,j,d]=best,a=clusters[i],b=clusters[j];const merged={items:[...a.items,...b.items],name:a.name+'+'+b.name,tree:{left:a.tree,right:b.tree,d}};clusters=clusters.filter((_,idx)=>idx!==i&&idx!==j);clusters.push(merged)}
  const tree=clusters[0].tree;const order=[];(function walk(node){if(!node)return;if(node.name){order.push(node.name);return}walk(node.left);walk(node.right)})(tree);return{order,tree};
}
function dendrogramSegments(node,start,end,base,scale,horizontal=true,lines=[]){if(!node||node.name)return lines;const leftCount=(function count(n){return n.name?1:count(n.left)+count(n.right)})(node.left),rightCount=(function count(n){return n.name?1:count(n.left)+count(n.right)})(node.right),total=leftCount+rightCount;const split=start+(end-start)*(leftCount/total);const y=base-node.d*scale;const yL=node.left?.name?base:base-(node.left.d||0)*scale;const yR=node.right?.name?base:base-(node.right.d||0)*scale;const xL=(start+split)/2,xR=(split+end)/2;lines.push(horizontal?`<line x1="${xL}" y1="${yL}" x2="${xL}" y2="${y}" stroke="#7d8a90" stroke-width="1"/><line x1="${xR}" y1="${yR}" x2="${xR}" y2="${y}" stroke="#7d8a90" stroke-width="1"/><line x1="${xL}" y1="${y}" x2="${xR}" y2="${y}" stroke="#7d8a90" stroke-width="1"/>`:`<line x1="${yL}" y1="${xL}" x2="${y}" y2="${xL}" stroke="#7d8a90" stroke-width="1"/><line x1="${yR}" y1="${xR}" x2="${y}" y2="${xR}" stroke="#7d8a90" stroke-width="1"/><line x1="${y}" y1="${xL}" x2="${y}" y2="${xR}" stroke="#7d8a90" stroke-width="1"/>`);
  dendrogramSegments(node.left,start,split,base,scale,horizontal,lines);dendrogramSegments(node.right,split,end,base,scale,horizontal,lines);return lines;
}
function galleryHeatmap(W,H){
  const s=state.gallery.settings,a=state.gallery.analysis,vars=a.vars.slice(),cluster=s.heatmapCluster||'none';
  const rowOrder=(cluster==='rows'||cluster==='both')?clusterVarOrder(a.corr,vars):{order:vars,tree:null};
  const colOrder=(cluster==='cols'||cluster==='both')?clusterVarOrder(a.corr,vars):{order:vars,tree:null};
  const rows=rowOrder.order,cols=colOrder.order,showDen=!!s.heatmapShowDendrogram,den=showDen?56:0,pad=118;
  const n=Math.max(rows.length,cols.length),size=Math.min((W-pad-90-den)/Math.max(cols.length,1),(H-pad-90-den)/Math.max(rows.length,1)),x0=pad+den,y0=84+den;let body='';
  if(showDen&&colOrder.tree){body+=`<g class="chart-object">${dendrogramSegments(colOrder.tree,x0,x0+cols.length*size,y0-8,46,true).join('')}</g>`}
  if(showDen&&rowOrder.tree){body+=`<g class="chart-object">${dendrogramSegments(rowOrder.tree,y0,y0+rows.length*size,x0-8,46,false).join('')}</g>`}
  cols.forEach((v,j)=>{body+=`<text x="${x0+(j+.5)*size}" y="${y0-12}" text-anchor="start" font-size="${s.heatmapXLabelSize}" font-weight="${s.xTickWeight}" fill="${s.xTickColor}" transform="rotate(-45 ${x0+(j+.5)*size} ${y0-12})">${esc(v)}</text>`});
  rows.forEach((v,i)=>{body+=`<text x="${x0-12}" y="${y0+(i+.55)*size}" text-anchor="end" font-size="${s.heatmapYLabelSize}" font-weight="${s.yTickWeight}" fill="${s.yTickColor}">${esc(v)}</text>`;cols.forEach((w,j)=>{const r=a.corr[v][w],x=x0+j*size,y=y0+i*size,gap=s.heatmapCellGap||0,isDiag=v===w,cellColor=heatColor(r,isDiag);body+=`<rect x="${x+gap/2}" y="${y+gap/2}" width="${Math.max(0,size-gap)}" height="${Math.max(0,size-gap)}" fill="${cellColor}" stroke="${s.heatmapGridStroke}" stroke-width="${s.heatmapGridStrokeWidth}"/>`;if(s.heatmapShowValues){const rgb=hexRgb(cellColor),lum=(.299*rgb[0]+.587*rgb[1]+.114*rgb[2]);body+=`<text x="${x+size/2}" y="${y+size/2+s.heatmapValueSize*.34}" text-anchor="middle" font-size="${s.heatmapValueSize}" fill="${lum<145?'white':'#222'}">${formatNumber(r,2)}</text>`}})});
  return `<g data-gobject="heatmap-scale" class="chart-object">${body}</g>${heatmapColorBar(W,H)}`
}

function galleryVolcano(W,H){
  const s=state.gallery.settings,rows=state.gallery.rows,p=galleryPlotBox(W,H);
  const fcT=Math.max(0,Number(s.volcanoFcThreshold)||1),pT=clamp(Number(s.volcanoPThreshold)||.05,1e-6,1),cut=-Math.log10(pT);
  const items=[];
  rows.forEach(r=>{
    const pv=Number(r.Padj!=null?r.Padj:r.Pvalue);
    if(!Number.isFinite(r.logFC)||!Number.isFinite(pv))return;
    const y=-Math.log10(clamp(pv,1e-300,1));
    items.push({name:String(r.Feature||''),x:r.logFC,y,sig:Math.abs(r.logFC)>=fcT&&y>=cut,dir:r.logFC>0?0:1});
  });
  const mx=Math.max(1,fcT+.5,...items.map(d=>Math.abs(d.x)))*1.1;
  const ys=items.map(d=>d.y).sort((a,b)=>a-b);
  const q99=ys.length?ys[Math.min(ys.length-1,Math.floor(ys.length*.995))]:0;
  const my=Math.max(cut+1,q99*1.15,1);
  const xMap=scaleLinear(-mx,mx,p.l,p.l+p.w),yb=galleryBrokenY(0,my,p),yMap=yb?yb.map:scaleLinear(0,my,p.t+p.h,p.t);
  const xTicks=makeTicks(-mx,mx,null,7),yTicks=yb?yb.ticks:makeTicks(0,my,null,6);
  let out=commonAxes(W,H,p,xTicks,yTicks,xMap,yMap,null,null,yb)+galleryLegend(['Up-regulated','Down-regulated','Not significant']);
  if(s.volcanoBgGradient!==false){
    const mixW=(hex,t)=>{const m=/^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(String(paintSolid(hex)||'').trim());if(!m)return '#eef2f5';return '#'+[1,2,3].map(i=>Math.round(parseInt(m[i],16)+(255-parseInt(m[i],16))*t).toString(16).padStart(2,'0')).join('')};
    const down=mixW(getGallerySeriesStyle(1).color,.78),up=mixW(getGallerySeriesStyle(0).color,.78);
    const dir=s.volcanoBgDirection||'vertical',xL=xMap(-fcT),xR=xMap(fcT),op=clamp(Number(s.volcanoBgOpacity)||.9,.05,1),uid='vb'+Math.random().toString(36).slice(2,7);
    const dl=dir==='vertical'?['0','0','0','1']:dir==='horizontal'?['0','0','1','0']:['0','0','1','1'];
    const du=dir==='vertical'?['0','0','0','1']:dir==='horizontal'?['1','0','0','0']:['1','0','0','1'];
    const bg=`<defs><linearGradient id="${uid}d" x1="${dl[0]}" y1="${dl[1]}" x2="${dl[2]}" y2="${dl[3]}"><stop offset="0" stop-color="${down}" stop-opacity="${op}"/><stop offset="1" stop-color="${down}" stop-opacity="${Math.max(.1,op*.25)}"/></linearGradient><linearGradient id="${uid}u" x1="${du[0]}" y1="${du[1]}" x2="${du[2]}" y2="${du[3]}"><stop offset="0" stop-color="${up}" stop-opacity="${op}"/><stop offset="1" stop-color="${up}" stop-opacity="${Math.max(.1,op*.25)}"/></linearGradient></defs><g data-gobject="volcano-bg" class="chart-object"><rect x="${p.l}" y="${p.t}" width="${Math.max(0,xL-p.l)}" height="${p.h}" fill="url(#${uid}d)"/><rect x="${xR}" y="${p.t}" width="${Math.max(0,p.l+p.w-xR)}" height="${p.h}" fill="url(#${uid}u)"/></g>`;
    out=bg+out;
  }
  const clipUid=yb?'gybv'+Math.random().toString(36).slice(2,7):'';
  if(yb)out+=`<defs>${yBreakClipDefs(yb.model,clipUid)}</defs><g clip-path="url(#${clipUid})">`;
  if(s.volcanoShowThreshold!==false){
    const c=s.volcanoThresholdColor||'#9aa5ab',tw=Math.max(.4,Number(s.volcanoThresholdWidth)||1);
    out+=`<g data-gobject="threshold" class="chart-object" stroke="${c}" stroke-width="${tw}" stroke-dasharray="5 4">`;
    [-fcT,fcT].forEach(v=>{const x=xMap(v);out+=`<line x1="${x}" y1="${p.t}" x2="${x}" y2="${p.t+p.h}"/>`});
    const yy=yMap(cut);out+=`<line x1="${p.l}" y1="${yy}" x2="${p.l+p.w}" y2="${yy}"/></g>`;
  }
  const radius=Math.max(1.5,Number(s.volcanoPointSize)||3.5),baseOp=clamp(Number(s.volcanoPointOpacity)||.9,0,1);
  const draw=(list,idx)=>{const st=getGallerySeriesStyle(idx);return list.map(d=>markerShapeSvg(st.markerShape||'circle',clamp(xMap(d.x),p.l+2,p.l+p.w-2),clamp(yMap(Math.min(d.y,my)),p.t+2,p.t+p.h-2),radius,`fill="${st.color}" fill-opacity="${idx===2?Math.min(baseOp,.65):baseOp}" stroke="${st.color}" stroke-width=".6"`)).join('')};
  const ns=items.filter(d=>!d.sig),sigItems=items.filter(d=>d.sig);
  out+=`<g data-gobject="series" data-gseries="2" class="chart-object">${draw(ns,2)}</g>`;
  out+=`<g data-gobject="series" data-gseries="0" class="chart-object">${draw(sigItems.filter(d=>d.dir===0),0)}</g>`;
  out+=`<g data-gobject="series" data-gseries="1" class="chart-object">${draw(sigItems.filter(d=>d.dir===1),1)}</g>`;
  if(s.volcanoShowLabels!==false){
    const topN=Math.max(0,Math.round(Number(s.volcanoTopN)||0));
    const pool=(s.volcanoLabelOnlySig===false?items:sigItems).slice().sort((a,b)=>b.y-a.y).slice(0,topN);
    const fs=Number(s.volcanoLabelSize)||11,fill=s.volcanoLabelColor||'#263238',used=[];
    out+=`<g data-gobject="volcano-labels" class="chart-object">${pool.map(d=>{const px=xMap(d.x),tw=Math.max(30,d.name.length*fs*.56);let anchor=px+8+tw<=p.l+p.w?'start':'end';if(anchor==='end'&&px-8-tw<p.l)anchor='start';let y=clamp(yMap(Math.min(d.y,my))-5,p.t+fs,p.t+p.h-2);const hit=v=>used.some(u=>Math.abs(u-v)<fs*1.15);if(hit(y)){let found=null;for(let k=1;k<=40;k++){const up=y-k*fs*1.15;if(up>=p.t+fs&&!hit(up)){found=up;break}}if(found==null)for(let k=1;k<=40;k++){const dn=y+k*fs*1.15;if(dn<=p.t+p.h-2&&!hit(dn)){found=dn;break}}if(found!=null)y=found}used.push(y);return `<text x="${px+(anchor==='start'?5:-5)}" y="${y}" text-anchor="${anchor}" font-size="${fs}" font-weight="${s.volcanoLabelWeight||400}" fill="${fill}">${esc(d.name)}</text>`}).join('')}</g>`;
  }
  if(yb)out+='</g>';
  return out;
}
function galleryRadar(W,H){
  const s=state.gallery.settings,rows=(state.gallery.rows||[]).filter(r=>r&&r.Group&&r.Indicator&&Number.isFinite(r.Value)),groups=[...new Set(rows.map(r=>r.Group))],inds=[...new Set(rows.map(r=>r.Indicator))],cx=W*.5,cy=H*.52,R=Math.min(W,H)*.34,n=Math.max(inds.length,3);
  const ringStyle=s.radarBeautyStyle==='ring',ringW=ringStyle?clamp(Number(s.radarRingWidth)||28,8,80):0,ringColors=RADAR_RING_PALETTES[s.radarRingPalette]||RADAR_RING_PALETTES.macaron,ringOpacity=clamp(Number(s.radarRingOpacity)||.9,.15,1),gridShape=(!s.radarGridShape||s.radarGridShape==='auto')?(ringStyle?'circle':'polygon'):s.radarGridShape,ringNeutral=ringStyle&&s.radarRingGridTone!=='theme',gridColor=ringNeutral?'#c9ced3':s.radarGridColor,spokeColor=ringNeutral?'#b3bcc4':s.radarSpokeColor;
  const perInd=Object.fromEntries(inds.map(ind=>{const vals=rows.filter(r=>r.Indicator===ind).map(r=>r.Value).filter(Number.isFinite);return[ind,{min:Math.min(...vals),max:Math.max(...vals)}]}));
  const dataMin=Math.min(...inds.map(ind=>perInd[ind].min)),dataMax=Math.max(...inds.map(ind=>perInd[ind].max),dataMin+1),levelCount=Math.max(2,Number(s.radarLevels)||4);
  const minManual=String(s.radarMin??'').trim()!==''&&String(s.radarMin).toLowerCase()!=='auto'&&Number.isFinite(Number(s.radarMin)),maxManual=String(s.radarMax??'').trim()!==''&&String(s.radarMax).toLowerCase()!=='auto'&&Number.isFinite(Number(s.radarMax));
  let rawMin=minManual?Number(s.radarMin):dataMin,rawMax=maxManual?Number(s.radarMax):dataMax;
  if(s.normalize){rawMin=0;rawMax=1}else if(!minManual&&!maxManual){const step=niceStep((dataMax-dataMin)/levelCount||1);rawMin=Math.floor(dataMin/step)*step;rawMax=rawMin+step*levelCount;if(rawMax<dataMax-1e-10){rawMax+=step;rawMin=rawMax-step*levelCount}}else if(!minManual){const step=niceStep((rawMax-dataMin)/levelCount||1);rawMin=rawMax-step*levelCount;if(rawMin>dataMin)rawMin-=step}else if(!maxManual){const step=niceStep((dataMax-rawMin)/levelCount||1);rawMax=rawMin+step*levelCount;if(rawMax<dataMax)rawMax+=step}if(!(rawMax>rawMin))rawMax=rawMin+1;
  const tickStep=(rawMax-rawMin)/(levelCount||1),labelOffset=Number(s.radarLabelOffset)||30,tickOffset=Number(s.radarTickLabelOffset)||10,tickSize=Number(s.radarTickLabelSize)||10,theme=RADAR_THEMES[s.radarTheme]||RADAR_THEMES.journal;
  // v1.9.119：刻度小数位默认自动。根据分段步长算出至少要几位小数，
  // 否则步长是 0.5/0.25 时会被四舍五入成重复的整数刻度（6、7、7、8、8）。
  const stepDecimals=(()=>{const st=Math.abs(tickStep);if(!(st>0))return 0;let d=0,v=st;while(d<4&&Math.abs(v-Math.round(v))>1e-6){v*=10;d++}return d})();
  const rawTickDec=s.radarTickDecimals;
  const tickDec=(rawTickDec==null||rawTickDec===''||String(rawTickDec).toLowerCase()==='auto')?stepDecimals:Math.max(Number(rawTickDec)||0,stepDecimals);
  let out='<g data-gobject="radar-grid" class="chart-object">';
  const polygonPoints=radius=>inds.map((_,i)=>{const a=-Math.PI/2+i*2*Math.PI/n;return`${cx+radius*Math.cos(a)},${cy+radius*Math.sin(a)}`}).join(' ');
  // 美化：彩色分区环状外环。扇区位于数据区外侧，标签再放到扇区之外。
  if(ringStyle){const half=Math.PI/n,inner=R+1,outer=R+ringW;for(let i=0;i<inds.length;i++){const a=-Math.PI/2+i*2*Math.PI/n,a0=a-half,a1=a+half;const d=[`M ${cx+inner*Math.cos(a0)} ${cy+inner*Math.sin(a0)}`,`A ${inner} ${inner} 0 0 1 ${cx+inner*Math.cos(a1)} ${cy+inner*Math.sin(a1)}`,`L ${cx+outer*Math.cos(a1)} ${cy+outer*Math.sin(a1)}`,`A ${outer} ${outer} 0 0 0 ${cx+outer*Math.cos(a0)} ${cy+outer*Math.sin(a0)}`,'Z'].join(' '),custom=s['radarRingColor'+i],fill=(typeof custom==='string'&&custom.trim())?custom:ringColors[i%ringColors.length];out+=`<path data-radar-sector="${i}" d="${d}" fill="${fill}" fill-opacity="${ringOpacity}" stroke="#ffffff" stroke-width="1.2" style="cursor:pointer"/>`}}
  // Radar background gradient is always clipped by the outer radar polygon.
  // Users can keep the existing center-to-edge gradient or switch to a directional gradient.
  if(s.radarSmartHighlight!==false&&!ringStyle){
    const mode=s.radarGradientMode||'radial';
    const bgAlpha=clamp(Number(s.radarBgOpacity)||1,.1,1);
    if(mode==='radial'){
      // v1.9.174：改用单个 radialGradient 铺满外圈多边形。
      // 之前是 24 层同心多边形叠色，背景不透明度一旦小于 1 就会越往中心越厚，
      // 调淡时中心反而先变浓；单层渐变才能让「调淡」真正整体变浅。
      const gid='radarRadialGradient',mid=blendHex(theme.inner,theme.outer,.55);
      out+=`<defs><radialGradient id="${gid}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${R}"><stop offset="0%" stop-color="${theme.inner}"/><stop offset="55%" stop-color="${mid}"/><stop offset="100%" stop-color="${theme.outer}"/></radialGradient></defs>`;
      out+=`<polygon points="${polygonPoints(R)}" fill="url(#${gid})" fill-opacity="${bgAlpha}" stroke="none"/>`;
    }else{
      const vectors={
        'left-right':['0%','50%','100%','50%'],
        'right-left':['100%','50%','0%','50%'],
        'top-bottom':['50%','0%','50%','100%'],
        'bottom-top':['50%','100%','50%','0%'],
        'diag-down':['0%','0%','100%','100%'],
        'diag-up':['0%','100%','100%','0%']
      };
      const [x1,y1,x2,y2]=vectors[mode]||vectors['left-right'];
      const gid=`radarDirectionalGradient_${String(mode).replace(/[^a-z-]/g,'')}`;
      const mid=blendHex(theme.inner,theme.outer,.48);
      out+=`<defs><linearGradient id="${gid}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"><stop offset="0%" stop-color="${theme.outer}"/><stop offset="48%" stop-color="${mid}"/><stop offset="100%" stop-color="${theme.inner}"/></linearGradient></defs>`;
      out+=`<polygon points="${polygonPoints(R)}" fill="url(#${gid})" fill-opacity="${bgAlpha}" stroke="none"/>`;
    }
  }
  // Draw polygon grids over the background so every ring stays crisp.
  for(let k=1;k<=levelCount;k++){
    const pts=polygonPoints(R*k/levelCount);
    const gridW=Number(s.radarGridWidth)||0.6;
    out+=gridShape==='circle'?`<circle cx="${cx}" cy="${cy}" r="${R*k/levelCount}" fill="none" stroke="${gridColor}" stroke-width="${gridW}"${gridW<1?' class="radar-hairline"':''}/>`:`<polygon points="${pts}" fill="none" stroke="${gridColor}" stroke-width="${gridW}"${gridW<1?' class="radar-hairline"':''}/>`;
    if(s.radarShowTickLabels){
      const rv=rawMin+tickStep*k;let tx=cx+tickOffset,ty=cy-R*k/levelCount+4,anchor='start';
      if(s.radarTickLabelPosition==='left'){tx=cx-R*k/levelCount-tickOffset;ty=cy+4;anchor='end'}
      else if(s.radarTickLabelPosition==='right'){tx=cx+R*k/levelCount+tickOffset;ty=cy+4;anchor='start'}
      out+=`<text x="${tx}" y="${ty}" text-anchor="${anchor}" font-size="${tickSize}" font-weight="${s.radarTickLabelWeight||400}" fill="${s.radarTickLabelColor||s.yTickColor}">${formatNumber(rv,tickDec)}</text>`;
    }
  }
  if(s.radarShowTickLabels){let tx=cx+tickOffset,ty=cy+4,anchor='start';if(s.radarTickLabelPosition==='left'){tx=cx-tickOffset;anchor='end'}else if(s.radarTickLabelPosition==='right'){tx=cx+tickOffset;anchor='start'}out+=`<text x="${tx}" y="${ty}" text-anchor="${anchor}" font-size="${tickSize}" font-weight="${s.radarTickLabelWeight||400}" fill="${s.radarTickLabelColor||s.yTickColor}">${formatNumber(rawMin,tickDec)}</text>`;}
  // Spokes use a separate, slightly stronger width for paper-style readability.
  inds.forEach((ind,i)=>{
    const a=-Math.PI/2+i*2*Math.PI/n,x=cx+R*Math.cos(a),y=cy+R*Math.sin(a);
    const ringLabelInside=ringStyle&&s.radarRingLabelPos==='inside',cl=Math.cos(a),ringLabelR=ringLabelInside?clamp(labelOffset*ringW/70,2,Math.max(2,ringW-6)):(ringW+labelOffset),lr=R+(ringStyle?ringLabelR:labelOffset),lx=cx+lr*Math.cos(a),ly=cy+lr*Math.sin(a);
    const fs=Number(s.radarLabelSize)||12;let labelMarkup;
    if(ringLabelInside){
      // 文字沿色带弧线排布：用 textPath 让每个标签跟随所在扇区的弧度。
      // v1.9.146：textPath 的基线落在弧线上，字形只向“文字上方”伸展。翻转的标签
      // （下半圈）字形朝圆心、未翻转的朝外，若统一用同一半径，标签会一半贴内沿、
      // 一半贴外沿。这里按翻转方向反向补偿 0.35 字高，让所有标签的视觉中心都落在 lr。
      const raw=a*180/Math.PI+90,flip=raw>90&&raw<270;
      const arcR=Math.max(2,lr+(flip?fs*.35:-fs*.35));
      const textW=[...ind].reduce((w,ch)=>w+(/[\u4e00-\u9fff]/.test(ch)?1:.58),0)*fs;
      const span=Math.min((2*Math.PI/n)*.86,Math.max(textW*1.18/arcR,.06));
      const a0=flip?a+span:a-span,a1=flip?a-span:a+span,sweep=flip?0:1;
      const x0=cx+arcR*Math.cos(a0),y0=cy+arcR*Math.sin(a0),x1=cx+arcR*Math.cos(a1),y1=cy+arcR*Math.sin(a1);
      const arcId='radarArcLabel_'+i+'_'+Math.random().toString(36).slice(2,7),pathLen=2*span*arcR,tl=textW>pathLen*.92?` textLength="${(pathLen*.92).toFixed(1)}" lengthAdjust="spacingAndGlyphs"`:'';
      labelMarkup=`<defs><path id="${arcId}" d="M ${x0.toFixed(2)} ${y0.toFixed(2)} A ${arcR.toFixed(2)} ${arcR.toFixed(2)} 0 0 ${sweep} ${x1.toFixed(2)} ${y1.toFixed(2)}"/></defs><text font-size="${fs}" font-weight="${s.radarLabelWeight||400}" fill="${s.radarLabelColor||'#000000'}"><textPath href="#${arcId}" startOffset="50%" text-anchor="middle"${tl}>${esc(ind)}</textPath></text>`;
    }else{
      const anchor=cl>0.28?'start':cl<-0.28?'end':'middle';
      labelMarkup=`<text x="${lx}" y="${ly+4}" text-anchor="${anchor}" font-size="${fs}" font-weight="${s.radarLabelWeight||400}" fill="${s.radarLabelColor||'#000000'}">${esc(ind)}</text>`;
    }
    out+=`<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="${spokeColor}" stroke-width="${s.radarSpokeWidth||s.radarGridWidth||0.6}"${(Number(s.radarSpokeWidth||s.radarGridWidth)||0.6)<1?' class="radar-hairline"':''}/>`+labelMarkup;
  });out+='</g>';
  groups.forEach((g,gi)=>{const st=getGallerySeriesStyle(gi),pts=inds.map((ind,i)=>{const row=rows.find(r=>r.Group===g&&r.Indicator===ind),v=row?row.Value:rawMin;let z;if(s.normalize){const mn=perInd[ind].min,mx=perInd[ind].max;z=(v-mn)/(mx-mn||1)}else z=(v-rawMin)/(rawMax-rawMin||1);z=clamp(z,0,1);const a=-Math.PI/2+i*2*Math.PI/n;return[cx+R*z*Math.cos(a),cy+R*z*Math.sin(a)]});const fillOpacity=ringStyle?.08:Math.min(.35,Math.max(.08,(Number(st.opacity)||.65)*.3)),fillOn=s.radarFill!==false,lineW=ringStyle?Math.max(2,Number(st.lineWidth)||0):st.lineWidth,mkShape=ringStyle&&s.radarCircleMarkers!==false?'circle':st.markerShape;let body=`<polygon points="${pts.map(q=>q.join(',')).join(' ')}" fill="${fillOn?st.color:'none'}"${fillOn?` fill-opacity="${fillOpacity.toFixed(2)}"`:''} stroke="${st.color}" stroke-width="${lineW}"/>`;if(s.radarShowMarkers)pts.forEach(q=>body+=markerShapeSvg(mkShape,q[0],q[1],s.radarPointSize||st.pointSize,`fill="${st.markerFill==='series'?st.color:'white'}" stroke="${st.color}" stroke-width="1.2"`));out+=`<g data-gobject="series" data-gseries="${gi}" class="chart-object">${body}</g>`});out+=galleryLegend(groups);return out;
}

function exportGallerySvg(){const svg=$('#gallerySvg');if(!svg){toast('请先生成图形');return}download(new Blob([new XMLSerializer().serializeToString(svg)],{type:'image/svg+xml;charset=utf-8'}),`SimpleSciPlot_${safeFile(galleryDef().name)}.svg`)}
function exportGalleryPng(){const svg=$('#gallerySvg');if(!svg){toast('请先生成图形');return}const s=state.gallery.settings,scale=Math.max(1,Number(s.dpi||300)/96),name=`SimpleSciPlot_${safeFile(galleryDef().name)}_${s.dpi}dpi.png`,pick=beginSavePicker(name,'image/png'),xml=new XMLSerializer().serializeToString(svg),url=URL.createObjectURL(new Blob([xml],{type:'image/svg+xml'})),img=new Image();img.onload=()=>{const c=document.createElement('canvas');c.width=Math.round(s.width*scale);c.height=Math.round(s.height*scale);const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);c.toBlob(b=>saveViaPicker(pick,b,name),'image/png');URL.revokeObjectURL(url)};img.src=url}


// ===== v0.7.6 论文拼图工作台：平台图表 + 本地图片 =====
function bindCompose(){
  $('#addToFigure')?.addEventListener('click',()=>addCurrentChartToFigure(false));
  $('#composeBackStudio')?.addEventListener('click',()=>showView('chart'));
  $('#composeAddText')?.addEventListener('click',()=>addComposeAnnotation('text'));
  $('#composeAddArrow')?.addEventListener('click',()=>addComposeAnnotation('arrow'));
  $('#composeAddCurrent')?.addEventListener('click',()=>addCurrentChartToFigure(true));
  $('#composeImportImages')?.addEventListener('click',()=>$('#composeImageInput')?.click());
  $('#composeImageInput')?.addEventListener('change',async e=>{if(e.target.files?.length)await importComposeImages([...e.target.files]);e.target.value=''});
  $('#composeClear')?.addEventListener('click',()=>{if(!state.figureBoard.items.length)return;state.figureBoard.items=[];renderComposeWorkspace();toast('拼图已清空')});
  $('#composeExportSvg')?.addEventListener('click',exportComposeSvg);
  $('#composeExportPng')?.addEventListener('click',exportComposePng);
}
function currentChartSvgElement(){return $('#paperSvg')||$('#gallerySvg')}
function cleanChartSvgClone(svg){
  const clone=cleanAnnotationEditorArtifacts(svg.cloneNode(true));clone.removeAttribute('id');clone.querySelectorAll('.object-selected').forEach(el=>el.classList.remove('object-selected'));clone.querySelectorAll('[data-gobject],[data-object],[data-gdrag]').forEach(el=>{el.removeAttribute('data-gobject');el.removeAttribute('data-object');el.removeAttribute('data-gdrag');el.classList.remove('chart-object','draggable')});return clone;
}
function ensureComposeGridCapacity(){
  const b=state.figureBoard;b.columns=clamp(Number(b.columns)||2,1,6);b.rows=b.rows||2;
}
function addFigureItem(item){
  const b=state.figureBoard;item.label=item.label||indexLetter(b.items.length).toUpperCase();item.id=item.id||`panel_${Date.now()}_${Math.random().toString(36).slice(2,7)}`;if(b.freeLayout)item.free=item.free||composeDefaultFreeRect();b.items.push(item);b.selected=b.items.length-1;ensureComposeGridCapacity();
}
function addCurrentChartToFigure(openAfter=false){
  const svg=currentChartSvgElement();if(!svg){toast('当前没有可加入的图');return}
  const vb=svg.viewBox?.baseVal,w=vb?.width||Number(svg.getAttribute('width'))||980,h=vb?.height||Number(svg.getAttribute('height'))||660;
  let crop=null;
  if(state.figureBoard.trimWhitespace!==false)crop=computeSvgContentBox(svg,exportPaddingValue());
  const clone=cleanChartSvgClone(svg);
  if(crop)clone.setAttribute('viewBox',crop.join(' '));
  addFigureItem({title:workflowChartLabel(state.workflow.chartType),type:state.workflow.chartType,kind:'svg',width:crop?crop[2]:w,height:crop?crop[3]:h,svg:new XMLSerializer().serializeToString(clone),crop});
  toast(`已加入拼图：${state.figureBoard.items.at(-1).label} · ${workflowChartLabel(state.workflow.chartType)}`);if(openAfter)showView('compose');else renderComposeWorkspace();
}
function readAsText(file){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result||''));r.onerror=()=>reject(new Error(`无法读取 ${file.name}`));r.readAsText(file)})}
function readAsDataUrl(file){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result||''));r.onerror=()=>reject(new Error(`无法读取 ${file.name}`));r.readAsDataURL(file)})}
function imageDimensions(src){return new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve({width:img.naturalWidth||img.width||980,height:img.naturalHeight||img.height||660});img.onerror=()=>reject(new Error('图片尺寸读取失败'));img.src=src})}
function parseImportedSvg(text,name){
  const doc=new DOMParser().parseFromString(text,'image/svg+xml'),root=doc.documentElement;if(!root||root.nodeName.toLowerCase()!=='svg'||doc.querySelector('parsererror'))throw new Error(`${name} 不是有效 SVG`);
  root.querySelectorAll('script,foreignObject').forEach(x=>x.remove());
  const vb=(root.getAttribute('viewBox')||'').trim().split(/[ ,]+/).map(Number),width=vb.length===4&&Number.isFinite(vb[2])?vb[2]:parseFloat(root.getAttribute('width'))||980,height=vb.length===4&&Number.isFinite(vb[3])?vb[3]:parseFloat(root.getAttribute('height'))||660;
  if(!root.getAttribute('viewBox'))root.setAttribute('viewBox',`0 0 ${width} ${height}`);root.removeAttribute('id');
  let svg=new XMLSerializer().serializeToString(root),w=width,h=height,crop=null;
  if(state.figureBoard.trimWhitespace!==false){const box=computeSvgContentBoxFromString(svg,exportPaddingValue());if(box){crop=box;w=box[2];h=box[3];svg=svg.replace(/viewBox="[^"]*"/,`viewBox="${box.join(' ')}"`)}}
  return {kind:'svg',title:name.replace(/\.svg$/i,''),type:'imported-svg',width:w,height:h,svg,crop};
}
async function importComposeImages(files){
  let added=0;
  for(const file of files){
    try{
      if(file.type==='image/svg+xml'||/\.svg$/i.test(file.name)){addFigureItem(parseImportedSvg(await readAsText(file),file.name))}
      else if(/^image\//.test(file.type)||/\.(png|jpe?g|webp)$/i.test(file.name)){const src=await readAsDataUrl(file),dim=await imageDimensions(src);addFigureItem({kind:'image',title:file.name.replace(/\.[^.]+$/,''),type:'imported-image',width:dim.width,height:dim.height,src})}
      else continue;added++;
    }catch(err){toast(err.message||`无法导入 ${file.name}`)}
  }
  renderComposeWorkspace();if(added)toast(`已导入 ${added} 张本地图片`);
}
function addComposeAnnotation(type){
  const b=state.figureBoard,id=makeAnnotationId();let ann={id,type,color:'#111111',width:2,dash:'',fontFamily:b.labelFont||'Arial',fontSize:28,fontWeight:500};
  if(type==='text')Object.assign(ann,{text:'说明文字',x:b.width*.52,y:b.height*.12,background:'#ffffff',backgroundOpacity:.9,padding:8,borderColor:'#b8c5c0',borderWidth:1,cornerRadius:4});
  else Object.assign(ann,{x1:b.width*.35,y1:b.height*.18,x2:b.width*.50,y2:b.height*.32,arrowEnd:true,text:''});
  b.annotations.push(ann);b.selectedAnnotation=id;renderComposeWorkspace();toast(type==='text'?'已加入拼图文字框':'已加入拼图箭头：拖动“起”“终”圆点调整');
}
function selectedComposeAnnotation(){return state.figureBoard.annotations.find(a=>a.id===state.figureBoard.selectedAnnotation)}
function composeAnnotationSvg(ann,interactive=true){
  if(ann.type==='text'){
    const w=Math.max(40,String(ann.text||'').length*ann.fontSize*.62+(ann.padding||0)*2),h=ann.fontSize*1.35+(ann.padding||0)*2;
    return `<g data-compose-annotation="${ann.id}" class="compose-annotation" transform="translate(${ann.x} ${ann.y})"><rect x="${-w/2}" y="${-h+ann.fontSize*.35}" width="${w}" height="${h}" rx="${ann.cornerRadius??4}" fill="${ann.background}" fill-opacity="${ann.backgroundOpacity}" stroke="${ann.borderColor||'none'}" stroke-width="${ann.borderWidth||0}"/><text text-anchor="middle" font-family="${escAttr(ann.fontFamily)},sans-serif" font-size="${ann.fontSize}" font-weight="${ann.fontWeight}" fill="${ann.color}">${esc(ann.text)}</text></g>`
  }
  const col=ann.color||'#333333',wd=Number(ann.width)||2,x1=Number(ann.x1)||0,y1=Number(ann.y1)||0,x2=Number(ann.x2)||0,y2=Number(ann.y2)||0;
  const mx=(x1+x2)/2,my=(y1+y2)/2,handles=interactive?`${arrowEndpointHandleMarkup({id:ann.id,x:x1,y:y1,endpoint:'start',compose:true})}${arrowEndpointHandleMarkup({id:ann.id,x:x2,y:y2,endpoint:'end',compose:true})}`:'';
  let tail='';
  if(!interactive&&ann.arrowEnd!==false){const ang=Math.atan2(y2-y1,x2-x1),ah=9*wd;const px=x2-ah*Math.cos(ang-Math.PI/6),py=y2-ah*Math.sin(ang-Math.PI/6),qx=x2-ah*Math.cos(ang+Math.PI/6),qy=y2-ah*Math.sin(ang+Math.PI/6);tail=`<polygon points="${x2},${y2} ${px},${py} ${qx},${qy}" fill="${col}"/>`}
  return `<g data-compose-annotation="${ann.id}" class="compose-annotation"><line class="annotation-hit-line" data-compose-arrow-hit="1" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/><line data-compose-arrow-line="1" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col}" stroke-width="${wd}" ${ann.dash?`stroke-dasharray="${ann.dash}"`:''} ${interactive&&ann.arrowEnd!==false?'marker-end="url(#composeArrowHead)"':''}/>${tail}${ann.text?`<text data-compose-arrow-label="1" x="${mx}" y="${my-8}" text-anchor="middle" font-family="${escAttr(ann.fontFamily)},sans-serif" font-size="${ann.fontSize}" fill="${col}">${esc(ann.text)}</text>`:''}${handles}</g>`
}
function updateComposeArrowDom(group,ann){
  group.querySelectorAll('[data-compose-arrow-line],[data-compose-arrow-hit]').forEach(line=>{line.setAttribute('x1',ann.x1);line.setAttribute('y1',ann.y1);line.setAttribute('x2',ann.x2);line.setAttribute('y2',ann.y2)});
  const a=group.querySelector('[data-compose-arrow-handle="start"]'),b=group.querySelector('[data-compose-arrow-handle="end"]');if(a)a.setAttribute('transform',`translate(${ann.x1} ${ann.y1})`);if(b)b.setAttribute('transform',`translate(${ann.x2} ${ann.y2})`);
  const t=group.querySelector('[data-compose-arrow-label]');if(t){t.setAttribute('x',(ann.x1+ann.x2)/2);t.setAttribute('y',(ann.y1+ann.y2)/2-8)}
}
function bindComposeAnnotationInteractions(){
  const svg=$('#composeSvg');if(!svg)return;
  const pointOf=ev=>{const s=$('#composeSvg');return s?svgPoint(s,ev):{x:ev.clientX,y:ev.clientY}};
  // v1.3.5: 统一用 window 监听指针事件，避免拖动过程中重绘 DOM 导致监听丢失。
  const drag=(startEv,onMove,onEnd)=>{
    startEv.preventDefault();
    const move=ev=>{ev.preventDefault();onMove(pointOf(ev))};
    const up=()=>{window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',up);window.removeEventListener('pointercancel',up);onEnd()};
    window.addEventListener('pointermove',move);window.addEventListener('pointerup',up);window.addEventListener('pointercancel',up);
  };
  // v1.5.0: 辅助网格吸附——开启辅助网格后，面板移动/缩放按网格取整。
  const snapV=v=>{if(!state.figureBoard.auxGrid)return Math.round(v);const gs=Math.max(5,Number(state.figureBoard.auxGridSize)||50);return Math.round(v/gs)*gs};
  // 箭头端点手柄
  svg.querySelectorAll('[data-compose-arrow-handle]').forEach(handle=>handle.addEventListener('pointerdown',e=>{
    e.preventDefault();e.stopPropagation();const id=handle.dataset.composeAnnotationId,ann=state.figureBoard.annotations.find(a=>a.id===id);if(!ann)return;state.figureBoard.selectedAnnotation=id;
    const endpoint=handle.dataset.composeArrowHandle,group=handle.closest('[data-compose-annotation]');handle.classList.add('is-dragging');
    drag(e,p=>{if(endpoint==='start'){ann.x1=p.x;ann.y1=p.y}else{ann.x2=p.x;ann.y2=p.y}updateComposeArrowDom(group,ann)},()=>renderComposeWorkspace());
  }));
  // v1.3.5: 拖动面板本体即可移动（首次拖动会把网格布局冻结为自由排版）
  svg.querySelectorAll('rect[data-compose-panel]').forEach(hit=>hit.addEventListener('pointerdown',e=>{
    if(e.target.closest('[data-compose-label-drag]')||e.target.closest('[data-compose-resize]'))return;
    const i=Number(hit.dataset.composePanel),item=state.figureBoard.items[i];if(!item)return;
    state.figureBoard.selected=i;const start=pointOf(e);ensureComposeFreeLayout();const f0={x:item.free.x,y:item.free.y};
    drag(e,p=>{item.free.x=Math.max(0,snapV(f0.x+(p.x-start.x)));item.free.y=Math.max(0,snapV(f0.y+(p.y-start.y)));renderComposePreviewOnly()},()=>renderComposeWorkspace());
  }));
  // v1.3.5: 拖动右下角手柄缩放面板尺寸
  svg.querySelectorAll('[data-compose-resize]').forEach(hd=>hd.addEventListener('pointerdown',e=>{
    e.preventDefault();e.stopPropagation();const i=Number(hd.dataset.composeResize),item=state.figureBoard.items[i];if(!item)return;state.figureBoard.selected=i;const start=pointOf(e);ensureComposeFreeLayout();const f0={w:item.free.w,h:item.free.h};
    drag(e,p=>{item.free.w=clamp(snapV(f0.w+(p.x-start.x)),60,5000);item.free.h=clamp(snapV(f0.h+(p.y-start.y)),60,5000);renderComposePreviewOnly()},()=>renderComposeWorkspace());
  }));
  // v1.3.5: 拖动 A/B/C/D 标签自由定位（不再受内缩数值范围限制）
  svg.querySelectorAll('[data-compose-label-drag]').forEach(hd=>hd.addEventListener('pointerdown',e=>{
    e.preventDefault();e.stopPropagation();const i=Number(hd.dataset.composeLabelDrag),item=state.figureBoard.items[i];if(!item)return;state.figureBoard.selected=i;const start=pointOf(e),d0={x:Number(item.labelDx)||0,y:Number(item.labelDy)||0};
    drag(e,p=>{item.labelDx=Math.round(d0.x+(p.x-start.x));item.labelDy=Math.round(d0.y+(p.y-start.y));renderComposePreviewOnly()},()=>renderComposeWorkspace());
  }));
  // 拼图标注：选中与整体拖动
  $$('[data-compose-annotation]').forEach(el=>{
    el.addEventListener('click',e=>{e.stopPropagation();state.figureBoard.selectedAnnotation=el.dataset.composeAnnotation;renderComposeSettings();$$('[data-compose-annotation]').forEach(x=>x.classList.toggle('compose-annotation-selected',x===el))});
    el.addEventListener('pointerdown',e=>{if(e.target.closest('[data-compose-arrow-handle]'))return;e.stopPropagation();const ann=state.figureBoard.annotations.find(a=>a.id===el.dataset.composeAnnotation);if(!ann)return;state.figureBoard.selectedAnnotation=ann.id;const start=pointOf(e),snap=structuredClone(ann);
      drag(e,p=>{const dx=p.x-start.x,dy=p.y-start.y;if(ann.type==='text'){ann.x=snap.x+dx;ann.y=snap.y+dy}else{ann.x1=snap.x1+dx;ann.y1=snap.y1+dy;ann.x2=snap.x2+dx;ann.y2=snap.y2+dy}renderComposePreviewOnly()},()=>renderComposeWorkspace());
    });
  });
  svg.addEventListener('click',function composePanelSelect(e){const hit=e.target.closest&&e.target.closest('[data-compose-panel]');if(hit){state.figureBoard.selected=Number(hit.dataset.composePanel);renderComposeItemList();renderComposeSettings();renderComposePreviewOnly()}});
}
function renderComposeWorkspace(){
  if(!$('#composeStage'))return;ensureComposeGridCapacity();renderComposeItemList();renderComposeSettings();const svg=composeSvgMarkup();$('#composeStage').innerHTML=svg||'<div class="gallery-empty"><div class="compose-empty-grid"><i>A</i><i>B</i><i>C</i><i>D</i></div><b>还没有拼图面板</b><span>可加入当前 Chart Studio 图，也可直接导入 PNG、JPG、WebP 或 SVG。</span></div>';bindComposeAnnotationInteractions();const b=state.figureBoard;$('#composeCount').textContent=`${b.items.length} 张`;$('#composeCanvasMeta').textContent=`${b.columns} 列 × ${b.computedRows||b.rows||2} 行 · ${b.width} × ${b.computedHeight||b.height} px · ${b.dpi} dpi`;
}
function composeThumbSrc(item){return item.kind==='image'?item.src:svgDataUri(item.svg||'')}
function renderComposeItemList(){
  const box=$('#composeItemList'),items=state.figureBoard.items;if(!items.length){box.innerHTML='<div class="empty-state">尚未加入图表或图片</div>';return}
  box.innerHTML=items.map((item,i)=>`<div class="compose-item ${i===state.figureBoard.selected?'active':''}" data-compose-select="${i}"><div class="compose-thumb"><img alt="${escAttr(item.title)}" src="${composeThumbSrc(item)}"></div><div class="compose-item-meta"><label>面板标签<input data-compose-label="${i}" value="${escAttr(item.label||indexLetter(i).toUpperCase())}" maxlength="8"></label><label>跨列<select data-compose-colspan="${i}">${[1,2,3,4,5,6].map(n=>`<option value="${n}" ${(Number(item.colspan)||1)===n?'selected':''}>${n}</option>`).join('')}</select></label><b>${esc(item.title)}</b><small>${item.kind==='image'?'本地图片':'SVG 图表'} · ${item.width} × ${item.height}</small></div><div class="compose-item-actions"><button data-compose-up="${i}" ${i===0?'disabled':''}>↑</button><button data-compose-down="${i}" ${i===items.length-1?'disabled':''}>↓</button><button data-compose-remove="${i}" class="danger">×</button></div></div>`).join('');
  $$('[data-compose-select]').forEach(el=>el.addEventListener('click',e=>{if(e.target.closest('button,input,select,label'))return;state.figureBoard.selected=Number(el.dataset.composeSelect);renderComposeItemList()}));
  $$('[data-compose-label]').forEach(el=>el.addEventListener('input',()=>{items[Number(el.dataset.composeLabel)].label=el.value;renderComposePreviewOnly()}));
  $$('[data-compose-colspan]').forEach(el=>el.addEventListener('change',()=>{const it=items[Number(el.dataset.composeColspan)];if(!it)return;it.colspan=Math.max(1,Math.min(Number(el.value)||1,state.figureBoard.columns||2));ensureComposeGridCapacity();renderComposeWorkspace()}));
  $$('[data-compose-up]').forEach(el=>el.addEventListener('click',()=>moveComposeItem(Number(el.dataset.composeUp),-1)));
  $$('[data-compose-down]').forEach(el=>el.addEventListener('click',()=>moveComposeItem(Number(el.dataset.composeDown),1)));
  $$('[data-compose-remove]').forEach(el=>el.addEventListener('click',()=>{items.splice(Number(el.dataset.composeRemove),1);state.figureBoard.selected=clamp(state.figureBoard.selected,0,Math.max(0,items.length-1));renderComposeWorkspace()}));
}
function moveComposeItem(i,delta){const items=state.figureBoard.items,j=i+delta;if(j<0||j>=items.length)return;[items[i],items[j]]=[items[j],items[i]];state.figureBoard.selected=j;renderComposeWorkspace()}
function renderComposePreviewOnly(){const stage=$('#composeStage');if(stage){stage.innerHTML=composeSvgMarkup()||'';bindComposeAnnotationInteractions()}const b=state.figureBoard;const meta=$('#composeCanvasMeta');if(meta)meta.textContent=`${b.columns} 列 × ${b.computedRows||b.rows||2} 行 · ${b.width} × ${b.computedHeight||b.height} px · ${b.dpi} dpi`}
function composeGroup(title,inner,open){return `<details class="compose-group" ${open?'open':''}><summary>${title}</summary>${inner}</details>`}
function renderComposeSettings(){
  const b=state.figureBoard;b.labelFont=b.labelFont||'Arial';b.rows=b.rows||Math.max(1,Math.ceil(b.items.length/(b.columns||2)));b.auxGrid=b.auxGrid!==false;b.auxGridSize=Math.max(5,Number(b.auxGridSize)||50);
  const fonts=[['Arial','Arial'],['Times New Roman','Times New Roman'],['Calibri','Calibri'],['Helvetica','Helvetica'],['Georgia','Georgia'],['Microsoft YaHei','微软雅黑'],['SimSun','宋体'],['SimHei','黑体']];
  if(!$('#composeGroupStyle')){const st=document.createElement('style');st.id='composeGroupStyle';st.textContent='.compose-group{border:1px solid #e6ebed;border-radius:9px;margin-bottom:9px;overflow:hidden;background:#fff}.compose-group summary{cursor:pointer;font-weight:600;font-size:13px;padding:9px 11px;background:#f7f9f8;border-bottom:1px solid #edf1f0;list-style:none;display:flex;justify-content:space-between;align-items:center;margin:0}.compose-group summary::-webkit-details-marker{display:none}.compose-group summary::after{content:"▾";color:#8a969c;transition:transform .15s}.compose-group:not([open]) summary::after{transform:rotate(-90deg)}.compose-group>div{padding:10px 11px}.compose-group .field{margin-bottom:10px}.compose-group .small-note{color:#8a969c;font-size:11px;line-height:1.5;margin-top:6px}';document.head.appendChild(st)}
  const sel=b.items[b.selected];const selHtml=sel?`<div class="field"><label><span>宽度</span><output>${Number(sel.colspan)||1}</output></label><select id="composePanelColspan">${[1,2,3,4,5,6].map(n=>`<option value="${n}" ${(Number(sel.colspan)||1)===n?'selected':''}>${n} 格</option>`).join('')}</select></div><div class="field"><label><span>高度</span><output>${Number(sel.rowspan)||1}</output></label><select id="composePanelRowspan">${[1,2,3,4,5].map(n=>`<option value="${n}" ${(Number(sel.rowspan)||1)===n?'selected':''}>${n} 格</option>`).join('')}</select></div><div class="small-note">点击画布上的图可选中；拖动面板自由移动，拖动右下角蓝色手柄缩放——首次拖动后自动切换为自由排版。开启辅助网格后，选中面板右下角会显示“宽 × 高（格）”。</div>`:'<div class="small-note">在画布上点击任意图即可选中后编辑尺寸。</div>';
  const html=composeGroup('画布与布局',`${composeSelect('columns','列数',[[1,'1 列'],[2,'2 列'],[3,'3 列'],[4,'4 列'],[5,'5 列'],[6,'6 列']])}${composeNumber('width','总宽度',800,5000,10)}${composeRange('gap','面板间距',0,200,1)}${composeNumber('padding','外边距',0,160,1)}${composeCheck('trimWhitespace','裁剪面板白边（自动去掉图周围空白）')}${composeNumber('height','总高度（不足时自动扩展）',600,5000,10)}${composeSelect('dpi','PNG 清晰度',[[96,'96 dpi'],[150,'150 dpi'],[300,'300 dpi'],[600,'600 dpi']])}${composeColor('background','背景颜色')}${composeCheck('auxGrid','辅助网格线（拖动/缩放自动吸附，仅编辑时显示，不导出）')}${composeNumber('auxGridSize','网格大小（px）',10,200,5)}${b.freeLayout?'<button id="composeAutoLayout" class="ghost wide" type="button">恢复自动网格排列</button><div class="small-note">当前为自由排版：面板可任意拖动、缩放并自动吸附网格；修改列数或间距会重新按网格排列全部面板。</div>':''}`,true)
  +composeGroup('选中面板',selHtml,true)
  +composeGroup('面板标签',`${composeCheck('labelEnabled','显示 A、B、C、D 标签')}${composeSelect('labelFont','字体',fonts)}${composeRange('labelSize','字号',12,72,1)}${composeSelect('labelWeight','字重',[[400,'常规'],[500,'中等'],[600,'半粗'],[700,'粗体']])}${composeColor('labelColor','颜色')}${composeSelect('labelPosition','位置',[['top-left','左上角'],['top-right','右上角'],['outside-top-left','面板外左上']])}${composeNumber('labelInsetX','水平内缩',-40,80,1)}${composeNumber('labelInsetY','垂直内缩',-40,80,1)}<div class="small-note">显示标签后可直接在画布上拖动 A、B、C、D 到任意位置，无需再用内缩微调。</div>`,false)
  +composeGroup('拼图文字与箭头',composeAnnotationSettingsHtml(fonts),false);
  $('#composeSettings').innerHTML=html;$$('[data-compose-setting]').forEach(el=>{const fn=ev=>{const k=el.dataset.composeSetting;let v=el.type==='checkbox'?el.checked:el.value;if(['number','range'].includes(el.type)||['columns','rows','dpi'].includes(k))v=Number(v);state.figureBoard[k]=v;if(k==='columns'||k==='rows')ensureComposeGridCapacity();if((k==='columns'||k==='gap')&&state.figureBoard.freeLayout&&state.figureBoard.items.length&&ev.type==='change'){state.figureBoard.freeLayout=false;state.figureBoard.items.forEach(it=>{delete it.free});renderComposeWorkspace();toast('已按新设置重新网格排列');return}renderComposePreviewOnly();const out=el.closest('.field')?.querySelector('output');if(out)out.textContent=paintLabel(state.figureBoard[k])};el.addEventListener('input',fn);el.addEventListener('change',fn)});$('#composePanelColspan')?.addEventListener('change',e=>{const it=state.figureBoard.items[state.figureBoard.selected];if(!it)return;it.colspan=Math.max(1,Math.min(Number(e.target.value)||1,state.figureBoard.columns||2));renderComposePreviewOnly();const out=e.target.closest('.field')?.querySelector('output');if(out)out.textContent=it.colspan});$('#composePanelRowspan')?.addEventListener('change',e=>{const it=state.figureBoard.items[state.figureBoard.selected];if(!it)return;it.rowspan=Math.max(1,Math.min(Number(e.target.value)||1,5));renderComposePreviewOnly();const out=e.target.closest('.field')?.querySelector('output');if(out)out.textContent=it.rowspan});bindComposeAnnotationInputs();$('#composeAutoLayout')?.addEventListener('click',()=>{const fb=state.figureBoard;fb.freeLayout=false;fb.items.forEach(it=>{delete it.free});renderComposeWorkspace()});
}
function composeAnnotationSettingsHtml(fonts){
  const b=state.figureBoard,ann=selectedComposeAnnotation(),list=b.annotations.map((a,i)=>`<button type="button" class="compose-ann-chip ${a.id===b.selectedAnnotation?'active':''}" data-compose-ann-select="${a.id}">${annotationTypeLabel(a.type)} ${i+1}</button>`).join('');
  let fields='<div class="empty-state">使用顶部“＋文字框”或“＋箭头”添加拼图标注。</div>',tip='文字框和箭头可直接在组合图中拖动。';
  if(ann){
    if(ann.type==='text')fields=composeAnnText('text','文字内容')+composeAnnNumber('x','水平位置',0,5000,1)+composeAnnNumber('y','垂直位置',0,5000,1)+composeAnnSelect('fontFamily','字体',fonts)+composeAnnRange('fontSize','字号',10,96,1)+composeAnnSelect('fontWeight','字重',[[300,'细体'],[400,'常规'],[500,'中等'],[600,'半粗'],[700,'粗体']])+composeAnnColor('color','文字颜色')+composeAnnColor('background','文字框底色')+composeAnnRange('backgroundOpacity','底色透明度',0,1,.05)+composeAnnRange('padding','内边距',0,40,1)+composeAnnColor('borderColor','边框颜色')+composeAnnRange('borderWidth','边框粗细',0,8,.1)+composeAnnRange('cornerRadius','圆角',0,24,1);
    else{fields=composeAnnText('text','箭头文字')+composeAnnSelect('fontFamily','字体',fonts)+composeAnnRange('fontSize','文字字号',10,72,1)+composeAnnColor('color','颜色')+composeAnnRange('width','线宽',.5,8,.1)+composeAnnSelect('dash','线型',[['','实线'],['8 5','虚线'],['2 4','点线']])+composeAnnCheck('arrowEnd','显示箭头');tip='拖动箭头本体可整体移动；拖动两端圆形手柄可任意改变方向和长度。';}
    fields+=`<button id="composeDeleteAnnotation" class="ghost danger wide" type="button">删除此标注</button>`;
  }
  return `<div class="object-property-section"><div class="compose-ann-list">${list||'<span class="small-note">暂无标注</span>'}</div>${fields}<div class="annotation-drag-tip">${tip}</div></div>`;
}
function composeAnnWrap(k,l,input){const a=selectedComposeAnnotation(),v=a?.[k]??'';return `<div class="field"><label><span>${l}</span><output>${esc(paintLabel(v))}</output></label>${input}</div>`}
function composeAnnText(k,l){const a=selectedComposeAnnotation();return composeAnnWrap(k,l,`<input data-compose-ann-setting="${k}" type="text" value="${escAttr(a?.[k]??'')}">`)}
function composeAnnNumber(k,l,min,max,step){const a=selectedComposeAnnotation();return composeAnnWrap(k,l,`<input data-compose-ann-setting="${k}" type="number" min="${min}" max="${max}" step="${step}" value="${a?.[k]??''}">`)}
function composeAnnRange(k,l,min,max,step){const a=selectedComposeAnnotation();return composeAnnWrap(k,l,`<input data-compose-ann-setting="${k}" type="range" min="${min}" max="${max}" step="${step}" value="${a?.[k]??0}">`)}
function composeAnnColor(k,l){const a=selectedComposeAnnotation();return composeAnnWrap(k,l,`<input data-compose-ann-setting="${k}" type="color" value="${a?.[k]||'#111111'}">`)}
function composeAnnSelect(k,l,opts){const a=selectedComposeAnnotation(),v=a?.[k]??'';return composeAnnWrap(k,l,`<select data-compose-ann-setting="${k}">${opts.map(([x,n])=>`<option value="${x}" ${String(v)===String(x)?'selected':''}>${n}</option>`).join('')}</select>`)}
function composeAnnCheck(k,l){const a=selectedComposeAnnotation();return `<label class="check-row"><input data-compose-ann-setting="${k}" type="checkbox" ${a?.[k]?'checked':''}>${l}</label>`}
function bindComposeAnnotationInputs(){
  $$('[data-compose-ann-select]').forEach(btn=>btn.addEventListener('click',()=>{state.figureBoard.selectedAnnotation=btn.dataset.composeAnnSelect;renderComposeSettings();renderComposePreviewOnly()}));
  $$('[data-compose-ann-setting]').forEach(el=>{const fn=()=>{const a=selectedComposeAnnotation();if(!a)return;let v=el.type==='checkbox'?el.checked:el.value;if(['number','range'].includes(el.type))v=Number(v);a[el.dataset.composeAnnSetting]=v;renderComposePreviewOnly()};el.addEventListener('input',fn);el.addEventListener('change',fn)});
  $('#composeDeleteAnnotation')?.addEventListener('click',()=>{const b=state.figureBoard;b.annotations=b.annotations.filter(a=>a.id!==b.selectedAnnotation);b.selectedAnnotation=b.annotations.at(-1)?.id||null;renderComposeWorkspace()});
}

function composeWrap(label,key,input){return `<div class="field"><label><span>${label}</span><output>${esc(paintLabel(state.figureBoard[key]))}</output></label>${input}</div>`}
function composeNumber(k,l,min,max,step){return composeWrap(l,k,`<input data-compose-setting="${k}" type="number" min="${min}" max="${max}" step="${step}" value="${state.figureBoard[k]}">`)}
function composeRange(k,l,min,max,step){return composeWrap(l,k,`<input data-compose-setting="${k}" type="range" min="${min}" max="${max}" step="${step}" value="${state.figureBoard[k]}">`)}
function composeSelect(k,l,opts){return composeWrap(l,k,`<select data-compose-setting="${k}">${opts.map(([v,n])=>`<option value="${v}" ${String(state.figureBoard[k])===String(v)?'selected':''}>${n}</option>`).join('')}</select>`)}
function composeColor(k,l){return composeWrap(l,k,`<input data-compose-setting="${k}" type="color" value="${state.figureBoard[k]}">`)}
function composeCheck(k,l){return `<label class="check-row"><input data-compose-setting="${k}" type="checkbox" ${state.figureBoard[k]?'checked':''}>${l}</label>`}
function svgDataUri(svg){return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`}
function prefixSvgIds(text,prefix){let out=String(text);const ids=[];out=out.replace(/\bid="([^"]+)"/g,(m,id)=>{ids.push(id);return `id="${prefix}${id}"`});ids.forEach(id=>{const escId=id.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');out=out.replace(new RegExp(`url\\(#${escId}\\)`,'g'),`url(#${prefix}${id})`).replace(new RegExp(`(["'])#${escId}(["'])`,'g'),`$1#${prefix}${id}$2`)});return out}
function svgInner(text){const m=String(text).match(/<svg\b[^>]*>([\s\S]*)<\/svg>/i);return m?m[1]:text}
function svgRootPresentation(text){try{const doc=new DOMParser().parseFromString(String(text),'image/svg+xml'),root=doc.documentElement;return{style:root.getAttribute('style')||'',fontFamily:root.getAttribute('font-family')||'',fontWeight:root.getAttribute('font-weight')||''}}catch{return{style:'',fontFamily:'',fontWeight:''}}}
// v1.3.5: 旧实现用正则扫描形状坐标，忽略 <g transform>，会把带留白的图表裁偏；
// 现改为委托真实 getBBox 测量，保持“传入字符串→返回新字符串”的原有接口。
function trimSvgWhitespace(svg,pad=8){
  const box=computeSvgContentBoxFromString(svg,pad);
  if(!box)return svg;
  return String(svg).replace(/viewBox="[^"]*"/,`viewBox="${box.join(' ')}"`);
}
// v1.3.5: 网格自动排列——返回每张图的绝对矩形（自由排版关闭时的默认布局）。
function composeGridRects(){
  const b=state.figureBoard,items=b.items;
  const W=clamp(Number(b.width)||1600,800,5000),H=clamp(Number(b.height)||1200,600,5000),cols=clamp(Number(b.columns)||2,1,6),gap=Math.max(0,Number(b.gap)||0),pad=Math.max(0,Number(b.padding)||0),cellW=(W-pad*2-gap*(cols-1))/cols;
  // 贪心网格：按顺序放置，支持跨列/跨行
  const grid={},pos=[];
  items.forEach((item,i)=>{
    const sc=Math.max(1,Math.min(Number(item.colspan)||1,cols)),sr=Math.max(1,Math.min(Number(item.rowspan)||1,5));let placed=false;
    for(let r=0;!placed&&r<40;r++){for(let c=0;c+sc<=cols;c++){
      let free=true;
      for(let rr=r;rr<r+sr;rr++){const row=grid[rr]||(grid[rr]={});for(let cc=c;cc<c+sc;cc++){if(row[cc]){free=false;break}}if(!free)break}
      if(free){for(let rr=r;rr<r+sr;rr++){const row=grid[rr]||(grid[rr]={});for(let cc=c;cc<c+sc;cc++)row[cc]=1}pos.push({i,r,c,sc,sr});placed=true;break}
    }}
    if(!placed){let r=0;while(grid[r])r++;const row=grid[r]||(grid[r]={});for(let cc=0;cc<sc;cc++)row[cc]=1;pos.push({i,r,c:0,sc,sr:1})}
  });
  const rowCount=pos.reduce((m,p)=>Math.max(m,p.r+p.sr),0);
  // 行高自适应：每个面板按自身宽高比分摊到所占行
  const rowH=new Array(rowCount).fill(0);
  pos.forEach(p=>{const item=items[p.i],w=cellW*p.sc+gap*(p.sc-1);
    const natH=(item.height&&item.width)?w*Number(item.height)/Number(item.width):w*.6;
    const per=Math.max(60,natH/p.sr);
    for(let r=p.r;r<p.r+p.sr;r++)rowH[r]=Math.max(rowH[r]||0,per)});
  const contentH=rowH.reduce((s,h)=>s+h,0)+gap*(rowCount-1);
  const Hf=Math.max(H,contentH+pad*2);
  const yStart=pad+(Hf-contentH-pad*2)/2;
  const yOf=new Array(rowCount).fill(0);{let acc=yStart;for(let r=0;r<rowCount;r++){yOf[r]=acc;acc+=rowH[r]+gap}}
  const xOf=c=>pad+c*(cellW+gap);
  b.computedHeight=Hf;b.computedRows=rowCount;
  const rects=pos.map(p=>{const w=cellW*p.sc+gap*(p.sc-1);let h=rowH[p.r]+gap*(p.sr-1);for(let r=p.r+1;r<p.r+p.sr;r++)h+=rowH[r];return{i:p.i,x:xOf(p.c),y:yOf[p.r],w,h}});
  return {W,Hf,rects,cellW};
}
// v1.3.5: 自由排版——面板被拖动/缩放后，直接使用记录下来的绝对矩形。
function composeFreeRects(){
  const b=state.figureBoard,items=b.items;
  const W=clamp(Number(b.width)||1600,800,5000),H=clamp(Number(b.height)||1200,600,5000),pad=Math.max(0,Number(b.padding)||0);
  let maxY=H;
  const rects=items.map((item,i)=>{const f=item.free||{},w=clamp(Number(f.w)||400,60,W),h=clamp(Number(f.h)||300,60,5000),x=clamp(Number(f.x)||0,0,Math.max(0,W-60)),y=Math.max(0,Number(f.y)||0);maxY=Math.max(maxY,y+h);return{i,x,y,w,h}});
  b.computedHeight=Math.ceil(maxY+pad);b.computedRows=1;
  return {W,Hf:b.computedHeight,rects,cellW:rects.length?rects[0].w:400};
}
function composeLayoutRects(){const b=state.figureBoard;return (b.freeLayout&&b.items.length)?composeFreeRects():composeGridRects()}
// 首次拖动/缩放时，把当前网格布局冻结成绝对矩形，之后进入自由排版。
function ensureComposeFreeLayout(){
  const b=state.figureBoard,items=b.items;if(!items.length){b.freeLayout=true;return}
  if(b.freeLayout&&items.every(it=>it.free))return;
  const {rects,cellW}=composeGridRects(),byIdx={};rects.forEach(r=>byIdx[r.i]=r);
  items.forEach((it,i)=>{const r=byIdx[i]||{x:0,y:i*260,w:cellW,h:cellW*.6};it.free={x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.w),h:Math.round(r.h)}});
  b.freeLayout=true;
}
// 自由排版下新增面板的默认落点：放在现有面板下方。
function composeDefaultFreeRect(){
  const b=state.figureBoard,W=clamp(Number(b.width)||1600,800,5000),pad=Math.max(0,Number(b.padding)||0),gap=Math.max(0,Number(b.gap)||0);
  const maxB=b.items.reduce((m,it)=>Math.max(m,(it.free?(Number(it.free.y)||0)+(Number(it.free.h)||0):0)),0);
  const w=Math.round((W-pad*2-gap)/2)||400;
  return {x:pad,y:maxB?maxB+gap:pad,w,h:Math.round(w*.6)};
}
function composeSvgMarkup(interactive=true){
  const b=state.figureBoard,items=b.items;if(!items.length&&!b.annotations.length)return'';ensureComposeGridCapacity();
  const lay=composeLayoutRects(),W=lay.W,Hf=lay.Hf;
  let body=`<rect width="${W}" height="${Hf}" fill="${b.background}"/>`;
  // v1.5.0: 辅助网格线——仅编辑态显示、不导出；拖动/缩放时按网格吸附。
  if(interactive&&b.auxGrid){const gs=Math.max(5,Number(b.auxGridSize)||50);let g='';for(let gx=gs;gx<W;gx+=gs)g+=`<line x1="${gx}" y1="0" x2="${gx}" y2="${Hf}"/>`;for(let gy=gs;gy<Hf;gy+=gs)g+=`<line x1="0" y1="${gy}" x2="${W}" y2="${gy}"/>`;if(g)body+=`<g data-aux-grid="1" stroke="#808080" stroke-opacity=".35" stroke-width="1" pointer-events="none">${g}</g>`}
  const selectedI=b.selected;
  lay.rects.forEach(r=>{
    const i=r.i,x=r.x,y=r.y,w=r.w,ph=r.h,item=items[i];if(!item)return;
    if(item.kind==='image'){body+=`<image x="${x}" y="${y}" width="${w}" height="${ph}" href="${escAttr(item.src)}" preserveAspectRatio="xMidYMid meet"${interactive?` data-compose-panel="${i}" style="cursor:pointer"`:''}/>`}
    else{
      const src=item.svg;let crop=(item.crop&&item.crop.length===4)?item.crop:null;
      // v1.3.5: 兼容旧存档——没有 crop 的项先按真实内容测量一次并缓存，自动纠正旧裁剪。
      if(!crop&&b.trimWhitespace!==false){const box=computeSvgContentBoxFromString(src,exportPaddingValue());if(box){item.crop=box;item.width=box[2];item.height=box[3]}crop=item.crop||null}
      const vbx=crop||parseSvgViewBox(src)||[0,0,item.width||w,item.height||ph],prefix=`p${i}_`,prefixed=prefixSvgIds(src,prefix),inner=svgInner(prefixed),pres=svgRootPresentation(src),style=pres.style?` style="${escAttr(pres.style)}"`:'',ff=pres.fontFamily?` font-family="${escAttr(pres.fontFamily)}"`:'',fw=pres.fontWeight?` font-weight="${escAttr(pres.fontWeight)}"`:'';
      body+=`<svg x="${x}" y="${y}" width="${w}" height="${ph}" viewBox="${vbx.join(' ')}" preserveAspectRatio="xMidYMid meet"${style}${ff}${fw}${interactive?` data-compose-panel="${i}" style="cursor:pointer"`:''}>${inner}</svg>`
    }
    if(interactive&&i===selectedI)body+=`<rect x="${x}" y="${y}" width="${w}" height="${ph}" fill="none" stroke="#2f6fed" stroke-width="2.5" pointer-events="none"/>`
    if(interactive)body+=`<rect x="${x}" y="${y}" width="${w}" height="${ph}" fill="rgba(0,0,0,0)" pointer-events="all" data-compose-panel="${i}" style="cursor:pointer"/>`;
    if(b.labelEnabled){
      let blx=x+Number(b.labelInsetX||0),bly=y+(Number(b.labelSize)||32)+Number(b.labelInsetY||0),anchor='start';
      if(b.labelPosition==='top-right'){blx=x+w-Number(b.labelInsetX||0);anchor='end'}else if(b.labelPosition==='outside-top-left'){blx=x-Number(b.labelInsetX||0);bly=y-Number(b.labelInsetY||0)}
      const lx=blx+(Number(item.labelDx)||0),ly=bly+(Number(item.labelDy)||0),fs=Number(b.labelSize)||32,txt=String(item.label||indexLetter(i).toUpperCase());
      body+=`<text x="${lx}" y="${ly}" text-anchor="${anchor}" font-family="${escAttr(b.labelFont||'Arial')},sans-serif" font-size="${fs}" font-weight="${b.labelWeight}" fill="${b.labelColor}" pointer-events="none">${esc(txt)}</text>`;
      if(interactive){const ew=Math.max(18,fs*.74*txt.length+12),ex=anchor==='end'?lx-ew:lx-6;body+=`<rect x="${ex}" y="${ly-fs}" width="${ew+12}" height="${fs*1.4}" fill="rgba(0,0,0,0)" data-compose-label-drag="${i}" style="cursor:move;touch-action:none"/>`}
    }
    if(interactive&&i===selectedI)body+=`<rect x="${x+w-22}" y="${y+ph-22}" width="22" height="22" rx="4" fill="#2f6fed" fill-opacity=".92" stroke="#ffffff" stroke-width="2" data-compose-resize="${i}" style="cursor:nwse-resize;touch-action:none"/>`;
    // v1.5.0: 选中面板右下角实时显示“宽 × 高（格）”
    if(interactive&&i===selectedI&&b.auxGrid){const gs=Math.max(5,Number(b.auxGridSize)||50);body+=`<text x="${x+w-26}" y="${y+ph-28}" text-anchor="end" font-family="Arial,sans-serif" font-size="14" font-weight="700" fill="#2f6fed" pointer-events="none">${Math.max(1,Math.round(w/gs))} × ${Math.max(1,Math.round(ph/gs))} 格</text>`}
  });
  body+=(b.annotations||[]).map(a=>composeAnnotationSvg(a,interactive)).join('');
  return `<svg id="composeSvg" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${Hf}" viewBox="0 0 ${W} ${Hf}" style="background:${b.background}">${body}</svg>`;
}
function exportComposeSvg(){const markup=paintifyHtml(materializeSvgGradients(composeSvgMarkup(false)));if(!markup){toast('请先加入至少一张图或图片');return}download(new Blob([markup],{type:'image/svg+xml;charset=utf-8'}),`${safeFile(state.design.experimentName)}_论文拼图.svg`)}
function exportComposePng(){const markup=paintifyHtml(materializeSvgGradients(composeSvgMarkup(false)));if(!markup){toast('请先加入至少一张图或图片');return}const b=state.figureBoard,scale=Math.max(1,Number(b.dpi||300)/96),name=`${safeFile(state.design.experimentName)}_论文拼图_${b.dpi}dpi.png`,pick=beginSavePicker(name,'image/png'),url=URL.createObjectURL(new Blob([markup],{type:'image/svg+xml'})),img=new Image();img.onload=()=>{const c=document.createElement('canvas');c.width=Math.round(b.width*scale);c.height=Math.round((b.computedHeight||b.height)*scale);const ctx=c.getContext('2d');ctx.fillStyle=paintSolid(b.background);ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);c.toBlob(blob=>saveViaPicker(pick,blob,name),'image/png');URL.revokeObjectURL(url)};img.onerror=()=>{URL.revokeObjectURL(url);toast('拼图导出失败，请检查导入图片格式')};img.src=url}


// ===== 页面导览（左下角"?"）=====
const TOUR_STEPS={
  plan:[
    {target:'.goal-tabs,[data-goal-tab]',title:'① 选研究目的',text:'先点一个你要解决的问题（如组间比较、时间趋势），系统会据此推荐合适的图和数据模板。'},
    {target:'#chartSearch,.chart-grid,.goal-grid,[data-route-chart]',title:'② 选图类型',text:'在卡片里挑一个图，点一下就定下来；搜索框可以快速筛。'},
    {target:'[data-open="data"]',title:'③ 下一步',text:'选好图后，点这个绿色按钮进入「数据模板与导入」。'}
  ],
  data:[
    {target:'#downloadCurrentXlsx,#downloadCurrentCsv',title:'① 下载模板',text:'先下载和当前图配套的 Excel 模板，按照模板规则填写即可。'},
    {target:'#fileInput,[data-drop],.drop-zone,#dataFile',title:'② 导入数据',text:'把填好的 Excel 拖进来，或点这里选择文件。同名自动算一组，A-1/A-2 是平行，同名列重复=重复测定。'},
    {target:'#nextStepBtn',title:'③ 下一步',text:'导入成功后点这里，进入「初步分析」。'}
  ],
  statistics:[
    {target:'.stat-table,#descriptTable,table',title:'① 描述统计',text:'这里自动算出每组的均值、标准差、样本量，不用自己在 Excel 里算。'},
    {target:'.warning-banner,.data-warning',title:'② 数据提醒',text:'有异常数据会在这里黄色提醒，先处理再作图。'},
    {target:'#goChart,#nextStepBtn',title:'③ 进入作图',text:'确认数据没问题，点这里进 Chart Studio 开始调图。'}
  ],
  chart:[
    {target:'#view-chart .object-tree,#objectTree,[data-layer-id]',title:'① 左侧对象树',text:'想改图哪部分，就点这里：图题、坐标轴、图例、背景……点中哪个，右边就出哪个的设置。'},
    {target:'#paperSvg,.chart-canvas,#chartCanvas',title:'② 中间画布',text:'图画在这里。图题、坐标轴、图例可以直接用鼠标拖动位置。'},
    {target:'#propertyEditor',title:'③ 右侧属性面板',text:'选中对象后，在这里调颜色、字号、粗细、显著性字母、误差棒等。'},
    {target:'#view-chart .property-section:has(#paletteFile),#view-chart',title:'④ 配色与参数',text:'左侧树里有「配色参数」「图片参数」，可以存一套配色和图设置，下次直接套用。'},
    {target:'#exportFormat,#exportNow,.export-buttons,[data-export]',title:'⑤ 导出',text:'先在下拉里选格式：PNG/TIFF 是最常用的位图（300–600 dpi），SVG 为可缩放矢量图，EPS/PDF 为高分辨率位图封装。选好后点“一键导出”。'}
  ],
  compose:[
    {target:'#addToCompose,.add-compose,[data-add-compose]',title:'① 加入拼图',text:'把你之前做好的图一张张加进来。'},
    {target:'#composeCanvas,.compose-board,#composeSvg',title:'② 拼图画布',text:'多图自动排列，A/B/C/D 面板标签自动加。'},
    {target:'#composeGap,[data-compose-gap]',title:'③ 调间距',text:'在这里调图与图之间的空白大小，紧凑导出会自动裁白边。'},
    {target:'#exportComposeSvg,#exportComposePng',title:'④ 导出整图',text:'满意后导出整版拼图，直接是论文图版。'}
  ]
};
function tourCss(){if($('#tourCss'))return;const c=document.createElement('style');c.id='tourCss';c.textContent='#tourFab{position:fixed;right:18px;bottom:18px;width:40px;height:40px;border-radius:50%;background:linear-gradient(135deg,#6aa6ff,#5b8def);color:#fff;border:none;font-size:18px;font-weight:700;cursor:pointer;line-height:1;padding:0;box-shadow:0 4px 14px rgba(91,141,239,.45);z-index:9998}#tourFab:hover{transform:scale(1.1)}#settingSearchWrap{position:relative;margin-left:14px;display:inline-block;vertical-align:middle}#settingSearch{padding:5px 10px;border:1px solid #c9d2d8;border-radius:14px;font-size:12px;width:150px;outline:none}#settingSearch:focus{border-color:#5b8def}#settingSearchDrop{position:absolute;top:100%;left:0;margin-top:4px;background:#fff;border:1px solid #e0e6ea;border-radius:8px;box-shadow:0 6px 20px rgba(0,0,0,.15);max-height:260px;overflow-y:auto;min-width:220px;z-index:50;display:none}#settingSearchDrop button{display:block;width:100%;text-align:left;padding:7px 12px;border:none;background:none;cursor:pointer;font-size:12px;color:#2a3340}#settingSearchDrop button:hover{background:#eef4ff}#settingSearchDrop button small{color:#8a969c;margin-left:6px}.tour-mask{position:fixed;inset:0;background:rgba(20,28,38,.55);z-index:9999;pointer-events:none}.tour-hl{outline:3px solid #ffd166;outline-offset:3px;border-radius:8px;position:relative;z-index:10000!important;transition:all .2s}.tour-bubble{position:fixed;z-index:10001;max-width:300px;max-height:80vh;overflow-y:auto;background:#fff;border-radius:14px;padding:14px 16px;box-shadow:0 10px 34px rgba(0,0,0,.28);font-size:13px;line-height:1.65;color:#2a3340}.tour-bubble h4{margin:0 0 6px;font-size:14px;color:#3a6fd8}.tour-bubble .tour-nav{display:flex;gap:8px;margin-top:10px;justify-content:flex-end}.tour-bubble button{padding:5px 12px;border-radius:6px;border:1px solid #c9d2d8;background:#f4f7f9;cursor:pointer;font-size:12px}.tour-bubble .tour-next{background:#5b8def;color:#fff;border-color:#5b8def}.tour-bubble .tour-skip{color:#8a969c}';document.head.appendChild(c)}
function ensureTourFab(){tourCss();if(!$('#tourFab')){const b=document.createElement('button');b.id='tourFab';b.textContent='?';b.title='查看本页使用说明';b.onclick=startTour;document.body.appendChild(b)}ensureSettingSearch()}
const SETTING_INDEX=[
 {id:'title',label:'图题',kw:'图题 标题 title 大字'},
 {id:'subtitle',label:'副标题',kw:'副标题 副标 subtitle'},
 {id:'typography',label:'字体与字号',kw:'字体 字号 字重 英文 中文 font typography'},
 {id:'canvas',label:'画布与导出',kw:'画布 尺寸 宽度 高度 dpi 清晰度 比例 导出 紧凑 svg png'},
 {id:'axis-z',label:'Z轴与标题',kw:'Z轴 纵深 层 系列 标题 刻度 温度 axis-z z轴'},
 {id:'axis-x',label:'X轴与横标题',kw:'X轴 横坐标 标题 刻度 数字 倾斜 axis-x x轴'},
 {id:'axis-y',label:'Y轴与纵标题',kw:'Y轴 纵坐标 标题 刻度 数字 axis-y y轴'},
 {id:'legend',label:'图例内容',kw:'图例 legend 位置 列数'},
 {id:'legend-frame',label:'图例边框',kw:'图例边框 边框 阴影'},
 {id:'frame',label:'图片边框',kw:'边框 框线 frame'},
 {id:'background',label:'背景与网格',kw:'背景 底色 网格 横网格 纵网格 background'},
 {id:'palette',label:'配色参数',kw:'配色 颜色 色板 hex 保存配色 palette'},
 {id:'style',label:'图片参数',kw:'图参数 保存参数 导入参数 style'},
 {id:'methodnote',label:'方法说明',kw:'方法说明 材料与方法 论文文案 method'},
 {id:'error',label:'误差棒',kw:'误差棒 误差 sd sem ci 标准差 标准误 error'},
 {id:'letters',label:'显著性字母',kw:'显著性 字母 多重比较 duncan tukey letters 差异'},
 {id:'series',label:'系列颜色与样式',kw:'系列 颜色 线宽 标记 点 形状 折线'}
];
function ensureSettingSearch(){const titleEl=$('#studioContextTitle');if(!titleEl||$('#settingSearchWrap'))return;
  const wrap=document.createElement('span');wrap.id='settingSearchWrap';
  wrap.innerHTML='<input id="settingSearch" type="text" placeholder="搜索设置…" autocomplete="off"><div id="settingSearchDrop"></div>';
  titleEl.parentElement.appendChild(wrap);
  const input=$('#settingSearch'),drop=$('#settingSearchDrop');
  input.addEventListener('input',()=>{const q=input.value.trim().toLowerCase();if(!q){drop.style.display='none';return}
    const hits=SETTING_INDEX.filter(x=>x.label.toLowerCase().includes(q)||x.kw.toLowerCase().includes(q));
    drop.innerHTML=hits.length?hits.map(h=>'<button type="button" data-setting-id="'+h.id+'">'+h.label+'</button>').join(''):'<button type="button" disabled>无匹配</button>';
    drop.style.display='block'});
  drop.addEventListener('click',e=>{const b=e.target.closest('button[data-setting-id]');if(!b)return;state.chart.selected=b.dataset.settingId;renderLayers();renderProperties();drop.style.display='none';input.value=''});
  document.addEventListener('click',e=>{if(!wrap.contains(e.target))drop.style.display='none'});
}
function tourFind(sel){if(!sel)return null;for(const s of sel.split(',').map(x=>x.trim())){const el=$(s);if(el&&el.offsetParent!==null)return el}return null}
function startTour(){
  const steps=TOUR_STEPS[state.view]||[];
  if(!steps.length){toast('本页暂无使用说明');return}
  let i=0;
  const old=$('.tour-mask');if(old)old.remove();const oldB=$('.tour-bubble');if(oldB)oldB.remove();$$('.tour-hl').forEach(e=>e.classList.remove('tour-hl'));
  const mask=document.createElement('div');mask.className='tour-mask';document.body.appendChild(mask);
  const bubble=document.createElement('div');bubble.className='tour-bubble';document.body.appendChild(bubble);
  function close(){mask.remove();bubble.remove();$$('.tour-hl').forEach(e=>e.classList.remove('tour-hl'))}
  function show(){
    $$('.tour-hl').forEach(e=>e.classList.remove('tour-hl'));
    const st=steps[i];const el=tourFind(st.target);
    bubble.innerHTML='<h4>'+esc(st.title)+'</h4><div>'+esc(st.text)+'</div><div class="tour-nav"><button class="tour-skip" type="button">跳过</button>'+(i>0?'<button type="button" class="tour-prev">上一步</button>':'')+'<button type="button" class="tour-next">'+(i===steps.length-1?'完成':'下一步')+'</button></div>';
    if(el){el.classList.add('tour-hl');const r=el.getBoundingClientRect();const bw=Math.min(300,window.innerWidth-28);const estH=Math.min(260,Math.max(140,window.innerHeight*0.4));let bx=r.left+r.width/2-bw/2;bx=Math.max(14,Math.min(window.innerWidth-bw-14,bx));let by=r.bottom+12;if(by+estH>window.innerHeight-12){by=r.top-estH-12}if(by<12)by=12;bubble.style.left=bx+'px';bubble.style.top=by+'px';bubble.style.right='auto';bubble.style.bottom='auto';bubble.style.transform='none'}
    else{const bw=Math.min(300,window.innerWidth-28);bubble.style.left=(window.innerWidth-bw)/2+'px';bubble.style.top='80px';bubble.style.right='auto';bubble.style.bottom='auto';bubble.style.transform='none'}
    bubble.querySelector('.tour-skip').onclick=close;
    const nx=bubble.querySelector('.tour-next');nx.onclick=()=>{if(i===steps.length-1)close();else{i++;show()}};
    const pv=bubble.querySelector('.tour-prev');if(pv)pv.onclick=()=>{if(i>0){i--;show()}};
  }
  show();
}

/* ===== v1.5.0 第二期：光谱 / 仪器曲线的分析（X 范围、峰位峰高、曲线间相似度）与文字解读 ===== */
function spectrumPeaks(points,maxPeaks=3){
  const pts=points.filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.y));
  const out=[];
  for(let i=1;i<pts.length-1;i++){
    const y0=pts[i-1].y,y1=pts[i].y,y2=pts[i+1].y;
    if(y1>y0&&y1>=y2)out.push({x:pts[i].x,y:y1});
  }
  return out.sort((a,b)=>b.y-a.y).slice(0,Math.max(1,maxPeaks));
}
function spectrumInterp(pts){
  return x=>{
    if(!pts.length)return NaN;
    if(x<=pts[0].x)return pts[0].y;
    const last=pts[pts.length-1];
    if(x>=last.x)return last.y;
    let lo=0,hi=pts.length-1;
    while(hi-lo>1){const mid=(lo+hi)>>1;if(pts[mid].x<=x)lo=mid;else hi=mid}
    const span=(pts[hi].x-pts[lo].x)||1,t=(x-pts[lo].x)/span;
    return pts[lo].y+t*(pts[hi].y-pts[lo].y);
  };
}
function analyzeSpectrumCurves(){
  const d=state.spectrum?.data;
  if(!d||!Array.isArray(d.series)||!d.series.length)return null;
  const series=d.series.map(s=>{
    const pts=(s.points||[]).filter(p=>Number.isFinite(Number(p.x))&&Number.isFinite(Number(p.y))).map(p=>({x:Number(p.x),y:Number(p.y)})).sort((a,b)=>a.x-b.x);
    return{name:String(s.name||'曲线'),pts,peaks:spectrumPeaks(pts,3),n:pts.length};
  }).filter(s=>s.pts.length>=5);
  if(!series.length)return null;
  const xMin=Number(d.xRange?.min),xMax=Number(d.xRange?.max),yMin=Number(d.yRange?.min),yMax=Number(d.yRange?.max);
  const totalPoints=series.reduce((s,x)=>s+x.n,0);
  const xSpan=Number.isFinite(xMax)&&Number.isFinite(xMin)?xMax-xMin:NaN;
  const grid=Number.isFinite(xSpan)&&xSpan>0?Array.from({length:120},(_,i)=>xMin+xSpan*i/119):[];
  const interps=series.map(s=>spectrumInterp(s.pts));
  // 曲线两两相似度：重采样到 120 点公共网格后比较（形状比较，不做回归外推）
  const pairs=[];
  for(let i=0;i<series.length;i++)for(let j=i+1;j<series.length;j++){
    const A=[],B=[];
    grid.forEach(gx=>{const a=interps[i](gx),b=interps[j](gx);if(Number.isFinite(a)&&Number.isFinite(b)){A.push(a);B.push(b)}});
    if(A.length>2){
      const r=pearson(A,B),mu=mean(A),mu2=mean(B);
      let sq=0;A.forEach((v,k)=>{sq+=(v-B[k])**2});
      pairs.push({a:series[i].name,b:series[j].name,r,rmse:Math.sqrt(sq/A.length),
        // 去均值后比较形状，避免整体强度差异被误判为形状差异
        rShape:pearson(A.map(v=>v-mu),B.map(v=>v-mu2))});
    }
  }
  const bySim=pairs.filter(p=>Number.isFinite(p.rShape)).sort((p,q)=>q.rShape-p.rShape);
  const best=bySim[0],worst=bySim.length>1?bySim[bySim.length-1]:null;
  const peakLines=series.map(s=>{
    const top=s.peaks[0];
    const others=s.peaks.slice(1).map(p=>`${formatNumber(p.x,3)}`).filter(x=>x!=='—');
    return top?`${s.name} 最高峰位于 ${formatNumber(top.x,3)}（强度 ${formatNumber(top.y,3)}）${others.length?`，次峰位于 ${others.join('、')}`:''}`:null;
  }).filter(Boolean);
  const table=series.map(s=>({曲线:s.name,数据点:s.n,
    '最高峰位置':s.peaks[0]?formatNumber(s.peaks[0].x,3):'—',
    '最高峰强度':s.peaks[0]?formatNumber(s.peaks[0].y,3):'—',
    '次峰位置':s.peaks[1]?formatNumber(s.peaks[1].x,3):'—'}));
  const parts=[];
  parts.push(`${d.xName||'X'} 轴范围 ${formatNumber(xMin,3)}–${formatNumber(xMax,3)}，${d.yName||'Y'} 轴范围 ${formatNumber(yMin,3)}–${formatNumber(yMax,3)}，共 ${series.length} 条曲线、${totalPoints} 个数据点。`);
  if(peakLines.length)parts.push(`按逐点局部极大自动寻峰：${peakLines.join('；')}。`);
  if(best)parts.push(`按公共 X 网格重采样（120 点）后的形状比较：${best.a} 与 ${best.b} 最相似（去均值 r = ${formatNumber(best.rShape,3)}，RMSE = ${formatNumber(best.rmse,3)}）${worst&&worst!==best?`；${worst.a} 与 ${worst.b} 差异最大（去均值 r = ${formatNumber(worst.rShape,3)}，RMSE = ${formatNumber(worst.rmse,3)}）`:''}。`);
  parts.push(`说明：寻峰结果只是对曲线局部极大值的定位，用于比较峰位与峰高，不构成谱峰归属或官能团指认；若 Y 轴为透过率，向下凹陷处才是吸收峰。曲线相似度是重采样后的形状比较，不是成分鉴定，两者判断都应结合仪器参数与标准品。`);
  return{kind:'spectrum',table,series:series.map(s=>({name:s.name,n:s.n,peaks:s.peaks})),xRange:{min:xMin,max:xMax},yRange:{min:yMin,max:yMax},
    summary:[['曲线数',series.length],['数据点合计',totalPoints],[`${d.xName||'X'} 轴范围`,`${formatNumber(xMin,3)}–${formatNumber(xMax,3)}`],['最相似曲线对',best?`${best.a} / ${best.b}`:'—']],
    text:parts.join('')};
}
function spectrumInterpretationParagraphs(){
  const existing=state.gallery?.analysis;
  if(existing&&existing.kind==='spectrum'&&existing.text)return[existing.text];
  const sp=analyzeSpectrumCurves();
  return sp&&sp.text?[sp.text]:[];
}
/* ===== v1.5.0：Chart Studio 画板下方的自动文字解读（替代原 stage-tip 提示语） ===== */
const STUDIO_MV_TYPES=new Set(['pca','hca','plsda','oplsda','plsr','oplsr']);
/* ===== v1.5.0 第一期：把已经算好的多变量模型指标翻译成可复核的中文解读（纯追加，不新增算法） ===== */
function correlationStrengthLabel(r){const v=Math.abs(Number(r));if(!Number.isFinite(v))return'无法评估';if(v>=.7)return'强';if(v>=.5)return'中等偏强';if(v>=.3)return'中等';if(v>=.1)return'弱';return'极弱'}
function mvNum(v,d=3){return Number.isFinite(Number(v))&&v!==null&&v!==''?formatNumber(Number(v),d):'—'}
function mvVipTop(a,count=3){
  return (a&&a.vip?a.vip:[]).map((v,i)=>({v:Number(v),i})).filter(x=>Number.isFinite(x.v)).sort((x,y)=>y.v-x.v).slice(0,count)
    .map(x=>`${(a.variables||[])[x.i]||('V'+(x.i+1))}（VIP = ${mvNum(x.v,2)}）`);
}
function mvClassCounts(labels,classes){return (classes||[]).map(g=>labels.filter(x=>String(x)===String(g)).length)}
function pcaGroupSeparation(scores,labels){
  if(!scores||!scores.length||!labels||!labels.length)return null;
  const by=new Map();
  scores.forEach((s,i)=>{const g=String(labels[i]||'All');if(!by.has(g))by.set(g,[]);by.get(g).push(s)});
  const groups=[...by.entries()].map(([g,v])=>({g,n:v.length,c:[mean(v.map(x=>x[0])),mean(v.map(x=>x[1]))]}));
  if(groups.length<2)return null;
  let within=0,cnt=0;
  by.forEach((v,g)=>{const c=(groups.find(x=>x.g===g)||{}).c;if(!c)return;v.forEach(s=>{within+=Math.sqrt((s[0]-c[0])**2+(s[1]-c[1])**2);cnt++})});
  within=cnt?within/cnt:0;
  let between=Infinity;
  for(let i=0;i<groups.length;i++)for(let j=i+1;j<groups.length;j++)between=Math.min(between,Math.sqrt((groups[i].c[0]-groups[j].c[0])**2+(groups[i].c[1]-groups[j].c[1])**2));
  return{groups,within,between,ratio:(within>0&&Number.isFinite(between))?between/within:NaN};
}
function mvInterpretationParagraphs(type,a){
  if(!a)return [];
  const rows=a.rows||[],n=rows.length,p=(a.variables||[]).length,ps=[];
  const excluded=Number(a.excludedRows||0)||0;
  const missNote=excluded>0?`另有 ${excluded} 个样本因存在缺失值未进入模型。`:'';
  try{
    if(type==='pca'){
      const e=a.explained||[];if(!e.length)return [];
      const pc1=Number(e[0]),pc2=Number(e[1]),cum=(Number.isFinite(pc1)?pc1:0)+(Number.isFinite(pc2)?pc2:0);
      const cover=cum>=70?'较高，二维得分图可代表大部分变异':cum>=50?'中等，二维得分图可作总体趋势参考':'偏低，二维得分图只反映部分变异，据此判断分组时要谨慎';
      ps.push(`PCA 使用 ${n} 个完整样本、${p} 个变量，共提取 ${e.length} 个主成分。PC1 解释 ${mvNum(pc1,1)}%、PC2 解释 ${mvNum(pc2,1)}% 的总方差，累计 ${mvNum(cum,1)}%；前两个主成分的解释率${cover}。${missNote}`);
      const labels=rows.map(r=>String(r.group||''));
      const hasGroup=labels.some(Boolean),sep=hasGroup?pcaGroupSeparation(a.scores,labels):null;
      if(sep){
        const minN=Math.min(...sep.groups.map(g=>g.n));
        if(minN>=5){
          const verdict=sep.ratio>=1?'组间差异大于组内离散，各组在 PC1–PC2 得分图上呈现分离':(sep.ratio>=.5?'组间间距小于组内离散，分离趋势存在但重叠明显':'组间间距明显小于组内离散，各组在得分图上基本重叠，未见清晰分离');
          ps.push(`按判别因素着色后共 ${sep.groups.length} 组（各组样本数 ${sep.groups.map(g=>g.n).join(' / ')}）：组间中心间距 ${mvNum(sep.between,2)}，组内样本到各自中心的平均距离 ${mvNum(sep.within,2)}，二者比值 ${mvNum(sep.ratio,2)}。${verdict}。得分图上的视觉分离不构成统计显著性证据，正式结论应结合 PERMANOVA 或判别模型的交叉验证结果；相关与判别结果均不代表因果。`);
        }else{
          ps.push(`注意：样本量不足——最小分组样本数为 ${minN}（< 5）。样本量不足以支持「分组是否分离」的判断，因此这里只报告方差贡献率，不对分组分离下结论。`);
        }
      }else if(hasGroup){
        ps.push('判别因素只有 1 个有效水平，无法比较组间在得分图上的分离情况。');
      }
      ps.push('载荷表示各变量对主成分的贡献大小，同一主成分的驱动变量可在载荷图上查看；主成分是变量的线性组合，其实际含义必须结合变量的物理与化学意义解释，不能只按编号命名。');
    }
    else if(type==='hca'){
      const obj=a.target==='variables'?'变量':'样本';
      const lk={ward:'Ward 最小方差法',average:'Average 平均连接',complete:'Complete 最大连接'}[a.linkage]||a.linkage||'—';
      const t=a.tree,top=(t&&t.left&&t.right)?`树状图最高一次合并距离为 ${mvNum(t.height,3)}，根节点分为两支（分别含 ${t.left.size} 与 ${t.right.size} 个${obj}）`:'';
      ps.push(`HCA 对 ${(a.labels||[]).length} 个${obj}做层次聚类，连接方式为 ${lk}，输入为 Z-score 标准化后的数值矩阵。${top}。${missNote}`);
      ps.push('聚类距离是欧氏距离，量纲被标准化消除，只能反映相似性的排序，不能按「显著 / 不显著」解读；切分为几个簇应结合专业判据，并与其他方法（例如 PCA 得分分布）相互印证。');
    }
    else if(type==='plsda'){
      const counts=mvClassCounts(a.labels||[],a.groups||[]),minN=counts.length?Math.min(...counts):0,acc=a.accuracy,k=a.folds;
      const q2=Number(a.q2);
      const quality=q2>=.5?'交叉验证 Q² 达到 0.5 以上，模型具备较好的判别能力':(q2>=.3?'交叉验证 Q² 在 0.3–0.5 之间，模型具备一定判别能力，但解释应谨慎':(q2>0?'交叉验证 Q² 低于 0.3，判别能力较弱，结论仅作探索性参考':'交叉验证 Q² ≤ 0，模型不具备可用的预测能力，不应据此下判别结论'));
      ps.push(`PLS-DA 使用 ${n} 个完整样本、${p} 个变量，分为 ${(a.groups||[]).length} 组（各组样本数 ${counts.join(' / ')}），提取 ${a.components} 个潜变量。校准拟合 R²Y = ${mvNum(a.r2y,3)}；${k}-折分层交叉验证 Q² = ${mvNum(a.q2,3)}，判别准确率 ${Number.isFinite(Number(acc))?mvNum(Number(acc)*100,1)+'%':'—'}。${missNote}`);
      ps.push(`模型表现：${quality}。${(Number(a.r2y)-q2)>.3?'校准拟合明显优于交叉验证，提示过拟合风险，判断模型质量应以 Q² 为准。':''}`);
      const vip=mvVipTop(a,3);
      if(vip.length)ps.push(`对判别贡献最大的变量（VIP 前三位）为 ${vip.join('、')}。VIP ≥ 1 通常视为对判别贡献较大的变量，但重要性不等同于机制上的因果关系。`);
      if(minN<5)ps.push(`注意：样本量不足——最小分组样本数为 ${minN}（< 5），样本量不足以支持上述判别结论，建议补足独立平行样本后重新建模。`);
      if((a.groups||[]).length>2)ps.push(`当前分组多于两类，模型按全部分组同时建模；若需要聚焦两两判别，请使用 OPLS-DA 的两两比较。`);
    }
    else if(type==='oplsda'){
      const cls=a.comparisonClasses||a.classes||[],counts=mvClassCounts(a.labels||[],cls),minN=counts.length?Math.min(...counts):0,acc=a.accuracy,q2=Number(a.q2);
      const quality=q2>=.5?'交叉验证 Q² 达到 0.5 以上，该两组的判别模型表现较好':(q2>=.3?'交叉验证 Q² 在 0.3–0.5 之间，判别趋势存在但需谨慎解释':(q2>0?'交叉验证 Q² 低于 0.3，判别能力较弱，仅作探索性参考':'交叉验证 Q² ≤ 0，模型不具备可用的预测能力，不应据此下判别结论'));
      const dropRows=Number(a.excludedComparisonRows||0);
      ps.push(`OPLS-DA 按 ${cls[0]} vs ${cls[1]} 两两比较，使用 ${n} 个样本（两组样本数 ${counts.join(' / ')}），提取 1 个预测成分与 ${mvNum(a.orthogonalComponents,0)} 个正交成分。校准拟合 R²Y = ${mvNum(a.r2y,3)}；${a.folds}-折分层交叉验证 Q² = ${mvNum(a.q2,3)}，判别准确率 ${Number.isFinite(Number(acc))?mvNum(Number(acc)*100,1)+'%':'—'}。${missNote}${dropRows>0?`其中 ${dropRows} 个样本不属于这两个比较水平，未进入本次模型。`:''}`);
      ps.push(`模型表现：${quality}。正交成分用于容纳与分类无关的系统变异，S-plot 与 VIP 用于解释两组差异变量；正式论文应结合置换检验（当前模型可生成置换图）与独立验证样本，判别结果不代表因果。`);
      const vip=mvVipTop(a,3);
      if(vip.length)ps.push(`两组差异贡献最大的变量（VIP 前三位）为 ${vip.join('、')}。VIP ≥ 1 通常视为对判别贡献较大的变量。`);
      if(minN<5)ps.push(`注意：样本量不足——最小比较组样本数为 ${minN}（< 5），样本量不足以支持上述判别结论。`);
    }
    else if(type==='plsr'||type==='oplsr'){
      const nm=a.yName||'Y 因变量',label=type==='oplsr'?'OPLS-R':'PLS-R',r2=Number(a.r2),q2=Number(a.q2),k=a.folds;
      const fit=r2>=.8?'校准拟合 R² 较高':(r2>=.5?'校准拟合 R² 中等':'校准拟合 R² 偏低');
      ps.push(`${label} 用 ${p} 个 X 变量预测 ${nm}，使用 ${n} 个 X、Y 均完整的观测，自动选择 ${a.components} 个潜变量。${Number.isFinite(r2)?fit:''}${Number.isFinite(r2)?`（R² = ${mvNum(a.r2,3)}）`:'（R² 无法计算）'}；${k}-折交叉验证 Q² = ${mvNum(a.q2,3)}，交叉验证 RMSECV = ${mvNum(a.rmsecv,3)}。${missNote}`);
      const overfit=Number.isFinite(r2)&&Number.isFinite(q2)&&(r2-q2)>.3;
      const quality=q2>=.5?'交叉验证 Q² 达到 0.5 以上，模型具备实际预测价值':(q2>=.3?'交叉验证 Q² 在 0.3–0.5 之间，可用于趋势性预测，精确度有限':(q2>0?'交叉验证 Q² 低于 0.3，预测能力较弱，仅作探索性参考':'交叉验证 Q² ≤ 0，模型不具备可用预测能力，不应据此预测未知样品'));
      ps.push(`预测能力以交叉验证 Q² 与 RMSECV 为准：${quality}。${overfit?'校准拟合明显优于交叉验证，提示过拟合风险，不应只报告 R²。':''}`);
      const vip=mvVipTop(a,3);
      if(vip.length)ps.push(`对预测贡献最大的变量（VIP 前三位）为 ${vip.join('、')}。VIP ≥ 1 通常视为重要变量，但重要性不等于机制上的因果关系。`);
      if(n<10)ps.push(`注意：样本量不足——本次建模仅有 ${n} 个完整观测（< 10），样本量不足以支持上述预测结论，模型稳定性需要更多独立样本验证。`);
    }
    else return [];
  }catch(e){console.error(e);return ps}
  return ps;
}
if(typeof window!=='undefined')window.mvInterpretationParagraphs=mvInterpretationParagraphs;
/* v1.5.0：与光谱模块 spIsActive() 保持同一判定口径——图形选择下拉、工作流、画廊任一指向 spectrum 即视为启用。 */
/* v1.5.1：光谱判定改为 state 优先。旧版把 #studioChartTypeSelect 的 DOM 值与 state 并列判断，
   程序化驱动或状态恢复时下拉框可能残留 spectrum，导致 MV/其他图形被误判为光谱、解读不刷新。 */
function studioSpectrumActive(){
  try{
    const t=state.workflow?.chartType||state.gallery?.type;
    if(t)return t==='spectrum';
    return String(document.querySelector('#studioChartTypeSelect')?.value||'')==='spectrum';
  }catch(_){return false}
}
/* v1.5.1：切换 MV 类型时 setWorkflowChart 只清空 state.multivar，state.gallery.analysis 会残留上一类型的结果；
   若直接回退读取 gallery.analysis，会把 PCA 的旧结果按 PLS-DA/HCA 模板套出 undefined 字段。
   这里校验分析结果形状与当前图形类型一致，不匹配时回到空状态提示，绝不用残留对象拼凑文字。 */
function mvAnalysisMatchesType(a,type){
  if(!a)return false;
  if(type==='pca')return Array.isArray(a.explained)&&a.explained.length>0;
  if(type==='hca')return !!a.tree&&Array.isArray(a.labels);
  if(type==='plsda')return Number.isFinite(Number(a.r2y))&&Array.isArray(a.vip);
  if(type==='oplsda')return Array.isArray(a.comparisonClasses)&&Number.isFinite(Number(a.r2y));
  if(type==='plsr'||type==='oplsr')return Number.isFinite(Number(a.r2))&&Array.isArray(a.vip);
  return false;
}
function studioInterpretationParagraphs(){
  const type=state.workflow?.chartType;
  if(studioSpectrumActive())return spectrumInterpretationParagraphs();
  /* v1.6.2：热分析（DSC/TGA）直接复用统计页同一份解读（与 spectrum 分支同口径）。
     此前 analyzeGalleryData 对 thermal 置空 gallery.analysis，画板下方解读因此回落到占位文字。 */
  if(type==='thermal'||state.gallery?.type==='thermal'){try{return (typeof window.thStatisticsInterpretationParagraphs==='function')?window.thStatisticsInterpretationParagraphs():[]}catch(_){return[]}}
  if(STUDIO_MV_TYPES.has(type)){const a=state.multivar?.analysis;return mvAnalysisMatchesType(a,type)?mvInterpretationParagraphs(type,a):[]}
  if(state.workflow?.mode==='experiment')return interpretationParagraphs()||[];
  const a=state.gallery?.analysis;return a&&a.text?[a.text]:[];
}
function renderStudioInterpretation(){
  const host=$('#studioInterpretation');if(!host)return;
  const ps=studioInterpretationParagraphs();
  if(!ps.length){host.className='studio-interpretation empty';host.innerHTML='<p>导入数据并完成分析后，这里会自动生成文字解读。</p>';return}
  host.className='studio-interpretation';
  host.innerHTML='<div class="studio-interpretation-label">自动文字解读</div>'+ps.map(p=>`<p>${esc(p)}</p>`).join('');
}
(function(){const prev=renderChartStudio;renderChartStudio=function(){const r=prev.apply(this,arguments);try{renderStudioInterpretation()}catch(e){console.error(e)}return r}})();
/* v1.5.0：仪器信号（光谱）走专用的分析分支，让统计页与画板下方共用同一份解读文字。此处只看工作流/画廊类型，避免下拉框残留值误判。 */
(function(){const prev=analyzeGalleryData;analyzeGalleryData=function(){const type=state.workflow?.chartType||state.gallery?.type;if(type==='spectrum'){try{const r=analyzeSpectrumCurves();if(r){state.gallery.analysis=r;return r}}catch(e){console.error(e)}}if(type==='thermal'){state.gallery.analysis=null;return null}
/* v1.8.4：3D 瀑布图是连续信号曲线，画廊通用兜底会把它误判成雷达数据并给出错误指标，
   在接入专用曲线分析前先置空，宁可不显示解读也不输出错误结论。 */
if(type==='waterfall'){state.gallery.analysis=null;return null}
return prev.apply(this,arguments)}})();

/* v1.5.1：光谱 / 多变量 / 热力图等类型会被 index.html 的内联补丁在 renderChartStudio 里短路返回，
   不经过本文件的 renderChartStudio 包装，导致画板下方解读不刷新。这里用观察绘制区的方式兜底触发重绘：
   只监听 #chartStage 的子节点变化，而解读写入的是它的兄弟节点 #studioInterpretation，不会自激。 */
(function(){
  try{
    const stage=document.querySelector('#chartStage');
    if(!stage||typeof MutationObserver!=='function')return;
    let pending=false;
    const flush=function(){pending=false;try{renderStudioInterpretation()}catch(e){console.error(e)}};
    const schedule=function(){if(pending)return;pending=true;if(typeof requestAnimationFrame==='function')requestAnimationFrame(flush);else setTimeout(flush,16)};
    new MutationObserver(schedule).observe(stage,{childList:true,subtree:true});
    schedule();
  }catch(e){console.error(e)}
})();

/* v1.5.1：内联补丁会覆盖 scheduleChartEntryRender 和 showView，导致画板下方解读在光谱 / MV / 热力图等类型上漏刷新。
   这里用 setTimeout(0) 延迟包装（在所有同步内联补丁执行完毕后执行），确保每次进入 Chart Studio 后都会调用 renderStudioInterpretation()。 */
setTimeout(function(){
  try{
    if(typeof scheduleChartEntryRender==='function'&&!scheduleChartEntryRender.__studioInterpWrapped){
      const prev=scheduleChartEntryRender;
      scheduleChartEntryRender=function(){
        const r=prev.apply(this,arguments);
        setTimeout(function(){try{renderStudioInterpretation()}catch(e){console.error(e)}},0);
        return r;
      };
      scheduleChartEntryRender.__studioInterpWrapped=true;
    }
    if(typeof showView==='function'&&!showView.__studioInterpWrapped){
      const prev=showView;
      showView=function(v){
        const r=prev.apply(this,arguments);
        if(v==='chart'){
          setTimeout(function(){try{renderStudioInterpretation()}catch(e){console.error(e)}},0);
        }
        return r;
      };
      showView.__studioInterpWrapped=true;
    }
  }catch(e){console.error(e)}
},0);

init();
