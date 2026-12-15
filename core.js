/* 核心运行时：状态、持久化、通用组件与图表 */
const STORE_KEY = 'qms_platform_demo_v1';
const DEEP_COPY = (obj) => JSON.parse(JSON.stringify(obj));
let state = loadState();

const LEGACY_ROUTES = { dashboard:'agents', map:'agents', roadmap:'agents' };
function normalizeRoute(r){ return LEGACY_ROUTES[r] || r; }
function loadState(){
  let st;
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      st = Object.assign({ route:'agents', tabs:{}, chat:[], agentRuns:{}, ocrCfg:{baseURL:'',key:'',model:''}, libFiles:DEEP_COPY(LIBRARY_SEED) }, DEEP_COPY(SEED), saved, { route: normalizeRoute(saved.route || 'agents') });
    }
  } catch(e) { /* 隐私模式下退化为内存态 */ }
  if (!st) st = Object.assign({ route:'agents', tabs:{}, chat:[], agentRuns:{}, ocrCfg:{baseURL:'',key:'',model:''}, libFiles:DEEP_COPY(LIBRARY_SEED) }, DEEP_COPY(SEED));
  /* 迁移：旧数据自动补上可自由编辑的「其他」检查项 */
  if (Array.isArray(st.complianceItems) && !st.complianceItems.some(i=>i.id==='ALCOA-OTHER')) {
    st.complianceItems.push({ id:'ALCOA-OTHER', item:'其他（自定义检查项）', detail:'点击右侧「编辑」可自由填写本项的检查名称与内容', checked:false, custom:true });
  }
  /* 迁移：法规情报数据集升级为 IVD 领域（按 IVD 法规合规专家范围），旧药品类数据自动替换 */
  if (Array.isArray(st.regulations) && st.regulations.some(r=>(r.title||'').includes('药品生产质量管理规范'))) {
    st.regulations = DEEP_COPY(SEED.regulations);
  }
  /* 迁移：旧法规数据回填官方原文链接 */
  if (Array.isArray(st.regulations) && typeof REG_URLS!=='undefined') {
    st.regulations.forEach(r=>{ if(!r.url && REG_URLS[r.id]) r.url=REG_URLS[r.id]; });
  }
  /* 迁移：文件资料库清单升级——补齐 WorkBuddy 资料库同步的种子节点（按 id 去重） */
  if (typeof LIBRARY_SEED!=='undefined') {
    st.libFiles=st.libFiles||[];
    LIBRARY_SEED.forEach(seed=>{ if(!st.libFiles.some(f=>f.id===seed.id)) st.libFiles.push(DEEP_COPY(seed)); });
  }
  /* 迁移：合规审核对象文件——默认选中第一份受控文件 */
  if (!st.auditDocId && Array.isArray(st.docs) && st.docs.length) {
    st.auditDocId=(st.docs.find(d=>d.id==='SOP-QA-033')||st.docs[0]).id;
  }
  /* 迁移：法规转化任务台账——旧数据补空数组，并按已转化法规回填种子任务 */
  if (!Array.isArray(st.regTasks)) {
    st.regTasks = (typeof SEED!=='undefined' && Array.isArray(SEED.regTasks)) ? DEEP_COPY(SEED.regTasks) : [];
  }
  return st;
}
function saveState(){
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch(e) { /* 忽略存储失败 */ }
}
function resetData(){
  state = Object.assign({ route:state.route, tabs:{}, chat:[], libFiles:DEEP_COPY(LIBRARY_SEED), regTasks:DEEP_COPY(SEED.regTasks||[]) }, DEEP_COPY(SEED));
  saveState(); render(); toast('演示数据已恢复到初始状态', 'success');
}

