/* 页面视图：所有业务页面的渲染逻辑 */
const VIEWS = {};
function btn(act, label, id, cls='ghost btn-sm', extra=''){
  const attr = id ? (act==='navigate' ? `data-route="${esc(id)}"` : `data-id="${esc(id)}"`) : '';
  return `<button class="btn ${cls}" data-act="${act}" ${attr} ${extra}>${label}</button>`;
}
function smallSelect(options, current, act, extra=''){
  return `<select data-act="${act}" ${extra}>${options.map(o=>{
    const v=Array.isArray(o)?o[0]:o, t=Array.isArray(o)?o[1]:o;
    return `<option value="${esc(v)}" ${v===current?'selected':''}>${esc(t)}</option>`;
  }).join('')}</select>`;
}

/* ---------------- 法规与体系 ---------------- */
VIEWS.regulatory = function(){
  const tab=currentTab('regulatory','法规情报');
  let body='';
  if(tab==='法规情报'){
    const regs=state.regulations.filter(r=>(!window.__regLevel||r.level===window.__regLevel)&&(!window.__regStatus||r.status===window.__regStatus)&&(!window.__regDomain||r.domain===window.__regDomain));
    body=`<div class="filter-bar">${smallSelect([['','全部领域'],'注册管理','质量合规','市场准入','支付与集采','国际法规'],window.__regDomain||'','filter-reg-domain')}
      ${smallSelect([['','全部级别'],'高','中','低'],window.__regLevel||'','filter-reg-level')}
      ${smallSelect([['','全部状态'],'待评估','评估中','已转化','已关闭'],window.__regStatus||'','filter-reg-status')}
      <span class="small muted">共 ${regs.length} 条</span><div style="flex:1"></div>${btn('open-reg-form','＋ 新增法规','','soft btn-sm')}</div>
      ${table(['法规编号','标题','来源 / 发布日期','级别','领域','影响评估','状态 / 负责人','操作'],
        regs.map(r=>`<tr class="clickable" data-act="detail" data-kind="reg" data-id="${r.id}" title="点击查看详情并可落实"><td class="mono small">${esc(r.id)}</td><td><b>${esc(r.title)}</b><span class="sub">${esc(r.domain||'法规')} · 截止 ${esc(r.due)}</span></td>
        <td>${esc(r.source)}<span class="sub">${esc(r.date)}</span>${r.url?`<span class="sub"><a href="${esc(r.url)}" data-act="reg-link" data-url="${esc(r.url)}" class="reg-link">官方原文 ↗</a></span>`:''}</td><td>${levelBadge(r.level)}</td>
        <td><span class="tagline">${esc(r.domain||'—')}</span></td><td class="small">${esc(r.impact)}</td><td>${statusBadge(r.status)}<span class="sub">${esc(r.owner)}</span></td>
        <td><div class="table-actions">${btn('assess-reg','影响评估',r.id,'soft btn-sm')}${btn('transform-reg','转化任务',r.id,'ghost btn-sm')}</div></td></tr>`))}`;
  } else if(tab==='体系文件'){
    const srcBadge=d=>d.source==='uploaded'?'<span class="badge blue">上传</span>':'<span class="badge gray">AI 起草</span>';
    body=`<div class="filter-bar"><span class="small muted">文件全生命周期：起草 / 上传 → 审核 → 批准 → 受控 → 修订 / 归档</span><div style="flex:1"></div>${btn('open-upload-doc-form','＋ 上传文件','','btn btn-sm')}${btn('open-doc-form','AI 起草 SOP','','soft btn-sm')}</div>
      <div class="note blue" style="margin-bottom:12px">支持两种方式新增体系文件：<b>上传文件</b>（Word 自动提取正文，PDF / 旧版 .doc 登记元数据）与 <b>AI 起草 SOP</b>。上传文件保留原文，可查看、下载、发起修订并纳入合规审核。</div>
      ${table(['文件编号','文件名称','归口部门','版本','状态 / 来源','更新日期','负责人','操作'],
        state.docs.map(d=>`<tr class="clickable" data-act="detail" data-kind="doc" data-id="${d.id}" title="点击查看文件内容"><td class="mono small">${esc(d.id)}</td><td><b>${esc(d.title)}</b>${d.uploadFile?`<span class="sub">📎 ${esc(d.uploadFile.name)}</span>`:''}</td><td>${esc(d.dept)}</td><td class="mono">${esc(d.version)}</td>
        <td>${statusBadge(d.status)}<span class="sub">${srcBadge(d)}</span></td><td class="small">${esc(d.updated)}</td><td>${esc(d.owner)}</td>
        <td><div class="table-actions">${btn('view-doc','查看',d.id,'soft btn-sm')}${btn('revise-doc','发起修订',d.id,'ghost btn-sm')}</div></td></tr>`))}`;
  } else if(tab==='合规审核'){
    const done=state.complianceItems.filter(i=>i.checked).length;
    const auditDoc=state.docs.find(d=>d.id===state.auditDocId)||state.docs[0];
    const docOpts=state.docs.map(d=>[d.id,d.id+' · '+d.title]);
    body=`<div class="card" style="margin-bottom:14px"><div class="row" style="gap:14px;align-items:center;flex-wrap:wrap">
      <div><div class="section-title" style="margin:0">审核对象文件</div><div class="tiny muted" style="margin-top:2px">选择本次合规审核针对的体系文件，审核结论与文件修订将落到该文件</div></div>
      <div style="flex:1"></div>
      <span class="small muted">受审文件</span>
      ${smallSelect(docOpts,auditDoc?auditDoc.id:'','audit-doc')}
      ${auditDoc?`<span class="badge blue">${esc(auditDoc.version)}</span>${statusBadge(auditDoc.status)}`:''}
    </div></div>
    <div class="grid g32"><div class="card"><div class="card-head"><div><h3>ALCOA+ 记录合规自检</h3><div class="sub">每条记录经得起追溯</div></div><div class="spacer"></div><span class="badge ${done===state.complianceItems.length?'green':'amber'}">${done}/${state.complianceItems.length}</span></div>
      <div class="progress" style="margin-bottom:12px"><i style="width:${done/state.complianceItems.length*100}%"></i></div>
      ${state.complianceItems.map(i=>i.custom
        ?`<label class="check-item other-item ${i.checked?'done':''}" style="margin-bottom:7px"><input type="checkbox" data-act="toggle-check" data-id="${i.id}" ${i.checked?'checked':''}>
        <span><b>${esc(i.item)}</b><br><span class="tiny muted">${esc(i.detail)}</span></span><span style="flex:1"></span>${btn('edit-other-item','✎ 编辑','','soft btn-sm')}</label>`
        :`<label class="check-item ${i.checked?'done':''}" style="margin-bottom:7px"><input type="checkbox" data-act="toggle-check" data-id="${i.id}" ${i.checked?'checked':''}>
        <span><b>${esc(i.item)}</b><br><span class="tiny muted">${esc(i.detail)}</span></span></label>`).join('')}
      <div class="row" style="margin-top:12px">${btn('run-compliance','智能审核并生成结论','','soft btn-sm')}</div></div>
      <div class="card"><div class="card-head"><h3>审核要点提示</h3></div>
        <p class="small muted">合规审核 Agent 对照 ALCOA+ 九项原则逐条检查记录，自动标记缺失项并给出整改建议。以下为常见高风险点：</p>
        <div class="todo-item"><span class="dot" style="color:#c0392b"></span><div class="todo-main"><b>同步记录缺失</b><div class="todo-meta">补录记录须注明原因、时间与实际操作人</div></div></div>
        <div class="todo-item"><span class="dot" style="color:#c0392b"></span><div class="todo-main"><b>电子审计追踪未复核</b><div class="todo-meta">关键数据修改应在批记录审核时逐条复核</div></div></div>
        <div class="todo-item"><span class="dot" style="color:#b45309"></span><div class="todo-main"><b>原始记录未留存</b><div class="todo-meta">作废草稿不得覆盖原始数据</div></div></div>
      </div></div>`;
  } else if(tab==='法规智能体·明察'){
    body=regAgentView();
  } else if(tab==='转化任务'){
    /* ---- 法规转化任务：法规影响评估后落地的体系行动项台账 ---- */
    const tasks=state.regTasks||[];
    const todo=tasks.filter(t=>t.status==='待执行');
    const doing=tasks.filter(t=>t.status==='进行中');
    const done=tasks.filter(t=>t.status==='已完成');
    const over=tasks.filter(t=>t.status!=='已完成'&&t.due&&t.due<today());
    const prioBadge=p=>p==='高'?'<span class="badge red">高</span>':p==='中'?'<span class="badge amber">中</span>':'<span class="badge">低</span>';
    const stBadge=s=>s==='已完成'?'<span class="badge green">已完成</span>':s==='进行中'?'<span class="badge blue">进行中</span>':'<span class="badge">待执行</span>';
    body=`<div class="grid g4" style="margin-bottom:14px">
      <div class="kpi ${todo.length?'warn':''}"><div class="k-label">待执行</div><div class="k-value">${todo.length}</div><div class="k-foot">待责任人启动</div></div>
      <div class="kpi"><div class="k-label">进行中</div><div class="k-value">${doing.length}</div><div class="k-foot">跟踪落实中</div></div>
      <div class="kpi"><div class="k-label">已完成</div><div class="k-value">${done.length}</div><div class="k-foot">已闭环</div></div>
      <div class="kpi ${over.length?'warn':''}"><div class="k-label">已逾期</div><div class="k-value">${over.length}</div><div class="k-foot">超过完成时限</div></div></div>
      <div class="note blue" style="margin-bottom:14px">在「法规情报」页对法规点击<b>影响评估 → 生成转化任务</b>后，任务会落在下方台账（可查看、标记进行中/完成、删除）。任务按法规影响级别自动生成，并保留来源法规与官方原文链接，实现法规到体系行动项的闭环追溯。</div>
      <div class="filter-bar"><span class="small muted">共 ${tasks.length} 条转化任务 · 来自 ${new Set(tasks.map(t=>t.regId)).size} 条法规</span><div style="flex:1"></div>${btn('open-regtask-form','＋ 新增任务','','soft btn-sm')}</div>
      ${table(['任务编号','任务 / 来源法规','责任部门','优先级','时限','状态','操作'],
        tasks.map(t=>`<tr class="clickable" data-act="view-regtask" data-id="${t.id}" title="点击查看任务详情">
          <td class="mono small">${esc(t.id)}<span class="sub">${esc(t.source||'')}</span></td>
          <td><b class="small">${esc(t.title)}</b><span class="sub">${esc(t.regId)} · ${esc(t.regTitle)}</span></td>
          <td class="small">${esc(t.owner)}</td><td>${prioBadge(t.priority)}</td>
          <td class="small ${t.status!=='已完成'&&t.due&&t.due<today()?'':''}">${esc(t.due)}${t.status!=='已完成'&&t.due&&t.due<today()?'<span class="badge red">逾期</span>':''}</td>
          <td>${stBadge(t.status)}</td>
          <td><div class="table-actions">${btn('view-regtask','详情',t.id,'soft btn-sm')}${t.status!=='已完成'?btn('rt-status','完成',t.id,'ghost btn-sm',`data-status="已完成"`):''}</div></td></tr>`))}`;
  } else {
    /* ---- 文件修订：依据合规审核结论修订文件，保留修订痕迹 ---- */
    const revs=state.docRevisions;
    const pending=revs.filter(r=>r.status==='待接受');
    const accepted=revs.filter(r=>r.status==='已接受');
    const rejected=revs.filter(r=>r.status==='已拒绝');
    const docOf=r=>state.docs.find(d=>d.id===r.docId)||{id:r.docId,title:'未知文件',version:'—'};
    const revBadge=s=>s==='待接受'?'<span class="badge amber">待接受</span>':s==='已接受'?'<span class="badge green">已接受</span>':'<span class="badge">已拒绝</span>';
    const revCard=r=>{
      const d=docOf(r);
      const trace=r.status==='已拒绝'
        ?`<span class="rev-del">${esc(r.before)}</span><span class="rev-ins muted-ins">（修订已拒绝，原文继续生效）</span>`
        :`<span class="rev-del">${esc(r.before)}</span> <span class="rev-ins">${esc(r.after)}</span>`;
      const actRow=r.status==='待接受'
        ? `${btn('accept-rev','接受修订',r.id,'btn btn-sm')}${btn('reject-rev','拒绝',r.id,'ghost btn-sm')}`
        : r.status==='已接受'
        ? `${btn('view-doc','👁 查看修订后文件',d.id,'soft btn-sm')}${btn('download-doc','⬇ 下载 Word',d.id,'ghost btn-sm')}${btn('print-doc','🖨 打印 / PDF',d.id,'ghost btn-sm')}`
        : `${btn('view-doc','👁 查看文件',d.id,'ghost btn-sm')}`;
      return `<div class="card rev-card ${r.status==='已接受'?'rev-done':''}">
        <div class="card-head"><div><h3>${esc(d.id)} · ${esc(d.title)}</h3>
          <div class="sub">${esc(r.clause)} · 版本 ${esc(d.version)} · 修订提议 ${esc(r.date)}</div></div>
          <div class="spacer"></div>${revBadge(r.status)}</div>
        <div class="rev-basis"><span class="tagline">${r.source==='人工发起'?'人工发起修订':'依据合规审核结论'}</span>
          <div class="small" style="margin-top:4px"><b>${esc(r.source)}</b> ${esc(r.sourceTitle)}</div>
          <div class="tiny muted" style="margin-top:2px">审核结论：${esc(r.conclusion)}</div></div>
        <div class="rev-track"><div class="tiny muted" style="margin-bottom:6px">修订内容（保留修订痕迹）</div>
          <p class="rev-text">${trace}</p>
          <div class="tiny muted" style="margin-top:6px">修订理由：${esc(r.reason)} · 提议人：${esc(r.proposer)}${r.handledAt?` · 处理：${esc(r.handler)} 于 ${esc(r.handledAt)}`:''}</div></div>
        ${r.status==='已接受'?`<div class="rev-applied-hint">✔ 本条款修订已写入文件正文，生效版本 <b>${esc(r.appliedVersion||d.version)}</b>，修订前后痕迹随文保留。${(d.versionHistory&&d.versionHistory.length>1)?`版本历史共 ${d.versionHistory.length} 条记录。`:''}</div>`:''}
        <div class="row" style="margin-top:10px">${actRow}</div>
      </div>`;
    };
    body=`<div class="grid g4" style="margin-bottom:14px">
      <div class="kpi ${pending.length?'warn':''}"><div class="k-label">待接受修订</div><div class="k-value">${pending.length}</div><div class="k-foot">均来自合规审核结论</div></div>
      <div class="kpi"><div class="k-label">已接受修订</div><div class="k-value">${accepted.length}</div><div class="k-foot">痕迹与台账永久保留</div></div>
      <div class="kpi"><div class="k-label">已拒绝修订</div><div class="k-value">${rejected.length}</div><div class="k-foot">原文继续生效</div></div>
      <div class="kpi"><div class="k-label">涉及文件</div><div class="k-value">${new Set(revs.map(r=>r.docId)).size}</div><div class="k-foot">接受后版本自动升位</div></div></div>
      ${pending.length?`<div class="filter-bar"><span class="small">合规审核 Agent 已按审核结论生成 ${pending.length} 条文件修订，逐条核对或：</span>
        <div style="flex:1"></div>${btn('accept-all-revs','✔ 一键接受所有修订','','btn btn-sm')}</div>`:''}
      ${pending.length?`<div class="section-title">待接受修订（依据合规审核最后结论）</div>${pending.map(revCard).join('')}`:`<div class="note blue" style="margin-bottom:14px">当前无待接受修订。可在「合规审核」页运行智能审核，按最新审核结论一键生成文件修订。</div>`}
      ${accepted.length?`<div class="section-title">修订后文件（已写回正文，可查看 / 下载）</div>
        <div class="grid g2" style="margin-bottom:4px">${[...new Set(accepted.map(r=>r.docId))].map(id=>{
          const fd=state.docs.find(x=>x.id===id)||{id:id,title:'未知文件',version:'—',status:''};
          const n=accepted.filter(r=>r.docId===id).length;
          return `<div class="card rev-file"><div class="card-head"><div><h3>${esc(fd.id)} · ${esc(fd.title)}</h3>
            <div class="sub">已应用 ${n} 条修订 · 当前版本 ${esc(fd.version)}</div></div><div class="spacer"></div><span class="badge green">已修订</span></div>
            <div class="row" style="margin-top:9px">${btn('view-doc','👁 查看修订后文件',fd.id,'soft btn-sm')}${btn('download-doc','⬇ 下载 Word',fd.id,'ghost btn-sm')}${btn('print-doc','🖨 打印 / PDF',fd.id,'ghost btn-sm')}</div></div>`;
        }).join('')}</div>`:''}
      ${(accepted.length||rejected.length)?`<div class="section-title">修订台账（已处理，痕迹保留）</div>${(accepted.length?accepted.concat(rejected):rejected).map(revCard).join('')}`:''}
      ${table(['修订编号','文件','条款','依据结论','状态','处理时间','处理人','操作'],
        revs.map(r=>`<tr><td class="mono small">${esc(r.id)}</td><td><b class="small">${esc(r.docId)}</b><span class="sub">${esc(docOf(r).title)}</span></td>
        <td class="small">${esc(r.clause)}</td><td class="small">${esc(r.source)}</td><td>${revBadge(r.status)}</td>
        <td class="small">${esc(r.handledAt||'—')}</td><td>${esc(r.handler||'—')}</td>
        <td>${r.status==='待接受'?btn('accept-rev','接受',r.id,'btn btn-sm'):(r.status==='已接受'?`${btn('view-doc','查看',docOf(r).id,'soft btn-sm')} ${btn('download-doc','下载',docOf(r).id,'ghost btn-sm')}`:btn('view-doc','查看',docOf(r).id,'ghost btn-sm'))}</td></tr>`))}`;
  }
  return pageHead('REGULATORY & QMS','法规与体系','IVD 法规情报追踪（NMPA / CMDE 指导原则 · 医保与集采 · IVDR / FDA）、SOP 全生命周期、合规审核结论驱动的文件修订与痕迹管理。')
    + tabBar('regulatory',['法规情报','转化任务','体系文件','合规审核','文件修订','法规智能体·明察'],tab) + body;
};

