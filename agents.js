/* Agent 运行引擎：六大领域全部 Agent 的注册、运行与采纳入库 */
const AGENTS = {};
function registerAgent(def){ AGENTS[def.id] = def; }
function f(name, label, opts={}){
  return Object.assign({ name, label, type:'text' }, opts);
}
function sec(t, inner){ return `<div class="section-title" style="margin-top:16px">${t}</div>${inner}`; }
function steps(items){
  return items.map((s,i)=>`<div class="check-item" style="margin-bottom:7px"><span>${i+1}.</span><span>${esc(s)}</span></div>`).join('');
}
function kvRow(k,v){ return `<div class="row small"><span class="muted">${esc(k)}</span><b>${esc(v)}</b></div>`; }

/* 可复用的判定/生成逻辑 */
function saveInspection(d){
  const values=String(d.values).split(/[,，\s]+/).map(Number).filter(n=>isFinite(n));
  if(values.length<3) return {error:'请至少提供 3 个实测值'};
  const lower=Number(d.lower), upper=Number(d.upper), mean=avg(values);
  const oos=values.some(v=>v<lower||v>upper);
  const oot=!oos && values.some(v=>Math.abs(v-mean)/mean>0.02);
  const rec={id:uid('INSP-'+new Date().getFullYear().toString().slice(2)),sample:d.sample,item:d.item,unit:d.unit||'%',lower,upper,values,date:d.date||today(),analyst:d.analyst||'—',result:oos?'OOS':oot?'OOT':'合格'};
  state.inspections.unshift(rec);
  return {rec, mean, oos, oot};
}
function createDeviation(d, level, source){
  const id=uid('DEV-'+new Date().getFullYear()+'-');
  state.deviations.unshift({id,title:d.title||d.item||'未命名偏差',source:source||d.source||'其他',level,status:'待调查',date:today(),owner:d.owner||'张工',description:d.description||d.desc||''});
  return id;
}
function supplierRisk(q,dl,rp){
  const score=Math.round(q*.4+dl*.3+rp*.3);
  return {score, risk:score<70?'高':score<80?'中':'低'};
}
function brainInsights(){
  const t=state.trends[state.trends.length-1];
  const high=state.suppliers.filter(s=>s.risk==='高').length;
  const open=state.deviations.filter(d=>d.status!=='已关闭').length;
  const out=[];
  if(open) out.push({lv:'red',t:`${open} 项在办偏差尚未闭环`,d:'优先完成重大偏差的调查与 CAPA 有效性验证，未闭环前相关批次暂缓放行。'});
  if(high) out.push({lv:'amber',t:`${high} 家高风险供应商`,d:'触发风险升级：限定采购批次、启动专项现场审计并跟踪整改。'});
  const bad=state.stability.find(s=>s.status==='关注');
  if(bad) out.push({lv:'amber',t:`${bad.product} 稳定性呈下降趋势`,d:'建议增加 24 月考察点，复核包装阻隔性能与贮存条件。'});
  out.push({lv:'green',t:`CAPA 按期完成率 ${t.capaOnTime}%`,d:'持续高于 90% 目标，建议将跨部门跟踪机制固化为标准流程。'});
  return out;
}