/* ---------- 通用工具 ---------- */
function esc(v){
  return String(v == null ? '' : v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function uid(prefix){ return prefix + '-' + Date.now().toString(36).slice(-6) + Math.floor(Math.random()*900+100); }
function today(){ const d=new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
function avg(arr){ return arr.length ? arr.reduce((a,b)=>a+b,0)/arr.length : 0; }
function round(v,n=1){ const p=Math.pow(10,n); return Math.round(v*p)/p; }
function pct(v){ return round(v,0) + '%'; }
function levelBadge(level){
  const map={'高':'red','重大':'red','中':'amber','主要':'amber','低':'green','次要':'green'};
  return `<span class="badge ${map[level]||'gray'}">${esc(level||'—')}</span>`;
}
function statusBadge(s){
  const map={
    '待评估':'amber','评估中':'blue','已转化':'green','已关闭':'gray','受控':'green','修订中':'amber','草稿':'gray',
    '合格':'green','OOS':'red','OOT':'amber','待调查':'amber','调查中':'blue','CAPA 中':'purple',
    '待执行':'gray','执行中':'blue','待验证':'amber','隔离中':'red','返工中':'amber',
    '低':'green','中':'amber','高':'red','处理中':'blue','升级调查':'red','待派单':'gray',
    '待评价':'amber','已评价':'green','监测中':'blue','完整':'green','缺报告人信息':'red','待核验':'amber',
    '一致':'green','已上报':'green','补充中':'amber','已完成':'green','进行中':'blue','未开始':'gray',
    '整改中':'amber','符合':'green','观察项':'amber','不符合':'red','正常':'green','关注':'amber',
    '实施中':'blue','正常':'green'
  };
  return `<span class="badge ${map[s]||'gray'}">${esc(s||'—')}</span>`;
}
function toast(msg, type=''){
  const el=document.createElement('div');
  el.className='toast ' + type; el.textContent=msg;
  document.getElementById('toastStack').appendChild(el);
  setTimeout(()=>{ el.style.opacity='0'; el.style.transform='translateY(6px)'; el.style.transition='.25s'; setTimeout(()=>el.remove(),260); }, 3200);
}
function openModal(title, body, footer=''){
  const layer=document.getElementById('modalLayer');
  layer.innerHTML=`<div class="modal" role="dialog" aria-modal="true">
    <div class="modal-head"><h3>${title}</h3><div class="spacer"></div><button class="icon-btn" data-act="close-modal" title="关闭">
      <svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
    <div class="modal-body">${body}</div>
    ${footer?`<div class="modal-foot">${footer}</div>`:''}
  </div>`;
  layer.classList.remove('hidden');
}
function closeModal(){ const l=document.getElementById('modalLayer'); l.classList.add('hidden'); l.innerHTML=''; }
function confirmAction(title, message, onConfirm){
  openModal(title, `<p style="font-size:13px;line-height:1.8">${message}</p>`,
    `<button class="btn ghost" data-act="close-modal">取消</button><button class="btn danger" data-act="confirm-action">确认执行</button>`);
  window.__pendingConfirm = onConfirm;
}

/* ---------- SVG 图表（零外部依赖） ---------- */
function lineChart(series, labels, opts={}){
  const W=opts.width||720, H=opts.height||230, pad={l:42,r:14,t:16,b:28};
  const all=series.flatMap(s=>s.data.map(Number)).filter(n=>isFinite(n));
  let min=opts.min!==undefined?opts.min:Math.min(...all), max=opts.max!==undefined?opts.max:Math.max(...all);
  if(min===max){ min-=1; max+=1; }
  const span=max-min; min-=span*.12; max+=span*.12;
  const iw=W-pad.l-pad.r, ih=H-pad.t-pad.b;
  const X=i=>pad.l+(labels.length===1?iw/2:i*iw/(labels.length-1));
  const Y=v=>pad.t+ih-(v-min)/(max-min)*ih;
  let g='';
  for(let i=0;i<=4;i++){
    const y=pad.t+ih*i/4, v=max-(max-min)*i/4;
    g+=`<line x1="${pad.l}" y1="${y}" x2="${W-pad.r}" y2="${y}" stroke="#e9eff2" stroke-width="1"/>
        <text x="${pad.l-8}" y="${y+4}" text-anchor="end" font-size="10" fill="#90a1ab">${round(v,1)}</text>`;
  }
  labels.forEach((lb,i)=>{ if(labels.length<=12 || i%2===0) g+=`<text x="${X(i)}" y="${H-8}" text-anchor="middle" font-size="10" fill="#90a1ab">${esc(lb)}</text>`; });
  series.forEach(s=>{
    const pts=s.data.map((v,i)=>`${X(i)},${Y(v)}`).join(' ');
    g+=`<polyline points="${pts}" fill="none" stroke="${s.color}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>`;
    s.data.forEach((v,i)=>{ g+=`<circle cx="${X(i)}" cy="${Y(v)}" r="3" fill="#fff" stroke="${s.color}" stroke-width="2"/>`; });
  });
  const legend=opts.legend===false?'':`<div class="chart-legend">${series.map(s=>`<span><i style="background:${s.color}"></i>${esc(s.name)}</span>`).join('')}</div>`;
  return `<div class="chart-box"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">${g}</svg>${legend}</div>`;
}
function barChart(items, opts={}){
  const W=opts.width||620, H=opts.height||220, pad={l:34,r:12,t:14,b:30};
  const max=Math.max(...items.map(i=>Number(i.value)),1)*1.15;
  const iw=W-pad.l-pad.r, ih=H-pad.t-pad.b, bw=Math.min(46,iw/items.length*.62);
  let g=`<line x1="${pad.l}" y1="${pad.t+ih}" x2="${W-pad.r}" y2="${pad.t+ih}" stroke="#dbe4e9"/>`;
  for(let k=0;k<=3;k++){
    const y=pad.t+ih-ih*k/3;
    g+=`<line x1="${pad.l}" y1="${y}" x2="${W-pad.r}" y2="${y}" stroke="#eff3f5"/><text x="${pad.l-7}" y="${y+4}" text-anchor="end" font-size="10" fill="#90a1ab">${Math.round(max*k/3)}</text>`;
  }
  items.forEach((it,i)=>{
    const x=pad.l+iw*(i+.5)/items.length, h=Number(it.value)/max*ih, y=pad.t+ih-h;
    g+=`<rect x="${x-bw/2}" y="${y}" width="${bw}" height="${h}" rx="4" fill="${it.color||'#0e7490'}" opacity=".9"/>
        <text x="${x}" y="${y-5}" text-anchor="middle" font-size="10" fill="#607481">${esc(it.value)}</text>
        <text x="${x}" y="${H-9}" text-anchor="middle" font-size="10" fill="#90a1ab">${esc(it.label)}</text>`;
  });
  return `<div class="chart-box"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">${g}</svg></div>`;
}
function donutChart(segments, centerText=''){
  const total=segments.reduce((a,b)=>a+Number(b.value),0)||1, R=62, r=40, cx=80, cy=80;
  let acc=0, paths='';
  const polar=(ang,rad)=>[cx+rad*Math.cos(ang),cy+rad*Math.sin(ang)];
  segments.forEach(s=>{
    const a0=acc/total*Math.PI*2-Math.PI/2; acc+=Number(s.value); const a1=acc/total*Math.PI*2-Math.PI/2;
    const [x0,y0]=polar(a0,R),[x1,y1]=polar(a1,R),[x2,y2]=polar(a1,r),[x3,y3]=polar(a0,r);
    const large=(a1-a0)>Math.PI?1:0;
    paths+=`<path d="M${x0} ${y0} A${R} ${R} 0 ${large} 1 ${x1} ${y1} L${x2} ${y2} A${r} ${r} 0 ${large} 0 ${x3} ${y3} Z" fill="${s.color}"/>`;
  });
  return `<div style="display:flex;align-items:center;gap:18px;flex-wrap:wrap">
    <svg viewBox="0 0 160 160" style="width:160px;height:160px;stroke-width:0">${paths}
      <text x="80" y="76" text-anchor="middle" font-size="22" font-weight="700" fill="#172b36">${esc(centerText)}</text>
      <text x="80" y="94" text-anchor="middle" font-size="10" fill="#90a1ab">总计</text></svg>
    <div style="flex:1;min-width:140px">${segments.map(s=>`<div style="display:flex;align-items:center;gap:7px;font-size:12px;margin:6px 0">
      <i style="width:9px;height:9px;border-radius:2px;background:${s.color};display:inline-block"></i>
      <span style="flex:1;color:#607481">${esc(s.label)}</span><b>${s.value}</b></div>`).join('')}</div></div>`;
}
function sparkline(values, color='#0d9488'){
  const W=120,H=32,min=Math.min(...values),max=Math.max(...values),span=max-min||1;
  const pts=values.map((v,i)=>`${i*W/(values.length-1||1)},${H-4-(v-min)/span*(H-8)}`).join(' ');
  return `<svg viewBox="0 0 ${W} ${H}" style="width:${W}px;height:${H}px;stroke-width:0"><polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round"/></svg>`;
}

/* ---------- 导航与渲染 ---------- */
function renderNav(){
  const nav=document.getElementById('nav');
  nav.innerHTML=NAV_GROUPS.map((g,gi)=>`
    ${gi?'<span class="nav-sep"></span>':''}
    ${g.items.map(it=>`<button class="nav-item ${state.route===it.route?'active':''}" data-act="navigate" data-route="${it.route}" title="${esc(g.label)} · ${esc(it.name)}">
      <svg viewBox="0 0 24 24"><path d="${it.icon}"/></svg><span>${esc(it.name)}</span>
      ${it.route==='improvement'?`<span class="pill">${state.deviations.filter(d=>d.status!=='已关闭').length}</span>`:''}
    </button>`).join('')}`).join('');
}
function navigate(route, tab){
  try{
    state.route=route;
    if(tab) state.tabs[route]=tab;
    saveState();
    render();
    if(window.scrollTo) window.scrollTo({top:0,behavior:'smooth'});
  }catch(err){ showFatal(err); }
}
function showFatal(err){
  const view=document.getElementById('view');
  if(view) view.innerHTML='<div class="card" style="border-left:4px solid #c0392b"><h3 style="margin:0 0 8px">页面渲染出错，已自动拦截</h3>'+
    '<p class="small muted">'+esc(err&&err.message||String(err))+'</p>'+
    '<p class="small muted">请点击右上角「重置数据」或强制刷新页面（Ctrl+F5）后重试。</p></div>';
  if(typeof toast==='function') toast('页面渲染出错：'+(err&&err.message||err),'warn');
}
function setTab(route, tab){ state.tabs[route]=tab; saveState(); render(); }
function currentTab(route, fallback){ return state.tabs[route] || fallback; }
function render(){
  try{
    renderNav();
    const item=NAV_GROUPS.flatMap(g=>g.items).find(i=>i.route===state.route) || NAV_GROUPS[0].items[0];
    const crumbEl=document.getElementById('crumb');
    if(crumbEl) crumbEl.innerHTML=`质量管理 <span style="color:#b6c3ca">/</span> <b>${esc(item.name)}</b>`;
    const fn=(typeof VIEWS!=='undefined' && VIEWS[state.route]) ? VIEWS[state.route] : VIEWS.agents;
    const viewEl=document.getElementById('view');
    if(viewEl) viewEl.innerHTML=fn();
  }catch(err){ showFatal(err); }
}
function pageHead(eyebrow,title,desc,extra=''){
  return `<div class="page-head"><div><div class="eyebrow">${esc(eyebrow)}</div><h1>${esc(title)}</h1><p>${esc(desc)}</p></div><div class="spacer"></div>${extra}</div>`;
}
function tabBar(route, tabs, current){
  return `<div class="tabs">${tabs.map((t,i)=>`<button class="tab ${current===t?'active':''}" data-act="tab" data-route="${route}" data-tab="${esc(t)}">${esc(t)}</button>`).join('')}</div>`;
}
function table(headers, rows){
  if(!rows.length) return `<div class="empty">暂无记录，可通过上方表单新增。</div>`;
  return `<div class="table-wrap"><table><thead><tr>${headers.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
}
