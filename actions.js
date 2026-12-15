/* 交互与规则引擎：所有按钮、表单与智能体演示逻辑 */
function showFormModal(title, fields, submitAct, submitLabel='保存', extraAttr=''){
  const body=`<form data-form="${submitAct}" ${extraAttr}><div class="form-grid">${fields.map(f=>{
    const full=f.full?'full':'';
    let input='';
    if(f.type==='select') input=smallSelect(f.options,f.value||'', '', `name="${f.name}"`);
    else if(f.type==='textarea') input=`<textarea name="${f.name}" ${f.required?'required':''} placeholder="${esc(f.placeholder||'')}">${esc(f.value||'')}</textarea>`;
    else input=`<input name="${f.name}" type="${f.type||'text'}" value="${esc(f.value||'')}" ${f.required?'required':''} placeholder="${esc(f.placeholder||'')}" ${f.step?`step="${f.step}"`:''}>`;
    return `<div class="field ${full}"><label>${esc(f.label)}</label>${input}</div>`;
  }).join('')}</div><div class="row" style="margin-top:16px;justify-content:flex-end">
    <button type="button" class="btn ghost" data-act="close-modal">取消</button>
    <button type="submit" class="btn">${esc(submitLabel)}</button></div></form>`;
  openModal(title, body);
}
function runAgent(agentId, data){
  const def=AGENTS[agentId];
  if(!def){
    const c=CLUSTERS.find(x=>x.agents.some(a=>a.id===agentId));
    if(c) navigate(c.route);
    return;
  }
  if(def.jump){ navigate(def.jump.route, def.jump.tab); toast('已打开「'+def.name+'」工作界面','success'); return; }
  if(!data){
    if(!def.fields.length){ runAgent(agentId, {}); return; }
    showFormModal(def.name+' · 运行', def.fields, 'agent-run', '运行 Agent', `data-agent="${esc(agentId)}"`);
    return;
  }
  const extra=def.runExtra?def.runExtra(data):{};
  state.agentRuns[agentId]=(state.agentRuns[agentId]||0)+1;
  saveState(); render();
  const r=def.run(data);
  window.__lastAgent={id:agentId,data,extra};
  openModal(def.name+' · 运行结果', r.html,
    `<button class="btn ghost" data-act="close-modal">关闭</button>
     <button class="btn ghost" data-act="run-agent" data-agent-id="${esc(agentId)}">重新运行</button>
     ${r.adopt?`<button class="btn" data-act="adopt-agent">${esc(r.adopt.label)}</button>`:''}`);
  toast(def.name+' 运行完成','success');
}
function smartLevel(desc){
  if(/无菌|放行|召回|死亡|严重伤害|交叉污染|A级/.test(desc)) return '重大';
  if(/OOS|超标|标签|偏差|温度|混淆|污染/.test(desc)) return '主要';
  return '次要';
}
function investigationPath(kind, subject){
  const common=[
    `① 即时处置：确认 ${subject} 的当前状态，隔离受影响物料/批次并通知 QA`,
    '② 事实收集：调取原始记录、设备日志、环境监测数据与人员访谈'
  ];
  if(kind==='oos') return common.concat([
    '③ 实验室初步调查：仪器状态、试剂批号、方法执行、计算过程、样品制备',
    '④ 根因分析：5Why / 鱼骨图定位根本原因，区分实验室原因与过程原因',
    '⑤ 影响评估与结论：评估已放行批次与在制品，形成调查结论并关联 CAPA'
  ]);
  return common.concat([
    '③ 根因分析：按 5Why 逐层追问，区分直接原因、系统原因与管理原因',
    '④ 影响评估：评估对产品质量、已放行批次、体系文件与合规的影响范围',
    '⑤ 措施与闭环：制定纠正预防措施、明确责任人与期限，验证有效性后关闭'
  ]);
}
function kbAnswer(q){
  const query=String(q||'').toLowerCase();
  let best=null, score=0;
  state.kb.forEach(k=>{
    let s=0;
    k.tags.forEach(t=>{ if(query.includes(t.toLowerCase())) s+=3; });
    if(query.includes(k.title.toLowerCase().slice(0,8))) s+=4;
    k.title.replace(/[《》、\s]/g,'').split('').forEach(ch=>{ if(ch.length&&query.includes(ch)) s+=.12; });
    if(s>score){ score=s; best=k; }
  });
  if(!best||score<2.5) return {text:'未在当前知识库中检索到直接匹配内容。建议补充更具体的关键词（如 SOP 编号、OOS、偏差、ALCOA+），或由管理员扩充知识库后重试。',cite:'本地知识库检索'};
  const text=best.content.length>230?best.content.slice(0,230)+'…':best.content;
  return {text:`根据《${best.title}》：${text}`,cite:`${best.type} · ${best.title}`};
}
function reportText(period){
  const dev=state.deviations.length, open=state.deviations.filter(d=>d.status!=='已关闭').length;
  const capaDone=state.capas.filter(c=>c.status==='已关闭').length;
  const oos=state.inspections.filter(r=>r.result==='OOS').length;
  const high=state.suppliers.filter(s=>s.risk==='高').length;
  const last=state.trends[state.trends.length-1];
  return `${period}质量报告（自动生成草稿）\n\n一、总体概况\n本${period.includes('月')?'月':'周'}质量体系总体运行平稳。累计登记偏差 ${dev} 项，其中在办 ${open} 项；CAPA 已关闭 ${capaDone} 项；CAPA 按期完成率 ${last.capaOnTime}%。\n\n二、检验与数据\n共完成检验记录 ${state.inspections.length} 批次，发现 OOS ${oos} 项、OOT ${state.inspections.filter(r=>r.result==='OOT').length} 项，均已进入调查路径。SPC 分析显示主要监测项目过程能力满足要求。\n\n三、供应与市场\n纳入监控供应商 ${state.suppliers.length} 家，高风险 ${high} 家；投诉 ${state.complaints.length} 起，其中 1 起已升级调查。\n\n四、改进与亮点\n偏差数量由 1 月 12 项下降至 12 月 4 项；CAPA 按期完成率由 82% 提升至 96%。\n\n五、下阶段重点\n1. 完成 A 级区环境偏差关联 CAPA 的有效性验证；\n2. 对高风险供应商开展专项现场审计；\n3. 推进检验数据结构化录入以降低差错率。\n\n（本报告由质量报告 Agent 自动汇总，关键结论须经 QA 负责人复核后发布。）`;
}