/* ---------- 各 Agent 定义 ---------- */
[
{
  id:'reg-intel', cluster:'reg', name:'法规情报 Agent',
  desc:'追踪 NMPA / FDA / ISO 13485 更新，评估影响并生成转化任务',
  fields:[ f('title','法规 / 指南名称',{required:true,full:true,placeholder:'如 无菌药品附录修订稿'}),
    f('source','发布机构',{type:'select',options:['NMPA','FDA','ISO','药典委','其他'],value:'NMPA'}),
    f('date','发布日期',{type:'date',value:today()}), f('owner','责任部门',{value:'法规事务'}) ],
  run(d){
    const lv=/无菌|召回|数据完整性|不良事件|重大/.test(d.title)?'高':/指南|问答|附录|原则/.test(d.title)?'中':'低';
    const days=lv==='高'?3:lv==='中'?10:30;
    const affected=state.docs.slice(0,3).map(x=>x.id+' '+x.title);
    const acts=lv==='高'?['立即启动影响评估并通报管理层','识别受影响 SOP / 记录模板并发起变更','组织相关部门培训与考核','必要时启动偏差与风险评估']:
      lv==='中'?['纳入季度法规评审计划','评估文件与流程影响并更新清单','跟踪正式稿发布']:
      ['登记备案，纳入年度法规清单一并复核'];
    const html=`<div class="row"><b>影响级别判定</b>${levelBadge(lv)}</div><p class="small muted">基于法规主题关键词与现行体系覆盖度评估。</p>`
      +sec('可能影响文件',affected.map(a=>`<div class="check-item" style="margin-bottom:6px"><span>${esc(a)}</span></div>`).join(''))
      +sec('建议行动项',steps(acts))
      +sec('时限建议',kvRow('完成转化任务时限',`${days} 个工作日内`));
    return {html, adopt:{label:'登记为法规情报任务'}};
  },
  adopt(d,extra){
    const dom=/IVDR|FDA|欧盟|CE/.test(d.title)?'国际法规':/医保|集采|支付|收费|DRG|DIP/.test(d.title)?'支付与集采':/UDI|编码|追溯/.test(d.title)?'质量合规':'注册管理';
    state.regulations.unshift({id:uid('REG-'),title:d.title,source:d.source,date:d.date||today(),level:extra.level,domain:dom,impact:'由法规情报 Agent 自动评估生成，待人工确认',status:'待评估',owner:d.owner||'法规事务',due:today()});
    return '法规情报任务已登记，进入影响评估队列';
  },
  runExtra(d){ return {level:/无菌|召回|数据完整性|不良事件|重大/.test(d.title)?'高':/指南|问答|附录|原则/.test(d.title)?'中':'低'}; }
},
{
  id:'doc-agent', cluster:'reg', name:'体系文件 Agent',
  desc:'按文件类型生成 SOP 起草大纲与初稿，辅助修订与归档',
  fields:[ f('title','文件名称',{required:true,full:true}),
    f('dept','归口部门',{type:'select',options:['质量保证部','质量控制部','生产部','研发部','采购部','IT 组'],value:'质量保证部'}),
    f('type','文件类型',{type:'select',options:['管理规程','操作规程','记录模板','技术标准'],value:'管理规程'}),
    f('basis','编制依据',{full:true,value:'现行 GMP、ISO 13485 及内部质量体系要求'}) ],
  run(d){
    const map={
      '管理规程':['目的：规范管理要求，确保合规','适用范围：覆盖部门与活动','职责：归口 / 执行 / QA 分工','管理要求与流程','偏差与变更处理','记录与归档'],
      '操作规程':['目的与适用设备 / 场景','操作前准备与检查','操作步骤（分步）','异常处置','清洁与维护','运行记录填写'],
      '记录模板':['表头要素：编号 / 版本 / 日期 / 人员','填写要求与数据来源','复核与批准要求','更正规范（划线 + 签注）','保存期限与归档位置'],
      '技术标准':['适用产品与规格','质量属性清单','检测方法与仪器','限度与判定规则','取样与复试规则']
    };
    const html=`<div class="row"><span class="badge blue">${esc(d.type)}</span><span class="badge gray">${esc(d.dept)}</span></div>`
      +sec('起草大纲（可直接采纳为草稿）',steps(map[d.type]||map['管理规程']))
      +sec('编制依据',`<p class="small muted">${esc(d.basis||'—')}</p>`)
      +`<div class="note blue" style="margin-top:14px">采纳后将生成 V1.0 草稿并进入审阅流程；关键判定条款建议由 SME 与 QA 双重确认。</div>`;
    return {html, adopt:{label:'保存为 SOP 草稿'}};
  },
  adopt(d){
    state.docs.unshift({id:uid('SOP-'+(d.dept||'QA').slice(0,2)+'-'),title:d.title,dept:d.dept,version:'V1.0',status:'草稿',updated:today(),owner:'张工'});
    return 'SOP 草稿已保存，状态：草稿';
  }
},
{
  id:'compliance', cluster:'reg', name:'合规审核 Agent',
  desc:'对照 ALCOA+ 九项原则审核记录，输出结论与整改建议',
  fields:[ f('scope','审核对象',{type:'select',options:['批生产记录','检验原始记录','培训记录','电子数据与审计追踪'],value:'批生产记录'}),
    f('range','审核范围',{type:'select',options:['本月新增记录','本季度记录','指定批次'],value:'本月新增记录'}) ],
  run(d){
    const base=state.complianceItems;
    const riskMap={'批生产记录':[2],'检验原始记录':[2,4],'培训记录':[5],'电子数据与审计追踪':[2,4]};
    const riskIdx=riskMap[d.scope]||[];
    const rows=base.map((it,i)=>({...it, ok:!riskIdx.includes(i)}));
    const fail=rows.filter(r=>!r.ok);
    const html=`<div class="row"><b>审核对象</b><span class="badge blue">${esc(d.scope)}</span><span class="badge gray">${esc(d.range)}</span></div>`
      +sec('ALCOA+ 逐项检查',rows.map(r=>`<div class="check-item" style="margin-bottom:6px;${r.ok?'':'border-color:#f0c9c5;background:#fdeceb'}">
        <span class="dot" style="color:${r.ok?'#1e7d53':'#c0392b'};margin-top:6px"></span><span><b>${esc(r.item)}</b><br><span class="tiny muted">${esc(r.detail)}</span></span></div>`).join(''))
      +sec('审核结论',fail.length?`<div class="note">发现 ${fail.length} 项待整改：${fail.map(x=>x.item).join('、')}。建议补录说明、开展专项培训并在下月复核。</div>`
        :'<div class="note blue">全部符合 ALCOA+ 要求，记录质量良好。</div>');
    return {html};
  }
},
{
  id:'data-integrity', cluster:'reg', name:'数据完整性 Agent',
  desc:'审计追踪与电子数据自检，识别高风险变更与共享账号',
  fields:[ f('system','目标系统',{type:'select',options:['LIMS','色谱数据系统（CDS）','ERP','温湿度监控系统'],value:'LIMS'}),
    f('period','检查周期',{type:'select',options:['近 7 天','近 30 天','本季度'],value:'近 30 天'}) ],
  run(d){
    const n={'近 7 天':12,'近 30 天':46,'本季度':138}[d.period]||30;
    const html=`<div class="row"><b>${esc(d.system)} · ${esc(d.period)}</b><span class="badge green">审计追踪已开启</span></div>`
      +sec('自检结果',kvRow('审计追踪覆盖率','100%')+kvRow('数据变更条数',String(n))+kvRow('共享账号','0（符合 21 CFR Part 11）')+kvRow('高风险变更','1 条（结果修改，待批审核复核）'))
      +sec('建议',steps(['在批记录审核时逐条复核高风险数据变更','每季度抽查一次审计追踪并留存记录','对关键系统权限矩阵年度复核']));
    return {html};
  }
},
{
  id:'lab-entry', cluster:'lab', name:'检验数据 Agent',
  desc:'原始记录结构化录入与即时判定（OOS / OOT / 合格）',
  fields:[ f('sample','样品编号',{required:true,placeholder:'Batch-261201'}), f('item','检验项目',{required:true,placeholder:'含量测定'}),
    f('lower','标准下限',{type:'number',required:true,value:95}), f('upper','标准上限',{type:'number',required:true,value:105}),
    f('values','实测值（逗号分隔）',{required:true,full:true,placeholder:'99.2,98.8,100.1,99.6'}),
    f('analyst','检验人',{value:'李工'}) ],
  run(d){
    const values=String(d.values).split(/[,，\s]+/).map(Number).filter(n=>isFinite(n));
    if(values.length<3) return {html:'<div class="note">请至少提供 3 个实测值。</div>'};
    const lower=Number(d.lower),upper=Number(d.upper),mean=avg(values);
    const oos=values.some(v=>v<lower||v>upper), oot=!oos&&values.some(v=>Math.abs(v-mean)/mean>0.02);
    const html=`<div class="row"><b>${esc(d.sample)} · ${esc(d.item)}</b>${statusBadge(oos?'OOS':oot?'OOT':'合格')}<span class="badge gray">n=${values.length}</span></div>`
      +sec('录入明细',`<table><thead><tr><th>#</th><th>实测值</th><th>判定</th></tr></thead><tbody>${
        values.map((v,i)=>`<tr><td>${i+1}</td><td class="mono">${v}</td><td>${(v<lower||v>upper)?'<span class="badge red">超标准</span>':Math.abs(v-mean)/mean>0.02?'<span class="badge amber">超趋势</span>':'<span class="badge green">正常</span>'}</td></tr>`).join('')}</tbody></table>`)
      +sec('汇总',kvRow('均值',String(round(mean,2)))+kvRow('判定结论',oos?'OOS，建议启动实验室调查':oot?'OOT，建议关注趋势并评估':'合格'))
      +(oos||oot?sec('后续动作','<p class="small muted">采纳后将写入检验台账，并可在「OOS / OOT 调查」中一键创建偏差。</p>'):'');
    return {html, adopt:{label:'写入检验台账'}};
  },
  adopt(d){
    const r=saveInspection(d); if(r.error) return r.error;
    return `已写入检验记录 ${r.rec.id}（${r.rec.result}）`;
  }
},
{
  id:'spc', cluster:'lab', name:'质量分析 Agent',
  desc:'SPC 控制图自动绘制、过程能力计算与失控点识别',
  fields:[ f('item','分析项目',{type:'select',options:[...new Set(state.inspections.map(r=>r.item))]}) ],
  run(d){
    const vals=state.inspections.filter(r=>r.item===d.item).flatMap(r=>r.values);
    if(!vals.length) return {html:'<div class="note">该项目暂无检验数据。</div>'};
    const mean=avg(vals), sd=Math.sqrt(vals.reduce((a,b)=>a+(b-mean)**2,0)/(vals.length-1||1));
    const out=vals.filter(v=>Math.abs(v-mean)>3*sd);
    const rec=state.inspections.find(r=>r.item===d.item);
    const cp=sd?round((rec.upper-rec.lower)/(6*sd),2):'—';
    const cpk=sd?round(Math.min((mean-rec.lower)/(3*sd),(rec.upper-mean)/(3*sd)),2):'—';
    const html=`<div class="row"><b>${esc(d.item)}</b><span class="badge ${out.length?'red':'green'}">${out.length?out.length+' 个失控点':'过程受控'}</span></div>`
      +sec('统计汇总',kvRow('样本数',String(vals.length))+kvRow('均值 X̄',String(round(mean,3)))+kvRow('标准差 σ',String(round(sd,4)))+kvRow('Cp / Cpk',`${cp} / ${cpk}`))
      +sec('结论',`<p class="small muted">${cpk!=='—'&&cpk<1.33?'过程能力不足 1.33，建议分析均值偏移原因并收紧工艺控制。':'过程能力满足要求，保持现行控制策略。'}${out.length?' 存在失控点，建议按 OOS 流程调查。':''}</p>`)
      +sec('后续',`<p class="small muted">完整控制图见「检验与数据 → SPC 质量分析」。</p>`);
    return {html};
  }
},
{
  id:'oos', cluster:'lab', name:'OOS / OOT Agent',
  desc:'超标 / 超趋势智能判定，一键生成五步调查路径',
  fields:[ f('id','检验记录',{type:'select',options:state.inspections.filter(r=>r.result==='OOS'||r.result==='OOT').map(r=>[r.id,`${r.id} · ${r.sample} ${r.item}（${r.result}）`])}) ],
  run(d){
    const r=state.inspections.find(x=>x.id===d.id);
    if(!r) return {html:'<div class="note">当前无 OOS / OOT 记录。</div>'};
    const html=`<div class="row"><b>${esc(r.sample)} · ${esc(r.item)}</b>${statusBadge(r.result)}</div>`
      +sec('异常数据',`<p class="small mono">${r.values.join(', ')}　<span class="muted">标准 ${r.lower} ~ ${r.upper}</span></p>`)
      +sec('调查路径',steps(investigationPath('oos',`${r.sample} / ${r.item}`)));
    return {html, adopt:{label:'创建偏差单'}};
  },
  adopt(d){
    const r=state.inspections.find(x=>x.id===d.id); if(!r) return '未找到对应检验记录';
    const id=createDeviation({title:`${r.sample} ${r.item} ${r.result} 调查`,source:'QC 实验室',owner:'李工',description:`检验记录 ${r.id} 判定为 ${r.result}，实测值 ${r.values.join(', ')}。`},r.result==='OOS'?'主要':'次要');
    return '已创建偏差 '+id;
  }
},
{
  id:'stability', cluster:'lab', name:'稳定性研究 Agent',
  desc:'稳定性趋势分析与货架期外推预警',
  fields:[ f('id','稳定性批次',{type:'select',options:state.stability.map(s=>[s.id,`${s.product}（${s.batch}）`])}) ],
  run(d){
    const s=state.stability.find(x=>x.id===d.id); if(!s) return {html:'<div class="note">未找到批次。</div>'};
    const slope=(s.values[s.values.length-1]-s.values[0])/18;
    const limit=parseFloat(s.spec.replace(/[^\d.]/g,''));
    const months=slope<0?round((s.values[0]-limit)/(-slope),1):'—';
    const html=`<div class="row"><b>${esc(s.product)}</b>${statusBadge(s.status)}<span class="badge gray">${esc(s.batch)}</span></div>`
      +sec('趋势分析',kvRow('18 月实测',s.values[s.values.length-1]+'%')+kvRow('下降斜率',round(slope,3)+'% / 月')+kvRow('货架期外推',months+' 个月（至规格下限）'))
      +sec('建议',steps(s.status==='关注'?['增加 24 月考察点并提前送检','复核包装阻隔性能与贮存条件','必要时与法规部门沟通标签贮存声明']:['维持现行考察计划，按周期继续取样']));
    return {html};
  }
},
{
  id:'deviation', cluster:'improve', name:'偏差管理 Agent',
  desc:'偏差智能分类分级，生成调查路径与影响评估初稿',
  fields:[ f('title','偏差标题',{required:true,full:true}),
    f('source','来源',{type:'select',options:['生产现场','QC 实验室','仓储','包装','市场反馈','其他'],value:'生产现场'}),
    f('owner','责任人',{value:'张工'}),
    f('description','偏差描述',{type:'textarea',required:true,full:true}) ],
  run(d){
    const lv=smartLevel(d.description+' '+d.title);
    const html=`<div class="row"><b>智能分级</b>${levelBadge(lv)}<span class="badge gray">${esc(d.source)}</span></div>
      <p class="small muted">依据描述关键词与影响范围判定；重大偏差须 24 小时内上报。</p>`
      +sec('调查路径',steps(investigationPath('dev',d.title)))
      +sec('影响评估初稿',`<p class="small muted">受影响对象：${esc(d.description.slice(0,60))}…；建议评估产品质量影响、已放行批次与体系文件符合性，重大偏差需召回研判。</p>`);
    return {html, adopt:{label:'登记偏差'}};
  },
  adopt(d,extra){
    const id=createDeviation(d,extra.level,d.source);
    return '偏差已登记 '+id+'（'+extra.level+'）';
  },
  runExtra(d){ return {level:smartLevel((d.description||'')+' '+(d.title||''))}; }
},
{
  id:'capa', cluster:'improve', name:'CAPA Agent',
  desc:'纠正预防措施智能生成、执行跟踪与有效性验证建议',
  fields:[ f('devId','关联偏差',{type:'select',options:[['—','不关联']].concat(state.deviations.map(x=>[x.id,x.id+' '+x.title]))}),
    f('problem','问题描述',{type:'textarea',required:true,full:true}),
    f('owner','责任人',{value:'张工'}), f('due','完成期限',{type:'date',value:today()}) ],
  run(d){
    const p=d.problem||'';
    const sys=/系统|软件|数据|记录/.test(p), person=/培训|操作|意识/.test(p), doc=/文件|SOP|规程/.test(p);
    const corr=sys?'修订系统配置并开展数据专项核查':doc?'修订相关文件并重新发布培训':person?'开展专项培训与实操考核':'实施纠正并验证效果';
    const prev=sys?'增加变更控制与权限复核机制':doc?'建立文件年度回顾机制':person?'将要求纳入岗位能力矩阵与年度培训计划':'纳入内审检查项定期跟踪';
    const html=`<div class="row"><b>CAPA 建议</b>${d.devId&&d.devId!=='—'?`<span class="badge blue">关联 ${esc(d.devId)}</span>`:''}</div>`
      +sec('纠正措施',steps([corr,'完成后 1 个月内开展首轮效果确认']))
      +sec('预防措施',steps([prev,'纳入趋势监测，季度回顾']))
      +sec('有效性验证方式',`<p class="small muted">趋势数据对比（连续 30 天无同类问题）＋ 抽样检查 ＋ 下次内审确认；验证不通过自动回退原因分析。</p>`);
    return {html, adopt:{label:'创建 CAPA'}};
  },
  adopt(d){
    state.capas.unshift({id:uid('CAPA-'+new Date().getFullYear()+'-'),devId:(d.devId==='—'?'—':d.devId),action:'纠正：'+(d.problem||'').slice(0,50)+'…；预防：机制固化与培训',owner:d.owner,due:d.due,status:'待执行',effectiveness:''});
    const dev=state.deviations.find(x=>x.id===d.devId); if(dev&&dev.status!=='已关闭') dev.status='CAPA 中';
    return 'CAPA 已创建并进入执行跟踪';
  }
},
{
  id:'nc', cluster:'improve', name:'不合格品 Agent',
  desc:'隔离 / 返工 / 报废 / 让步接收处置建议与台账登记',
  fields:[ f('item','不合格项描述',{required:true,full:true}), f('qty','数量',{value:'待评估'}),
    f('level','等级',{type:'select',options:['次要','主要','重大'],value:'主要'}) ],
  run(d){
    const detail=d.level==='重大'?['立即隔离并冻结全部库存','启动批次影响评估与召回研判','QA 与管理层联合批准处置方案']:
      ['隔离待验，防止非预期使用','复测 / 全检确认不合格范围','评估返工可行性；不可返工则报废','批准后更新台账并关联 CAPA'];
    const html=`<div class="row"><b>处置建议</b>${levelBadge(d.level)}<span class="badge gray">${esc(d.qty||'—')}</span></div>`
      +sec('处置流程',steps(detail))+`<div class="note" style="margin-top:12px">最终处置方式须经 QA 负责人批准并留痕。</div>`;
    return {html, adopt:{label:'登记不合格品'}};
  },
  adopt(d){
    state.nonconformities.unshift({id:uid('NC-'+new Date().getFullYear()+'-'),item:d.item,qty:d.qty||'待评估',level:d.level,status:'隔离中',suggestion:'由不合格品 Agent 生成：隔离 → 确认 → 处置批准 → 关闭',date:today()});
    return '不合格品已登记并进入隔离待验';
  }
},
{
  id:'change', cluster:'improve', name:'变更控制 Agent',
  desc:'变更影响分析自动化、验证任务智能分解与跟踪',
  fields:[ f('title','变更标题',{required:true,full:true}),
    f('type','变更类型',{type:'select',options:['设备变更','系统变更','供应商变更','工艺变更','文件变更'],value:'设备变更'}),
    f('description','变更说明',{type:'textarea',required:true,full:true}) ],
  run(d){
    const extra=[];
    if(d.type==='设备变更') extra.push('完成 IQ / OQ / PQ 再确认与校准');
    if(d.type==='系统变更') extra.push('执行 CSV 验证、接口回归与权限矩阵复核');
    if(d.type==='供应商变更') extra.push('完成供应商评估、样品检验与稳定性对比');
    if(d.type==='工艺变更') extra.push('完成工艺验证与连续三批确认');
    const html=`<div class="row"><b>影响分析</b><span class="badge blue">${esc(d.type)}</span></div>`
      +sec('影响对象',`<div class="row"><span class="badge teal">体系文件</span><span class="badge amber">验证状态</span><span class="badge purple">人员培训</span><span class="badge gray">记录模板</span></div>`)
      +sec('任务分解',steps(['① 变更申请与风险分级','② 影响评估（文件 / 验证 / 培训 / 供应商）'].concat(extra.length?[extra[0]]:[]).concat(['④ 执行与记录','⑤ 关闭评估与效果培训'])))
      +`<div class="note blue" style="margin-top:12px">建议期限：影响评估 5 个工作日，整体关闭 30 个工作日内。</div>`;
    return {html, adopt:{label:'创建变更单'}};
  },
  adopt(d){
    state.changes.unshift({id:uid('CHG-'+new Date().getFullYear()+'-'),title:d.title,type:d.type,status:'评估中',owner:'工程部',date:today(),impact:'由变更控制 Agent 自动生成影响分析，待人工补充确认',tasks:'① 申请 ② 影响评估 ③ 验证 ④ 执行 ⑤ 关闭'});
    return '变更单已创建，进入影响评估';
  }
},
{
  id:'supplier', cluster:'supply', name:'供应商质量 Agent',
  desc:'绩效评分与风险评级、审计计划智能生成',
  fields:[ f('name','供应商名称',{required:true,full:true}),
    f('category','类别',{type:'select',options:['关键原料','辅料','原料','内包材','外包材','设备服务'],value:'原料'}),
    f('quality','质量得分',{type:'number',value:80}), f('delivery','交付得分',{type:'number',value:80}), f('response','响应得分',{type:'number',value:80}) ],
  run(d){
    const r=supplierRisk(Number(d.quality),Number(d.delivery),Number(d.response));
    const freq=r.risk==='高'?'每半年一次现场审计 + 飞行检查':r.risk==='中'?'每年一次现场审计 + 季度复盘':'每年一次现场审计';
    const html=`<div class="row"><b>${esc(d.name)}</b><span class="badge teal">综合 ${r.score} 分</span>${levelBadge(r.risk)}</div>`
      +sec('评分构成',kvRow('质量（40%）',String(d.quality))+kvRow('交付（30%）',String(d.delivery))+kvRow('响应（30%）',String(d.response)))
      +sec('审计计划',kvRow('频次建议',freq))
      +(r.risk!=='低'?sec('改进要求',steps(['限期提交整改计划与证据','下一批货物加严检验','连续两批合格后解除加严'])):'');
    return {html, adopt:{label:'录入供应商'}};
  },
  adopt(d,extra){
    state.suppliers.unshift({id:uid('SUP-'),name:d.name,category:d.category,quality:Number(d.quality),delivery:Number(d.delivery),response:Number(d.response),risk:extra.risk,auditDate:today()});
    return '供应商已录入，风险等级：'+extra.risk;
  },
  runExtra(d){ return {risk:supplierRisk(Number(d.quality),Number(d.delivery),Number(d.response)).risk}; }
},
{
  id:'complaint', cluster:'supply', name:'投诉管理 Agent',
  desc:'投诉智能分类分级、风险升级与工单派发建议',
  fields:[ f('product','涉及产品',{required:true}), f('customer','客户 / 区域',{placeholder:'华东区域'}),
    f('category','投诉分类',{type:'select',options:['外观缺陷','疗效质疑','包装破损','标签疑问','疑似不良反应','其他'],value:'外观缺陷'}),
    f('description','投诉描述',{type:'textarea',required:true,full:true}) ],
  run(d){
    const lv=/疗效|不良反应|伤害|住院/.test(d.description)?'高':/外观|包装|标签/.test(d.description)?'中':'低';
    const upgrade=lv==='高';
    const html=`<div class="row"><b>分类分级</b>${levelBadge(lv)}<span class="badge blue">${esc(d.category)}</span></div>`
      +sec('处置建议',steps(upgrade?['立即升级至 QA 与医学部联合评估','开展不良反应关联性评价','评估是否触发警戒信号与上报']:['市场部受理并记录','质量部评估是否涉及批次质量问题','必要时发起偏差与 CAPA']))
      +sec('工单派发',kvRow('建议责任部门',upgrade?'医学部 / QA':'市场部'))
      +(upgrade?`<div class="note">命中高风险关键词，已建议风险升级并预警。</div>`:'');
    return {html, adopt:{label:'登记投诉'}};
  },
  adopt(d,extra){
    state.complaints.unshift({id:uid('CMP-'+new Date().getFullYear()+'-'),product:d.product,customer:d.customer||'—',category:d.category,level:extra.level,status:extra.level==='高'?'升级调查':'待派单',date:today(),owner:'—',note:d.description.slice(0,50)});
    return '投诉已登记'+(extra.level==='高'?'，已触发风险升级':'');
  },
  runExtra(d){ return {level:/疗效|不良反应|伤害|住院/.test(d.description)?'高':/外观|包装|标签/.test(d.description)?'中':'低'}; }
},
{
  id:'signal', cluster:'supply', name:'警戒监测 Agent',
  desc:'信号智能监测、评价建议与个例报告生成',
  fields:[ f('source','信号来源',{type:'select',options:['投诉聚集','文献检索','监管通报','内部检测','文献 + 投诉'],value:'投诉聚集'}),
    f('description','信号描述',{type:'textarea',required:true,full:true}),
    f('cases','涉及例数',{type:'number',value:3}) ],
  run(d){
    const n=Number(d.cases)||1;
    const strength=n>=3?'较强':'一般';
    const html=`<div class="row"><b>信号评价建议</b><span class="badge ${n>=3?'red':'amber'}">信号强度：${strength}</span><span class="badge gray">${n} 例</span></div>`
      +sec('评价要点',steps(['核实每例的时空聚集性与因果关系','对比历史发生率的统计学显著性','评估说明书、质量标准与工艺的符合性','必要时开展专项调研或回顾性研究']))
      +sec('下一步',steps(n>=3?['启动信号验证并通知医学部','形成评价报告提交管理层','持续监测并在月报中跟踪']:['纳入常规趋势监测，月度复核']));
    return {html, adopt:{label:'登记信号'}};
  },
  adopt(d,extra){
    state.signals.unshift({id:uid('SIG-'+new Date().getFullYear()+'-'),source:d.source,description:d.description,date:today(),assessment:'待评价（信号强度：'+(extra.strength)+'）',status:'待评价'});
    return '警戒信号已登记，进入评价队列';
  },
  runExtra(d){ return {strength:(Number(d.cases)||1)>=3?'较强':'一般'}; }
},
{
  id:'ae', cluster:'supply', name:'不良事件 Agent',
  desc:'报告要素完整性与一致性校验，上报前阻断缺项',
  fields:[ f('case','病例号',{required:true,placeholder:'CN-2026-0001'}), f('product','产品',{required:true}),
    f('event','事件描述',{required:true,full:true}),
    f('reporter','报告人信息',{type:'select',options:['完整','缺失'],value:'完整'}),
    f('batch','产品批号',{type:'select',options:['完整','缺失'],value:'完整'}),
    f('causality','关联性评价',{type:'select',options:['一致','待核验'],value:'一致'}) ],
  run(d){
    const checks=[['报告人信息',d.reporter],['产品与批号',d.batch],['事件描述与时间',d.event?'完整':'缺失'],['关联性评价',d.causality]];
    const bad=checks.filter(c=>c[1]!=='完整'&&c[1]!=='一致');
    const html=`<div class="row"><b>${esc(d.case)} · ${esc(d.product)}</b>${statusBadge(bad.length?'待核验':'完整')}</div>`
      +sec('要素校验',checks.map(c=>`<div class="check-item" style="margin-bottom:6px;${(c[1]==='完整'||c[1]==='一致')?'':'border-color:#f0c9c5;background:#fdeceb'}">
        <span class="dot" style="color:${(c[1]==='完整'||c[1]==='一致')?'#1e7d53':'#c0392b'};margin-top:6px"></span><span><b>${esc(c[0])}</b></span><span style="margin-left:auto">${esc(c[1])}</span></div>`).join(''))
      +sec('结论',bad.length?'<div class="note">存在缺项，系统已阻断上报，补充后重试。</div>':'<div class="note blue">全部校验通过，可提交上报（时限按法规要求执行）。</div>');
    return {html, adopt:{label:'登记不良事件'}};
  },
  adopt(d){
    state.adverseEvents.unshift({id:uid('AE-'+new Date().getFullYear()+'-'),case:d.case,product:d.product,event:d.event,completeness:(d.reporter==='完整'&&d.batch==='完整')?'完整':'缺报告人信息',consistency:d.causality,status:d.causality==='一致'?'已上报':'补充中',date:today()});
    return '不良事件已登记';
  }
},
{
  id:'internal-audit', cluster:'audit', name:'内审 Agent',
  desc:'审计计划与检查表自动生成，发现项整改闭环跟踪',
  fields:[ f('title','内审名称',{required:true,full:true}),
    f('scope','审核范围',{full:true,placeholder:'如 生产车间、QC 实验室、数据仓库'}),
    f('date','计划日期',{type:'date',value:today()}) ],
  run(d){
    const rows=state.auditChecklist;
    const html=`<div class="row"><b>检查表草稿</b><span class="badge gray">${rows.length} 项</span></div>`
      +sec('检查表',table(['条款','检查项','默认关注'],rows.map(c=>`<tr><td class="mono small">${esc(c.clause)}</td><td>${esc(c.item)}</td><td>${c.result==='不符合'?'<span class="badge red">重点</span>':'<span class="badge gray">常规</span>'}</td></tr>`)))
      +sec('执行建议',steps(['提前 5 个工作日下发审核通知与检查表','首次会议明确范围与证据要求','现场审核每日输出发现项初稿','末次会议确认分级并约定整改期限']));
    return {html, adopt:{label:'创建内审计划'}};
  },
  adopt(d){
    state.audits.unshift({id:uid('AUD-'+new Date().getFullYear()+'-'),title:d.title,scope:d.scope,date:d.date,status:'计划中',findings:0,closed:0});
    return '内审计划已创建，检查表随计划下发';
  }
},
{
  id:'training', cluster:'audit', name:'培训 Agent',
  desc:'按岗位识别培训需求，生成课件大纲与考核题库',
  fields:[ f('role','岗位',{type:'select',options:['QC 检验员','生产操作员','QA 工程师','采购 / 供应商管理员','研发工程师'],value:'QA 工程师'}),
    f('course','课程名称',{required:true,full:true}), f('hours','学时',{type:'number',step:'0.5',value:2}) ],
  run(d){
    const html=`<div class="row"><span class="badge blue">${esc(d.role)}</span><span class="badge gray">${esc(d.hours)} 学时</span></div>`
      +sec('课件大纲',steps(['一、培训目标：掌握核心要求并能独立执行','二、法规与体系依据：现行规范与内部 SOP','三、关键流程与记录要求：分步演示 + 案例','四、常见偏差与预防：基于历史偏差案例','五、实操演练与考核：情景题 + 随堂测验']))
      +sec('题库（5 题）',steps([`1. 单选：执行「${d.course}」时发现异常应首先？`,'2. 多选：以下哪些属于关键记录要素？','3. 判断：记录更正可直接覆盖原内容。（ ）','4. 单选：偏差分级的主要依据是？','5. 简答：陈述本岗位活动的复核要求。']));
    return {html, adopt:{label:'创建培训任务'}};
  },
  adopt(d){
    state.trainings.unshift({id:uid('TRN-'),role:d.role,course:d.course,hours:Number(d.hours),status:'未开始',due:today(),score:0});
    return '培训任务已创建，课件与题库已挂接';
  }
},
{
  id:'qa', cluster:'audit', name:'智能问答 Agent', jump:{route:'audit',tab:'智能问答'}, fields:[],
  desc:'基于知识库的 SOP / RAG 问答，体系文件秒级响应'
},
{
  id:'report', cluster:'audit', name:'质量报告 Agent',
  desc:'周报 / 月报自动汇总，多维度对比与亮点提炼',
  fields:[ f('period','报告周期',{type:'select',options:['本周','本月','本季度'],value:'本月'}) ],
  run(d){
    const period=d.period==='本周'?'本周':d.period==='本季度'?'本季度':'本月';
    const html=`<pre style="white-space:pre-wrap;font-family:inherit;font-size:12.5px;line-height:1.8">${esc(reportText(period))}</pre>`;
    return {html};
  }
},
{
  id:'brain', cluster:'decision', name:'智能质量大脑',
  desc:'跨域风险研判与资源优先级建议',
  fields:[],
  run(){
    const insights=brainInsights();
    const html=`<div class="row"><span class="tagline">跨域研判 · 规则演示</span></div>`
      +sec('当前优先事项',insights.map(i=>`<div class="todo-item"><span class="dot" style="color:${i.lv==='red'?'#c0392b':i.lv==='amber'?'#b45309':'#1e7d53'};margin-top:6px"></span>
        <div class="todo-main"><b>${esc(i.t)}</b><div class="todo-meta">${esc(i.d)}</div></div></div>`).join(''))
      +sec('资源建议','<p class="small muted">优先投入：高风险供应商专项审计与在办重大偏差闭环；其次：稳定性增加考察点与数据完整性季度复核。</p>');
    return {html};
  }
},
{
  id:'kpi', cluster:'decision', name:'效率目标追踪 Agent',
  desc:'文件编制 / 录入差错 / 报告产出 / 审计准备四项目标跟踪',
  fields:[],
  run(){
    const html=sec('目标达成情况',state.efficiencyTargets.map(x=>`<div style="margin-bottom:12px"><div class="row small"><b>${esc(x.name)}</b><span style="flex:1"></span><span class="muted">目标 ${esc(x.value)}</span><b style="color:#0d9488">当前 ${x.current}%</b></div>
      <div class="progress"><i style="width:${x.current}%"></i></div></div>`).join(''))
      +sec('说明','<p class="small muted">目标口径：相对基线的效率提升；按月复盘并公示进展。</p>');
    return {html};
  }
}
].forEach(registerAgent);