/* ---------------- 检验与数据 ---------------- */
VIEWS.inspection = function(){
  const tab=currentTab('inspection','检验数据录入');
  let body='';
  if(tab==='检验数据录入'){
    const ready=ocrReady();
    const chips=OCR_TEMPLATE.map(t=>`<span class="ocr-chip">${t.label}</span>`).join('');
    body=`<div class="card"><div class="card-head"><div><h3>检验数据照片识别录入</h3><div class="sub">上传 / 拍摄检验原始记录照片 → AI 按检验数据模板识别 → 结果自动填充表单 → 核对提交，自动判定 OOS / OOT</div></div>
      <div class="spacer"></div>
      <span class="badge ${ready?'green':'amber'}">${ready?'已接入真实视觉模型':'演示识别引擎'}</span>
      ${btn('ocr-config','接入真实模型','','soft btn-sm')}</div>
      <div class="ocr-layout">
        <label class="ocr-upload" id="ocrUpload">
          <svg viewBox="0 0 24 24" width="30" height="30"><path d="M12 15V3m0 0L7 8m5-5l5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
          <b>点击上传检验数据照片</b>
          <span class="tiny muted">支持 JPG / PNG，可调用手机相机拍摄，≤ 8MB，照片仅在本机处理</span>
          <input type="file" accept="image/*" capture="environment" data-act="ocr-photo" style="display:none">
        </label>
        <div class="ocr-preview" id="ocrPreview" style="display:none"></div>
        <div class="ocr-template">
          <div class="small" style="margin-bottom:8px"><b>检验数据模板</b><span class="muted tiny" style="margin-left:6px">识别引擎按以下字段提取照片数据</span></div>
          <div class="ocr-chips">${chips}</div>
        </div>
      </div>
      <div class="row" style="margin-top:12px">
        <button class="btn" data-act="ocr-run" id="ocrRunBtn" disabled>开始 AI 识别</button>
        <span class="tiny muted">识别完成后可将结果一键采纳到下方表单</span>
      </div>
      <div id="ocrResult" style="margin-top:12px"></div>
    </div>
    <div class="card"><div class="card-head"><div><h3>检验原始记录录入</h3><div class="sub">结构化录入 + 自动判定：OOS 超标准 / OOT 超趋势</div></div><div class="spacer"></div><span class="tagline">录入差错目标 -80%</span></div>
      <form data-form="inspection-form"><div class="form-grid">
        <div class="field"><label>样品编号</label><input name="sample" placeholder="如 Batch-261201" required></div>
        <div class="field"><label>检验项目</label><input name="item" placeholder="如 含量测定" required></div>
        <div class="field"><label>标准下限</label><input name="lower" type="number" step="any" required></div>
        <div class="field"><label>标准上限</label><input name="upper" type="number" step="any" required></div>
        <div class="field"><label>单位</label><input name="unit" placeholder="如 %" value="%"></div>
        <div class="field"><label>检验人</label><input name="analyst" value="李工" required></div>
        <div class="field full"><label>实测值（逗号分隔，至少 3 个）</label><input name="values" placeholder="99.2,98.8,100.1" required></div>
        <div class="field full"><button class="btn" type="submit">提交并智能判定</button></div>
      </div></form></div>
      <div class="section-title">近期检验记录</div>
      ${table(['记录编号','样品 / 项目','标准范围','实测值（n）','均值','判定','日期','操作'],
        state.inspections.slice().reverse().map(r=>`<tr class="clickable" data-act="detail" data-kind="insp" data-id="${r.id}" title="点击查看记录明细"><td class="mono small">${esc(r.id)}</td>
        <td><b>${esc(r.sample)}</b><span class="sub">${esc(r.item)}</span></td><td class="small mono">${r.lower} ~ ${r.upper}${esc(r.unit||'')}</td>
        <td class="small mono">${r.values.length}</td><td class="mono">${round(avg(r.values),2)}</td><td>${statusBadge(r.result)}</td><td class="small">${esc(r.date)}</td>
        <td>${(r.result==='OOS'||r.result==='OOT')?btn('go-oos','调查路径',r.id,'soft btn-sm'):'—'}</td></tr>`))}`;
  } else if(tab==='检验数据管理'){
    body=insSkillView();
  } else if(tab==='SPC 质量分析'){
    const items=[...new Set(state.inspections.map(r=>r.item))];
    const sel=window.__spcItem||items[0];
    const recs=state.inspections.filter(r=>r.item===sel);
    const vals=recs.flatMap(r=>r.values);
    const mean=avg(vals), sd=Math.sqrt(vals.reduce((a,b)=>a+(b-mean)**2,0)/(vals.length-1||1));
    const specRec=recs[0]||{lower:0,upper:100};
    const spread=specRec.upper-specRec.lower;
    const cp=sd?round(spread/(6*sd),2):'—';
    const cpk=sd?round(Math.min((mean-specRec.lower)/(3*sd),(specRec.upper-mean)/(3*sd)),2):'—';
    const ooc=vals.filter(v=>Math.abs(v-mean)>3*sd);
    body=`<div class="filter-bar"><span class="small">分析项目：</span>${smallSelect(items,sel,'filter-spc')}
      <span class="badge ${ooc.length?'red':'green'}">${ooc.length?ooc.length+' 个超限点':'过程受控'}</span></div>
      <div class="grid g4" style="margin-bottom:14px">
        <div class="kpi"><div class="k-label">均值 X̄</div><div class="k-value">${round(mean,2)}</div><div class="k-foot">n = ${vals.length}</div></div>
        <div class="kpi"><div class="k-label">标准差 σ</div><div class="k-value">${round(sd,3)}</div><div class="k-foot">样本标准差</div></div>
        <div class="kpi"><div class="k-label">Cp</div><div class="k-value">${cp}</div><div class="k-foot">${cp!=='—'&&cp>=1.33?'过程能力充足':'过程能力需关注'}</div></div>
        <div class="kpi ${cpk!=='—'&&cpk<1.33?'warn':''}"><div class="k-label">Cpk</div><div class="k-value">${cpk}</div><div class="k-foot">${cpk!=='—'&&cpk<1.33?'建议分析偏移原因':'满足 ≥1.33 要求'}</div></div>
      </div>
      <div class="card">${lineChart([
        {name:'实测值',color:'#0e7490',data:vals},
        {name:'UCL (+3σ)',color:'#c0392b',data:vals.map(()=>round(mean+3*sd,2))},
        {name:'CL (均值)',color:'#0d9488',data:vals.map(()=>round(mean,2))},
        {name:'LCL (-3σ)',color:'#c0392b',data:vals.map(()=>round(mean-3*sd,2))}
      ],vals.map((_,i)=>String(i+1)),{min:Math.min(...vals,mean-3*sd)-1,max:Math.max(...vals,mean+3*sd)+1,height:250})}
      <div class="note" style="margin-top:10px">质量分析 Agent 自动绘制 SPC 控制图并识别三点外的失控信号；点击「OOS / OOT 调查」可将异常点转入调查流程。</div></div>`;
  } else if(tab==='OOS / OOT 调查'){
    const flagged=state.inspections.filter(r=>r.result==='OOS'||r.result==='OOT');
    body=`<div class="card tight" style="margin-bottom:14px"><div class="row"><span class="tagline">OOS / OOT Agent</span>
      <span class="small muted">超标 / 超趋势智能判定 → 调查路径一键生成 → 关联偏差与 CAPA</span></div></div>
      ${table(['记录编号','样品 / 项目','异常值','标准','判定','日期','操作'],
        flagged.map(r=>{const bad=r.values.filter(v=>v<r.lower||v>r.upper||Math.abs(v-avg(r.values))/avg(r.values)>0.02);
        return `<tr class="clickable" data-act="detail" data-kind="insp" data-id="${r.id}" title="点击查看异常明细"><td class="mono small">${esc(r.id)}</td><td><b>${esc(r.sample)}</b><span class="sub">${esc(r.item)}</span></td>
        <td class="mono" style="color:#c0392b">${bad.join(', ')}</td><td class="small mono">${r.lower} ~ ${r.upper}</td><td>${statusBadge(r.result)}</td><td class="small">${esc(r.date)}</td>
        <td><div class="table-actions">${btn('go-oos','调查路径',r.id,'soft btn-sm')}${btn('oos-to-dev','创建偏差',r.id,'ghost btn-sm')}</div></td></tr>`;}))}`;
  } else {
    body=`<div class="grid g3">${state.stability.map(s=>{
      const slope=(s.values[s.values.length-1]-s.values[0])/18;
      const limit=parseFloat(s.spec.replace(/[^\d.]/g,''));
      const months=slope<0?round((s.values[0]-limit)/(-slope),1):'—';
      return `<div class="card"><div class="card-head"><div><h3>${esc(s.product)}</h3><div class="sub">${esc(s.batch)} · 规格 ${esc(s.spec)}</div></div><div class="spacer"></div>${statusBadge(s.status)}</div>
        ${sparkline(s.values,s.status==='关注'?'#b45309':'#0d9488')}
        <div class="divider"></div>
        <div class="row small"><span class="muted">18 月实测</span><b>${s.values[s.values.length-1]}%</b><span style="flex:1"></span><span class="muted">趋势斜率</span><b>${round(slope,3)}%/月</b></div>
        <div class="row small" style="margin-top:6px"><span class="muted">货架期外推</span><b>${months} 个月</b></div>
        ${s.status==='关注'?`<div class="note" style="margin-top:10px">下降趋势明显，建议增加 24 月考察点并评估包装阻隔性能。</div>`:''}
      </div>`;}).join('')}</div>
      <div class="section-title">稳定性考察数据</div>
      ${table(['编号','产品 / 批次','0月','3月','6月','9月','12月','18月','规格','状态'],
        state.stability.map(s=>`<tr class="clickable" data-act="detail" data-kind="stb" data-id="${s.id}" title="点击查看稳定性分析"><td class="mono small">${s.id}</td><td><b>${esc(s.product)}</b><span class="sub">${esc(s.batch)}</span></td>
        ${s.values.map(v=>`<td class="mono small">${v}%</td>`).join('')}<td class="small">${esc(s.spec)}</td><td>${statusBadge(s.status)}</td></tr>`))}`;
  }
  return pageHead('INSPECTION & DATA','检验与数据','检验记录自动结构化、QC 检验数据回填技能、SPC 一键分析、OOS/OOT 智能判定与稳定性趋势预警。')
    + tabBar('inspection',['检验数据录入','检验数据管理','SPC 质量分析','OOS / OOT 调查','稳定性研究'],tab) + body;
};