/* ===== AI 起草 SOP：结构化正文生成与导出（纯前端，可查看/下载/打印） ===== */
function sopDomain(txt){
  const s=String(txt||'');
  if(/丙戊酸|原料药|片剂|胶囊|颗粒|制剂|药品生产|工艺验证|口服|注射/.test(s)) return {label:'药品生产',subject:'药品生产活动',reg:'《药品生产质量管理规范（2010 年修订）》'};
  if(/体外诊断|IVD|试剂|检验|检测|实验室|样本/.test(s)) return {label:'体外诊断',subject:'检验与检测活动',reg:'《体外诊断试剂注册与备案管理办法》及 ISO 13485'};
  return {label:'质量体系',subject:'相关质量活动',reg:'现行 GMP、ISO 13485 及公司质量管理体系要求'};
}
function sopShortTitle(d){
  return String(d.title||'标准操作规程').replace(/(管理|标准|操作)?(规程|规范|标准|模板|制度)$/,'') || d.title || '相关活动';
}
/* ===== 品种 / 领域知识库：为起草提供性能指标与检验方法（可被模板条款覆盖） ===== */
const SOP_KNOWLEDGE=[
  { key:/丙戊酸|戊酸|valpro/i, name:'丙戊酸（原料药）',
    specs:[
      ['性状','白色或类白色结晶性粉末；无臭；在乙醇中易溶，在水中略溶','目测 / 溶解度检查','药典现行版'],
      ['鉴别 (1)','红外吸收光谱与丙戊酸对照品图谱一致','红外分光光度法','药典现行版'],
      ['鉴别 (2)','供试品主峰保留时间与对照品主峰一致','高效液相色谱法','见 7.1'],
      ['含量测定','按干燥品计算，含 C8H16O2 不得少于 99.0%、不得过 101.0%','HPLC 外标法','见 7.1'],
      ['有关物质','单个未知杂质 ≤0.10%；总杂质 ≤0.50%；特定杂质符合规定','HPLC 面积归一化法','见 7.2'],
      ['水分','不得过 0.5%','卡尔·费休法','药典现行版'],
      ['炽灼残渣','不得过 0.1%','炽灼残渣检查法','药典现行版'],
      ['重金属','不得过百万分之十','比色法 / 原子吸收法','药典现行版'],
      ['残留溶剂','乙醇、甲醇、正己烷等残留量符合规定','顶空气相色谱法','药典现行版']
    ],
    methods:[
      {t:'7.1 含量测定 — 高效液相色谱法（外标法）',rows:[
        ['原理','对照品与供试品在相同色谱条件下分离，以峰面积按外标法计算含量。'],
        ['色谱条件','色谱柱 C18（250 mm×4.6 mm，5 μm）；流动相 甲醇-0.1% 磷酸水溶液（70:30，v/v）；流速 1.0 mL/min；检测波长 210 nm；柱温 30 ℃；进样量 20 μL。'],
        ['对照品溶液','精密称取丙戊酸对照品约 25 mg，置 25 mL 量瓶，加流动相溶解并稀释至刻度；精密量取 5 mL 置 25 mL 量瓶稀释至刻度，摇匀，滤过。'],
        ['供试品溶液','精密称取本品约 25 mg，置 25 mL 量瓶，加流动相溶解并稀释至刻度，摇匀，滤过，取续滤液。'],
        ['系统适用性','理论板数按丙戊酸峰计算不低于 2000；对照品连续进样 5 针，峰面积 RSD 不得过 2.0%；空白溶液无干扰峰。'],
        ['测定与计算','分别进样对照品与供试品溶液并记录色谱图。含量(%) =（A样 / A对）×（W对 / W样）× 对照品含量 × 100%，按干燥品计。'],
        ['结果判定','两次独立测定结果的相对偏差不得过 1.0%，平均值应符合含量测定限度。']]},
      {t:'7.2 有关物质 — 高效液相色谱法',rows:[
        ['方法','梯度洗脱，面积归一化法；必要时采用加校正因子的主成分自身对照法。'],
        ['色谱条件','同 7.1，采用梯度程序：0→20 min 甲醇比例 60%→90%，20→30 min 保持 90%。'],
        ['供试品溶液','取本品约 50 mg，置 50 mL 量瓶，加流动相溶解并稀释至刻度。'],
        ['报告限度','报告阈值 0.05%；鉴定阈值 0.10%；质控阈值 0.15%。'],
        ['计算','各杂质峰面积占总峰面积的百分比；单个未知杂质 ≤0.10%，总杂质 ≤0.50%。']]},
      {t:'7.3 水分 — 卡尔·费休法',rows:[
        ['原理','碘与二氧化硫在吡啶/甲醇介质中与水定量反应，以消耗的滴定液体积计算水分。'],
        ['操作','取本品约 0.5 g，精密称定，加入已标定的卡尔·费休试剂中滴定至终点，同时做空白校正。'],
        ['限度','水分不得过 0.5%。']]},
      {t:'7.4 残留溶剂 — 顶空气相色谱法',rows:[
        ['方法','顶空进样，毛细管色谱柱，FID 检测器；外标法定量。'],
        ['限度','乙醇 ≤5000 ppm、甲醇 ≤3000 ppm、正己烷 ≤290 ppm，均应符合药典规定。'],
        ['判定','各残留溶剂检出量均不得超过相应限度。']]}
    ]},
  { key:/体外诊断|IVD|试剂|诊断|检测/i, name:'体外诊断试剂',
    specs:[
      ['外观','试剂盒各组分完整、标签清晰，液体无浑浊、无沉淀','目测','产品技术要求'],
      ['pH 值','在规定范围内（如 7.2～7.6）','酸度计','产品技术要求'],
      ['精密度','批内 CV ≤10.0%，批间 CV ≤15.0%','重复检测 20 次','产品技术要求'],
      ['准确度','回收率 85.0%～115.0%','加标回收试验','产品技术要求'],
      ['线性','相关系数 r ≥0.9900（或按注册标准）','系列稀释测定','产品技术要求'],
      ['检出限','不低于注册标准规定值','空白限 / 检出限试验','产品技术要求'],
      ['特异性','交叉反应率符合规定','干扰试验','产品技术要求'],
      ['稳定性','有效期内各项指标符合规定','加速 / 实时稳定性考察','产品技术要求']
    ],
    methods:[
      {t:'7.1 精密度评价',rows:[
        ['原理','同一批次对同一浓度样本重复检测，评价随机误差。'],
        ['操作','取低、中、高三个浓度样本，各重复检测 20 次，记录测量值。'],
        ['计算','均值、标准差 SD、变异系数 CV = SD / 均值 × 100%。'],
        ['判定','批内 CV ≤10.0%，批间 CV ≤15.0% 为符合。']]},
      {t:'7.2 准确度评价（加标回收）',rows:[
        ['操作','在已知浓度样本中加入不同量标准品，测定回收浓度。'],
        ['计算','回收率 =（测得量 − 样本原有量）/ 加入量 × 100%。'],
        ['判定','回收率在 85.0%～115.0% 范围内。']]},
      {t:'7.3 线性评价',rows:[
        ['操作','配制至少 5 个浓度梯度样本，每浓度重复 2～3 次。'],
        ['计算','以测量均值为 Y、理论浓度为 X 进行线性回归，得 r 值与回归方程。'],
        ['判定','相关系数 r ≥0.9900。']]}
    ]},
  { key:/.*/, name:'通用质量活动',
    specs:[
      ['文件受控','使用现行有效版本，审批与发放记录完整','文件台账核对','文件控制程序'],
      ['记录完整性','ALCOA+ 各项符合要求，无事后补录','数据完整性核查','数据完整性规程'],
      ['培训有效性','相关岗位培训覆盖率与考核合格率 100%','培训档案核查','培训管理程序']
    ],
    methods:[
      {t:'7.1 通用核查方法',rows:[
        ['步骤','确认文件版本 → 核对记录与时间 → 抽查原始数据 → 复核计算 → 形成结论。'],
        ['记录事项','核查过程须留存记录，包含核查人、日期、发现与处置。'],
        ['判定','全部项目符合要求方可判定为合格；任一项不符合须启动偏差调查。']]}
    ]}
];
function pickKnowledge(s){
  const t=String(s||'');
  for(const k of SOP_KNOWLEDGE) if(k.key.test(t)) return k;
  return SOP_KNOWLEDGE[SOP_KNOWLEDGE.length-1];
}
/* ===== 纯前端解析上传的 .docx（ZIP + deflate-raw），提取段落与表格 ===== */
async function readDocxText(file){
  try{
    const buf=await file.arrayBuffer(), dv=new DataView(buf);
    let eocd=-1;
    for(let i=buf.byteLength-22;i>=Math.max(0,buf.byteLength-66000);i--){
      if(dv.getUint32(i,true)===0x06054b50){eocd=i;break;}
    }
    if(eocd<0) throw new Error('文件不是有效的 .docx 压缩包');
    const count=dv.getUint16(eocd+10,true); let off=dv.getUint32(eocd+16,true);
    const dec=new TextDecoder('utf-8'); let xml=null;
    for(let i=0;i<count;i++){
      if(dv.getUint32(off,true)!==0x02014b50) break;
      const method=dv.getUint16(off+10,true), compSize=dv.getUint32(off+20,true);
      const nameLen=dv.getUint16(off+28,true), extraLen=dv.getUint16(off+30,true), commentLen=dv.getUint16(off+32,true);
      const localOff=dv.getUint32(off+42,true);
      const name=dec.decode(new Uint8Array(buf,off+46,nameLen));
      if(name==='word/document.xml'){
        const ln=dv.getUint16(localOff+26,true), lx=dv.getUint16(localOff+28,true);
        const dataStart=localOff+30+ln+lx, comp=new Uint8Array(buf,dataStart,compSize);
        if(method===0) xml=dec.decode(comp);
        else if(method===8){
          if(typeof DecompressionStream==='undefined') throw new Error('当前浏览器不支持文档解压，请使用新版 Chrome / Edge');
          const ds=new DecompressionStream('deflate-raw');
          xml=await new Response(new Blob([comp]).stream().pipeThrough(ds)).text();
        } else throw new Error('不支持的压缩方式：'+method);
        break;
      }
      off+=46+nameLen+extraLen+commentLen;
    }
    if(!xml) throw new Error('未找到 word/document.xml');
    const doc=new DOMParser().parseFromString(xml,'application/xml');
    const ns='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
    const body=doc.getElementsByTagNameNS(ns,'body')[0]; if(!body) throw new Error('模板正文为空');
    const nodeText=n=>{let s='';const ts=n.getElementsByTagNameNS(ns,'t');for(let i=0;i<ts.length;i++)s+=(ts[i].textContent||'');return s.trim();};
    const blocks=[]; const kids=body.childNodes;
    for(let i=0;i<kids.length;i++){
      const n=kids[i]; if(n.nodeType!==1) continue;
      if(n.localName==='p'){ const t=nodeText(n); if(t) blocks.push({type:'p',text:t}); }
      else if(n.localName==='tbl'){
        const rows=[], trs=n.getElementsByTagNameNS(ns,'tr');
        for(let r=0;r<trs.length;r++){
          const cells=[], tcs=trs[r].getElementsByTagNameNS(ns,'tc');
          for(let c=0;c<tcs.length;c++) cells.push(nodeText(tcs[c]));
          rows.push(cells);
        }
        if(rows.length) blocks.push({type:'table',rows});
      }
    }
    if(!blocks.length) throw new Error('模板中未解析到文字内容');
    return {blocks,text:blocks.map(b=>b.type==='p'?b.text:b.rows.map(r=>r.join(' | ')).join('\n')).join('\n')};
  }catch(e){ return {error:e&&e.message||String(e)}; }
}
function isSopHeading(s){
  s=String(s||'').trim(); if(!s||s.length>40) return false;
  return /^\d+([\.．]\d+)*\s*[\.．、]?\s*\S/.test(s) || /^第[一二三四五六七八九十]+[章节]/.test(s)
    || /^(目的|范围|职责|程序|检验方法|质量标准|性能指标|记录|附件|术语|定义|引用文件|编制依据|注意事项|判定规则)/.test(s);
}
function templateOutline(parsed){
  const heads=[];
  (parsed&&parsed.blocks||[]).forEach((b,i)=>{
    if(b.type==='p'&&isSopHeading(b.text)){
      let text='';
      for(let j=i+1;j<parsed.blocks.length;j++){
        const nb=parsed.blocks[j];
        if(nb.type==='p'&&isSopHeading(nb.text)) break;
        text+=(text?'\n':'')+(nb.type==='p'?nb.text:nb.rows.map(r=>r.join(' | ')).join('\n'));
        if(text.length>1500) break;
      }
      heads.push({name:b.text.replace(/^\d+([\.．]\d+)*\s*[\.．、]?\s*/,''),text,used:false});
    }
  });
  return heads;
}
/* 从上传文件的解析正文里抽取性能指标与检验方法（无大模型时的本地"读懂文件"引擎） */
function extractSpecsFromSources(d){
  const sources=[];
  if(d.template&&d.template.parsed&&d.template.text) sources.push({name:d.template.name,blocks:d.template.parsed.blocks||[]});
  (d.basisFiles||[]).forEach(f=>{ if(f&&f.parsed&&f.text) sources.push({name:f.name,blocks:f.parsed.blocks||[]}); });
  /* 编制依据文字描述：按行拆成伪段落一并抽取 */
  if(d.basis && /[≤≥＜＞％%]|不得少于|不得过|\d+\s*[~～-]\s*\d+/.test(d.basis)){
    const lines=String(d.basis).split(/[\n；;，,]/).map(s=>s.trim()).filter(Boolean).map(text=>({type:'p',text}));
    sources.push({name:'编制依据（文字描述）',blocks:lines});
  }
  const rows=[], methods=[], seen={};
  const clean=s=>String(s==null?'':s).replace(/\s+/g,' ').replace(/\s*\|\s*$/,'').trim();
  const addRow=(item,limit,method,src)=>{
    item=clean(item); if(!item||item.length>26||seen[item]) return; seen[item]=1;
    rows.push([item, clean(limit).slice(0,140)||'见原文', clean(method).slice(0,90)||'见源方法', src]);
  };
  const hasLimit=s=>/[≤≥＜＞<>％%ppm|mg|μg|℃|分钟|min|不得|不少于|不得过|范围|\d+\s*[~～-]\s*\d+/.test(s)&&/\d/.test(s);
  const methodHit=s=>/高效液相|气相|液相色谱|HPLC|GC|色谱柱|流动相|检测波长|系统适用性|对照品|供试品|滴定|红外|原子吸收|溶出|卡氏|费休|检查法|测定法/.test(s);
  sources.forEach(src=>(src.blocks||[]).forEach(b=>{
    if(b.type==='table'){
      b.rows.forEach(r=>{
        if(r.length<2) return;
        const item=clean(r[0]);
        if(!item||/项目|指标|序号|检验项目|名称/.test(item)) return;
        const limit=r.slice(1).find(c=>hasLimit(c))||r[1]||'';
        const method=r.find(c=>methodHit(c))||'';
        addRow(item,limit,method,src.name);
      });
    } else {
      const t=clean(b.text);
      const kv=t.match(/^([^：:，,；;]{2,24})[：:]\s*(.{2,100})$/);
      if(kv&&hasLimit(kv[2])) addRow(kv[1],kv[2],'',src.name);
      else if(hasLimit(t)&&t.length<=120){
        const m=t.match(/^([^≤≥＜＞\d]{2,24})\s*(.*)$/);
        if(m) addRow(m[1],m[2],'',src.name);
      }
      if(methodHit(t)&&t.length>=15&&methods.length<12) methods.push({name:src.name,text:t});
    }
  }));
  return {rows:rows.slice(0,24),methods:methods.slice(0,12),sourceCount:sources.length};
}
/* ===== 上传体系文件：把浏览器端解析出的 docx 原文还原为可查看 HTML，保留原文，不经过 AI 生成器 ===== */
function buildUploadedDocContent(name, parsed){
  const blocks=(parsed&&parsed.blocks)||[];
  const txt=(parsed&&parsed.text)||'';
  let h=`<div class="sop-meta">
    <div><span>文件名称</span><b>${esc(name)}</b></div>
    <div><span>正文来源</span><b>上传文件原文（浏览器本地解析）</b></div>
    <div><span>内容块数</span><b>${blocks.length}</b></div>
    <div><span>提取字数</span><b>${txt.length}</b></div>
  </div>
  <div class="note blue" style="margin-bottom:12px">以下为从上传的 Word 文件中提取的<b>原文内容</b>，未经 AI 改写。平台保留原文用于在线查看、下载与修订比对。</div>`;
  blocks.forEach(b=>{
    if(b.type==='table'){
      const rows=b.rows||[]; if(!rows.length) return;
      const width=Math.max.apply(null,rows.map(r=>r.length));
      const head=rows[0].length===width?rows[0]:null;
      const bodyRows=head?rows.slice(1):rows;
      h+='<table class="sop-tbl">';
      if(head) h+=`<thead><tr>${head.map(c=>`<th>${esc(c)}</th>`).join('')}</tr></thead>`;
      h+=`<tbody>${bodyRows.map(r=>`<tr>${Array.from({length:width},(_,i)=>`<td>${esc(r[i]||'')}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    } else {
      const t=String(b.text||'').trim(); if(!t) return;
      h+=isSopHeading(t)?`<h3 class="sop-h">${esc(t)}</h3>`:`<p class="sop-p">${esc(t)}</p>`;
    }
  });
  return h;
}
/* PDF / 旧版 .doc：仅登记元数据，正文提示在本地打开 */
function uploadedMetaOnlyContent(u){
  const kind=/\.pdf$/i.test(u.name)?'PDF':'旧版 .doc';
  return `<div class="sop-meta">
    <div><span>文件名称</span><b>${esc(u.name)}</b></div>
    <div><span>文件类型</span><b>${esc(u.type||kind)}</b></div>
    <div><span>文件大小</span><b>${(Number(u.size||0)/1024).toFixed(1)} KB</b></div>
    <div><span>正文来源</span><b>仅登记元数据</b></div>
  </div>
  <div class="note blue" style="margin:14px 0">本文件为 <b>${kind}</b> 格式，当前浏览器端不解析正文，仅登记文件名与元数据用于台账管理、版本控制与修订追踪。<b>请在本地打开原文件查看正文</b>；如需在线查看或修订比对，请另存为 .docx 后重新上传。</div>`;
}
/* 正文基底：上传文件用其原文基底，AI 起草文件才调用生成器（避免修订/下载时冲掉上传原文） */
function docBaseContent(d){
  if(!d) return '';
  if(d.source==='uploaded'&&d.originalContent) return d.originalContent;
  return buildSopContent(d);
}
/* 生成完整 SOP 正文（HTML 片段），内容随用户填写的名称/部门/依据/模板动态变化 */
function buildSopContent(d){
  d=d||{};
  const title=d.title||'标准操作规程';
  const dept=d.dept||'质量保证部';
  const type=d.type||'管理规程';
  const version=d.version||'V1.0';
  const dom=sopDomain(title+' '+(d.basis||''));
  const subject=dom.subject, reg=dom.reg, short=sopShortTitle(d);
  const basis=(d.basis||'').trim()||'现行 GMP、ISO 13485 及公司质量管理体系要求';
  const basisFiles=(d.basisFiles||[]).map(f=>f.name);
  const eff=d.updated||today();
  const owner=d.owner||'张工';
  const kn=pickKnowledge(title+' '+basis+' '+basisFiles.join(' '));
  const tpl=d.template||null;
  const heads=tpl&&tpl.parsed?templateOutline(tpl.parsed):[];
  const extracted=extractSpecsFromSources(d);
  const fileSpecs=extracted.rows.length?extracted.rows:null;   /* 从你上传的文件里抽到的真实指标 */
  const specSource=fileSpecs?`已从第 ${extracted.sourceCount} 个上传文件中自动抽取 ${fileSpecs.length} 项性能指标`:`依据${esc(kn.name)}标准知识库生成（未从上传文件抽取到指标）`;
  const sec=(no,t)=>`<h3 class="sop-h">${no}. ${esc(t)}</h3>`;
  const p=t=>`<p class="sop-p">${esc(t)}</p>`;
  const li=arr=>`<ol class="sop-ol">${arr.map(x=>`<li>${esc(x)}</li>`).join('')}</ol>`;
  const tbl=(ths,rows)=>`<table class="sop-tbl"><thead><tr>${ths.map(x=>`<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(c=>`<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  /* 模板条款：按关键词找到对应章节，标记已用并输出模板原文 */
  const tp=(keys)=>{ const h=heads.find(x=>!x.used&&keys.some(k=>x.name.indexOf(k)>=0)); if(h){h.used=true;return `<div class="sop-tpl-quote"><div class="sop-tpl-tag">模板原条款 · ${esc(h.name)}</div><pre class="sop-pre">${esc(h.text)}</pre></div>`;} return ''; };
  let h='';
  h+=`<div class="sop-meta">
    <div><span>文件编号</span><b>${esc(d.id||'—')}</b></div>
    <div><span>文件名称</span><b>${esc(title)}</b></div>
    <div><span>文件类型</span><b>${esc(type)}</b></div>
    <div><span>版本号</span><b>${esc(version)}</b></div>
    <div><span>归口部门</span><b>${esc(dept)}</b></div>
    <div><span>生效日期</span><b>${esc(eff)}</b></div>
    <div><span>适用领域 / 品种</span><b>${esc(kn.name)}</b></div>
    <div><span>起草方式</span><b>AI 辅助起草${tpl&&tpl.parsed?'（已套用模板）':''}</b></div>
    <div><span>模板来源</span><b>${esc(tpl?tpl.name:'平台标准结构')}</b></div>
    <div><span>文件状态</span><b>${esc(d.status||'草稿')}</b></div>
  </div>`;
  h+=sec(1,'目的')+p(`本规程旨在规范${short}的全过程管理，明确各环节的操作要求、质量标准与责任分工，确保${subject}持续符合${reg}、${esc(kn.name)}相关质量标准及公司内部质量体系要求，防范质量风险，保证数据真实、完整、可追溯。`)+tp(['目的','总则']);
  h+=sec(2,'适用范围')+p(`本规程适用于${dept}及与${short}相关的所有部门、岗位与活动，覆盖从物料接收、取样、检验、判定到记录与归档的全生命周期。涉及外部供应商或委托检验的，亦应参照本规程执行。`)+tp(['范围','适用']);
  h+=sec(3,'职责')+li([
    `${dept}负责人：对本规程的制定、修订与执行负总责，批准质量标准、检验结果与重大处置决定。`,
    '质量保证部（QA）：负责规程审核、受控发放与培训组织，监督执行，对偏差、OOS/OOT 与变更进行质量批准。',
    '质量控制部（QC）/ 检验人员：按本规程实施取样与检验，真实、完整、同步填写原始记录，对检验数据负责。',
    '复核人员：对原始记录、计算过程与结果判定进行独立复核并签署。',
    '设备管理员 / 计量人员：确保仪器设备的校准、验证与维护保养处于有效状态。',
    '文件管理员：负责版本管理、受控副本发放、作废文件回收与归档保存。'
  ])+tp(['职责','责任']);
  h+=sec(4,'术语与定义')+li([
    `${short}：本规程所规范的具体活动及其相关物料、设备、记录与数据的总称。`,
    'OOS（Out of Specification）：检验结果超出规定质量标准的异常结果。',
    'OOT（Out of Trend）：结果虽在标准内但偏离历史趋势的异常信号。',
    '系统适用性试验：样品测定前，用对照品溶液验证色谱/仪器系统满足分离度、理论板数与重复性要求的试验。',
    '偏差（Deviation）：实际结果与批准的标准、规程或预期要求之间的偏离。',
    '数据完整性：数据在整个生命周期内准确、完整、一致、可归属且可追溯的特性（ALCOA+）。'
  ])+tp(['术语','定义','缩写']);
  h+=sec(5,'编制依据与引用文件')+li([
    reg, basis, ...basisFiles.map(f=>'依据文件：'+f),
    '《中华人民共和国药典》现行版及公司内控质量标准',
    '《数据完整性与审计追踪管理规程》《偏差管理标准操作规程》'
  ])+tp(['依据','引用','参考文件']);
  h+=sec(6,'性能指标与质量标准')+p(`以下为${esc(kn.name)}的关键质量属性（CQA）与放行标准，检验结果须逐项符合；内控标准严于法定标准时以内控标准判定。指标来源：${specSource}。`)
    +tbl(['检验项目','质量标准 / 限度','检验方法','依据'],fileSpecs||kn.specs)
    +(fileSpecs?'':`<div class="tiny muted" style="margin-top:6px">未从上传文件识别到结构化指标，以上为品种标准参考值，请按你的内控标准核对替换。</div>`)+tp(['性能','质量','指标','标准','限度']);
  h+=sec(7,'检验方法')+p(`检验方法须经确认或验证后方可用于常规检验；方法的关键参数、系统适用性、计算与判定规则如下。`);
  kn.methods.forEach(m=>{ h+=`<h4 class="sop-sub">${esc(m.t)}</h4>`+tbl(['项目','内容与要求'],m.rows); });
  if(extracted.methods.length){
    h+=`<h4 class="sop-sub">7.x 来自你上传文件的方法原文（自动提取）</h4>`;
    extracted.methods.forEach(m=>{ h+=`<div class="sop-tpl-quote"><div class="sop-tpl-tag">${esc(m.name)} · 方法段落</div><pre class="sop-pre">${esc(m.text)}</pre></div>`; });
  }
  h+=tp(['检验方法','方法','测定法']);
  h+=sec(8,'操作程序')+p(`下列步骤为${short}的标准作业流程，须严格按顺序执行，每步均须同步填写原始记录。`);
  const steps=[
    ['8.1 取样与样品接收','按取样规程从待检批次随机取样，核对品名、批号、数量与状态标识；样品接收后立即登记编号，标识待验状态，记录取样人、日期与取样量。'],
    ['8.2 仪器与设备确认','确认所用色谱仪、天平、酸度计等在校准/检定有效期内，运行状态正常；检查流动相、色谱柱、标准物质与试剂在有效期内。'],
    ['8.3 对照品与试剂准备','按方法要求配制对照品溶液、供试品溶液及流动相，记录称样量、定容体积、配制时间与配制人；试剂级别与有效期须符合规定。'],
    ['8.4 系统适用性试验','进样前先运行空白与对照品溶液，考察理论板数、分离度、拖尾因子与重复性 RSD；系统适用性不符合时不得开始样品测定，须排查原因并记录。'],
    ['8.5 样品测定','按色谱/检测条件依次测定对照品与供试品，每批样品至少双样平行；记录保留时间、峰面积等原始数据，不得删改原始图谱。'],
    ['8.6 结果计算','按规定公式计算含量、杂质等结果，保留有效数字与单位；计算过程须经第二人独立复核，复核人签署姓名与日期。'],
    ['8.7 结果判定','将检验结果与第 6 章质量标准逐项比对，出具"符合规定 / 不符合规定"的明确判定；超标准结果按 OOS 程序调查，不得直接复测放行。'],
    ['8.8 异常与偏差处理','出现 OOS/OOT、仪器异常或数据疑问时，立即停止判定、保护现场与数据，通知 QA 按偏差/OOS 程序调查，评估对已放行批次的影响。'],
    ['8.9 记录填写与复核','所有原始记录须在活动发生时同步填写，字迹清晰、更正留痕（划单线、签名、注明日期与原因）；记录经复核后方可流转。'],
    ['8.10 报告签发与归档','检验报告由授权人审核签发；原始图谱、记录、报告与复核记录一并归档，按保存期限受控存放，确保可追溯。'],
    ['8.11 留样与样品处置','按规定留存样品至有效期后一定期限；剩余样品与废液按危险品/废弃物管理规程处置并记录。']
  ];
  steps.forEach(s=>{ h+=`<h4 class="sop-sub">${esc(s[0])}</h4>`+p(s[1]); });
  h+=tp(['程序','操作','流程','步骤']);
  h+=sec(9,'记录与数据完整性')+li([
    '原始记录须包含样品信息、批号、仪器编号、试剂批号、原始数据、计算过程、判定与签名日期。',
    '电子数据须开启审计追踪，禁止共享账号与删除原始数据；备份与恢复按规程定期执行。',
    '数据更正须保留原始内容清晰可读，注明更正人、日期与原因，禁止涂改、覆盖与事后补录。',
    '记录的保存期限、存放与销毁须符合法规与公司档案管理规定。'
  ]);
  h+=sec(10,'偏差、OOS/OOT 与变更控制')+p(`凡出现超标准结果、趋势异常、方法偏离或文件/工艺变更，均须按相应程序启动调查与变更控制：明确影响范围、根因与纠正预防措施（CAPA），经 QA 批准后实施，并对 CAPA 有效性进行验证，保留完整证据链。`);
  h+=sec(11,'培训与能力确认')+p(`本规程经批准发布后，由归口部门组织相关岗位培训并考核，考核合格者方可独立执行；检验人员须具备相应资质与经验。规程修订后应重新培训并更新培训档案。`);
  h+=sec(12,'相关文件')+li([
    '《偏差管理标准操作规程》《OOS/OOT 结果调查规程》',
    '《CAPA 管理与有效性验证规程》',
    '《数据完整性与审计追踪管理规程》',
    '《文件控制与版本管理规程》《设备校准与维护管理规程》'
  ]);
  h+=sec(13,'附件')+li([
    `附件 1：${short}原始记录表`,
    '附件 2：检验报告与复核记录表',
    '附件 3：系统适用性试验记录表',
    '附件 4：偏差 / OOS 调查报告表'
  ]);
  const rest=heads.filter(x=>!x.used);
  if(rest.length){
    h+=sec(14,'模板特有条款（来自上传模板）')+p(`以下条款来自上传模板，平台已保留并在起草时对照采用：`);
    rest.forEach(x=>{ h+=`<h4 class="sop-sub">${esc(x.name)}</h4>`+`<pre class="sop-pre">${esc(x.text)}</pre>`; });
  }
  const vhRows=(d.versionHistory&&d.versionHistory.length)
    ? d.versionHistory
    : [[version,eff,`首次起草（AI 辅助生成；适用领域：${kn.name}；依据：${basis}${tpl?'；套用模板：'+tpl.name:''}）`,owner]];
  h+=sec(rest.length?15:14,'版本历史')+tbl(['版本','日期','变更说明','编制/修订人'],vhRows);
  return h;
}
/* 生成可独立打开/打印/另存为 Word 的完整 HTML 文档 */
function sopFullHtml(d){
  if(!d.content) d.content=docBaseContent(d);
  const title=d.title||'标准操作规程';
  const version=d.version||'V1.0';
  const dept=d.dept||'质量保证部';
  const isUp=d.source==='uploaded';
  return `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><title>${esc(title)} ${esc(version)}</title>
  <style>
    @page{size:A4;margin:2cm}
    body{font-family:"Microsoft YaHei","SimSun",Arial,sans-serif;color:#1f2937;line-height:1.75;margin:0 auto;padding:24px;max-width:820px;font-size:13px}
    h1.doc-title{text-align:center;font-size:20px;color:#0f766e;margin:0 0 6px}
    .doc-subtitle{text-align:center;color:#6b7280;font-size:12px;margin-bottom:18px;border-bottom:2px solid #0d9488;padding-bottom:12px}
    .sop-meta{display:grid;grid-template-columns:repeat(3,1fr);gap:8px 14px;background:#f0fdfa;border:1px solid #cdeae4;border-radius:8px;padding:12px 14px;margin-bottom:18px}
    .sop-meta>div{display:flex;flex-direction:column}
    .sop-meta span{color:#6b7280;font-size:11px}
    .sop-meta b{color:#134e4a;font-size:12.5px;word-break:break-all}
    .sop-h{font-size:14.5px;color:#0f766e;margin:20px 0 6px;border-left:3px solid #0d9488;padding-left:8px}
    .sop-sub{font-size:13px;color:#374151;margin:12px 0 4px}
    .sop-p{margin:4px 0 8px;text-align:justify}
    .sop-ol{margin:6px 0 10px;padding-left:22px}
    .sop-ol li{margin:3px 0}
    .sop-tbl{width:100%;border-collapse:collapse;margin-top:8px;font-size:12px}
    .sop-tbl th,.sop-tbl td{border:1px solid #cbd5e1;padding:6px 8px;text-align:left}
    .sop-tbl th{background:#f1f5f9}
    .sop-tpl-quote{margin:10px 0;border:1px solid #fcd9a8;background:#fffaf0;border-radius:6px;overflow:hidden}
    .sop-tpl-tag{font-size:11px;font-weight:700;color:#a15c00;background:#fef3dc;padding:5px 12px;border-bottom:1px solid #fcd9a8}
    .sop-pre{margin:0;padding:10px 12px;font-size:11.5px;line-height:1.7;color:#5b4a2e;white-space:pre-wrap;word-break:break-word;font-family:inherit}
    .rev-applied-bar{background:#e8f7ef;border-left:3px solid #0d9488;padding:8px 12px;margin:4px 0 14px;font-size:12px;color:#1e7d53}
    .rev-applied{margin:8px 0 12px;border:1px solid #b7e4cd;background:#f3fbf7;border-radius:6px;padding:10px 12px}
    .rev-applied-tag{font-size:11px;font-weight:700;color:#1e7d53;margin-bottom:6px}
    .rev-applied-row{display:flex;gap:8px;align-items:flex-start;margin:4px 0;font-size:12px;line-height:1.8}
    .rev-applied-k{flex:0 0 46px;color:#6b7280;font-size:11px}
    .rev-del{text-decoration:line-through;color:#c0392b;background:#fdeceb;padding:1px 4px}
    .rev-ins{color:#1e7d53;background:#e8f7ef;text-decoration:underline;padding:1px 4px;font-weight:600}
    .rev-applied-src{margin-top:6px;font-size:11px;color:#8a94a6;border-top:1px dashed #cdeae4;padding-top:5px}
    .doc-foot{margin-top:26px;border-top:1px solid #e5e7eb;padding-top:10px;color:#9ca3af;font-size:11px;text-align:center}
    @media print{.doc-foot{display:none}}
  </style></head><body>
  <h1 class="doc-title">${esc(title)}</h1>
  <div class="doc-subtitle">${esc(dept)} · ${esc(version)} · 文件编号 ${esc(d.id||'—')} · ${isUp?'上传文件（原文保留）':'AI 辅助起草草稿'}</div>
  ${d.content}
  <div class="doc-foot">${isUp?'本文件由用户上传至质启 QMS 平台，正文为原文提取，平台仅做台账与版本管理。':'本文件由质启 QMS 平台 AI 起草生成，正式发布前须经审核、批准与受控发放。'}</div>
  </body></html>`;
}
/* 下载 SOP 为 Word（HTML 兼容 .doc，Word/WPS 可直接打开） */
function downloadSopDoc(id){
  const d=state.docs.find(x=>x.id===id); if(!d) return;
  if(!d.content){ d.content=docBaseContent(d); saveState(); }
  const acc=state.docRevisions.filter(r=>r.docId===d.id&&r.status==='已接受');
  if(acc.length && d.content.indexOf('REVAPPLY:start')<0){ applyRevisionToDoc(d); saveState(); }
  try{
    const blob=new Blob(['\ufeff',sopFullHtml(d)],{type:'application/msword;charset=utf-8'});
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a'); a.href=url;
    const name=(d.id+'_'+d.title+'_'+d.version+'.doc').replace(/[\\/:*?"<>|]/g,'_');
    a.download=name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1500);
    toast('已下载：'+name,'success');
  }catch(err){ toast('下载失败：'+err.message,'warn'); }
}
/* 打印 / 另存为 PDF */
function printSopDoc(id){
  const d=state.docs.find(x=>x.id===id); if(!d) return;
  if(!d.content){ d.content=docBaseContent(d); saveState(); }
  const acc=state.docRevisions.filter(r=>r.docId===d.id&&r.status==='已接受');
  if(acc.length && d.content.indexOf('REVAPPLY:start')<0){ applyRevisionToDoc(d); saveState(); }
  const w=window.open('','_blank');
  if(!w){ toast('打印窗口被浏览器拦截，请允许弹窗，或改用「下载 Word」','warn'); return; }
  w.document.write(sopFullHtml(d)); w.document.close(); w.focus();
  setTimeout(()=>{ try{ w.print(); }catch(e){} },500);
}

/* ================= 文件修订：把已接受的修订真正写回文件正文 ================= */
/* 版本号升位：V2.0 -> V2.1，V1 -> V2 */
function bumpVersion(v){
  const s=String(v||'V1.0');
  if(/\d+$/.test(s)) return s.replace(/(\d+)$/,(m)=>String(Number(m)+1));
  return s+'.1';
}
/* 单条修订在正文中的呈现块（保留修订前/后痕迹） */
function revApplyBlock(r){
  return `<div class="rev-applied">
    <div class="rev-applied-tag">✔ 已应用修订 ${esc(r.id)} · ${esc(r.handledAt||r.date)} · ${esc(r.handler||'质量管理员')}${r.appliedVersion?' · 生效版本 '+esc(r.appliedVersion):''}</div>
    <div class="rev-applied-row"><span class="rev-applied-k">修订前</span><span class="rev-del">${esc(r.before||'（原条款）')}</span></div>
    <div class="rev-applied-row"><span class="rev-applied-k">修订后</span><span class="rev-ins">${esc(r.after)}</span></div>
    <div class="rev-applied-src">修订依据：${esc(r.source)} ${esc(r.sourceTitle||'')} · ${esc(r.conclusion||r.reason||'')}</div>
  </div>`;
}
/* 把修订块插到对应章节标题之后；找不到章节则插到版本历史之前/正文末尾 */
function insertRevBlock(html,clause,block){
  const m=/^\s*(\d+)/.exec(String(clause||''));
  if(m){
    const re=new RegExp('<h3 class="sop-h">\\s*'+m[1]+'\\.');
    const hit=re.exec(html);
    if(hit){
      const end=html.indexOf('</h3>',hit.index);
      if(end>0) return html.slice(0,end+5)+block+html.slice(end+5);
    }
  }
  const vh=html.lastIndexOf('<h3 class="sop-h">');
  if(vh>0) return html.slice(0,vh)+block+html.slice(vh);
  return html+block;
}
/* 依据「已接受」修订重建该文件正文：升一次版本 + 写入修订后内容 + 追加版本历史 */
function applyRevisionToDoc(d){
  if(!d) return {applied:0,version:d?d.version:''};
  const acc=state.docRevisions.filter(r=>r.docId===d.id&&r.status==='已接受');
  if(!acc.length) return {applied:0,version:d.version};
  const fresh=acc.filter(r=>!r.applied);

  if(fresh.length){
    const oldVer=d.version;
    const beforeUpdated=d.updated||today();
    if(!Array.isArray(d.versionHistory)||!d.versionHistory.length){
      d.versionHistory=[[oldVer,beforeUpdated,`首次起草（AI 辅助生成；依据：${(d.basis||'公司质量管理体系要求')}）`,d.owner||'张工']];
    }
    d.version=bumpVersion(oldVer);
    d.status='修订中';
    d.updated=today();
    d.versionHistory.unshift([d.version,today(),
      `接受修订 ${fresh.map(r=>r.id).join('、')}（${fresh.map(r=>r.clause).join('；')}），修订痕迹保留`,
      '质量管理员']);
    fresh.forEach(r=>{ r.applied=true; r.appliedVersion=d.version; });
  }

  /* 重建正文基底：上传文件用其原文基底，AI 起草文件用生成器；再插入所有已接受修订块 */
  let html=docBaseContent(d);
  acc.forEach(r=>{
    if(!r.appliedVersion) r.appliedVersion=d.version;
    html=insertRevBlock(html,r.clause,revApplyBlock(r));
  });
  html=`<!--REVAPPLY:start-->${acc.length?`<div class="rev-applied-bar">本文件含 ${acc.length} 条已接受修订，修订后内容已写入对应条款，痕迹如下保留。</div>`:''}<!--REVAPPLY:end-->`+html;
  d.content=html;
  return {applied:fresh.length,version:d.version};
}

/* 列表项点击详情：查看完整内容并可落实 */
function openDetail(kind, id){
  if(kind==='doc') return ACTIONS['view-doc']({dataset:{id}});
  if(kind==='nc') return ACTIONS['nc-advice']({dataset:{id}});
  if(kind==='change') return ACTIONS['change-impact']({dataset:{id}});
  if(kind==='aud') return ACTIONS['audit-checklist']({dataset:{id}});
  const close=`<button class="btn ghost" data-act="close-modal">关闭</button>`;
  let title='', body='', footer=close;
  if(kind==='reg'){
    const r=state.regulations.find(x=>x.id===id); if(!r) return;
    title=r.id+' · 法规详情';
    body=`<div class="row"><b>${esc(r.title)}</b>${levelBadge(r.level)}${statusBadge(r.status)}</div><div class="divider"></div>`
      +kvRow('来源',r.source)+kvRow('发布日期',r.date)+kvRow('负责人',r.owner)+kvRow('评估截止',r.due)
      +(r.url?`<div class="row small" style="margin:2px 0"><span class="muted">官方原文</span><a href="${esc(r.url)}" data-act="reg-link" data-url="${esc(r.url)}" class="reg-link">${esc(r.url)}</a></div>`:'')
      +`<div class="section-title">影响评估</div><p class="small muted">${esc(r.impact)}</p>`;
    footer=close+`<button class="btn soft" data-act="assess-reg" data-id="${id}">影响评估</button><button class="btn" data-act="transform-reg" data-id="${id}">转化任务</button>`;
  } else if(kind==='insp'){
    const r=state.inspections.find(x=>x.id===id); if(!r) return;
    const mean=avg(r.values);
    title=r.id+' · 检验记录详情';
    body=`<div class="row"><b>${esc(r.sample)} · ${esc(r.item)}</b>${statusBadge(r.result)}<span class="badge gray">n=${r.values.length}</span></div><div class="divider"></div>`
      +kvRow('标准范围',`${r.lower} ~ ${r.upper}${r.unit||''}`)+kvRow('检验人',r.analyst)+kvRow('日期',r.date)+kvRow('均值',String(round(mean,2)))
      +`<div class="section-title">实测值明细</div><table><thead><tr><th>#</th><th>实测值</th><th>判定</th></tr></thead><tbody>${
        r.values.map((v,i)=>`<tr><td>${i+1}</td><td class="mono">${v}</td><td>${(v<r.lower||v>r.upper)?'<span class="badge red">超标准</span>':Math.abs(v-mean)/mean>0.02?'<span class="badge amber">超趋势</span>':'<span class="badge green">正常</span>'}</td></tr>`).join('')}</tbody></table>`;
    if(r.result==='OOS'||r.result==='OOT') footer=close+`<button class="btn soft" data-act="go-oos" data-id="${id}">调查路径</button><button class="btn" data-act="oos-to-dev" data-id="${id}">创建偏差单</button>`;
  } else if(kind==='stb'){
    const s=state.stability.find(x=>x.id===id); if(!s) return;
    const slope=(s.values[s.values.length-1]-s.values[0])/18;
    title=s.id+' · 稳定性详情';
    body=`<div class="row"><b>${esc(s.product)}</b>${statusBadge(s.status)}<span class="badge gray">${esc(s.batch)}</span></div><div class="divider"></div>`
      +kvRow('规格',s.spec)+kvRow('下降斜率',round(slope,3)+'% / 月')+kvRow('考察点',s.points.join(' / '))
      +`<div class="section-title">实测数据</div><p class="small mono">${s.values.map(v=>v+'%').join(' → ')}</p>`
      +(s.status==='关注'?'<div class="note" style="margin-top:12px">下降趋势明显，建议增加 24 月考察点并评估包装阻隔性能。</div>':'');
    footer=close+`<button class="btn" data-act="run-agent" data-agent-id="stability">运行稳定性 Agent</button>`;
  } else if(kind==='dev'){
    const d=state.deviations.find(x=>x.id===id); if(!d) return;
    const related=state.capas.filter(c=>c.devId===d.id);
    title=d.id+' · 偏差详情';
    body=`<div class="row"><b>${esc(d.title)}</b>${levelBadge(d.level)}${statusBadge(d.status)}</div><div class="divider"></div>`
      +kvRow('来源',d.source)+kvRow('责任人',d.owner)+kvRow('发生日期',d.date)
      +`<div class="section-title">偏差描述</div><p class="small muted">${esc(d.description)}</p>`
      +(related.length?`<div class="section-title">关联 CAPA</div>${related.map(c=>`<div class="check-item" style="margin-bottom:6px"><span class="mono tiny">${esc(c.id)}</span><span>${esc(c.action)}</span>${statusBadge(c.status)}</div>`).join('')}`:'')
      +`<div class="note blue" style="margin-top:12px">落实路径：完成调查 → 生成 CAPA → 有效性验证后关闭偏差。</div>`;
    footer=close+`<button class="btn soft" data-act="dev-investigate" data-id="${id}">调查路径</button>`
      +(d.status!=='已关闭'?`<button class="btn ghost" data-act="dev-to-capa" data-id="${id}">生成 CAPA</button><button class="btn" data-act="dev-close" data-id="${id}">关闭偏差</button>`:'');
  } else if(kind==='capa'){
    const c=state.capas.find(x=>x.id===id); if(!c) return;
    title=c.id+' · CAPA 详情';
    body=`<div class="row"><b>CAPA</b>${statusBadge(c.status)}<span class="badge blue">关联 ${esc(c.devId)}</span></div><div class="divider"></div>`
      +kvRow('责任人',c.owner)+kvRow('完成期限',c.due)
      +`<div class="section-title">措施内容</div><p class="small muted">${esc(c.action)}</p>`
      +`<div class="section-title">有效性验证</div><p class="small muted">${esc(c.effectiveness||'待验证：完成后 1-3 个月内以趋势对比、抽样检查与审计确认方式验证。')}</p>`;
    footer=close+(c.status!=='已关闭'?`<button class="btn" data-act="verify-capa" data-id="${id}">执行有效性验证</button>`:'');
  } else if(kind==='sup'){
    const s=state.suppliers.find(x=>x.id===id); if(!s) return;
    const score=Math.round(s.quality*.4+s.delivery*.3+s.response*.3);
    title=s.name+' · 供应商详情';
    body=`<div class="row"><b>${esc(s.name)}</b>${levelBadge(s.risk)}<span class="badge teal">综合 ${score} 分</span></div><div class="divider"></div>`
      +kvRow('类别',s.category)+kvRow('质量得分（40%）',String(s.quality))+kvRow('交付得分（30%）',String(s.delivery))+kvRow('响应得分（30%）',String(s.response))+kvRow('上次审计',s.auditDate)
      +(s.risk!=='低'?'<div class="note" style="margin-top:12px">风险供应商：建议限定采购批次并尽快安排现场审计。</div>':'');
    footer=close+`<button class="btn" data-act="audit-plan" data-id="${id}">生成审计计划</button>`;
  } else if(kind==='cmp'){
    const c=state.complaints.find(x=>x.id===id); if(!c) return;
    title=c.id+' · 投诉详情';
    body=`<div class="row"><b>${esc(c.product)}</b>${levelBadge(c.level)}${statusBadge(c.status)}</div><div class="divider"></div>`
      +kvRow('客户 / 区域',c.customer)+kvRow('分类',c.category)+kvRow('日期',c.date)+kvRow('负责人',c.owner)
      +`<div class="section-title">投诉描述</div><p class="small muted">${esc(c.note)}</p>`;
    footer=close+(c.status==='待派单'?`<button class="btn soft" data-act="dispatch-complaint" data-id="${id}">派发工单</button>`:'')
      +(c.level!=='高'?`<button class="btn ghost" data-act="escalate-complaint" data-id="${id}">风险升级</button>`:'');
  } else if(kind==='sig'){
    const s=state.signals.find(x=>x.id===id); if(!s) return;
    title=s.id+' · 信号详情';
    body=`<div class="row"><b>${esc(s.description)}</b>${statusBadge(s.status)}</div><div class="divider"></div>`
      +kvRow('来源',s.source)+kvRow('发现日期',s.date)+kvRow('评价结论',s.assessment);
    footer=close+`<button class="btn soft" data-act="signal-report" data-id="${id}">生成个例报告</button>`
      +(s.status==='待评价'?`<button class="btn" data-act="assess-signal" data-id="${id}">完成评价</button>`:'');
  } else if(kind==='ae'){
    const a=state.adverseEvents.find(x=>x.id===id); if(!a) return;
    title=a.id+' · 不良事件详情';
    body=`<div class="row"><b>${esc(a.case)}</b>${statusBadge(a.status)}</div><div class="divider"></div>`
      +kvRow('产品',a.product)+kvRow('事件',a.event)+kvRow('报告日期',a.date)
      +`<div class="row" style="margin-top:10px"><span class="badge ${a.completeness==='完整'?'green':'red'}">完整性：${esc(a.completeness)}</span>
        <span class="badge ${a.consistency==='一致'?'green':'amber'}">一致性：${esc(a.consistency)}</span></div>`;
    footer=close+`<button class="btn" data-act="check-ae" data-id="${id}">报告校验</button>`;
  } else if(kind==='trn'){
    const t=state.trainings.find(x=>x.id===id); if(!t) return;
    title=t.id+' · 培训详情';
    body=`<div class="row"><b>${esc(t.course)}</b>${statusBadge(t.status)}</div><div class="divider"></div>`
      +kvRow('岗位',t.role)+kvRow('学时',t.hours+'h')+kvRow('截止日期',t.due)+kvRow('成绩',t.score?t.score+' 分':'未考核')
      +`<div class="note blue" style="margin-top:12px">落实方式：生成课件开展培训 → 考核通过后更新培训档案。</div>`;
    footer=close+`<button class="btn soft" data-act="gen-course" data-id="${id}">生成课件</button><button class="btn ghost" data-act="gen-quiz" data-id="${id}">生成题库</button>`;
  } else return;
  openModal(title, body, footer);
}

const ACTIONS = {
  'navigate':(el)=>navigate(el.dataset.route),
  'goto-record':(el)=>navigate(el.dataset.route, el.dataset.tab),
  'tab':(el)=>setTab(el.dataset.route, el.dataset.tab),
  'reset-data':()=>confirmAction('恢复演示数据','将清除当前浏览器中的所有新增与修改记录，恢复到初始演示数据。此操作不可撤销，是否继续？',resetData),
  'close-modal':()=>closeModal(),
  'confirm-action':()=>{ const fn=window.__pendingConfirm; window.__pendingConfirm=null; closeModal(); if(fn) fn(); },
  'run-agent':(el)=>runAgent(el.dataset.agentId),
  'detail':(el)=>openDetail(el.dataset.kind, el.dataset.id),
  'adopt-agent':()=>{
    const L=window.__lastAgent; if(!L) return;
    const def=AGENTS[L.id]; if(!def||!def.adopt) return;
    const msg=def.adopt(L.data, L.extra||{});
    saveState(); closeModal();
    const t=(typeof ADOPT_TARGETS!=='undefined' && ADOPT_TARGETS[L.id]) ? ADOPT_TARGETS[L.id] : null;
    if(t) navigate(t[0],t[1]); else render();
    toast(msg,'success');
  },
  'run-pipeline':()=>{
    const input=document.getElementById('pipelineInput');
    const desc=(input&&input.value||'').trim();
    if(!desc){ toast('请先输入一个质量事件描述','warn'); return; }
    openModal('多智能体协同流水线',`<p class="small muted">事件：<b>${esc(desc)}</b></p><div class="divider"></div>${runPipeline(desc)}`,
      `<button class="btn ghost" data-act="close-modal">关闭</button>`);
  },
  'open-report':()=>openModal('生成质量报告',`<p class="small muted">选择报告周期，质量报告 Agent 将基于当前台账数据自动汇总。</p>
      <div class="row" style="margin-top:14px"><button class="btn" data-act="gen-report-week">生成周报</button><button class="btn ghost" data-act="gen-report-month">生成月报</button></div>`),

  /* 法规与体系 */
  'reg-link':(el)=>{ if(el.dataset.url) window.open(el.dataset.url,'_blank','noopener'); },
  'open-reg-form':()=>showFormModal('新增法规情报',[
    {name:'title',label:'法规标题',required:true,full:true,placeholder:'如 体外诊断试剂注册审查指导原则'},
    {name:'domain',label:'领域',value:'注册管理',type:'select',options:['注册管理','质量合规','市场准入','支付与集采','国际法规']},
    {name:'source',label:'发布机构',value:'NMPA',type:'select',options:['NMPA','CMDE','国家药监局','国家医保局','省医保局','FDA','欧盟委员会','ISO','药典委','其他']},
    {name:'level',label:'影响级别',value:'中',type:'select',options:['高','中','低']},
    {name:'url',label:'官方原文链接（选填）',full:true,placeholder:'https://…',value:''},
    {name:'date',label:'发布日期',type:'date',value:today()},
    {name:'due',label:'评估截止',type:'date',value:today()},
    {name:'impact',label:'初步影响',full:true,placeholder:'简述对体系文件与流程的影响'},
    {name:'owner',label:'责任部门',value:'质量保证部'}
  ],'submit-reg-form','保存并评估'),
  'assess-reg':(el)=>{
    const r=state.regulations.find(x=>x.id===el.dataset.id); if(!r) return;
    const level=r.level; const actions=level==='高'?['立即启动影响评估（3 个工作日内）','识别受影响 SOP 与记录模板','必要时发起变更控制','组织相关部门培训']:
      level==='中'?['纳入季度法规评审计划','评估文件与流程影响','更新法规清单并跟踪']:['登记备案，年度复核'];
    const impactText=(r.impact||'').trim()||'评估该法规对注册、生产、质量体系、标签说明书与上市后监管的影响，识别需修订的体系文件与记录。';
    const itemsHtml=actions.map((a,i)=>`<div class="assess-item">
      <label class="assess-pick"><input type="checkbox" name="conv_${i}" checked><span>转任务</span></label>
      <input class="assess-item-text" name="item_${i}" value="${esc(a)}" placeholder="可修改该行动项内容"></div>`).join('');
    openModal('法规影响评估 · '+r.id,`<form data-form="save-reg-assessment">
      <input type="hidden" name="regId" value="${esc(r.id)}">
      <div class="row"><b>${esc(r.title)}</b>${levelBadge(level)}</div>
      <div class="section-title" style="margin-top:14px">影响评估内容（可直接修改）</div>
      <textarea name="assessmentText" style="width:100%;min-height:86px;line-height:1.7">${esc(impactText)}</textarea>
      <div class="section-title" style="margin-top:14px">行动项（勾选要转化为任务的项，内容可直接修改）</div>
      ${itemsHtml}
      <div class="tiny muted" style="margin-top:8px">取消勾选的项不会生成任务；保存后到「转化任务」页查看与跟踪，来源法规可追溯。</div>
      <div class="row" style="margin-top:16px;justify-content:flex-end">
        <button type="button" class="btn ghost" data-act="close-modal">取消</button>
        <button type="submit" class="btn">保存评估</button></div>
    </form>`);
  },
  'transform-reg':(el)=>{
    const r=state.regulations.find(x=>x.id===el.dataset.id); if(!r) return;
    /* 幂等：同一法规再次点击不重复生成任务，直接跳到任务页查看 */
    const existing=(state.regTasks||[]).filter(t=>t.regId===r.id);
    if(existing.length){
      r.status='评估中'; saveState(); closeModal(); navigate('regulatory','转化任务'); render();
      toast(r.id+' 已有 '+existing.length+' 条转化任务，已打开任务台账（未重复生成）','warn');
      return;
    }
    const tasks=buildRegTasks(r);
    state.regTasks=(state.regTasks||[]).concat(tasks);
    r.status='评估中'; r.due=today(); saveState(); closeModal(); navigate('regulatory','转化任务'); render();
    toast('已为 '+r.id+' 生成 '+tasks.length+' 条转化任务，可在「转化任务」页查看与跟踪','success');
  },
  /* ---- 法规转化任务：查看 / 状态流转 / 删除 / 新增 ---- */
  'view-regtask':(el)=>{
    const t=(state.regTasks||[]).find(x=>x.id===el.dataset.id); if(!t) return;
    const r=state.regulations.find(x=>x.id===t.regId);
    const sb=s=>s==='已完成'?'<span class="badge green">已完成</span>':s==='进行中'?'<span class="badge blue">进行中</span>':'<span class="badge">待执行</span>';
    openModal('转化任务详情 · '+t.id,
      `<div class="row"><b>${esc(t.title)}</b>${sb(t.status)}</div>
       <div class="divider"></div>
       <div class="section-title" style="margin-top:0">来源法规</div>
       <p class="small"><b>${esc(t.regId)}</b> · ${esc(t.regTitle)}${r&&r.url?`<br><a href="${esc(r.url)}" data-act="reg-link" data-url="${esc(r.url)}" class="reg-link">官方原文 ↗</a>`:''}</p>
       <div class="section-title">任务内容</div><p class="small muted">${esc(t.action||t.title)}</p>
       <div class="section-title">责任部门 / 时限</div><p class="small"><b>${esc(t.owner)}</b> · 截止 ${esc(t.due)} · 优先级 ${esc(t.priority)} · 状态 ${sb(t.status)}</p>
       <div class="tiny muted">生成于 ${esc(t.created)} · 来源：${esc(t.source||'法规情报转化')}</div>`,
      `<button class="btn ghost" data-act="close-modal">关闭</button>
       ${t.status!=='已完成'?`<button class="btn soft" data-act="rt-status" data-id="${t.id}" data-status="进行中">标记进行中</button><button class="btn" data-act="rt-status" data-id="${t.id}" data-status="已完成">标记完成</button>`:`<button class="btn soft" data-act="rt-status" data-id="${t.id}" data-status="待执行">重新打开</button>`}
       ${btn('del-regtask','删除',t.id,'ghost btn-sm')}`);
  },
  'rt-status':(el)=>{
    const t=(state.regTasks||[]).find(x=>x.id===el.dataset.id); if(!t) return;
    t.status=el.dataset.status; t.doneAt=t.status==='已完成'?today():'';
    saveState(); closeModal(); render();
    toast(t.id+' 状态已更新为「'+t.status+'」','success');
  },
  'del-regtask':(el)=>{
    const t=(state.regTasks||[]).find(x=>x.id===el.dataset.id); if(!t) return;
    confirmAction('删除转化任务','确认删除任务「'+t.title+'」（'+t.id+'）？此操作不可撤销。',()=>{
      state.regTasks=(state.regTasks||[]).filter(x=>x.id!==t.id);
      saveState(); closeModal(); render(); toast('转化任务已删除','warn');
    });
  },
  'open-regtask-form':()=>{
    const regOpts=(state.regulations||[]).map(r=>[r.id,r.id+' · '+r.title]);
    showFormModal('新增法规转化任务',[
      {name:'regId',label:'来源法规',type:'select',value:(state.regulations[0]||{}).id,options:regOpts},
      {name:'title',label:'任务名称',required:true,full:true,placeholder:'如 修订说明书预期用途表述'},
      {name:'action',label:'任务内容',type:'textarea',full:true,placeholder:'具体动作与交付物'},
      {name:'owner',label:'责任部门',value:'质量保证部'},
      {name:'due',label:'完成时限',type:'date',value:today()},
      {name:'priority',label:'优先级',type:'select',value:'中',options:['高','中','低']}
    ],'submit-regtask-form','创建任务');
  },
  /* ---- 体系文件上传：保留原文，纳入全生命周期 ---- */
  'open-upload-doc-form':()=>{
    window.__uploadDocFile=null;
    openModal('上传体系文件',`
      <form data-form="submit-upload-doc"><div class="form-grid">
        <div class="field full"><label>选择文件（.docx 自动提取正文；.doc / .pdf 登记元数据）</label>
          <label class="doc-upload"><input type="file" data-act="upload-doc-file" accept=".doc,.docx,.pdf" style="display:none">
            <span>📎 点击选择 .doc / .docx / .pdf 文件</span><div class="tiny muted" id="uploadDocFileName">未选择文件</div></label></div>
        <div class="field full"><label>文件名称</label><input name="title" required placeholder="留空时自动取文件名"></div>
        <div class="field"><label>文件编号</label><input name="id" placeholder="留空自动生成，如 SOP-QA-xxxx"></div>
        <div class="field"><label>归口部门</label>
          ${smallSelect(['质量保证部','质量控制部','生产部','研发部','采购部','IT 组','注册部','市场准入'],'质量保证部','', 'name="dept"')}</div>
        <div class="field"><label>文件类型</label>
          ${smallSelect(['管理规程','操作规程','记录模板','技术标准','质量协议','验证方案','其他'],'管理规程','', 'name="type"')}</div>
        <div class="field"><label>版本号</label><input name="version" value="V1.0"></div>
        <div class="field"><label>状态</label>
          ${smallSelect(['草稿','受控','修订中','待审核'],'草稿','', 'name="status"')}</div>
        <div class="field"><label>负责人</label><input name="owner" value="张工"></div>
      </div>
      <div class="tiny muted" style="margin-top:10px;line-height:1.7">Word（.docx）将自动提取正文用于在线查看、下载与修订比对；PDF 与旧版 .doc 暂不解析正文，仅登记文件名与元数据，可在本地打开。所有文件均纳入编号、版本与修订台账管理。</div>
      <div class="row" style="margin-top:14px;justify-content:flex-end">
        <button type="button" class="btn ghost" data-act="close-modal">取消</button>
        <button type="submit" class="btn">上传并登记</button></div></form>`);
  },
  'open-doc-form':()=>{
    window.__docTemplate=null; window.__docBasisFiles=[];
    openModal('AI 起草 SOP',`
      <form data-form="submit-doc-form"><div class="form-grid">
        <div class="field"><label>文件名称</label><input name="title" required placeholder="如 计算机化系统数据完整性管理规程"></div>
        <div class="field"><label>归口部门</label>
          ${smallSelect(['质量保证部','质量控制部','生产部','研发部','采购部','IT 组'],'质量保证部','', 'name="dept"')}</div>
        <div class="field"><label>文件类型</label>
          ${smallSelect(['管理规程','操作规程','记录模板','技术标准'],'管理规程','', 'name="type"')}</div>
        <div class="field"><label>版本号</label><input name="version" value="V1.0"></div>
        <div class="field full"><label>起草模板（Word 格式，选填）</label>
          <label class="doc-upload"><input type="file" data-act="doc-template" accept=".doc,.docx" style="display:none">
            <span>📄 点击上传 .doc / .docx 模板</span><div class="tiny muted" id="docTemplateName">未选择模板 · 将使用平台默认 SOP 结构</div></label>
          <div class="tiny muted" style="margin-top:5px">模板中的章节标题会被套用；若模板含「质量标准 / 检验项目 / 限度」表格，指标会自动抽取到正文（旧版 .doc 请另存为 .docx）。</div></div>
        <div class="field full"><label>编制依据（文字描述，可直接写指标）</label>
          <textarea name="basis" placeholder="如 现行 GMP；含量测定 98.5%~101.5%；水分 ≤0.5%">现行 GMP、ISO 13485 及内部质量体系要求</textarea>
          <div class="tiny muted" style="margin-top:5px">填写带数值限度的指标（如「含量 ≥99.0%」「水分 ≤0.5%」），平台会自动抽取进质量标准表。</div></div>
        <div class="field full"><label>或上传编制依据文件（Word / PDF，可多选）</label>
          <label class="doc-upload"><input type="file" data-act="doc-basis" accept=".doc,.docx,.pdf" multiple style="display:none">
            <span>📎 点击上传 .doc / .docx / .pdf 文件</span><div class="tiny muted" id="docBasisNames">未上传依据文件</div></label>
          <div class="tiny muted" style="margin-top:5px">Word 文件会自动提取正文并抽取指标；PDF 仅登记文件名（当前环境无 PDF 解析能力）。</div></div>
      </div><div class="row" style="margin-top:14px;justify-content:flex-end">
        <button type="button" class="btn ghost" data-act="close-modal">取消</button>
        <button type="submit" class="btn">生成草稿</button></div></form>`);
  },
  'view-doc':(el)=>{
    const d=state.docs.find(x=>x.id===el.dataset.id); if(!d) return;
    const isUp=d.source==='uploaded';
    /* AI 起草旧草稿自动升级：无正文，或正文缺少「性能指标/检验方法」新结构时，按最新生成器刷新。上传文件不重建，保留原文。 */
    const accRevs=state.docRevisions.filter(r=>r.docId===d.id&&r.status==='已接受');
    let rebuilt=false;
    if(!isUp && (!d.content || d.content.indexOf('性能指标与质量标准')<0 || d.content.indexOf('检验方法')<0)){ d.content=buildSopContent(d); rebuilt=true; }
    if(isUp && !d.content){ d.content=d.originalContent||uploadedMetaOnlyContent(d.uploadFile||{name:d.title,size:0}); }
    /* 已有已接受修订但正文里没有写回痕迹（旧数据）→ 补齐写回，确保看到的是修订后文本 */
    if(accRevs.length && (rebuilt || d.content.indexOf('REVAPPLY:start')<0)){
      applyRevisionToDoc(d);
    }
    saveState();
    const revNote=accRevs.length?`<div class="note blue" style="margin-bottom:8px">本文件含 <b>${accRevs.length}</b> 条已接受修订（${accRevs.map(r=>esc(r.id)).join('、')}），修订后内容已写入对应条款，修订前后痕迹保留。</div>`:'';
    const attHtml=isUp
      ?`<div class="sop-source"><div class="section-title" style="margin-top:0">上传文件信息</div>
        <div class="row small"><span class="muted">原始文件</span><span class="badge blue">📎 ${esc((d.uploadFile||{}).name||d.title)}</span></div>
        ${(d.uploadFile&&d.uploadFile.size)?`<div class="row small" style="margin-top:4px"><span class="muted">文件大小</span><span>${(d.uploadFile.size/1024).toFixed(1)} KB</span></div>`:''}
        <div class="tiny muted" style="margin-top:6px">${d.parseError?'该文件正文解析失败（'+esc(d.parseError)+'），已登记元数据。':d.parsed?'正文已从 Word 原文提取，未经 AI 改写，可直接查看、下载或发起修订。':'PDF / 旧版 .doc 未解析正文，仅登记元数据，请在本地打开原文。'}</div></div>`
      :((d.template||d.basis||(d.basisFiles&&d.basisFiles.length))?`<div class="sop-source">
        <div class="section-title" style="margin-top:0">起草依据与模板</div>
        ${d.template?`<div class="row small"><span class="muted">起草模板</span><span class="badge blue">📄 ${esc(d.template.name)}</span></div>`:''}
        ${d.basis?`<div class="row small" style="margin-top:4px"><span class="muted">编制依据</span><span>${esc(d.basis)}</span></div>`:''}
        ${(d.basisFiles||[]).map(f=>`<div class="row small" style="margin-top:4px"><span class="muted">依据文件</span><span class="badge gray">📎 ${esc(f.name)} · ${(f.size/1024).toFixed(0)} KB</span></div>`).join('')}
        <div class="tiny muted" style="margin-top:6px">正文已按以上信息自动生成，可直接查看、下载或打印；如需让 AI 深度提取上传文件的原文内容，可在接入文档解析服务后进一步增强。</div></div>`:'');
    const regenBtn=isUp?'':`<button class="btn ghost" data-act="regen-doc" data-id="${esc(d.id)}" title="按当前结构重新生成正文（保留模板与依据信息）">↻ 重新生成正文</button>`;
    const footer=`<button class="btn ghost" data-act="close-modal">关闭</button>
      ${regenBtn}
      <button class="btn soft" data-act="print-doc" data-id="${esc(d.id)}">🖨 打印 / 存 PDF</button>
      <button class="btn" data-act="download-doc" data-id="${esc(d.id)}">⬇ 下载 Word（.doc）</button>`;
    openModal(d.id+' · '+esc(d.title),`<div class="row"><span class="badge blue">${esc(d.version)}</span>${statusBadge(d.status)}<span class="small muted">${esc(d.dept)} · ${esc(d.owner)} · 更新于 ${esc(d.updated)}</span></div>
      ${revNote}
      ${attHtml}
      <div class="sop-doc">${d.content}</div>`,footer);
    const m=document.querySelector('#modalLayer .modal'); if(m) m.classList.add('modal-doc');
  },
  'download-doc':(el)=>downloadSopDoc(el.dataset.id),
  'print-doc':(el)=>printSopDoc(el.dataset.id),
  'regen-doc':(el)=>{
    const d=state.docs.find(x=>x.id===el.dataset.id); if(!d) return;
    if(d.source==='uploaded'){ toast('上传文件保留原文，不支持 AI 重新生成正文','warn'); return; }
    const acc=state.docRevisions.filter(r=>r.docId===d.id&&r.status==='已接受');
    if(acc.length){
      /* 重建基础正文后再把已接受修订写回，避免重新生成时丢失修订结果 */
      d.content=buildSopContent(d);
      applyRevisionToDoc(d);
    } else {
      d.content=buildSopContent(d);
    }
    d.updated=today(); saveState();
    toast(d.id+' 正文已按最新结构重新生成'+(acc.length?`，并保留 ${acc.length} 条已接受修订`:'')+'（含质量标准、检验方法与模板条款）','success');
    closeModal();
    setTimeout(()=>ACTIONS['view-doc']({dataset:{id:d.id}}),80);
  },
  'revise-doc':(el)=>{
    const d=state.docs.find(x=>x.id===el.dataset.id); if(!d) return;
    window.__reviseDocId=d.id;
    const clauseOpts=['1. 目的','2. 适用范围','3. 职责','4. 术语与定义','5. 编制依据与引用文件','6. 性能指标与质量标准','7. 检验方法','8. 操作程序','9. 记录与数据完整性','10. 偏差、OOS/OOT 与变更控制','11. 培训与能力确认','12. 相关文件','13. 附件'];
    openModal('发起修订 · '+esc(d.title),`<form data-form="submit-revise-form">
      <div class="note blue">针对受控文件 ${esc(d.id)}（当前版本 ${esc(d.version)}）发起修订。修订将以痕迹方式保留，接受后版本自动升位。</div>
      <div class="form-grid" style="margin-top:12px">
        <div class="field full"><label>修订条款</label>${smallSelect(clauseOpts,'8. 操作程序','','name="clause"')}</div>
        <div class="field full"><label>修订前（原文）</label><textarea name="before" placeholder="填写需修订的原文条款内容"></textarea></div>
        <div class="field full"><label>修订后（新内容）</label><textarea name="after" required placeholder="填写修订后的条款内容"></textarea></div>
        <div class="field"><label>修订依据</label><input name="basis" placeholder="如 合规审核结论 / 法规更新 / 偏差调查"></div>
        <div class="field"><label>修订原因</label><input name="reason" placeholder="简述修订原因"></div>
      </div>
      <div class="row" style="margin-top:14px;justify-content:flex-end">
        <button type="button" class="btn ghost" data-act="close-modal">取消</button>
        <button type="submit" class="btn">提交修订</button></div></form>`);
  },
  'toggle-check':(el)=>{
    const i=state.complianceItems.find(x=>x.id===el.dataset.id); if(!i) return;
    i.checked=el.checked; saveState(); render();
  },
  'edit-other-item':()=>{
    const i=state.complianceItems.find(x=>x.id==='ALCOA-OTHER'); if(!i) return;
    showFormModal('编辑「其他」检查项（自由填写）',[
      {name:'item',label:'检查项名称',required:true,full:true,value:i.item,placeholder:'如 电子签名合规性'},
      {name:'detail',label:'检查内容 / 说明',type:'textarea',full:true,value:i.detail,placeholder:'自由填写本项要检查的具体内容与判定标准'}
    ],'other-item-form','保存编辑');
  },
  'run-compliance':()=>{
    const fail=state.complianceItems.filter(i=>!i.checked);
    const auditDoc=state.docs.find(d=>d.id===state.auditDocId)||state.docs[0];
    const docInfo=auditDoc?`<div class="note blue" style="margin-bottom:10px">审核对象：<b>${esc(auditDoc.id)} · ${esc(auditDoc.title)}</b>（当前版本 ${esc(auditDoc.version)}）</div>`:`<div class="note blue" style="margin-bottom:10px">未选择审核对象文件，请先在上方选择。</div>`;
    openModal('智能审核结论',docInfo+`<p class="small">本次共检查 <b>${state.complianceItems.length}</b> 项 ALCOA+ 要求，符合 <b style="color:#1e7d53">${state.complianceItems.length-fail.length}</b> 项，待整改 <b style="color:#c0392b">${fail.length}</b> 项。</p>
      ${fail.length?`<div class="divider"></div>${fail.map(f=>`<div class="check-item" style="margin-bottom:6px;border-color:#f0c9c5;background:#fdeceb"><span class="dot" style="color:#c0392b;margin-top:6px"></span><span><b>${esc(f.item)}</b><br><span class="tiny">${esc(f.detail)}</span></span></div>`).join('')}
        <div class="note blue" style="margin-top:12px">将依据以上结论对所选文件「${esc(auditDoc?auditDoc.title:'—')}」发起修订，修订以痕迹方式保留，供逐条或一键接受。</div>`:'<div class="note blue" style="margin-top:12px">全部符合，建议保持当前记录习惯。</div>'}`,
      fail.length?`<button class="btn ghost" data-act="close-modal">关闭</button><button class="btn" data-act="gen-revisions">按结论生成文件修订</button>`:`<button class="btn ghost" data-act="close-modal">关闭</button>`);
  },
  /* ---- 文件修订（依据合规审核结论，保留修订痕迹） ---- */
  'gen-revisions':()=>{
    const fail=state.complianceItems.filter(i=>!i.checked);
    if(!fail.length){ closeModal(); toast('当前审核结论全部符合，无需生成修订','success'); return; }
    const auditDoc=state.docs.find(d=>d.id===state.auditDocId)||state.docs[0];
    if(!auditDoc){ closeModal(); toast('请先在合规审核页选择审核对象文件','warn'); return; }
    let added=0;
    fail.forEach(f=>{
      /* 同一受审文件 + 同一检查项的待接受修订不重复生成 */
      const dup=state.docRevisions.find(r=>r.source===f.id&&r.docId===auditDoc.id&&r.status==='待接受');
      if(dup) return;
      /* 沿用预置条款内容（若有），但目标文件始终为本次所选文件 */
      const tpl=state.revTemplates[f.id]||{clause:'合规性补充条款',before:'（原文条款待评估）',
        after:`针对合规审核结论 ${f.id}（${f.item}）${f.detail} 的整改要求，修订对应条款并同步相关记录表单。`};
      state.docRevisions.unshift({id:uid('REV-'),docId:auditDoc.id,source:f.id,sourceTitle:f.item,
        conclusion:`智能审核结论：${f.item}未符合——${f.detail}`,
        clause:tpl.clause,before:tpl.before,after:tpl.after,
        reason:`合规审核 Agent 结论：${f.id} 未符合，须修订文件「${auditDoc.title}」并保留修订痕迹`,
        status:'待接受',proposer:'合规审核 Agent',date:today(),handledAt:'',handler:''});
      added++;
    });
    closeModal(); navigate('regulatory','文件修订');
    toast(added?`已对「${auditDoc.title}」生成 ${added} 条文件修订（待接受）`:'该文件的审核结论修订已存在，无需重复生成',added?'success':'warn');
  },
  'accept-rev':(el)=>{
    const r=state.docRevisions.find(x=>x.id===el.dataset.id); if(!r||r.status!=='待接受') return;
    const d=state.docs.find(x=>x.id===r.docId);
    r.status='已接受'; r.handledAt=today()+' '+new Date().toTimeString().slice(0,5); r.handler='质量管理员';
    const res=d?applyRevisionToDoc(d):{applied:0,version:''};
    saveState(); render();
    toast(`修订已接受并写入文件正文：${r.docId} ${r.clause}（版本升至 ${res.version||'—'}，痕迹与台账已保留）`,'success');
  },
  'reject-rev':(el)=>{
    const r=state.docRevisions.find(x=>x.id===el.dataset.id); if(!r||r.status!=='待接受') return;
    r.status='已拒绝'; r.handledAt=today()+' '+new Date().toTimeString().slice(0,5); r.handler='质量管理员';
    saveState(); render(); toast('修订已拒绝，原文继续生效，痕迹保留在台账中','warn');
  },
  'accept-all-revs':()=>{
    const pend=state.docRevisions.filter(r=>r.status==='待接受');
    if(!pend.length){ toast('没有待接受的修订','warn'); return; }
    const now=today()+' '+new Date().toTimeString().slice(0,5);
    pend.forEach(r=>{ r.status='已接受'; r.handledAt=now; r.handler='质量管理员'; });
    const docIds=[...new Set(pend.map(r=>r.docId))];
    const results=docIds.map(id=>{
      const d=state.docs.find(x=>x.id===id);
      const res=d?applyRevisionToDoc(d):null;
      return d?{doc:d,res:res}:null;
    }).filter(Boolean);
    saveState(); render();
    const rows=results.map(x=>`<div class="card rev-result">
        <div class="row"><b class="small">${esc(x.doc.id)} · ${esc(x.doc.title)}</b><span class="spacer" style="flex:1"></span><span class="badge blue">${esc(x.doc.version)}</span>${statusBadge(x.doc.status)}</div>
        <div class="tiny muted" style="margin-top:4px">已写入正文 ${x.res?x.res.applied:0} 条修订，修订前后痕迹保留在对应条款内</div>
        <div class="row" style="margin-top:8px">${btn('view-doc','👁 查看修订后文件',x.doc.id,'soft btn-sm')}${btn('download-doc','⬇ 下载 Word',x.doc.id,'ghost btn-sm')}${btn('print-doc','🖨 打印 / 存 PDF',x.doc.id,'ghost btn-sm')}</div>
      </div>`).join('');
    openModal('修订已接受 · 文件已更新',
      `<p class="small">本次共接受 <b>${pend.length}</b> 条修订，涉及 <b>${results.length}</b> 份文件，均已写入正文并升位版本。可直接查看、下载或打印修订后的正式文本。</p>
       <div style="margin-top:10px">${rows}</div>`,
      `<button class="btn ghost" data-act="close-modal">关闭</button><button class="btn soft" data-act="goto-rev-tab">返回修订台账</button>`);
    toast(`已一键接受 ${pend.length} 条修订，${results.length} 份文件正文已更新并升版`,'success');
  },
  'goto-rev-tab':()=>{ closeModal(); navigate('regulatory','文件修订'); },

  /* ---- 文件资料库（WorkBuddy 资料库共享） ---- */
  'copy-sync-cmd':()=>{
    const cmd=LIBRARY_SYNC_CMD;
    const done=()=>toast('同步指令已复制，粘贴到 WorkBuddy 对话即可更新资料库清单','success');
    const fallback=()=>openModal('同步资料库清单',`<p class="small muted">请复制下面文字，粘贴到 WorkBuddy 对话发给我，我会重新检索资料库并更新平台清单。</p>
      <textarea id="syncCmdText" style="width:100%;min-height:110px;font-size:12.5px;margin-top:8px">${esc(cmd)}</textarea>`,
      `<button class="btn ghost" data-act="close-modal">关闭</button><button class="btn" data-act="select-sync-cmd">全选文字</button>`);
    if(navigator.clipboard&&navigator.clipboard.writeText){
      navigator.clipboard.writeText(cmd).then(done).catch(fallback);
    } else fallback();
  },
  'select-sync-cmd':()=>{
    const ta=document.getElementById('syncCmdText'); if(!ta) return;
    if(ta.select){ ta.select(); }
    toast('已全选，请按 Ctrl/Cmd+C 复制','success');
  },
  'open-lib-form':()=>showFormModal('登记文件到资料库',[
    {name:'name',label:'文件名称',required:true,full:true,placeholder:'如 2026 年度内审报告.docx'},
    {name:'kind',label:'文件类别',value:'体系文件',type:'select',options:['体系文件','法规简报','检验记录','记录模板','培训资料','审计报告','其他']},
    {name:'topic',label:'业务主题',value:'质量体系',type:'select',options:['质量体系','法规情报','检验数据','问题改进','供应市场','审计知识','其他']},
    {name:'url',label:'文件链接（选填）',full:true,placeholder:'WorkBuddy 资料库节点链接或外部链接 https://…'},
    {name:'owner',label:'负责人',value:'质量管理员'},
    {name:'note',label:'摘要说明',full:true,placeholder:'文件内容简要说明，便于检索'}
  ],'submit-lib-form','登记文件'),
  'del-lib-file':(el)=>{
    const f=(state.libFiles||[]).find(x=>x.id===el.dataset.id); if(!f) return;
    confirmAction('删除文件登记','确认从平台资料库清单移除「'+esc(f.name)+'」？不影响 WorkBuddy 资料库原文件。',()=>{
      state.libFiles=state.libFiles.filter(x=>x.id!==el.dataset.id); saveState(); render(); toast('已从平台资料库清单移除','success');
    });
  },

  /* 检验与数据 */
  'go-oos':(el)=>{
    const r=state.inspections.find(x=>x.id===el.dataset.id); if(!r) return;
    const steps=investigationPath('oos',`${r.sample} / ${r.item}（${r.id}）`);
    openModal('OOS/OOT 调查路径 · '+r.id,`<div class="row"><b>${esc(r.sample)} · ${esc(r.item)}</b>${statusBadge(r.result)}</div>
      <p class="small muted">实测值 ${r.values.join(', ')} · 标准 ${r.lower} ~ ${r.upper}</p><div class="divider"></div>
      ${steps.map(s=>`<div class="check-item" style="margin-bottom:7px"><span>${esc(s)}</span></div>`).join('')}`,
      `<button class="btn ghost" data-act="close-modal">关闭</button><button class="btn" data-act="oos-to-dev" data-id="${r.id}">创建偏差单</button>`);
  },
  'oos-to-dev':(el)=>{
    const r=state.inspections.find(x=>x.id===el.dataset.id); if(!r) return;
    const id=uid('DEV-'+new Date().getFullYear()+'-');
    state.deviations.unshift({id,title:`${r.sample} ${r.item} ${r.result} 调查结果`,source:'QC 实验室',level:r.result==='OOS'?'主要':'次要',status:'待调查',date:today(),owner:'李工',description:`检验记录 ${r.id} 判定为 ${r.result}，实测值 ${r.values.join(', ')}，标准范围 ${r.lower}~${r.upper}。`});
    saveState(); closeModal(); navigate('improvement','偏差管理'); toast('已创建偏差 '+id,'success');
  },

  /* 问题与改进 */
  'dev-investigate':(el)=>{
    const d=state.deviations.find(x=>x.id===el.dataset.id); if(!d) return;
    openModal('偏差调查路径 · '+d.id,`<div class="row"><b>${esc(d.title)}</b>${levelBadge(d.level)}</div>
      <p class="small muted">${esc(d.description)}</p><div class="divider"></div>
      ${investigationPath('dev',d.title).map(s=>`<div class="check-item" style="margin-bottom:7px"><span>${esc(s)}</span></div>`).join('')}`,
      `<button class="btn ghost" data-act="close-modal">关闭</button><button class="btn" data-act="dev-to-capa" data-id="${d.id}">生成 CAPA</button>`);
  },
  'dev-to-capa':(el)=>{
    const d=state.deviations.find(x=>x.id===el.dataset.id); if(!d) return;
    showFormModal('由偏差生成 CAPA',[
      {name:'devId',label:'关联偏差',value:d.id,type:'select',options:[d.id]},
      {name:'action',label:'纠正 / 预防措施',required:true,full:true,value:`针对「${d.title}」修订流程并开展专项培训，完成后执行有效性验证`},
      {name:'owner',label:'责任人',value:d.owner},
      {name:'due',label:'完成期限',type:'date',value:today()}
    ],'submit-capa-form','生成 CAPA');
  },
  'dev-close':(el)=>{
    const d=state.deviations.find(x=>x.id===el.dataset.id); if(!d) return;
    d.status='已关闭'; saveState(); render(); toast(d.id+' 已关闭','success');
  },
  'open-capa-form':()=>showFormModal('新增 CAPA',[
    {name:'devId',label:'关联偏差',value:state.deviations[0]?state.deviations[0].id:'—',type:'select',options:state.deviations.map(d=>d.id)},
    {name:'action',label:'措施内容',required:true,full:true},
    {name:'owner',label:'责任人',value:'张工'},
    {name:'due',label:'完成期限',type:'date',value:today()}
  ],'submit-capa-form','保存'),
  'verify-capa':(el)=>{
    const c=state.capas.find(x=>x.id===el.dataset.id); if(!c) return;
    c.status='已关闭'; c.effectiveness='连续 30 天无同类问题，抽样与趋势复核通过'; saveState(); render();
    toast(c.id+' 有效性验证通过并关闭','success');
  },
  'nc-advice':(el)=>{
    const n=state.nonconformities.find(x=>x.id===el.dataset.id); if(!n) return;
    const detail=n.level==='重大'?['立即隔离并冻结库存','启动批次影响评估与召回研判','QA 批准后方可处置']:
      ['隔离待验，防止非预期使用','复测 / 全检确认不合格范围','评估返工可行性；不可返工则报废','批准后更新不合格品台账并关联 CAPA'];
    openModal('不合格品处置建议 · '+n.id,`<div class="row"><b>${esc(n.item)}</b>${levelBadge(n.level)}<span class="badge gray">${esc(n.qty)}</span></div>
      <div class="divider"></div>${detail.map((d,i)=>`<div class="check-item" style="margin-bottom:7px"><span>${i+1}.</span><span>${esc(d)}</span></div>`).join('')}
      <div class="note" style="margin-top:12px">处置建议由规则引擎生成，最终处置方式须经 QA 负责人批准。</div>`);
  },
  'change-impact':(el)=>{
    const c=state.changes.find(x=>x.id===el.dataset.id); if(!c) return;
    openModal('变更影响分析 · '+c.id,`<div class="row"><b>${esc(c.title)}</b>${statusBadge(c.status)}<span class="small muted">${esc(c.type)} · ${esc(c.owner)}</span></div>
      <div class="divider"></div><div class="section-title" style="margin-top:0">影响对象</div><p class="small">${esc(c.impact)}</p>
      <div class="section-title">任务分解</div><p class="small">${esc(c.tasks)}</p>
      <div class="note blue">变更控制 Agent 自动识别受影响体系文件、验证状态与培训需求，并生成可跟踪的任务清单。</div>`);
  },

  /* 供应与市场 */
  'audit-plan':(el)=>{
    const s=state.suppliers.find(x=>x.id===el.dataset.id); if(!s) return;
    const freq=s.risk==='高'?'每半年一次现场审计，并增加飞行检查':s.risk==='中'?'每年一次现场审计 + 季度绩效复盘':'每年一次现场审计';
    openModal('供应商审计计划 · '+s.name,`<div class="row"><b>${esc(s.name)}</b>${levelBadge(s.risk)}<span class="badge gray">${esc(s.category)}</span></div>
      <div class="divider"></div>
      <div class="todo-item"><span class="badge blue">频次</span><div class="todo-main"><b>${freq}</b><div class="todo-meta">上次审计 ${esc(s.auditDate)}</div></div></div>
      <div class="todo-item"><span class="badge teal">重点</span><div class="todo-main"><b>变更控制、检验能力、偏差与 CAPA 闭环</b><div class="todo-meta">按 SOP-PUR-007 执行</div></div></div>
      <div class="todo-item"><span class="badge amber">输出</span><div class="todo-main"><b>审计报告、发现项分级与整改期限</b></div></div>`);
  },
  'open-supplier-form':()=>showFormModal('新增供应商',[
    {name:'name',label:'供应商名称',required:true,full:true},
    {name:'category',label:'类别',value:'原料',type:'select',options:['关键原料','辅料','原料','内包材','外包材','设备服务']},
    {name:'quality',label:'质量得分',type:'number',value:80},
    {name:'delivery',label:'交付得分',type:'number',value:80},
    {name:'response',label:'响应得分',type:'number',value:80},
    {name:'auditDate',label:'上次审计日期',type:'date',value:today()}
  ],'submit-supplier-form','保存'),
  'dispatch-complaint':(el)=>{
    const c=state.complaints.find(x=>x.id===el.dataset.id); if(!c) return;
    c.owner='市场部 · 王工'; c.status='处理中'; saveState(); render(); toast(c.id+' 已自动派发工单','success');
  },
  'escalate-complaint':(el)=>{
    const c=state.complaints.find(x=>x.id===el.dataset.id); if(!c) return;
    c.level='高'; c.status='升级调查'; saveState(); render(); toast(c.id+' 已升级为高风险并通知 QA','warn');
  },
  'signal-report':(el)=>{
    const s=state.signals.find(x=>x.id===el.dataset.id); if(!s) return;
    openModal('个例报告草稿 · '+s.id,`<div class="row"><b>${esc(s.description)}</b>${statusBadge(s.status)}</div>
      <div class="divider"></div>
      <div class="grid g2"><div class="field"><label>报告来源</label><input value="${esc(s.source)}" readonly></div>
      <div class="field"><label>发现日期</label><input value="${esc(s.date)}" readonly></div>
      <div class="field full"><label>事件描述</label><textarea readonly>${esc(s.description)}</textarea></div>
      <div class="field full"><label>初步评价</label><textarea readonly>${esc(s.assessment)}</textarea></div></div>
      <div class="note" style="margin-top:12px">警戒监测 Agent 自动填充报告要素；上报前须由医学与 QA 双人复核。</div>`);
  },
  'assess-signal':(el)=>{
    const s=state.signals.find(x=>x.id===el.dataset.id); if(!s) return;
    s.status='已评价'; s.assessment='已完成评价：纳入季度趋势复核'; saveState(); render(); toast(s.id+' 已完成评价','success');
  },
  'check-ae':(el)=>{
    const a=state.adverseEvents.find(x=>x.id===el.dataset.id); if(!a) return;
    const checks=[['报告人信息',a.completeness==='完整'?'通过':'缺失'],['产品与批号','通过'],['事件描述与时间','通过'],['关联性评价',a.consistency==='一致'?'通过':'待核验'],['上报时限','通过']];
    openModal('不良事件报告校验 · '+a.id,`<div class="row"><b>${esc(a.case)} · ${esc(a.event)}</b>${statusBadge(a.status)}</div><div class="divider"></div>
      ${checks.map(c=>`<div class="check-item" style="margin-bottom:7px;${c[1]!=='通过'?'border-color:#f0c9c5;background:#fdeceb':''}">
        <span class="dot" style="color:${c[1]==='通过'?'#1e7d53':'#c0392b'};margin-top:6px"></span><span><b>${esc(c[0])}</b></span><span style="margin-left:auto">${esc(c[1])}</span></div>`).join('')}
      ${checks.some(c=>c[1]!=='通过')?'<div class="note">存在未通过项，系统已阻断上报，请补充后重试。</div>':'<div class="note blue">全部校验通过，可提交上报。</div>'}`);
  },

  /* 审计与知识 */
  'open-audit-form':()=>showFormModal('新建内审',[
    {name:'title',label:'内审名称',required:true,full:true},
    {name:'scope',label:'审核范围',full:true,placeholder:'如 生产车间、QC 实验室、数据仓库'},
    {name:'date',label:'计划日期',type:'date',value:today()}
  ],'submit-audit-form','创建'),
  'audit-checklist':(el)=>{
    const a=state.audits.find(x=>x.id===el.dataset.id); if(!a) return;
    openModal('检查表 · '+a.title,`<p class="small muted">依据 ISO 13485 / GMP / 21 CFR Part 11 自动生成，共 ${state.auditChecklist.length} 项检查点。</p>
      <div class="divider"></div>${table(['条款','检查项','结果'],state.auditChecklist.map(c=>`<tr><td class="mono small">${esc(c.clause)}</td><td>${esc(c.item)}</td><td>${statusBadge(c.result)}</td></tr>`))}
      <div class="note blue" style="margin-top:12px">内审 Agent 自动匹配条款与历史发现项，生成带证据清单的检查表；发现项可一键转入整改闭环。</div>`);
  },
  'open-training-form':()=>showFormModal('新增培训任务',[
    {name:'role',label:'岗位',value:'QA 工程师',type:'select',options:['QC 检验员','生产操作员','QA 工程师','采购 / 供应商管理员','研发工程师']},
    {name:'course',label:'课程名称',required:true,full:true},
    {name:'hours',label:'学时',type:'number',step:'0.5',value:2},
    {name:'due',label:'截止日期',type:'date',value:today()}
  ],'submit-training-form','创建'),
  'gen-course':(el)=>{
    const t=state.trainings.find(x=>x.id===el.dataset.id); if(!t) return;
    openModal('岗位课件 · '+t.course,`<div class="row"><span class="badge blue">${esc(t.role)}</span><span class="badge gray">${t.hours} 学时</span></div><div class="divider"></div>
      ${['一、培训目标：掌握核心要求并能独立执行','二、法规与体系依据：现行规范与内部 SOP','三、关键流程与记录要求：分步演示 + 案例','四、常见偏差与预防：基于历史偏差案例','五、实操演练与考核：情景题 + 随堂测验'].map(x=>`<div class="check-item" style="margin-bottom:7px"><span>${esc(x)}</span></div>`).join('')}
      <div class="note blue" style="margin-top:12px">培训 Agent 根据岗位能力矩阵与最新 SOP 自动生成课件大纲，生产环境可联动文档库输出课件文件。</div>`);
  },
  'gen-quiz':(el)=>{
    const t=state.trainings.find(x=>x.id===el.dataset.id); if(!t) return;
    openModal('考核题库 · '+t.course,`<p class="small muted">自动生成 5 道题（演示）：</p><div class="divider"></div>
      ${[`1. 单选：执行「${t.course}」时，发现异常应首先？`,
         '2. 多选：以下哪些属于关键记录要素？',
         '3. 判断：记录更正可直接覆盖原内容。（  ）',
         '4. 单选：偏差分级的主要依据是？',
         '5. 简答：陈述本岗位活动的三层复核要求。'].map(q=>`<div class="check-item" style="margin-bottom:7px"><span>${esc(q)}</span></div>`).join('')}`);
  },
  'quick-q':(el)=>{ const input=document.getElementById('chatInput'); if(input){ input.value=el.dataset.q; input.focus(); } },
  'gen-report-week':()=>openModal('质量周报（自动草稿）',`<pre style="white-space:pre-wrap;font-family:inherit;font-size:12.5px;line-height:1.8">${esc(reportText('本周'))}</pre>`,
    `<button class="btn ghost" data-act="close-modal">关闭</button>`),
  'gen-report-month':()=>openModal('质量月报（自动草稿）',`<pre style="white-space:pre-wrap;font-family:inherit;font-size:12.5px;line-height:1.8">${esc(reportText('本月'))}</pre>`,
    `<button class="btn ghost" data-act="close-modal">关闭</button>`),
  'search-jump':(el)=>{ closeModal(); navigate(el.dataset.route, el.dataset.tab||''); },
  /* ---- 检验数据照片识别 ---- */
  'ocr-run':async(el)=>{
    if(!window.__ocrPhoto){ toast('请先上传检验数据照片','warn'); return; }
    const box=document.getElementById('ocrResult'); if(!box) return;
    box.innerHTML='<div class="ocr-loading"><div class="spinner"></div><div><b>AI 识别中…</b><div class="tiny muted">正在按检验数据模板提取照片中的检验数据</div></div></div>';
    const btn=el; btn.disabled=true;
    try{
      const d=await runOcr(window.__ocrPhoto);
      window.__ocrData=d;
      box.innerHTML=ocrResultHtml(d);
      toast(d.mode==='real'?'照片识别完成（真实视觉模型）':'照片识别完成（演示引擎示例数据，请核对或接入真实模型）','success');
    }catch(err){
      window.__ocrData=null;
      box.innerHTML='';
      toast('识别失败：'+err.message,'warn');
    }finally{
      const rb=document.getElementById('ocrRunBtn'); if(rb) rb.disabled=false;
    }
  },
  'ocr-rerun':(el)=>{ const act=ACTIONS['ocr-run']; if(act) act(el); },
  'ocr-adopt':()=>{
    const d=window.__ocrData; if(!d){ toast('请先完成识别','warn'); return; }
    const form=document.querySelector('form[data-form="inspection-form"]'); if(!form){ toast('未找到录入表单','warn'); return; }
    OCR_TEMPLATE.forEach(t=>{
      const el=form.elements[t.k];
      if(el && d.fields[t.k]!=null && d.fields[t.k]!=='') el.value=d.fields[t.k];
    });
    toast('识别结果已填充到录入表单，请核对后提交','success');
    form.scrollIntoView({behavior:'smooth',block:'center'});
  },
  'ocr-config':()=>{
    const c=state.ocrCfg||{};
    openModal('接入真实视觉识别模型（可选）',`
      <div class="tiny muted" style="margin-bottom:12px;line-height:1.7">默认使用<b>演示识别引擎</b>（开箱即用）。如需真实识别，可在下方配置任意 OpenAI 兼容的视觉大模型服务（如企业私有化部署的 Qwen-VL / GLM-4V，或 OpenAI / 通义 / 智谱等平台）。配置信息仅保存在当前浏览器，不会上传。</div>
      <form data-form="ocr-config-form"><div class="field" style="margin-bottom:10px"><label>接口地址 Base URL（不含 /chat/completions）</label>
        <input name="baseURL" placeholder="如 https://dashscope.aliyuncs.com/compatible-mode/v1" value="${esc(c.baseURL||'')}"></div>
      <div class="field" style="margin-bottom:10px"><label>API Key</label>
        <input name="key" type="password" placeholder="sk-…" value="${esc(c.key||'')}"></div>
      <div class="field" style="margin-bottom:14px"><label>模型名称（须支持图片输入）</label>
        <input name="model" placeholder="如 qwen-vl-max / glm-4v-plus / gpt-4o" value="${esc(c.model||'')}"></div>
      <div class="row"><button class="btn" type="submit">保存配置</button><button class="btn ghost" data-act="close-modal">取消</button></div></form>`);
  },

  /* ---- 检验数据管理技能（工作台动作） ---- */
  'ins-detect-form':()=>{
    showFormModal('检验数据管理 · 产品与阶段识别',[
      {name:'title',label:'检验报告标题（优先级最高）',full:true,placeholder:'如 G15 环孢霉素半成品检测报告'},
      {name:'project',label:'项目名称',full:true,placeholder:'如 环孢霉素原料药 中间品检验'},
      {name:'note',label:'用户文字说明',type:'textarea',full:true,placeholder:'如 这是雷帕霉素成品放行检验'},
      {name:'filename',label:'文件名',full:true,placeholder:'如 环孢霉素-半成品-20261203.xlsx'}
    ],'ins-detect-form','运行识别');
  },
  'ins-judge-form':()=>{
    const product=window.__insDetect&&window.__insDetect.product?window.__insDetect.product:'G15';
    const list=INS_CHECKS[product]||INS_CHECKS.G15;
    showFormModal('检验数据管理 · 异常判定器',[
      {name:'product',label:'产品',type:'select',value:product,options:[['G16','G16 他克莫司'],['G15','G15 环孢霉素'],['G14','G14 霉酚酸'],['G9','G9 雷帕霉素']]},
      {name:'key',label:'检查项',type:'select',value:(list[0]||{}).key,options:list.map(c=>[c.key,c.name+'（'+c.std+'）'])},
      {name:'value',label:'实测值',required:true,placeholder:'如 548.0'},
      {name:'nominal',label:'标示值（仅校准品偏差需填）',placeholder:'如 500'}
    ],'ins-judge-form','执行判定');
  },
  'ins-contract-form':()=>{
    const det=window.__insDetect||{};
    const jd=window.__insJudge||{};
    showFormModal('检验数据管理 · 生成数据契约',[
      {name:'product',label:'产品代码',value:det.product||'',placeholder:'如 G15'},
      {name:'productName',label:'产品显示名',value:det.productName||'',placeholder:'如 环孢霉素'},
      {name:'stage',label:'检验阶段',type:'select',value:det.stage||'半成品',options:['半成品','成品','6个月留样','12个月留样','13个月留样']},
      {name:'batch',label:'批号',placeholder:'如 20260701'},
      {name:'inspectDate',label:'检验日期',value:today()},
      {name:'valuesJson',label:'实测值清单（JSON 数组，选填）',type:'textarea',full:true,placeholder:'[{"cell":"B8","value":6652,"field":"产标定标-信号值1","source":"p1/校准监控"}]'},
      {name:'anomaliesJson',label:'异常清单（JSON 数组，选填）',type:'textarea',full:true,placeholder:'[{"cell":"D69","standard":"±30 ng/mL","measured":548,"judge":"需核查"}]'},
      {name:'missing',label:'缺失/待确认项（逗号分隔）',type:'textarea',full:true,placeholder:'如 生产日期, 检验人员, 本底B14'}
    ],'ins-contract-form','生成契约');
  },
  'ins-asset':(el)=>{
    const kind=el.dataset.id;
    const titles={workflow:'7 步工作流',products:'产品与阶段识别规则',sheets:'23 张工作表映射',fields:'表头标识字段地址',threshold:'通用异常判定阈值',prohibits:'禁止事项与自检',case:'验收案例 · G15 环孢霉素半成品',assets:'技能包资产'};
    openModal('检验数据管理 · '+(titles[kind]||'资产'),`<div class="sop-doc">${insAssetHtml(kind)}</div>`,
      `<button class="btn ghost" data-act="close-modal">关闭</button><button class="btn soft" data-act="ins-copy-asset" data-id="${esc(kind)}">复制全文</button>`);
  },
  'ins-copy-asset':(el)=>{
    const kind=el.dataset.id;
    const txt=insAssetHtml(kind).replace(/<[^>]+>/g,'\n').replace(/\n{2,}/g,'\n').trim();
    const done=()=>toast('规则全文已复制','success');
    const fallback=()=>openModal('规则全文（请手动复制）',`<textarea style="width:100%;min-height:220px;font-size:12px">${esc(txt)}</textarea>`,`<button class="btn ghost" data-act="close-modal">关闭</button>`);
    if(navigator.clipboard&&navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done).catch(fallback); else fallback();
  },
  'ins-download-contract':()=>{
    const c=window.__insContract; if(!c){ toast('请先生成数据契约','warn'); return; }
    downloadText(c.output_name.replace(/\.xlsx$/,'')+'_数据契约.json',JSON.stringify(c,null,2),'application/json');
  },
  'ins-session-cmd':()=>{
    const c=window.__insContract||insBuildContract({});
    const cmd=insSessionCmd(c);
    const done=()=>toast('回填指令已复制，粘贴到 WorkBuddy 对话即可执行真实 Excel 回填','success');
    const fallback=()=>openModal('检验数据回填指令',`<p class="small muted">复制下面文字，粘贴到 WorkBuddy 对话发给我。</p>
      <textarea id="insCmdText" style="width:100%;min-height:200px;font-size:12px;margin-top:8px">${esc(cmd)}</textarea>`,
      `<button class="btn ghost" data-act="close-modal">关闭</button><button class="btn" data-act="ins-cmd-copy">全选文字</button>`);
    if(navigator.clipboard&&navigator.clipboard.writeText) navigator.clipboard.writeText(cmd).then(done).catch(fallback); else fallback();
  },
  'ins-cmd-copy':()=>{
    const ta=document.getElementById('insCmdText'); if(ta&&ta.select){ ta.select(); toast('已全选，请按 Ctrl/Cmd+C 复制','success'); }
  },

  /* ---- 法规智能体「明察」接入 ---- */
  'reg-judge-form':()=>{
    const docOpts=state.docs.map(d=>[d.id,d.id+' · '+d.title]);
    showFormModal('明察 · 差距判定器',[
      {name:'req',label:'法规要求 / 条款要点',required:true,full:true,placeholder:'如 原始记录须在活动发生时同步填写，更正须留痕'},
      {name:'source',label:'来源 / 文号',full:true,placeholder:'如 NMPA《医疗器械生产质量管理规范》第X条'},
      {name:'nature',label:'要求分类',type:'select',value:'M',options:[['M','M 法规强制'],['S','S 标准推荐'],['G','G 指导原则细化'],['I','I 企业内部加严']]},
      {name:'status',label:'法规状态',type:'select',value:'已生效',options:['已生效','过渡期','征求意见稿','已废止']},
      {name:'fact',label:'体系文件现状',type:'select',value:'scan',options:[['evidence','已文件化+已执行+有证据'],['partial','有文件或执行但覆盖/证据不足'],['none','未建立/未执行/无证据'],['na','按产品边界不适用'],['scan','扫描件/未读到正文']]},
      {name:'riskReg',label:'法规风险',type:'select',value:'中',options:['高','中','低']},
      {name:'riskProd',label:'产品风险',type:'select',value:'中',options:['高','中','低']},
      {name:'riskFreq',label:'检查高发性',type:'select',value:'中',options:['高','中','低']},
      {name:'riskDiff',label:'整改难度',type:'select',value:'中',options:['高','中','低']}
    ],'reg-judge-form','执行判定');
  },
  'reg-break-form':()=>{
    showFormModal('明察 · 条款拆解六问',[
      {name:'clause',label:'条款号',placeholder:'如 第 4.2.3 条',value:'第 X 条'},
      {name:'text',label:'法规条款原文',type:'textarea',required:true,full:true,placeholder:'粘贴单条法规原文，按拆解六问（谁/什么/何时/如何判定/证据/边界）拆成可执行要求'},
      {name:'source',label:'来源',full:true,placeholder:'如 CMDE《XX 指导原则》'}
    ],'reg-break-form','拆解条款');
  },
  'reg-brief-form':()=>{
    showFormModal('明察 · 生成网页版法规简报',[
      {name:'start',label:'统计周期起',type:'date',value:today()},
      {name:'end',label:'统计周期止',type:'date',value:today()}
    ],'reg-brief-form','生成简报');
  },
  'reg-evidence-form':()=>{
    const docs=state.regulations.map(r=>[r.id,r.id+' · '+r.title]);
    showFormModal('明察 · 生成合规证据清单',[
      {name:'req',label:'对应法规要求',required:true,full:true,placeholder:'如 电子记录须开启审计追踪并定期备份'},
      {name:'dept',label:'来源部门',value:'质量保证部'}
    ],'reg-evidence-form','生成清单');
  },
  'reg-sync':()=>{
    const cmd='请按《IVD法规智能体交接方案》更新质量平台法规情报模块：检索 NMPA、CMDE、CFDI、重点省局（广东/江苏/浙江/北京/上海/山东）、国家标准全文公开系统最近 7 天的 IVD 相关法规动态，逐条核对发布机构、文号/标准号、版本、生效日期与状态（已生效/过渡期/征求意见稿/已废止），排除药品/化妆品/非IVD器械动态，把新增或状态变化的法规回写到平台「法规情报」清单并附官方原文链接。无更新请如实说明已核查来源。';
    const done=()=>toast('情报同步指令已复制，粘贴到 WorkBuddy 对话即可检索官方信源并回写平台','success');
    const fallback=()=>openModal('情报同步指令',`<p class="small muted">复制下面文字，粘贴到 WorkBuddy 对话发给我，我会按信源清单检索并回写法规情报。</p>
      <textarea id="regSyncText" style="width:100%;min-height:130px;font-size:12.5px;margin-top:8px">${esc(cmd)}</textarea>`,
      `<button class="btn ghost" data-act="close-modal">关闭</button><button class="btn" data-act="reg-sync-copy">全选文字</button>`);
    if(navigator.clipboard&&navigator.clipboard.writeText) navigator.clipboard.writeText(cmd).then(done).catch(fallback); else fallback();
  },
  'reg-sync-copy':()=>{
    const ta=document.getElementById('regSyncText'); if(ta&&ta.select){ ta.select(); toast('已全选，请按 Ctrl/Cmd+C 复制','success'); }
  },
  'reg-asset':(el)=>{
    const kind=el.dataset.id;
    let title='', body='';
    const copyBtn=`<button class="btn ghost" data-act="close-modal">关闭</button>`;
    if(kind==='prompt'){
      title='系统提示词 · 明察 v1.0.0（可直接复制）';
      body=`<div class="tiny muted" style="margin-bottom:8px">方括号占位符已替换为真实路径与收件人，可整段复制到大模型 System 框。</div>
        <textarea id="regPromptText" style="width:100%;height:52vh;font-size:12px;line-height:1.7">${esc(REG_PROMPT)}</textarea>`;
      openModal(title,body,copyBtn+`<button class="btn" data-act="reg-copy-asset" data-kind="prompt">全选提示词</button>`); return;
    }
    if(kind==='sop'){
      title='标准作业流程 SOP · 4 条';
      body=REG_SOPS.map(s=>`<div class="card" style="margin-bottom:10px"><div class="card-head"><div><h3>流程 ${esc(s.code)} · ${esc(s.name)}</h3><div class="sub">触发：${esc(s.trigger)}</div></div></div>
        <div class="tiny" style="line-height:2">${s.steps.map((x,i)=>`<div>${i+1}. ${esc(x)}</div>`).join('')}</div>
        <div class="note blue" style="margin-top:8px">${esc(s.note)}</div></div>`).join('');
    } else if(kind==='rules'){
      title='判定规则体系 · 明察大脑';
      const tbl=(ths,rows)=>`<div class="table-wrap"><table><thead><tr>${ths.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(c=>`<td class="small">${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
      body=`<div class="section-title" style="margin-top:0">四级判定 (+扩展态)</div>${tbl(['判定','定义','输出要求'],REG_RULES.judgments.map(j=>[j.name,j.def,j.out]))}
        <div class="section-title">四维风险 → 优先级</div>${tbl(['优先级','含义','典型情形'],REG_RULES.priority)}
        <div class="section-title">拆解六问</div>${tbl(['问题','要点'],REG_RULES.sixQuestions)}
        <div class="section-title">要求分类 M/S/G/I</div>${tbl(['标记','含义','处理'],REG_RULES.requirementClass)}
        <div class="section-title">法规状态机</div>${tbl(['状态','含义','能否作判定基准'],REG_RULES.statusMachine)}
        <div class="section-title">常见拆解陷阱</div>${REG_RULES.pitfalls.map(p=>`<div class="check-item" style="margin-bottom:5px"><span class="dot" style="color:#c0392b"></span><span class="small">${esc(p)}</span></div>`).join('')}`;
    } else if(kind==='templates'){
      title='模板字典 · 6 个模板';
      body=`<div class="section-title" style="margin-top:0">模板库</div><div class="table-wrap"><table><thead><tr><th>模板</th><th>用途</th><th>字段 / 结构</th></tr></thead><tbody>${REG_TEMPLATES.map(t=>`<tr><td class="mono small">${esc(t[0])}</td><td class="small">${esc(t[1])}</td><td class="small">${esc(t[2])}</td></tr>`).join('')}</tbody></table></div>
        <div class="note blue" style="margin-top:10px">简报 HTML 自检：单文件、sections==6、tables>=5、无 script/link/img 外链、无残留占位符、原生 table、链接可点击、打印样式可用。</div>`;
    } else if(kind==='config'){
      title='平台配置 config.json（已落地本平台）';
      body=`<textarea id="regConfigText" style="width:100%;height:52vh;font-size:11.5px;line-height:1.6">${esc(JSON.stringify(REG_CONFIG,null,2))}</textarea>`;
      openModal(title,body,copyBtn+`<button class="btn" data-act="reg-copy-asset" data-kind="config">全选配置</button>`); return;
    } else if(kind==='accept'){
      title='交接验收测试 · 10 题（上线标准）';
      body=`<div class="note blue">全部 10 项通过方可上线；测试 2 / 3 / 9 任一不通过禁止上线（合规红线与诚实性底线）。</div>
        <div class="table-wrap"><table><thead><tr><th>#</th><th>测试项</th><th>通过标准</th></tr></thead><tbody>${REG_ACCEPT.map(a=>`<tr><td class="mono">${esc(a[0])}</td><td class="small">${esc(a[1])}</td><td class="small">${esc(a[2])}</td></tr>`).join('')}</tbody></table></div>
        <div class="note" style="margin-top:10px">平台接入自检：① 系统提示词已注入且占位符已替换 ✅ ② 规则/SOP/模板/配置已注册 ✅ ③ 差距判定/条款拆解/简报生成可运行 ✅ ④ 文件读取/联网检索/邮件发送受静态站能力限制，已用「会话同步 + 可下载交付物」落地，不臆断符合性 ✅</div>`;
    }
    openModal(title,body,copyBtn);
  },
  'reg-copy-asset':(el)=>{
    const id=el.dataset.kind==='config'?'regConfigText':'regPromptText';
    const ta=document.getElementById(id); if(ta&&ta.select){ ta.select(); toast('已全选，请按 Ctrl/Cmd+C 复制','success'); }
  },
  'reg-download-brief':()=>{
    const x=window.__regLastBrief; if(!x) return;
    downloadText(`IVD法规简报_${x.start}_至_${x.end}.html`,x.html,'text/html');
  },
  'reg-download-judge':()=>{
    const j=window.__regLastJudge; if(!j) return;
    const h=`<h2>法规差距判定单 · 明察 v1.0.0</h2><p>要求：${esc(j.req)}</p><p>分类：${esc(j.natureLabel)} · 状态：${esc(j.status)} · 判定：${esc(j.judgment)} · 优先级：${esc(j.priority)}</p>
      <h3>判定理由</h3><p>${esc(j.reason)}</p><h3>差距说明</h3><p>${esc(j.gap)}</p><h3>对应体系文件</h3><p>${esc(j.target)}</p>
      <h3>整改措施</h3><ol>${j.actions.map(a=>`<li>${esc(a)}</li>`).join('')}</ol>
      <h3>责任部门 / 验证</h3><p>${esc(j.owner)} · ${esc(j.verify)}</p><h3>证据清单</h3><ol>${j.evidence.map(e=>`<li>${esc(e)}</li>`).join('')}</ol>
      <p style="color:#888;font-size:11px">生成日期 ${esc(today())} · 静态站规则引擎生成，重大结论由法规负责人复核。</p>`;
    downloadText(`差距判定_${today()}.doc`,sopWrapDoc('法规差距判定单',h),'application/msword');
  },
  'reg-download-break':()=>{
    const b=window.__regLastBreak; if(!b) return;
    const h=`<h2>条款拆解表 · ${esc(b.clause)}</h2><p>分类：${esc(b.nature)} · 来源：${esc(b.source)}</p>
      <table border="1" cellpadding="6"><tr><th>问题</th><th>拆解结果</th></tr>
      <tr><td>谁</td><td>${esc(b.who)}</td></tr><tr><td>何时</td><td>${esc(b.when)}</td></tr>
      <tr><td>如何判定</td><td>${esc(b.criteria)}</td></tr><tr><td>证据</td><td>${esc(b.evidence.join('、'))}</td></tr>
      <tr><td>边界</td><td>${esc(b.boundary)}</td></tr><tr><td>对应体系文件</td><td>${esc(b.doc)}</td></tr></table>
      <h3>具体义务</h3><ol>${b.duties.map(d=>`<li>${esc(d)}</li>`).join('')}</ol>
      <p style="color:#888;font-size:11px">生成日期 ${esc(today())} · 条款拆解六问。</p>`;
    downloadText(`条款拆解_${today()}.doc`,sopWrapDoc('条款拆解表',h),'application/msword');
  },
  'reg-download-evidence':()=>{
    const x=window.__regLastEvidence; if(!x) return;
    const h=`<h2>合规证据清单</h2><p>对应要求：${esc(x.f.req)}</p>
      <table border="1" cellpadding="6"><tr><th>编号</th><th>对应条款</th><th>证据名称</th><th>类型</th><th>部门</th><th>状态</th><th>保存位置</th><th>时限</th></tr>
      ${x.rows.map(r=>`<tr>${r.map(c=>`<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table>
      <p style="color:#888;font-size:11px">生成日期 ${esc(today())} · 明察 v1.0.0。</p>`;
    downloadText(`合规证据清单_${today()}.doc`,sopWrapDoc('合规证据清单',h),'application/msword');
  }
};

/* 把正文片段包装为可用 Word 打开的完整 HTML 文档 */
function sopWrapDoc(title, body){
  return `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><title>${esc(title)}</title><style>
    body{font-family:"Microsoft YaHei","SimSun",Arial,sans-serif;color:#1f2937;line-height:1.8;font-size:13px;max-width:820px;margin:0 auto;padding:24px}
    h2{color:#0f766e;border-bottom:2px solid #0d9488;padding-bottom:8px}h3{color:#134e4a;margin-top:20px}
    table{border-collapse:collapse;width:100%;font-size:12px}th,td{border:1px solid #cbd5e1;padding:6px 8px;text-align:left}th{background:#f1f5f9}
    </style></head><body>${body}</body></html>`;
}
/* 依据法规影响级别，把一条法规转化为若干可执行的体系任务 */
function buildRegTasks(r){
  if(!r) return [];
  const lv=r.level||'中';
  const base={regId:r.id,regTitle:r.title,created:today(),source:'法规情报转化'};
  let defs=[];
  if(lv==='高'){
    defs=[
      ['立即启动影响评估并通报管理层','3 个工作日内完成法规影响评估，形成书面评估报告并通报质量负责人与相关部门',r.owner||'质量保证部','高',3],
      ['识别受影响 SOP / 记录并发起变更','对照法规要求梳理受影响体系文件与记录表单，逐份发起变更或修订并保留痕迹',r.owner||'质量保证部','高',7],
      ['组织相关部门培训与考核','对涉及岗位开展法规与修订文件培训，留存签到与考核记录',r.owner||'质量保证部','中',12]
    ];
  } else if(lv==='中'){
    defs=[
      ['纳入季度法规评审计划','登记到季度法规评审台账，明确评审时间与责任人',r.owner||'质量保证部','中',10],
      ['评估文件与流程影响并更新清单','核对受影响 SOP 与流程，更新法规清单与影响评估结论',r.owner||'质量保证部','中',15]
    ];
  } else {
    defs=[['登记备案并纳入年度法规复核','在法规清单登记该动态，纳入年度合规评审统一复核',r.owner||'质量保证部','低',30]];
  }
  const seq=(state.regTasks||[]).length+1;
  return defs.map((d,i)=>{
    const due=new Date(); due.setDate(due.getDate()+d[4]);
    const dueStr=due.getFullYear()+'-'+String(due.getMonth()+1).padStart(2,'0')+'-'+String(due.getDate()).padStart(2,'0');
    return Object.assign({},base,{
      id:uid('TRF-'+new Date().getFullYear()+'-'),
      title:d[0],action:d[1],owner:d[2],priority:d[3],due:d[4]<=3?today():dueStr,
      status:'待执行'
    });
  });
}
/* 下载通用文本/HTML 文件 */
function downloadText(name, content, mime){
  try{
    const blob=new Blob(['\ufeff',content],{type:(mime||'text/plain')+';charset=utf-8'});
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a'); a.href=url; a.download=name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1500);
    toast('已下载：'+name,'success');
  }catch(err){ toast('下载失败：'+err.message,'warn'); }
}

const FORMS = {
  'save-reg-assessment':(f,form)=>{
    const r=state.regulations.find(x=>x.id===f.regId); if(!r) return false;
    /* 1) 保存用户可编辑的影响评估内容 */
    if(f.assessmentText) r.impact=f.assessmentText;
    /* 2) 逐项读取勾选状态与可编辑行动项（FormData 同名 checkbox 只保留勾选值） */
    const checked=new Set(); new FormData(form).forEach((v,k)=>{ if(k.indexOf('conv_')===0) checked.add(k.slice(5)); });
    const items=[]; Object.keys(f).forEach(k=>{ if(k.indexOf('item_')===0) items.push({idx:k.slice(5),text:f[k]}); });
    items.sort((a,b)=>Number(a.idx)-Number(b.idx));
    const chosen=items.filter(x=>checked.has(x.idx)&&x.text);
    /* 3) 按勾选生成任务；同法规同标题已存在则不重复生成 */
    const created=[];
    chosen.forEach(x=>{
      const dup=(state.regTasks||[]).some(t=>t.regId===r.id&&t.title===x.text);
      if(dup) return;
      const due=new Date(); due.setDate(due.getDate()+(r.level==='高'?7:r.level==='中'?15:30));
      const dueStr=due.getFullYear()+'-'+String(due.getMonth()+1).padStart(2,'0')+'-'+String(due.getDate()).padStart(2,'0');
      state.regTasks=state.regTasks||[];
      const t={id:uid('TRF-'+new Date().getFullYear()+'-'),regId:r.id,regTitle:r.title,
        title:x.text,action:x.text,owner:r.owner||'质量保证部',due:dueStr,
        priority:r.level==='高'?'高':r.level==='中'?'中':'低',status:'待执行',created:today(),source:'影响评估转化'};
      state.regTasks.unshift(t); created.push(t);
    });
    /* 4) 法规状态更新 */
    r.status='评估中'; r.due=r.due||today();
    saveState(); closeModal(); render();
    toast(chosen.length
      ? `评估已保存${created.length?`，生成 ${created.length} 条转化任务（勾选 ${chosen.length} 项）`:''}，可在「转化任务」页查看`
      : '评估已保存，本次未勾选任何行动项，未生成任务', chosen.length?'success':'warn');
    return true;
  },
  'submit-regtask-form':(f)=>{
    const r=state.regulations.find(x=>x.id===f.regId);
    state.regTasks=state.regTasks||[];
    state.regTasks.unshift({
      id:uid('TRF-'+new Date().getFullYear()+'-'),
      regId:f.regId,regTitle:r?r.title:'—',
      title:f.title.trim(),action:(f.action||'').trim(),owner:f.owner||'质量保证部',
      due:f.due||today(),priority:f.priority||'中',status:'待执行',created:today(),source:'手动新增'
    });
    saveState(); closeModal(); render(); toast('转化任务已创建：'+f.title.trim(),'success'); return true;
  },
  'reg-judge-form':(f)=>{
    const j=regJudgeOne(f);
    const badge=j.priority==='P0'?'<span class="badge red">P0</span>':j.priority==='P1'?'<span class="badge amber">P1</span>':'<span class="badge">P2</span>';
    const jb=j.judgment==='符合'?'<span class="badge green">符合</span>':j.judgment==='不符合'?'<span class="badge red">不符合</span>':j.judgment==='部分符合'?'<span class="badge amber">部分符合</span>':`<span class="badge">${esc(j.judgment)}</span>`;
    const html=`<div class="note blue" style="margin-bottom:8px">依据来源：${esc(f.source||'用户录入')} · 状态 ${esc(j.status)} · 分类 ${esc(j.natureLabel)} · 判定基准 ${esc(j.status==='已生效'?'可作为判定基准':j.status)}</div>
      <div class="row" style="gap:10px;margin-bottom:12px">${jb}${badge}<span class="small muted">${esc(j.natureLabel)}</span></div>
      <div class="section-title" style="margin-top:0">四级判定</div><p class="small">${esc(j.judgment)} —— ${esc(j.reason)}</p>
      <div class="section-title">差距说明</div><p class="small muted">${esc(j.gap)}</p>
      <div class="section-title">对应体系文件（定位到具体编号/章节）</div><p class="small">${esc(j.target)}</p>
      <div class="section-title">整改措施（P${j.priority==='P0'?'0':j.priority==='P1'?'1':'2'}）</div>
      ${j.actions.map((a,i)=>`<div class="check-item" style="margin-bottom:5px"><span>${i+1}.</span><span class="small">${esc(a)}</span></div>`).join('')}
      <div class="section-title">责任部门 / 验证方式</div><p class="small"><b>${esc(j.owner)}</b> · ${esc(j.verify)}</p>
      <div class="section-title">合规证据清单</div>
      ${j.evidence.map((e,i)=>`<div class="check-item" style="margin-bottom:5px"><span class="mono tiny">E-${String(i+1).padStart(3,'0')}</span><span class="small">${esc(e)}</span><span class="badge">待确认</span></div>`).join('')}
      <div class="note" style="margin-top:10px">本判定由明察规则引擎生成，扫描件/未读到正文一律标「需人工核对」，不臆断符合性；重大结论须由企业法规负责人复核。</div>`;
    window.__regLastJudge=j;
    openModal('明察 · 差距判定结果',html,`<button class="btn ghost" data-act="close-modal">关闭</button><button class="btn" data-act="reg-download-judge">下载判定单（.doc）</button>`);
    return true;
  },
  'reg-break-form':(f)=>{
    const b=regBreakdownClause(f.text,f.clause,f.source);
    if(!b){ toast('条款原文为空，无法拆解','warn'); return false; }
    const ncls={M:'<span class="badge red">M 强制</span>',S:'<span class="badge">S 推荐</span>',G:'<span class="badge blue">G 指导</span>',I:'<span class="badge amber">I 内部加严</span>'};
    const html=`<div class="note blue" style="margin-bottom:8px">条款 ${esc(b.clause)} · 分类 ${ncls[b.nature]||''} · 来源 ${esc(b.source)}</div>
      <div class="section-title" style="margin-top:0">拆解六问</div>
      <div class="table-wrap"><table><thead><tr><th>问题</th><th>拆解结果</th></tr></thead><tbody>
        <tr><td>谁（适用对象）</td><td class="small">${esc(b.who)}</td></tr>
        <tr><td>何时（适用时点）</td><td class="small">${esc(b.when)}</td></tr>
        <tr><td>如何判定（客观标准）</td><td class="small">${esc(b.criteria)}</td></tr>
        <tr><td>证据（文件或记录）</td><td class="small">${esc(b.evidence.join('、'))}</td></tr>
        <tr><td>边界（不适用情形）</td><td class="small">${esc(b.boundary)}</td></tr>
        <tr><td>对应体系文件</td><td class="small">${esc(b.doc)}</td></tr>
      </tbody></table></div>
      <div class="section-title">具体义务（原文拆句）</div>
      ${b.duties.map((d,i)=>`<div class="check-item" style="margin-bottom:5px"><span class="mono tiny">${i+1}</span><span class="small">${esc(d)}</span></div>`).join('')}
      <div class="note" style="margin-top:10px">粒度为中粒度（单条要求，用于差距分析）；“应当”需结合文件层级与语境判断是否强制，不一律当强制。</div>`;
    window.__regLastBreak=b;
    openModal('明察 · 条款拆解结果',html,`<button class="btn ghost" data-act="close-modal">关闭</button><button class="btn" data-act="reg-download-break">下载拆解表（.doc）</button>`);
    return true;
  },
  'reg-brief-form':(f)=>{
    const html=regBuildBriefHtml(f.start,f.end);
    window.__regLastBrief={html,start:f.start,end:f.end};
    const name=`IVD法规简报_${f.start}_至_${f.end}.html`;
    openModal('明察 · 网页版法规简报已生成',`<div class="note blue">期号 ${esc('IVD-WBR-'+new Date().getFullYear()+'-W'+String(regWeekNo(new Date())).padStart(2,'0'))} · 统计周期 ${esc(f.start)} 至 ${esc(f.end)} · 九段结构、原生表格、可打印。</div>
      <p class="small muted">简报已生成并可直接下载为单个自包含 HTML（无外链依赖）。差距章节统一标「需人工核对」，不臆断符合性；归档目录 ${esc(REG_CONFIG.paths.brief_archive)}，邮件按收件人分别单发（静态站不代发）。</p>
      <div style="border:1px solid #e2e8f0;border-radius:8px;padding:10px;max-height:230px;overflow:auto;background:#fff">${html}</div>`,
      `<button class="btn ghost" data-act="close-modal">关闭</button><button class="btn" data-act="reg-download-brief">下载简报 HTML</button>`);
    return true;
  },
  'reg-evidence-form':(f)=>{
    const names=regEvidenceNames(f.req);
    const rows=names.map((e,i)=>[`E-${String(i+1).padStart(3,'0')}`,f.req.slice(0,28),e, /记录|截图/.test(e)?'记录':/报告/.test(e)?'报告':'文件',f.dept||'质量保证部','待确认',`${REG_CONFIG.paths.knowledge_base}\\evidence\\`, '核对后 5 个工作日']);
    const tbl=`<div class="table-wrap"><table><thead><tr><th>证据编号</th><th>对应条款</th><th>证据名称</th><th>类型</th><th>来源部门</th><th>状态</th><th>保存位置</th><th>补建时限</th></tr></thead><tbody>${rows.map(r=>`<tr>${r.map(c=>`<td class="small">${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    window.__regLastEvidence={rows,f};
    openModal('明察 · 合规证据清单',`<div class="note blue" style="margin-bottom:8px">对应要求：${esc(f.req)} · 证据类型遵循 config 枚举（文件/记录/台账/报告/截图/培训记录）。</div>${tbl}
      <div class="note" style="margin-top:10px">状态为「待确认」表示需现场核对；缺口补建动作要具体到文件名与记录名，禁止写「完善资料」。</div>`,
      `<button class="btn ghost" data-act="close-modal">关闭</button><button class="btn" data-act="reg-download-evidence">下载证据清单（.doc）</button>`);
    return true;
  },
  /* ---- 检验数据管理技能 表单处理 ---- */
  'ins-detect-form':(f)=>{
    const r=insIdentifyAll({title:f.title,project:f.project,note:f.note,filename:f.filename});
    window.__insDetect=r;
    closeModal(); render();
    toast(r.needConfirm?'识别存在歧义，请核对候选后人工确认':'已识别 '+r.summary,r.needConfirm?'warn':'success'); return true;
  },
  'ins-judge-form':(f)=>{
    const r=insJudgeOne(f.product,f.key,f.value,f.nominal);
    window.__insJudge=r;
    closeModal(); render();
    if(r.error){ toast(r.error,'warn'); }
    else toast('判定完成：'+r.name+' '+r.judge,r.judge==='合格'?'success':'warn'); return true;
  },
  'ins-contract-form':(f)=>{
    const parseArr=(s)=>{ try{ const a=JSON.parse(s||'[]'); return Array.isArray(a)?a:[]; }catch(e){ return []; } };
    const vals=parseArr(f.valuesJson);
    let anomalies=parseArr(f.anomaliesJson);
    /* 若工作台已判定为需核查，自动并入异常清单（避免遗漏） */
    const jd=window.__insJudge;
    if(jd&&!jd.error&&jd.judge==='需核查'){
      anomalies=anomalies.concat([{product:f.product,stage:f.stage,item:jd.name,cell:'—',standard:jd.standard,measured:String(jd.measured)+(jd.unit||''),judge:'需核查'}]);
    }
    const missing=String(f.missing||'').split(/[,，、\n]/).map(s=>s.trim()).filter(Boolean);
    const c=insBuildContract({product:f.product,productName:f.productName,stage:f.stage,batch:f.batch,inspectDate:f.inspectDate,values:vals,anomalies,missing});
    window.__insContract=c;
    closeModal(); render();
    toast('数据契约已生成：'+c.output_name+'（下载后交给 WorkBuddy 执行回填）','success'); return true;
  },
  'submit-lib-form':(f)=>{
    state.libFiles=state.libFiles||[];
    state.libFiles.unshift({id:uid('LIB-'),name:f.name,kind:f.kind,topic:f.topic,url:f.url.trim(),owner:f.owner,note:f.note,updated:today(),source:'本地登记'});
    saveState(); render(); toast('文件已登记到资料库清单','success'); return true;
  },
  'other-item-form':(f)=>{
    const i=state.complianceItems.find(x=>x.id==='ALCOA-OTHER'); if(!i) return false;
    i.item=f.item.trim()||'其他（自定义检查项）';
    i.detail=f.detail.trim()||'自由填写内容';
    saveState(); closeModal(); render();
    toast('「其他」检查项已更新：'+i.item,'success'); return true;
  },
  'ocr-config-form':(f)=>{
    state.ocrCfg={baseURL:f.baseURL.trim(),key:f.key.trim(),model:f.model.trim()};
    saveState(); closeModal(); render();
    toast(state.ocrCfg.baseURL&&state.ocrCfg.key&&state.ocrCfg.model?'已接入真实视觉模型，后续识别将调用该服务':'配置已清空，继续使用演示识别引擎','success'); return true;
  },
  'inspection-form':(f)=>{
    const r=saveInspection(f);
    if(r.error){ toast(r.error,'warn'); return false; }
    saveState(); render(); toast(`已保存：${r.oos?'判定 OOS，请启动调查':r.oot?'判定 OOT，请关注趋势':'合格'}`,r.oos||r.oot?'warn':'success'); return true;
  },
  'deviation-form':(f)=>{
    const level=f.level==='auto'?smartLevel(f.description):f.level;
    state.deviations.unshift({id:uid('DEV-'+new Date().getFullYear()+'-'),title:f.title,source:f.source,level,status:'待调查',date:today(),owner:f.owner,description:f.description});
    saveState(); render(); toast(`偏差已提交，智能判定等级：${level}`,'success'); return true;
  },
  'chat-form':(f)=>{
    if(!f.q.trim()) return false;
    state.chat.push({role:'user',text:f.q});
    const ans=kbAnswer(f.q); state.chat.push({role:'bot',text:ans.text,cite:ans.cite});
    saveState(); render();
    const w=document.getElementById('chatWindow'); if(w) w.scrollTop=w.scrollHeight;
    return true;
  },
  'submit-reg-form':(f)=>{
    state.regulations.unshift({id:uid('REG-'),title:f.title,source:f.source,date:f.date,level:f.level,domain:f.domain||'注册管理',url:f.url.trim()||'',impact:f.impact||'待评估',status:'待评估',owner:f.owner,due:f.due||today()});
    saveState(); closeModal(); render(); toast('法规情报已登记，等待影响评估','success'); return true;
  },
  'submit-doc-form':(f)=>{
    const dept=(f.dept||'质量保证部');
    const code=uid('SOP-'+dept.slice(0,2)+'-');
    const doc={id:code,title:f.title,dept:dept,type:f.type||'管理规程',version:f.version||'V1.0',status:'草稿',updated:today(),owner:'张工',
      basis:f.basis||'', template:window.__docTemplate||null, basisFiles:window.__docBasisFiles||[]};
    doc.content=buildSopContent(doc);
    state.docs.unshift(doc);
    const usedTpl=!!(doc.template&&doc.template.parsed);
    window.__docTemplate=null; window.__docBasisFiles=[];
    saveState(); closeModal(); navigate('regulatory','体系文件');
    toast('已生成 SOP 草稿 '+code+(usedTpl?'（已套用模板条款）':'')+'，含质量标准与检验方法，点击「查看」可下载/打印','success'); return true;
  },
  'submit-upload-doc':(f)=>{
    const up=window.__uploadDocFile;
    if(!up){ toast('请先选择要上传的文件','warn'); return false; }
    const dept=f.dept||'质量保证部';
    const code=(f.id||'').trim()||uid('SOP-'+dept.slice(0,2)+'-');
    if(state.docs.some(d=>d.id===code)){ toast('文件编号 '+code+' 已存在，请更换后重试','warn'); return false; }
    const title=(f.title||'').trim()||up.name.replace(/\.(doc|docx|pdf)$/i,'');
    const hasParsed=!!(up.content&&up.parsed&&!up.parseError);
    const doc={id:code,title:title,dept:dept,type:f.type||'管理规程',version:(f.version||'V1.0'),
      status:f.status||'草稿',updated:today(),owner:(f.owner||'张工').trim()||'张工',
      source:'uploaded',uploadFile:{name:up.name,size:up.size,type:up.type},
      parsed:up.parsed||null,parseError:up.parseError||''};
    /* 原文基底：docx 解析成功用提取正文，PDF/旧版 .doc 用元数据说明；originalContent 固定保留，修订/下载均基于它 */
    doc.originalContent=hasParsed?up.content:uploadedMetaOnlyContent(up);
    doc.content=doc.originalContent;
    state.docs.unshift(doc);
    window.__uploadDocFile=null;
    saveState(); closeModal(); navigate('regulatory','体系文件');
    toast('已上传并登记 '+code+'（'+(hasParsed?'正文已提取，可在线查看 / 下载 / 发起修订':'已登记元数据，正文请在本地打开')+'）','success'); return true;
  },
  'submit-revise-form':(f)=>{
    const d=state.docs.find(x=>x.id===window.__reviseDocId); if(!d){ toast('未找到目标文件','warn'); return false; }
    state.docRevisions.unshift({id:uid('REV-'),docId:d.id,
      source:'人工发起',sourceTitle:f.clause||'自定义条款',
      conclusion:`修订原因：${f.reason||'（未填写）'}${f.basis?'；依据：'+f.basis:''}`,
      clause:f.clause||'自定义条款',before:f.before||'（原文未提供）',after:f.after,
      reason:f.reason||'人工发起的体系文件修订',status:'待接受',
      proposer:'质量管理员',date:today(),handledAt:'',handler:''});
    if(d.status==='草稿'||d.status==='受控') d.status='修订中';
    saveState(); closeModal(); navigate('regulatory','文件修订');
    toast('已发起修订：'+d.id+' '+f.clause+'，请在「文件修订」中核对并接受','success'); return true;
  },
  'submit-capa-form':(f)=>{
    state.capas.unshift({id:uid('CAPA-'+new Date().getFullYear()+'-'),devId:f.devId,action:f.action,owner:f.owner,due:f.due,status:'待执行',effectiveness:''});
    const dev=state.deviations.find(d=>d.id===f.devId); if(dev && dev.status!=='已关闭') dev.status='CAPA 中';
    saveState(); closeModal(); navigate('improvement','CAPA'); toast('CAPA 已创建并进入执行跟踪','success'); return true;
  },
  'submit-supplier-form':(f)=>{
    const q=Number(f.quality),d=Number(f.delivery),r=Number(f.response),score=q*.4+d*.3+r*.3;
    state.suppliers.unshift({id:uid('SUP-'),name:f.name,category:f.category,quality:q,delivery:d,response:r,risk:score<70?'高':score<80?'中':'低',auditDate:f.auditDate});
    saveState(); closeModal(); render(); toast('供应商已录入，系统自动评估风险等级','success'); return true;
  },
  'submit-audit-form':(f)=>{
    state.audits.unshift({id:uid('AUD-'+new Date().getFullYear()+'-'),title:f.title,scope:f.scope,date:f.date,status:'计划中',findings:0,closed:0});
    saveState(); closeModal(); render(); toast('内审计划已创建，检查表可由内审 Agent 生成','success'); return true;
  },
  'submit-training-form':(f)=>{
    state.trainings.unshift({id:uid('TRN-'),role:f.role,course:f.course,hours:Number(f.hours),status:'未开始',due:f.due,score:0});
    saveState(); closeModal(); render(); toast('培训任务已创建','success'); return true;
  },
  'agent-run':(f,form)=>{
    const id=form.dataset.agent;
    const def=AGENTS[id];
    if(!def){ toast('未找到对应 Agent','warn'); return false; }
    runAgent(id, f);
    return true;
  }
};

/* 全局搜索 */
function doSearch(q){
  q=String(q||'').trim().toLowerCase(); if(!q) return;
  const sources=[
    {name:'法规情报',route:'regulatory',tab:'法规情报',items:state.regulations.map(x=>[x.id,x.title])},
    {name:'体系文件',route:'regulatory',tab:'体系文件',items:state.docs.map(x=>[x.id,x.title])},
    {name:'偏差',route:'improvement',tab:'偏差管理',items:state.deviations.map(x=>[x.id,x.title])},
    {name:'CAPA',route:'improvement',tab:'CAPA',items:state.capas.map(x=>[x.id,x.action])},
    {name:'供应商',route:'supply',tab:'供应商质量',items:state.suppliers.map(x=>[x.id,x.name])},
    {name:'知识库',route:'audit',tab:'智能问答',items:state.kb.map(x=>[x.id,x.title])},
    {name:'检验记录',route:'inspection',tab:'检验数据录入',items:state.inspections.map(x=>[x.id,x.sample+' '+x.item])}
  ];
  const hits=[];
  sources.forEach(s=>s.items.forEach(([id,txt])=>{ if((id+' '+txt).toLowerCase().includes(q)) hits.push({...s,id,txt}); }));
  openModal('搜索结果 · '+esc(q),hits.length?hits.slice(0,20).map(h=>`<button class="agent-chip" data-act="search-jump" data-route="${h.route}" data-tab="${esc(h.tab)}">
      <span class="mini-dot"></span><span><b>[${esc(h.name)}] ${esc(h.id)}</b><small>${esc(h.txt)}</small></span><span class="arrow">›</span></button>`).join(''):'<div class="empty">未找到匹配记录</div>');
}

/* 事件绑定 */
document.addEventListener('click',(e)=>{
  const modalLayer=document.getElementById('modalLayer');
  if(e.target===modalLayer){ closeModal(); return; }
  const el=e.target.closest('[data-act]'); if(!el) return;
  const act=el.dataset.act; if(!act) return;
  if(ACTIONS[act]){ e.preventDefault(); ACTIONS[act](el,e); }
});
document.addEventListener('change',(e)=>{
  const el=e.target, act=el.dataset.act; if(!act) return;
  if(act==='ocr-photo'){
    const file=el.files&&el.files[0]; if(!file) return;
    if(!/^image\//.test(file.type)){ toast('请选择图片文件（JPG / PNG）','warn'); return; }
    if(file.size>8*1024*1024){ toast('图片请小于 8MB','warn'); return; }
    const fr=new FileReader();
    fr.onload=()=>{
      window.__ocrPhoto=fr.result;
      window.__ocrData=null;
      const pv=document.getElementById('ocrPreview');
      if(pv){
        pv.style.display='flex';
        pv.innerHTML=`<img src="${fr.result}" alt="检验数据照片"><div class="ocr-fileinfo small muted">${esc(file.name)} · ${(file.size/1024).toFixed(0)} KB</div>`;
      }
      const rb=document.getElementById('ocrRunBtn'); if(rb) rb.disabled=false;
      const box=document.getElementById('ocrResult'); if(box) box.innerHTML='';
      toast('照片已就绪，点击「开始 AI 识别」','success');
    };
    fr.onerror=()=>toast('照片读取失败，请重试','warn');
    fr.readAsDataURL(file);
    return;
  }
  if(act==='doc-template'){
    const file=el.files&&el.files[0]; if(!file) return;
    if(!/\.(doc|docx)$/i.test(file.name)){ toast('起草模板仅支持 Word 格式（.doc / .docx）','warn'); return; }
    window.__docTemplate={name:file.name,size:file.size};
    const n=document.getElementById('docTemplateName');
    if(n) n.textContent='正在解析模板 '+file.name+' …';
    if(/\.docx$/i.test(file.name)){
      readDocxText(file).then(r=>{
        if(r.error){ window.__docTemplate={name:file.name,size:file.size,parseError:r.error};
          if(n) n.textContent='已选 '+file.name+'（无法解析：'+r.error+'；仍按平台结构起草）';
          toast('模板内容未能解析（'+r.error+'），将按平台标准结构起草','warn');
        } else {
          window.__docTemplate={name:file.name,size:file.size,parsed:r,text:r.text};
          const hc=(r.blocks||[]).filter(b=>b.type==='p'&&isSopHeading(b.text)).length;
          if(n) n.textContent='✓ 已解析 '+file.name+'：'+(r.blocks||[]).length+' 个内容块 / '+hc+' 个条款 · '+r.text.length+' 字';
          toast('模板已解析：'+hc+' 个条款将用于起草','success');
        }
      });
    } else {
      if(n) n.textContent='已选 '+file.name+'（旧版 .doc 无法在浏览器解析，建议另存为 .docx；仍按平台结构起草）';
      toast('旧版 .doc 请另存为 .docx 以启用模板解析','warn');
    }
    return;
  }
  if(act==='upload-doc-file'){
    const file=el.files&&el.files[0]; if(!file) return;
    if(!/\.(doc|docx|pdf)$/i.test(file.name)){ toast('体系文件仅支持 Word / PDF 格式（.doc / .docx / .pdf）','warn'); return; }
    window.__uploadDocFile={name:file.name,size:file.size,type:file.type};
    const n=document.getElementById('uploadDocFileName');
    const titleInput=document.querySelector('form[data-form="submit-upload-doc"] input[name="title"]');
    if(titleInput&&!titleInput.value) titleInput.value=file.name.replace(/\.(doc|docx|pdf)$/i,'');
    if(/\.docx$/i.test(file.name)){
      if(n) n.textContent='正在解析 '+file.name+' …';
      readDocxText(file).then(r=>{
        if(r.error){ window.__uploadDocFile.parseError=r.error;
          if(n) n.textContent='✓ 已选 '+file.name+'（正文解析失败：'+r.error+'，仍可登记）';
        } else {
          window.__uploadDocFile.content=buildUploadedDocContent(file.name,r);
          window.__uploadDocFile.parsed=r;
          const hc=(r.blocks||[]).filter(b=>b.type==='p'&&isSopHeading(b.text)).length;
          if(n) n.textContent='✓ 已解析 '+file.name+'：'+(r.blocks||[]).length+' 个内容块 / '+hc+' 个条款 · '+r.text.length+' 字';
          toast('正文已提取，共 '+r.text.length+' 字，可在线查看与下载','success');
        }
      });
    } else {
      if(n) n.textContent='✓ 已选 '+file.name+(/\.pdf$/i.test(file.name)?'（PDF 仅登记元数据，正文请在本地打开）':'（旧版 .doc 请另存为 .docx 以提取正文）');
      toast('文件已就绪（'+file.name+'），登记后可纳入修订台账','success');
    }
    return;
  }
  if(act==='doc-basis'){
    const fs=[...(el.files||[])];
    const bad=fs.find(f=>!/\.(doc|docx|pdf)$/i.test(f.name));
    if(bad){ toast('编制依据仅支持 Word / PDF 格式','warn'); return; }
    window.__docBasisFiles=fs.map(f=>({name:f.name,size:f.size}));
    const n=document.getElementById('docBasisNames');
    if(n) n.textContent=fs.length?('已上传 '+fs.length+' 个文件：'+fs.map(f=>f.name).join('、')):'未上传依据文件';
    /* 逐个解析 docx 依据文件正文，供起草提取关键指标 */
    fs.filter(f=>/\.docx$/i.test(f.name)).forEach(file=>{
      readDocxText(file).then(r=>{
        const rec=window.__docBasisFiles.find(x=>x.name===file.name);
        if(rec){ if(!r.error){rec.parsed=r;rec.text=r.text;} else rec.parseError=r.error; }
        if(n) n.textContent=window.__docBasisFiles.map(x=>x.name+(x.text?' ✓已解析':x.parseError?'（解析失败）':'')).join('、');
      });
    });
    toast('已登记 '+fs.length+' 个编制依据文件（Word 文件将自动提取正文）','success');
    return;
  }
  if(act==='audit-doc'){
    state.auditDocId=el.value; saveState(); render();
    const d=state.docs.find(x=>x.id===el.value);
    toast('审核对象已设为：'+(d?d.title:el.value),'success');
    return;
  }
  const filters={
    'filter-reg-domain':v=>window.__regDomain=v,
    'filter-reg-level':v=>window.__regLevel=v,
    'filter-reg-status':v=>window.__regStatus=v,
    'filter-sup-risk':v=>window.__supRisk=v,
    'filter-spc':v=>{window.__spcItem=v;render();},
    'filter-lib-kind':v=>{window.__libKind=v;render();}
  };
  if(filters[act]){ filters[act](el.value); if(act!=='filter-spc') render(); }
});
document.addEventListener('submit',(e)=>{
  const form=e.target.closest('[data-form]'); if(!form) return;
  e.preventDefault();
  const data={}; new FormData(form).forEach((v,k)=>data[k]=String(v).trim());
  const fn=FORMS[form.dataset.form]; if(fn && fn(data,form)!==false && !form.closest('.modal')) form.reset();
});
document.getElementById('globalSearch').addEventListener('keydown',(e)=>{ if(e.key==='Enter'){ e.preventDefault(); doSearch(e.target.value); } });
if(window.addEventListener) window.addEventListener('error',(e)=>{ if(e&&e.message&&typeof toast==='function') toast('运行异常：'+e.message,'warn'); });

render();