/* 采纳结果后的跳转目标：让用户立刻看到入库结果 */
const ADOPT_TARGETS = {
  'reg-intel':['regulatory','法规情报'],
  'doc-agent':['regulatory','体系文件'],
  'lab-entry':['inspection','检验数据录入'],
  'oos':['improvement','偏差管理'],
  'deviation':['improvement','偏差管理'],
  'capa':['improvement','CAPA'],
  'nc':['improvement','不合格品'],
  'change':['improvement','变更控制'],
  'supplier':['supply','供应商质量'],
  'complaint':['supply','投诉管理'],
  'signal':['supply','警戒监测'],
  'ae':['supply','不良事件'],
  'internal-audit':['audit','内审管理'],
  'training':['audit','培训管理']
};

/* ---------- 多智能体协同流水线 ---------- */
function runPipeline(desc){
  const lv=smartLevel(desc);
  const out=[];
  out.push({c:'improve',t:'偏差管理 Agent',v:`判定等级：${lv}；`+investigationPath('dev',desc)[2]});
  out.push({c:'improve',t:'CAPA Agent',v:'建议纠正措施：修订流程并专项培训；预防措施：纳入能力矩阵与年度回顾，30 日内完成有效性验证。'});
  out.push({c:'reg',t:'体系文件 Agent',v:'识别受影响文件并生成修订清单，同步更新记录模板与版本。'});
  out.push({c:'lab',t:'质量分析 Agent',v:'将事件纳入 SPC 趋势监测，输出月度过程能力对比。'});
  out.push({c:'audit',t:'培训 Agent',v:'按岗位生成专项课件与题库，覆盖生产 / QC / QA 相关人员。'});
  out.push({c:'decision',t:'智能质量大脑',v:'事件纳入质量指数与月度报告，跟踪闭环率与复发率。'});
  return out.map((o,i)=>{
    const cl=CLUSTERS.find(x=>x.id===o.c);
    return `<div class="todo-item"><div class="todo-icon" style="color:${cl.color};background:${cl.soft}">${i+1}</div>
      <div class="todo-main"><b>${esc(o.t)}</b><span class="badge" style="background:${cl.soft};color:${cl.color}">${esc(cl.name)}</span>
      <div class="todo-meta" style="margin-top:4px">${esc(o.v)}</div></div></div>`;
  }).join('');
}