/* ---------------- 问题与改进 ---------------- */
VIEWS.improvement = function(){
  const tab=currentTab('improvement','偏差管理');
  let body='';
  if(tab==='偏差管理'){
    body=`<div class="card"><div class="card-head"><div><h3>新建偏差</h3><div class="sub">智能分类分级：根据描述关键词自动判定等级</div></div></div>
      <form data-form="deviation-form"><div class="form-grid">
        <div class="field full"><label>偏差标题</label><input name="title" placeholder="如 灌装线环境监测超限" required></div>
        <div class="field"><label>来源</label>${smallSelect(['生产现场','QC 实验室','仓储','包装','市场反馈','其他'],'生产现场','','name="source"')}</div>
        <div class="field"><label>等级</label>${smallSelect([['auto','智能判定'],'次要','主要','重大'],'auto','','name="level"')}</div>
        <div class="field full"><label>偏差描述</label><textarea name="description" placeholder="描述发生时间、地点、涉及批次与初始处置…" required></textarea></div>
        <div class="field"><label>责任人</label><input name="owner" value="张工" required></div>
        <div class="field full"><button class="btn" type="submit">提交偏差并生成调查路径</button></div>
      </div></form></div>
      <div class="section-title">偏差台账</div>
      ${table(['偏差编号','标题','来源','等级','状态','日期 / 责任人','操作'],
        state.deviations.map(d=>`<tr class="clickable" data-act="detail" data-kind="dev" data-id="${d.id}" title="点击查看详情并可落实"><td class="mono small">${esc(d.id)}</td><td><b>${esc(d.title)}</b><span class="sub">${esc(d.description.slice(0,44))}…</span></td>
        <td>${esc(d.source)}</td><td>${levelBadge(d.level)}</td><td>${statusBadge(d.status)}</td><td class="small">${esc(d.date)}<span class="sub">${esc(d.owner)}</span></td>
        <td><div class="table-actions">${btn('dev-investigate','调查路径',d.id,'soft btn-sm')}${d.status!=='已关闭'?btn('dev-to-capa','生成 CAPA',d.id,'ghost btn-sm'):''}${d.status!=='已关闭'?btn('dev-close','关闭',d.id,'ghost btn-sm'):''}</div></td></tr>`))}`;
  } else if(tab==='CAPA'){
    body=`<div class="filter-bar"><span class="small muted">纠正措施消除已发生原因，预防措施消除潜在原因；完成后须执行有效性验证。</span><div style="flex:1"></div>${btn('open-capa-form','＋ 新增 CAPA','','soft btn-sm')}</div>
      ${table(['CAPA 编号','关联偏差','措施','责任人','期限','状态','有效性验证','操作'],
        state.capas.map(c=>`<tr class="clickable" data-act="detail" data-kind="capa" data-id="${c.id}" title="点击查看详情并可落实"><td class="mono small">${esc(c.id)}</td><td class="mono small">${esc(c.devId)}</td>
        <td><b>${esc(c.action)}</b></td><td>${esc(c.owner)}</td><td class="small">${esc(c.due)}</td><td>${statusBadge(c.status)}</td>
        <td class="small muted">${esc(c.effectiveness||'待验证')}</td>
        <td>${c.status!=='已关闭'?btn('verify-capa','有效性验证',c.id,'soft btn-sm'):'—'}</td></tr>`))}
      <div class="note blue" style="margin-top:14px">CAPA Agent 根据偏差根因自动推荐措施、责任部门和验证方式，并跟踪逾期任务；有效性验证不通过时自动回退至原因分析。</div>`;
  } else if(tab==='不合格品'){
    body=`<div class="section-title">不合格品处置台账</div>
      ${table(['编号','不合格项','数量','等级','状态','智能处置建议','日期','操作'],
        state.nonconformities.map(n=>`<tr class="clickable" data-act="detail" data-kind="nc" data-id="${n.id}" title="点击查看处置建议"><td class="mono small">${esc(n.id)}</td><td><b>${esc(n.item)}</b></td><td>${esc(n.qty)}</td><td>${levelBadge(n.level)}</td>
        <td>${statusBadge(n.status)}</td><td class="small">${esc(n.suggestion)}</td><td class="small">${esc(n.date)}</td>
        <td>${btn('nc-advice','处置建议',n.id,'soft btn-sm')}</td></tr>`))}`;
  } else {
    body=`<div class="section-title">变更控制台账</div>
      ${table(['变更编号','标题','类型','状态','申请人 / 日期','操作'],
        state.changes.map(c=>`<tr class="clickable" data-act="detail" data-kind="change" data-id="${c.id}" title="点击查看影响分析"><td class="mono small">${esc(c.id)}</td><td><b>${esc(c.title)}</b><span class="sub">${esc(c.impact.slice(0,50))}…</span></td>
        <td>${esc(c.type)}</td><td>${statusBadge(c.status)}</td><td>${esc(c.owner)}<span class="sub">${esc(c.date)}</span></td>
        <td>${btn('change-impact','影响分析',c.id,'soft btn-sm')}</td></tr>`))}
      <div class="grid g2" style="margin-top:14px">
        <div class="card"><div class="card-head"><h3>变更影响维度</h3></div>
          <div class="row"><span class="badge blue">体系文件</span><span class="badge teal">验证状态</span><span class="badge amber">设备 / 系统</span><span class="badge purple">人员培训</span><span class="badge gray">供应商</span></div>
          <p class="small muted" style="margin-top:12px">变更控制 Agent 自动解析变更内容，输出受影响对象清单、验证要求与任务分解，并跟踪每个任务的完成状态。</p>
        </div>
        <div class="card"><div class="card-head"><h3>联动关系</h3></div>
          <p class="small muted">偏差关闭后可触发 CAPA；CAPA 涉及文件修订时联动体系文件 Agent；重大变更触发内审计划更新。所有关联记录保留双向追溯链。</p>
          <div class="tagline" style="margin-top:10px">全过程可追溯</div>
        </div>
      </div>`;
  }
  return pageHead('ISSUE & IMPROVEMENT','问题与改进','偏差、CAPA、不合格品与变更四大智能体协同，把每一次偏差变成改进的开始。')
    + tabBar('improvement',['偏差管理','CAPA','不合格品','变更控制'],tab) + body;
};

/* ---------------- 供应与市场 ---------------- */
VIEWS.supply = function(){
  const tab=currentTab('supply','供应商质量');
  let body='';
  if(tab==='供应商质量'){
    body=`<div class="filter-bar">${smallSelect([['','全部风险等级'],'低','中','高'],window.__supRisk||'','filter-sup-risk')}
      <span class="small muted">评分维度：质量 40% · 交付 30% · 响应 30%</span><div style="flex:1"></div>${btn('open-supplier-form','＋ 新增供应商','','soft btn-sm')}</div>
      ${table(['供应商','类别','质量','交付','响应','综合得分','风险','上次审计','操作'],
        state.suppliers.filter(s=>!window.__supRisk||s.risk===window.__supRisk).map(s=>{
          const score=Math.round(s.quality*.4+s.delivery*.3+s.response*.3);
          return `<tr class="clickable" data-act="detail" data-kind="sup" data-id="${s.id}" title="点击查看详情并可落实"><td><b>${esc(s.name)}</b><span class="sub mono">${s.id}</span></td><td>${esc(s.category)}</td>
          <td>${s.quality}</td><td>${s.delivery}</td><td>${s.response}</td>
          <td><div class="row" style="gap:7px"><b>${score}</b><div class="progress" style="width:64px"><i style="width:${score}%"></i></div></div></td>
          <td>${levelBadge(s.risk)}</td><td class="small">${esc(s.auditDate)}</td>
          <td>${btn('audit-plan','生成审计计划',s.id,'soft btn-sm')}</td></tr>`;}))}`;
  } else if(tab==='投诉管理'){
    body=`<div class="section-title">投诉台账</div>
      ${table(['投诉编号','产品 / 客户','分类','等级','状态','日期 / 负责人','备注','操作'],
        state.complaints.map(c=>`<tr class="clickable" data-act="detail" data-kind="cmp" data-id="${c.id}" title="点击查看详情并可落实"><td class="mono small">${esc(c.id)}</td><td><b>${esc(c.product)}</b><span class="sub">${esc(c.customer)}</span></td>
        <td>${esc(c.category)}</td><td>${levelBadge(c.level)}</td><td>${statusBadge(c.status)}</td><td class="small">${esc(c.date)}<span class="sub">${esc(c.owner)}</span></td>
        <td class="small muted">${esc(c.note)}</td>
        <td><div class="table-actions">${c.status==='待派单'?btn('dispatch-complaint','派发工单',c.id,'soft btn-sm'):''}${c.level!=='高'?btn('escalate-complaint','风险升级',c.id,'ghost btn-sm'):''}</div></td></tr>`))}
      <div class="note blue" style="margin-top:14px">投诉管理 Agent 自动分类分级，命中疗效质疑、严重不良反应等关键词时触发风险升级，并生成预警工单派发至责任部门。</div>`;
  } else if(tab==='警戒监测'){
    body=`<div class="section-title">警戒信号监测</div>
      ${table(['信号编号','来源','信号描述','发现日期','评价结论','状态','操作'],
        state.signals.map(s=>`<tr class="clickable" data-act="detail" data-kind="sig" data-id="${s.id}" title="点击查看详情并可落实"><td class="mono small">${esc(s.id)}</td><td>${esc(s.source)}</td><td><b>${esc(s.description)}</b></td>
        <td class="small">${esc(s.date)}</td><td class="small">${esc(s.assessment)}</td><td>${statusBadge(s.status)}</td>
        <td><div class="table-actions">${btn('signal-report','生成个例报告',s.id,'soft btn-sm')}${s.status==='待评价'?btn('assess-signal','完成评价',s.id,'ghost btn-sm'):''}</div></td></tr>`))}`;
  } else {
    body=`<div class="section-title">不良事件报告</div>
      ${table(['报告编号','病例号','产品','事件','完整性','一致性','状态','日期','操作'],
        state.adverseEvents.map(a=>`<tr class="clickable" data-act="detail" data-kind="ae" data-id="${a.id}" title="点击查看详情并可落实"><td class="mono small">${esc(a.id)}</td><td class="mono small">${esc(a.case)}</td><td>${esc(a.product)}</td><td>${esc(a.event)}</td>
        <td>${statusBadge(a.completeness)}</td><td>${statusBadge(a.consistency)}</td><td>${statusBadge(a.status)}</td><td class="small">${esc(a.date)}</td>
        <td>${btn('check-ae','报告校验',a.id,'soft btn-sm')}</td></tr>`))}
      <div class="note" style="margin-top:14px">不良事件 Agent 校验报告要素完整性与字段一致性（产品 / 批号 / 事件时间 / 报告人 / 关联性评价），缺项时自动提示补充并阻断上报。</div>`;
  }
  return pageHead('SUPPLY & MARKET','供应与市场','把质量视线延伸到供应链与市场端，实现智能跟踪与风险提前预警。')
    + tabBar('supply',['供应商质量','投诉管理','警戒监测','不良事件'],tab) + body;
};