/* ================= 检验数据照片识别引擎（lab-entry Agent 增强） ================= */
const OCR_TEMPLATE=[
  {k:'sample', label:'样品编号'},
  {k:'item',   label:'检验项目'},
  {k:'lower',  label:'标准下限'},
  {k:'upper',  label:'标准上限'},
  {k:'unit',   label:'单位'},
  {k:'values', label:'实测值（≥3 个，逗号分隔）'},
  {k:'analyst',label:'检验人'},
  {k:'date',   label:'检验日期'}
];
const OCR_ITEMS=[
  {item:'含量测定', lower:97.0, upper:102.0, unit:'%'},
  {item:'有关物质', lower:0,    upper:0.5,   unit:'%'},
  {item:'水分',     lower:0,    upper:3.0,   unit:'%'},
  {item:'溶出度',   lower:85,   upper:100,   unit:'%'}
];
function ocrReady(){
  const c=state.ocrCfg||{};
  return !!(c.baseURL&&c.key&&c.model);
}
/* 演示识别引擎：按检验数据模板生成一套结构化识别结果（开箱即用） */
function demoOcr(){
  const it=OCR_ITEMS[Math.floor(Math.random()*OCR_ITEMS.length)];
  const n=3+Math.floor(Math.random()*3);
  const vals=[];
  for(let i=0;i<n;i++) vals.push(round(it.lower+Math.random()*(it.upper-it.lower),1));
  const fields={
    sample:'Batch-'+String(Math.floor(100000+Math.random()*900000)),
    item:it.item, lower:String(it.lower), upper:String(it.upper), unit:it.unit,
    values:vals.join(','), analyst:'李工', date:today()
  };
  const conf={}; OCR_TEMPLATE.forEach(t=>{ conf[t.k]=round(88+Math.random()*10,1); });
  return {fields, conf, mode:'demo'};
}
/* 真实识别引擎：调用 OpenAI 兼容视觉大模型 API（企业可接入自有模型服务） */
async function realOcr(cfg, dataUrl){
  const sys='你是制药企业 QC 实验室的检验数据录入助手。请识别照片中的检验原始记录，严格按以下 JSON 模板输出，禁止输出任何其他文字：'
    +'{"sample":"样品编号","item":"检验项目","lower":标准下限数值,"upper":标准上限数值,"unit":"单位","values":"实测值，逗号分隔，至少3个","analyst":"检验人","date":"YYYY-MM-DD"}。'
    +'照片中不存在或无法辨认的字段一律填空字符串，禁止编造数值。';
  const res=await fetch(cfg.baseURL.replace(/\/+$/,'')+'/chat/completions',{
    method:'POST',
    headers:{'Content-Type':'application/json','Authorization':'Bearer '+cfg.key},
    body:JSON.stringify({
      model:cfg.model, temperature:0,
      messages:[
        {role:'system',content:sys},
        {role:'user',content:[
          {type:'text',text:'请识别这张检验记录照片，按系统模板输出 JSON。'},
          {type:'image_url',image_url:{url:dataUrl}}
        ]}
      ]
    })
  });
  if(!res.ok) throw new Error('模型接口返回 '+res.status+'，请检查接入配置');
  const j=await res.json();
  const txt=(j.choices&&j.choices[0]&&j.choices[0].message&&j.choices[0].message.content)||'';
  const m=txt.match(/\{[\s\S]*\}/);
  if(!m) throw new Error('模型未返回可解析的 JSON 结果');
  const p=JSON.parse(m[0]);
  const fields={
    sample:String(p.sample||''), item:String(p.item||''),
    lower:String(p.lower!=null?p.lower:''), upper:String(p.upper!=null?p.upper:''),
    unit:String(p.unit||'%'), values:String(p.values||''),
    analyst:String(p.analyst||''), date:String(p.date||today())
  };
  const conf={}; OCR_TEMPLATE.forEach(t=>{ conf[t.k]=fields[t.k]?95:0; });
  return {fields, conf, mode:'real'};
}
async function runOcr(dataUrl){
  const cfg=state.ocrCfg||{};
  if(ocrReady()) return realOcr(cfg,dataUrl);
  await new Promise(r=>setTimeout(r,1500));
  return demoOcr();
}
function confBadge(v){
  if(!v) return '<span class="badge amber">未识别</span>';
  const cls=v>=90?'green':v>=80?'blue':'amber';
  return `<span class="badge ${cls}">${v}%</span>`;
}
function ocrResultHtml(d){
  const rows=OCR_TEMPLATE.map(t=>`<tr><td class="small muted" style="width:190px">${t.label}</td>
    <td class="mono small">${esc(String(d.fields[t.k]||'—'))}</td><td>${confBadge(d.conf[t.k])}</td></tr>`);
  const tag=d.mode==='real'
    ?'<span class="badge green">真实模型识别</span>'
    :'<span class="badge amber">演示识别引擎 · 数据为示例，请核对修改，或点「接入真实模型」启用真实识别</span>';
  return `<div class="ocr-result">
    <div class="row" style="margin-bottom:10px"><b class="small">识别结果 · 检验数据模板</b><span style="flex:1"></span>${tag}</div>
    ${table(['模板字段','识别值','置信度'],rows)}
    <div class="row" style="margin-top:12px">
      ${btn('ocr-adopt','采纳入表单','','btn btn-sm')}
      ${btn('ocr-rerun','重新识别','','ghost btn-sm')}
      <span class="tiny muted" style="margin-left:8px">采纳后请在下方表单核对确认，提交时自动判定 OOS / OOT</span>
    </div></div>`;
}