/* ---------------- 审计与知识 ---------------- */
VIEWS.audit = function(){
  const tab=currentTab('audit','内审管理');
  let body='';
  if(tab==='内审管理'){
    body=`<div class="filter-bar"><span class="small muted">内审 Agent：审计计划与检查表自动生成，发现与整改闭环跟踪</span><div style="flex:1"></div>${btn('open-audit-form','＋ 新建内审','','soft btn-sm')}</div>
      ${table(['内审编号','名称','范围','日期','发现项 / 已关闭','状态','操作'],
        state.audits.map(a=>`<tr class="clickable" data-act="detail" data-kind="aud" data-id="${a.id}" title="点击生成检查表"><td class="mono small">${esc(a.id)}</td><td><b>${esc(a.title)}</b></td><td class="small">${esc(a.scope)}</td>
        <td class="small">${esc(a.date)}</td><td>${a.findings} / ${a.closed}<div class="progress" style="width:90px;margin-top:4px"><i style="width:${a.closed/a.findings*100}%"></i></div></td>
        <td>${statusBadge(a.status)}</td><td>${btn('audit-checklist','生成检查表',a.id,'soft btn-sm')}</td></tr>`))}
      <div class="section-title">检查表模板（ISO 13485 / GMP / 21 CFR Part 11）</div>
      ${table(['条款','检查项','结果'],state.auditChecklist.map(c=>`<tr><td class="mono small">${esc(c.clause)}</td><td>${esc(c.item)}</td><td>${statusBadge(c.result)}</td></tr>`))}`;
  } else if(tab==='培训管理'){
    body=`<div class="filter-bar"><span class="small muted">培训 Agent：按岗位识别需求、生成课件与题库、自动更新培训档案</span><div style="flex:1"></div>${btn('open-training-form','＋ 新增培训','','soft btn-sm')}</div>
      ${table(['编号','岗位','课程','学时','状态','截止日期','成绩','操作'],
        state.trainings.map(t=>`<tr class="clickable" data-act="detail" data-kind="trn" data-id="${t.id}" title="点击查看详情并可落实"><td class="mono small">${esc(t.id)}</td><td>${esc(t.role)}</td><td><b>${esc(t.course)}</b></td><td>${t.hours}h</td>
        <td>${statusBadge(t.status)}</td><td class="small">${esc(t.due)}</td><td>${t.score?t.score+' 分':'—'}</td>
        <td><div class="table-actions">${btn('gen-course','生成课件',t.id,'soft btn-sm')}${btn('gen-quiz','生成题库',t.id,'ghost btn-sm')}</div></td></tr>`))}`;
  } else if(tab==='智能问答'){
    body=`<div class="grid g32">
      <div class="card"><div class="card-head"><h3>智能问答 Agent</h3><div class="spacer"></div><span class="tagline">秒级响应 · 有据可依</span></div>
        <div class="chat-window" id="chatWindow">${state.chat.length?state.chat.map(m=>chatHtml(m)).join(''):chatHtml({role:'bot',text:'您好，我是质量体系智能问答助手。可询问 SOP 要求、偏差分级、OOS 调查、数据完整性、供应商审计等问题。',cite:'知识库：6 份 SOP / 指南 / 法规'})}</div>
        <form class="chat-input" data-form="chat-form"><input name="q" id="chatInput" placeholder="输入问题，例如：OOS 结果如何调查？" autocomplete="off" required><button class="btn" type="submit">发送</button></form>
        <div class="row" style="margin-top:10px"><span class="tiny muted">试试：</span>
          ${['OOS 结果如何调查？','偏差怎么分级？','ALCOA+ 有哪些要求？','供应商审计周期是多久？'].map(q=>`<button class="btn ghost btn-sm" data-act="quick-q" data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div>
      </div>
      <div class="card"><div class="card-head"><h3>知识库覆盖</h3></div>
        ${state.kb.map(k=>`<div class="todo-item"><span class="badge ${k.type==='SOP'?'blue':k.type==='法规'?'amber':'teal'}">${esc(k.type)}</span>
          <div class="todo-main"><b>${esc(k.title)}</b><div class="todo-meta">${esc(k.tags.slice(0,4).join(' · '))}</div></div></div>`).join('')}
        <div class="note blue" style="margin-top:12px">当前演示版采用本地关键词检索。生产环境可接入企业知识库与大模型 RAG，保留引用来源与权限过滤。</div>
      </div></div>`;
  } else {
    body=`<div class="row" style="margin-bottom:14px">${btn('gen-report-week','生成质量周报','','soft')}${btn('gen-report-month','生成质量月报','','')}
      <span class="small muted">质量报告 Agent 自动汇总偏差、CAPA、检验、投诉与供应商数据，输出多维度对比与亮点提炼。</span></div>
      <div class="grid g3">
        <div class="kpi"><div class="k-label">本期偏差</div><div class="k-value">${state.deviations.filter(d=>d.date.slice(0,7)==='2026-11').length}</div><div class="k-foot">11 月新增，较上月 <b>↓ 33%</b></div></div>
        <div class="kpi"><div class="k-label">CAPA 按期完成率</div><div class="k-value">${state.trends[state.trends.length-1].capaOnTime}%</div><div class="k-foot">目标 ≥ 90%</div></div>
        <div class="kpi"><div class="k-label">客户投诉</div><div class="k-value">${state.trends[state.trends.length-1].complaints}</div><div class="k-foot">较上月 <b>↓ 25%</b></div></div>
      </div>
      <div class="section-title">报告产出效率</div>
      <div class="card">${lineChart([{name:'报告产出效率达成（%）',color:'#0d9488',data:[18,22,30,35,41,47]}],['1月','2月','3月','4月','5月','6月'],{height:190})}
      <p class="small muted">规划目标：报告产出时间降低 <b>-60%</b>；当前演示进度 ${state.efficiencyTargets[2].current}%。</p></div>`;
  }
  return pageHead('AUDIT & KNOWLEDGE','审计与知识','内审检查表、岗位培训、体系文件智能问答与质量报告自动生成。')
    + tabBar('audit',['内审管理','培训管理','智能问答','质量报告'],tab) + body;
};
function chatHtml(m){
  return `<div class="msg ${m.role}">${esc(m.text)}${m.cite?`<div class="cite">引用：${esc(m.cite)}</div>`:''}</div>`;
}

/* ---------------- 文件资料库（共享 WorkBuddy 资料库） ---------------- */
VIEWS.library = function(){
  const files=state.libFiles||[];
  const kinds=[...new Set(files.map(f=>f.kind))];
  const sel=window.__libKind||'';
  const shown=sel?files.filter(f=>f.kind===sel):files;
  const synced=files.filter(f=>f.source!=='本地登记').length;
    body=`<div class="card tight" style="margin-bottom:14px"><div class="row">
      <span class="tagline">WorkBuddy 资料库</span>
      <span class="badge green" title="文件清单最近一次由 WorkBuddy 会话同步的时间">最近同步 ${esc(LIBRARY_SYNC_AT)}</span>
      <span class="small muted">清单由 WorkBuddy 会话同步，点「打开原文」跳转资料库节点查看 / 下载（需登录 WorkBuddy）</span>
      <span style="flex:1"></span>
      ${btn('copy-sync-cmd','复制同步指令','','soft btn-sm')}
      <a class="btn ghost btn-sm" href="${esc(LIBRARY_SPACE_URL)}" target="_blank" rel="noopener">打开资料库 ↗</a>
    </div></div>
    <div class="grid g4" style="margin-bottom:14px">
      <div class="kpi"><div class="k-label">资料库文件</div><div class="k-value">${files.length}</div><div class="k-foot">含同步与本地登记</div></div>
      <div class="kpi"><div class="k-label">WorkBuddy 同步</div><div class="k-value">${synced}</div><div class="k-foot">真实资料库节点链接</div></div>
      <div class="kpi"><div class="k-label">本地登记</div><div class="k-value">${files.length-synced}</div><div class="k-foot">手动添加的外部文件</div></div>
      <div class="kpi"><div class="k-label">文件类别</div><div class="k-value">${kinds.length}</div><div class="k-foot">按类别筛选</div></div>
    </div>
    <div class="filter-bar">${smallSelect([['','全部类别'],...kinds],sel,'filter-lib-kind')}
      <span class="small muted">共 ${shown.length} 个文件</span><div style="flex:1"></div>
      ${btn('open-lib-form','＋ 登记文件','','soft btn-sm')}</div>
    <div class="grid g2">
      ${shown.map(f=>`<div class="card lib-card">
        <div class="card-head"><div><h3>${esc(f.name)}</h3><div class="sub">${esc(f.kind)} · ${esc(f.topic||'未分类')} · 更新 ${esc(f.updated)}</div></div><div class="spacer"></div>
          <span class="badge ${f.source==='本地登记'?'gray':'blue'}">${esc(f.source||'WorkBuddy 同步')}</span></div>
        <p class="small muted" style="min-height:36px">${esc(f.note||'—')}</p>
        <div class="row"><span class="tiny muted">${esc(f.owner||'—')}</span><span style="flex:1"></span>
          ${f.url?`<a class="btn ${f.source==='本地登记'?'ghost':'soft'} btn-sm" href="${esc(f.url)}" target="_blank" rel="noopener">打开原文 ↗</a>`:''}
          ${btn('del-lib-file','删除',f.id,'ghost btn-sm')}</div>
      </div>`).join('')||'<div class="empty">暂无文件，可点「登记文件」添加。</div>'}
    </div>
    <div class="note blue" style="margin-top:14px"><b>如何更新清单：</b>点上方「复制同步指令」→ 粘贴到 WorkBuddy 对话发给我 → 我会重新检索您的资料库、更新文件清单并发布平台。平台为静态站点，无法在浏览器内直接登录 WorkBuddy，采用「会话同步」方式保持清单与资料库一致；文件原文始终在 WorkBuddy 资料库中，打开时走您已登录的 WorkBuddy 账号。</div>`;
  return pageHead('DOCUMENT LIBRARY','文件资料库','共享 WorkBuddy 资料库文件清单，集中查找质量体系文件、法规简报与记录模板。') + body;
};

/* ---------------- 质量决策 ---------------- */
VIEWS.decision = function(){
  const t=state.trends[state.trends.length-1];
  const highRisk=state.suppliers.filter(s=>s.risk==='高').length;
  const openDev=state.deviations.filter(d=>d.status!=='已关闭').length;
  const score=Math.max(0,Math.min(100,Math.round(t.capaOnTime*.5 + (100-openDev*5)*.2 + (100-highRisk*12)*.2 + (100-3)*.1)));
  const insights=[
    {lv:'red',t:'灌装线 A 级区环境偏差尚未关闭',d:'关联 CAPA-2026-018 执行中，建议优先完成人员再培训与监测频次修订后再评估放行。'},
    {lv:'amber',t:'供应商新源生物质量评分低于阈值',d:'综合评分 64 分，建议触发风险升级、限定采购批次并安排专项现场审计。'},
    {lv:'amber',t:'产品 B 有关物质存在缓慢上升趋势',d:'稳定性数据斜率 -0.44%/18月，建议增加 24 月考察点并复核包装阻隔性能。'},
    {lv:'green',t:'CAPA 按期完成率持续改善',d:'由 1 月 82% 提升至 12 月 96%，可将跨部门跟踪机制固化为标准流程。'}
  ];
  return pageHead('QUALITY INTELLIGENCE','质量决策 · 智能质量大脑','跨域指标汇聚、风险研判与资源优先级建议——从被动响应走向主动预防。',btn('open-report','生成质量月报','','soft'))
  + `<div class="grid g23">
      <div class="card"><div class="card-head"><div><h3>综合质量指数</h3><div class="sub">CAPA 按时率 50% · 在办偏差 20% · 供应商风险 20% · 投诉 10%</div></div></div>
        ${donutChart([{label:'健康',value:score,color:'#0d9488'},{label:'待改进',value:100-score,color:'#f0d9a8'}],String(score))}
        <div class="note blue" style="margin-top:12px">${score>=85?'整体质量体系运行平稳，建议聚焦高风险供应商与在办重大偏差的闭环。':'存在需优先处置的质量风险，建议按下方洞察顺序推进。'}</div>
      </div>
      <div class="card"><div class="card-head"><h3>智能洞察与行动建议</h3><div class="spacer"></div><span class="tagline">规则研判演示</span></div>
        ${insights.map(i=>`<div class="todo-item"><span class="dot" style="color:${i.lv==='red'?'#c0392b':i.lv==='amber'?'#b45309':'#1e7d53'};margin-top:6px"></span>
          <div class="todo-main"><b>${esc(i.t)}</b><div class="todo-meta">${esc(i.d)}</div></div></div>`).join('')}
      </div></div>
    <div class="section-title">核心指标趋势</div>
    <div class="grid g2">
      <div class="card"><div class="card-head"><h3>偏差与 OOS 趋势</h3></div>
        ${lineChart([{name:'偏差数',color:'#0e7490',data:state.trends.map(x=>x.deviations)},{name:'OOS 数',color:'#c0392b',data:state.trends.map(x=>x.oos)}],state.trends.map(x=>x.month),{height:210})}</div>
      <div class="card"><div class="card-head"><h3>CAPA 按期完成率</h3></div>
        ${lineChart([{name:'按期完成率 %',color:'#0d9488',data:state.trends.map(x=>x.capaOnTime)}],state.trends.map(x=>x.month),{height:210,min:70,max:100})}</div>
    </div>
    <div class="grid g2" style="margin-top:14px">
      <div class="card"><div class="card-head"><h3>供应商风险分布</h3></div>
        ${donutChart(['低','中','高'].map((lv,i)=>({label:lv+'风险',value:state.suppliers.filter(s=>s.risk===lv).length,color:['#1e7d53','#b45309','#c0392b'][i]})),String(state.suppliers.length))}</div>
      <div class="card"><div class="card-head"><h3>效率目标追踪</h3></div>
        ${state.efficiencyTargets.map(x=>`<div style="margin-bottom:12px"><div class="row small"><b>${esc(x.name)}</b><span style="flex:1"></span><span class="muted">目标 ${esc(x.value)}</span><b style="color:#0d9488">当前 ${x.current}%</b></div>
        <div class="progress"><i style="width:${x.current}%"></i></div></div>`).join('')}
      </div></div>`;
};


/* ---------------- Agent 中心（含能力地图） ---------------- */
VIEWS.agents = function(){
  const runs=state.agentRuns||{};
  const total=Object.values(runs).reduce((a,b)=>a+b,0);
  const registered=Object.keys(AGENTS).length;
  const values=[
    {n:'01',t:'合规更精准',d:'法规变更自动评估影响，每条记录经得起追溯',c:'#0e7490'},
    {n:'02',t:'效率更倍增',d:'减少重复录入与文书工作，把时间留给判断',c:'#0d9488'},
    {n:'03',t:'决策更前瞻',d:'跨域风险汇聚与趋势研判，从被动响应走向主动预防',c:'#b45309'}
  ];
  return pageHead('AGENT CENTER · CAPABILITY MAP','Agent 中心','质量全流程六大领域智能体地图与运行入口：选择 Agent → 输入业务信息 → 智能体运行并给出结论 → 一键采纳入库，形成可追溯的业务记录。')
  + `<div class="grid g4">
      <div class="kpi"><div class="k-label">已集成 Agent</div><div class="k-value">${registered}</div><div class="k-foot">覆盖六大领域全流程</div></div>
      <div class="kpi"><div class="k-label">覆盖业务领域</div><div class="k-value">${CLUSTERS.length}</div><div class="k-foot">法规 · 检验 · 改进 · 供应 · 审计 · 决策</div></div>
      <div class="kpi"><div class="k-label">累计运行次数</div><div class="k-value">${total}</div><div class="k-foot">含本次会话内的运行</div></div>
      <div class="kpi"><div class="k-label">可采纳动作</div><div class="k-value">${Object.keys(AGENTS).filter(k=>AGENTS[k].adopt).length}</div><div class="k-foot">运行结果可直接入库</div></div>
    </div>`
  + `<div class="section-title">能力地图 · 六大领域</div>
     <div class="grid g3">${CLUSTERS.map(c=>`<div class="card cluster" style="--cluster-color:${c.color};--cluster-soft:${c.soft}">
      <div class="cluster-head"><div class="cluster-no">${c.no}</div><div><h3>${esc(c.name)}</h3><div class="cluster-sub">${esc(c.sub)}</div></div><div class="spacer"></div>
      <button class="btn ghost btn-sm" data-act="navigate" data-route="${c.route}">业务模块</button></div>
      ${c.agents.map(a=>`<button class="agent-chip" data-act="run-agent" data-agent-id="${esc(a.id)}" data-agent="${esc(a.name)}">
        <span class="mini-dot"></span><span><b>${esc(a.name)}</b><small>${esc(a.desc)}</small></span><span class="arrow">›</span></button>`).join('')}
    </div>`).join('')}</div>`
  + `<div class="section-title">运行入口 · 按领域</div>`
  + CLUSTERS.map(c=>{
      const items=c.agents.map(a=>{
        const def=AGENTS[a.id];
        const n=runs[a.id]||0;
        const action=def
          ? `<span class="badge gray">运行 ${n} 次</span>${btn('run-agent','运行',a.id,'soft btn-sm')}`
          : `<span class="badge teal">页面入口</span>${btn('navigate','打开',a.id==='dashboard'?'decision':c.route,'ghost btn-sm')}`;
        return `<div class="todo-item"><span class="mini-dot" style="margin-top:8px;background:${c.color};display:inline-block;width:6px;height:6px;border-radius:50%"></span>
          <div class="todo-main"><b>${esc(a.name)}</b><div class="todo-meta">${esc(a.desc)}</div></div><div class="row" style="gap:8px">${action}</div></div>`;
      }).join('');
      return `<div class="card tight cluster" style="--cluster-color:${c.color};--cluster-soft:${c.soft};margin-bottom:12px">${items}</div>`;
    }).join('')
  + `<div class="card" style="margin-top:4px"><div class="card-head"><div><h3>多智能体协同演示</h3><div class="sub">输入一个质量事件，六大领域 Agent 按流程接力处理</div></div></div>
      <div class="inline-form"><input id="pipelineInput" style="flex:1;min-width:240px;border:1px solid var(--line-strong);border-radius:7px;padding:8px 10px;font-size:12.5px" placeholder="例如：灌装线无菌检查取样环境报警，A 级区粒子超标">
      <button class="btn" data-act="run-pipeline">启动协同流水线</button></div></div>`
  + `<div class="section-title">转型价值与落地节奏</div>
     <div class="grid g3">${values.map(v=>`<div class="card" style="border-top:3px solid ${v.c}"><div class="eyebrow" style="color:${v.c}">${v.n}</div><h3 style="margin:4px 0 8px;font-size:16px">${esc(v.t)}</h3><p class="small muted" style="margin:0">${esc(v.d)}</p></div>`).join('')}</div>
     <div class="note blue" style="margin-top:16px">落地顺序建议：2026 H2 先落地法规情报 / 检验数据 / 质量报告；2027 覆盖偏差、CAPA、供应商、培训；2028 打通质量与业务系统，形成智能质量大脑。效率目标：文件编制 -50% · 录入差错 -80% · 报告产出 -60% · 审计准备 -40%。</div>`
  + `<div class="note" style="margin-top:12px">运行说明：Agent 的「运行」会弹出业务输入表单，运行结果可一键采纳为正式记录（偏差、CAPA、法规任务、培训任务等），全部写入对应业务模块并保持双向追溯。当前智能体为本地规则引擎演示，生产环境可无缝替换为大模型 / RAG 后端。</div>`;
};
