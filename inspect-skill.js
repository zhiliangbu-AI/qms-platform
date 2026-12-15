/* ============================================================
 * 检验数据管理技能 —— 由《检验数据管理技能交接文件.zip》注入
 * 注入内容：7步工作流 / 产品阶段识别 / 23表映射 / 字段地址 / 异常阈值 /
 *           数据契约 / 输出命名 / 验收案例 / 禁止事项 / prepare_output 接口
 * 运行方式：纯前端规则引擎（无后端、无 Python、无 sheet-agent）；
 *           前端可闭环的部分本地运行，需真实 Excel 写入的部分以
 *           「会话同步指令 + 可下载数据契约/异常清单 + 模板资产」落地
 * ============================================================ */

const INS_SKILL = {
  name: '检验数据管理',
  version: '1.0.0',
  alias: 'QC 检验数据回填 Agent',
  source: '检验数据管理技能交接包（2026-12-15）',
  goal: '把原始检验数据（照片/PDF/Excel/Word）识别、结构化并回填到对应产品的 Excel 检验模板，保留公式与判定逻辑，对超标原始值高亮，生成异常清单，按统一规则命名交付。',
  capability: [
    ['文件接入与解析', '接收图片/PDF/Excel/Word，按「表头→定标→空白→空白限→线性→重复性→准确度→正确度→均匀性」顺序转录'],
    ['产品与阶段识别', '关键词映射 G16/G15/G14/G9 与五个阶段；G15 按 A1 标题区分环孢霉素/他克莫司，歧义先确认'],
    ['模板服务', '匹配 {产品}-{阶段}.xlsx → 库内汇总 → 内嵌主模板；23 张工作表按 A1 标题定位'],
    ['回填引擎', '只写空白输入格；公式列/判定列/模板常量禁止覆盖；合并单元格只写左上角；示例值先清空'],
    ['异常服务', '质量标准优先→通用阈值→IF 判定；超标原始值高亮；新增「异常清单」工作表']
  ],
  integrationNote: '本技能原为 WorkBuddy 用户级 Skill，依赖 Python 脚本与 sheet-agent 写入本地 Excel。平台为纯前端静态站，故：①产品/阶段识别、异常判定、数据契约生成、输出命名、验收案例在浏览器内闭环运行；②真实工作簿回填通过「会话同步指令 + 可下载数据契约 + 异常清单 + 内嵌模板资产」交给 WorkBuddy 执行，遵循"识别不清不猜测、待确认留痕"的禁止事项。'
};

/* ---- 产品识别规则（来自 SKILL.md §第2步 / extraction-rules.md §2 / prepare_output.py） ---- */
const INS_PRODUCTS = [
  { code:'G16', name:'他克莫司', keywords:['他克莫司','Tacrolimus','FK506','fk506'], hidden:false },
  { code:'G15', name:'环孢霉素', keywords:['环孢霉素','环孢素','Cyclosporine','CsA','csa'], hidden:false, note:'可见表 A1 标题=环孢霉素' },
  { code:'G15', name:'他克莫司', keywords:['他克莫司企标赋值','他克莫司成品检测报告','他克莫司留样检测报告'], hidden:true, note:'隐藏表，命中须先向用户确认' },
  { code:'G14', name:'霉酚酸', keywords:['霉酚酸','Mycophenolic acid','IMPDH II','MPA','impdh'], hidden:false },
  { code:'G9', name:'雷帕霉素', keywords:['雷帕霉素','Sirolimus','Rapamycin','乳胶增强免疫抑制法'], hidden:false }
];

/* ---- 阶段识别规则 ---- */
const INS_STAGES = [
  { code:'半成品', keywords:['半成品','中间品','过程品'] },
  { code:'成品', keywords:['成品','放行','成品检测'] },
  { code:'6个月留样', keywords:['6个月留样','六个月留样','六个月检测','留样6个月','留样6月','6月留样','六个月','留样-6个月'] },
  { code:'12个月留样', keywords:['12个月留样','十二个月留样','十二个月检测','留样12个月','留样12月','12月留样','十二个月','留样-12个月'] },
  { code:'13个月留样', keywords:['13个月留样','十三个月留样','十三个月检测','留样13个月','留样13月','13月留样','十三个月','留样-13个月'] }
];

/* ---- 23 张工作表映射（来自 template-map.md §1；以 A1 标题判产品，不以表名前缀） ---- */
const INS_SHEETS = [
  { name:'G14_半成品检测报告 ', product:'霉酚酸', stage:'半成品', state:'可见', a1:'半成品检测报告' },
  { name:'G14_成品检测报告', product:'霉酚酸', stage:'成品', state:'可见', a1:'成品检测报告' },
  { name:'G14_留样6个月', product:'霉酚酸', stage:'6个月留样', state:'可见', a1:'6个月留样检测报告' },
  { name:'G14_留样12个月', product:'霉酚酸', stage:'12个月留样', state:'可见', a1:'12个留样检测报告（原文笔误）' },
  { name:'G14_留样13个月', product:'霉酚酸', stage:'13个月留样', state:'可见', a1:'13个月留样检测报告' },
  { name:'G9_半成品', product:'雷帕霉素', stage:'半成品', state:'可见', a1:'半成品检测报告' },
  { name:'G9_成品', product:'雷帕霉素', stage:'成品', state:'可见', a1:'成品检测报告' },
  { name:'G9_六个月留样', product:'雷帕霉素', stage:'6个月留样', state:'可见', a1:'六个月检测报告' },
  { name:'G9_十二个月留样', product:'雷帕霉素', stage:'12个月留样', state:'可见', a1:'十二个月检测报告' },
  { name:'G9_十三个月留样', product:'雷帕霉素', stage:'13个月留样', state:'可见', a1:'十三个月检测报告' },
  { name:'G15_企标赋值', product:'他克莫司', stage:'企标赋值', state:'隐藏', a1:'他克莫司企标赋值报告' },
  { name:'G15_半成品 ', product:'环孢霉素', stage:'半成品', state:'可见', a1:'环孢霉素半成品检测报告' },
  { name:'G15_成品', product:'环孢霉素', stage:'成品', state:'可见', a1:'环孢霉素成品检测报告' },
  { name:'G15_留样6个月', product:'环孢霉素', stage:'6个月留样', state:'可见', a1:'留样检测报告-6个月' },
  { name:'G15_留样12个月', product:'环孢霉素', stage:'12个月留样', state:'可见', a1:'留样检测报告-12个月' },
  { name:'G15_留样13个月', product:'环孢霉素', stage:'13个月留样', state:'可见', a1:'留样检测报告-13个月' },
  { name:'G15_成品检测报告', product:'他克莫司', stage:'成品（含5天稳定性）', state:'隐藏', a1:'他克莫司成品检测报告' },
  { name:'G15_留样检测报告', product:'他克莫司', stage:'留样（通用）', state:'隐藏', a1:'他克莫司测定试剂盒留样检测报告' },
  { name:'G16_半成品检测报告 ', product:'他克莫司', stage:'半成品', state:'可见', a1:'他克莫司半成品检测报告' },
  { name:'G16_成品检测报告', product:'他克莫司', stage:'成品', state:'可见', a1:'他克莫司成品检测报告' },
  { name:'G16_留样检测报告-6个月', product:'他克莫司', stage:'6个月留样', state:'可见', a1:'留样检测报告—6个月' },
  { name:'G16_留样检测报告-12个月', product:'他克莫司', stage:'12个月留样', state:'可见', a1:'留样检测报告—12个月' },
  { name:'G16_留样检测-13个月', product:'他克莫司', stage:'13个月留样', state:'可见', a1:'留样检测—13个月' }
];

/* ---- 表头标识字段地址（来自 template-map.md §2） ---- */
const INS_HEADER_FIELDS = [
  { group:'G14 半成品/成品', cells:'批号B3、失效日期E3、企标批号H3、设备B4、编号E4、检验日期H4、参考试剂1 B5、参考试剂2 E5、人员H5', note:'9 格全空' },
  { group:'G14 留样 6/12/13月', cells:'批号B3、生产日期E3、失效日期H3、企标批号K3、设备B4、编号E4、检验日期H4、参考试剂1 B5、参考试剂2 E5、人员H5', note:'已有示例值，写入前清空' },
  { group:'G9 全部 5 表', cells:'批号B3、生产日期E3、企标批号H3、设备B4、失效日期E4、检验日期H4、编号B5、参考试剂1 E5、人员H5', note:'9 格全空' },
  { group:'G15 可见 5 表', cells:'批号B3、生产日期E3、失效日期H3、设备B4、编号E4、企标批号H4、参考试剂2 B5、检验日期E5、人员H5', note:'9 格全空；无参考试剂1' },
  { group:'G16 半成品/成品', cells:'批号B3、失效日期E3、企标批号H3、检验日期H4、人员H5', note:'设备B4/编号E4/参考试剂 模板预填，保留' },
  { group:'G16 留样 3 表', cells:'批号B3、生产日期E3、失效日期H3、检验日期K3、人员H4、企标批号K4', note:'设备B4/编号E4 预填' }
];

/* ---- 通用异常判定阈值（来自 extraction-rules.md §5；单元格质量标准文本优先） ---- */
const INS_CHECKS = {
  G14: [
    { key:'blank_abs', name:'空白吸光度', unit:'A', std:'≥0.6 A', rule:{type:'gte',v:0.6} },
    { key:'abs_diff', name:'吸光度差值', unit:'A', std:'≥0.04 A', rule:{type:'gte',v:0.04} },
    { key:'linear_r', name:'线性相关系数 r', unit:'', std:'≥0.990', rule:{type:'gte',v:0.990} },
    { key:'intra_cv', name:'批内精密度 CV', unit:'%', std:'≤5.0%', rule:{type:'lte',v:5.0} },
    { key:'recovery', name:'回收率', unit:'%', std:'90–110%', rule:{type:'range',lo:90,hi:110} },
    { key:'en', name:'正确度 |En|', unit:'', std:'≤1.0', rule:{type:'abs',v:1.0} },
    { key:'homogeneity_cv', name:'均匀性 CV', unit:'%', std:'≤5.0%', rule:{type:'lte',v:5.0} }
  ],
  G9: [
    { key:'blank_abs', name:'空白吸光度', unit:'A', std:'≥1.5 A', rule:{type:'gte',v:1.5} },
    { key:'linear_r', name:'线性相关系数 r', unit:'', std:'≥0.990', rule:{type:'gte',v:0.990} },
    { key:'blank_limit', name:'空白限 均值+2SD', unit:'ng/ml', std:'≤2 ng/ml', rule:{type:'lte',v:2} },
    { key:'repeat_cv', name:'重复性 CV', unit:'%', std:'≤10%', rule:{type:'lte',v:10} },
    { key:'recovery', name:'回收率', unit:'%', std:'85–115%', rule:{type:'range',lo:85,hi:115} },
    { key:'interbatch', name:'批间相对极差', unit:'%', std:'≤15%', rule:{type:'lte',v:15} },
    { key:'homogeneity_cv', name:'均匀性 CV', unit:'%', std:'≤15%', rule:{type:'lte',v:15} }
  ],
  G15: [
    { key:'blank_abs', name:'空白吸光度', unit:'A', std:'≥1.2 A', rule:{type:'gte',v:1.2} },
    { key:'linear_r', name:'线性相关系数 r', unit:'', std:'≥0.990', rule:{type:'gte',v:0.990} },
    { key:'repeat_cv', name:'重复性 CV', unit:'%', std:'≤10%', rule:{type:'lte',v:10} },
    { key:'recovery', name:'回收率', unit:'%', std:'85–115%', rule:{type:'range',lo:85,hi:115} },
    { key:'interbatch', name:'批间差', unit:'%', std:'≤15%', rule:{type:'lte',v:15} },
    { key:'cal_dev', name:'校准品偏差', unit:'ng/mL', std:'≤±30 ng/mL', rule:{type:'absdev',v:30} }
  ],
  G16: [
    { key:'blank_abs', name:'空白吸光度', unit:'A', std:'≥1.5 A', rule:{type:'gte',v:1.5} },
    { key:'blank_limit', name:'空白限 均值+2SD', unit:'ng/ml', std:'≤2 ng/ml', rule:{type:'lte',v:2} },
    { key:'linear_r', name:'线性相关系数 r', unit:'', std:'≥0.9', rule:{type:'gte',v:0.9} },
    { key:'repeat_cv', name:'重复性 CV', unit:'%', std:'≤10%', rule:{type:'lte',v:10} },
    { key:'recovery', name:'回收率', unit:'%', std:'85–115%', rule:{type:'range',lo:85,hi:115} }
  ]
};

/* ---- 7 步工作流（来自 SKILL.md） ---- */
const INS_WORKFLOW = [
  ['① 确认输入','取得上传文件绝对路径；图片逐张读取，PDF/Excel/Word 走对应解析路径。未上传先索要文件，不凭空生成数据。'],
  ['② 识别产品与阶段','以报告标题为主、文件名为辅，映射到 G16/G15/G14/G9 与五阶段；G15 按 A1 标题区分；无法唯一确定时列出候选询问用户。'],
  ['③ 选取与复制模板','运行 prepare_output.py 完成模板匹配、当天日期命名、目录创建与复制；始终复制后再填写，不改模板原件。'],
  ['④ 识别并结构化数据','按 extraction-rules.md 逐模块提取；输出「字段名—目标表—单元格—识别值—来源页」清单；待确认项单独标记，禁止编造。'],
  ['⑤ 回填工作簿','只写空白输入格；公式列/判定列/常量/质量标准文本禁止覆盖；合并单元格只写左上角；示例值先清空。'],
  ['⑥ 异常标注','保留模板判定公式与条件格式；超标原始填入值加红/黄底色；新增「异常清单」工作表。'],
  ['⑦ 校验与交付','复核写入值、公式未覆盖、工作表数量与模板一致；呈现文件并回复产品/阶段/批号/回填项目数/异常项数/文件名。']
];

/* ---- 禁止事项（来自 SKILL.md） ---- */
const INS_PROHIBITS = [
  '禁止修改模板原件；禁止用 Python 直接读写 Excel 内容替代 sheet-agent。',
  '禁止凭空补全识别不清的数据；禁止覆盖公式、判定列、条件格式与模板常量。',
  '禁止把 G15 可见「环孢霉素」表误判为他克莫司，或把表名前缀当作产品依据。',
  '禁止在数据缺失时输出看似完整的报告；缺失项必须在回复中明确列出。'
];

/* ---- 验收案例：G15 环孢霉素半成品（来自交接方案 §12 + 验收样例异常清单） ---- */
const INS_CASE = {
  product:'G15', productName:'环孢霉素', stage:'半成品', batch:'20260701', date:'2026.07.30', output:'环孢霉素-半成品-20261203.xlsx',
  filled:161,
  formula:'产标/企标曲线 YES；线性 r=0.999；回收率 98.39%–100.78%；重复性 CV 1.09%–4.15%；全部合格',
  workbook:'工作表 23→24（仅新增「异常清单」）；107 个公式格、55 处合并格、4 条条件格式均保留',
  anomalies:[
    { no:1, item:'校准品检测-重复性 校准品E（n3）', cell:'D69', standard:'模板C64：CV≤10.0%；模板C57：相对偏差≤±15%', measured:'548.0 ng/mL（标示500，偏差+48.0）', judge:'需核查（单点偏高）' },
    { no:2, item:'校准品检测-重复性 校准品F（n2）', cell:'C70', standard:'模板C64：CV≤10.0%；模板C57：相对偏差≤±15%', measured:'1044.4 ng/mL（标示1000，偏差+44.4）', judge:'需核查（单点偏高）' },
    { no:3, item:'校准品检测-重复性 校准品F（n8）', cell:'I70', standard:'模板C64：CV≤10.0%；模板C57：相对偏差≤±15%', measured:'969.0 ng/mL（标示1000，偏差-31.0）', judge:'需核查（单点偏低）' }
  ],
  missing:['空白吸光度 E23:F23（致 I23 结论为空）','生产日期','失效日期','检验设备/编号','检验人员姓名','本底 B14/J14'],
  pending:['G15-1→产标、G15-4→企标（通道映射推断，需业务确认）']
};

/* ============================ 规则引擎 ============================ */

/* 产品识别：返回 {code,name,hidden,candidates,needConfirm}；优先级由调用方按标题>项目>说明>文件名控制 */
function insIdentifyProduct(text){
  const t=String(text||'');
  /* G15 隐藏表（他克莫司）须优先命中，避免被 G15 可见规则抢先 */
  const hidden=INS_PRODUCTS.find(p=>p.hidden&&p.keywords.some(k=>t.indexOf(k)>=0));
  if(hidden) return {code:hidden.code,name:hidden.name,hidden:true,candidates:[],needConfirm:true,note:'命中 G15 隐藏他克莫司表，须先确认'};
  const hits=[];
  INS_PRODUCTS.filter(p=>!p.hidden).forEach(p=>{
    if(p.keywords.some(k=>t.toLowerCase().indexOf(k.toLowerCase())>=0)) hits.push(p);
  });
  const uniq=[]; hits.forEach(p=>{ if(!uniq.some(x=>x.code===p.code)) uniq.push(p); });
  if(uniq.length===1) return {code:uniq[0].code,name:uniq[0].name,hidden:false,candidates:[],needConfirm:false};
  if(uniq.length>1) return {code:'',name:'',hidden:false,candidates:uniq.map(p=>p.code+' '+p.name),needConfirm:true,note:'多个产品关键词命中，请确认'};
  return {code:'',name:'',hidden:false,candidates:[],needConfirm:true,note:'未识别到产品关键词，请补充报告标题/项目名称'};
}

/* 阶段识别 */
function insIdentifyStage(text){
  const t=String(text||'');
  for(const s of INS_STAGES){
    if(s.keywords.some(k=>t.indexOf(k)>=0)) return {code:s.code,needConfirm:false};
  }
  return {code:'',needConfirm:true,note:'未识别到阶段关键词'};
}

/* 综合识别：按 报告标题>项目名称>用户说明>文件名 的优先级拼接判定 */
function insIdentifyAll(fields){
  fields=fields||{};
  const order=[['报告标题',fields.title],['项目名称',fields.project],['用户说明',fields.note],['文件名',fields.filename]];
  let product=null, stage=null, trace=[];
  for(const [label,val] of order){
    if(!val) continue;
    if(!product){ const p=insIdentifyProduct(val); trace.push({label,val,product:p,note:p.note||''}); if(p.code&&!p.needConfirm) product={...p,from:label}; }
    if(!stage){ const s=insIdentifyStage(val); if(s.code) stage={...s,from:label}; }
  }
  /* 若高优先级未定、低优先级定了，仍采用低优先级但标注来源 */
  if(!product){ for(const [label,val] of order){ if(!val) continue; const p=insIdentifyProduct(val); if(p.code){ product={...p,from:label}; break; } } }
  const needConfirm=!product||!stage||(product&&product.needConfirm);
  return {
    product:product?product.code:'', productName:product?product.name:'', hidden:product?!!product.hidden:false,
    stage:stage?stage.code:'', needConfirm, trace,
    summary:(product?product.code+' '+product.name:'产品待确认')+' · '+(stage?stage.code:'阶段待确认')
  };
}

/* 单条异常判定：product + 检查项 key + 实测值 + 标示值(仅 absdev 用) */
function insJudgeOne(product, key, value, nominal){
  const list=INS_CHECKS[product]||[];
  const def=list.find(x=>x.key===key);
  if(!def) return {error:'未找到检查项定义'};
  const v=parseFloat(value), r=def.rule;
  let ok=false, detail='';
  if(isNaN(v)) return {error:'实测值不是有效数字'};
  if(r.type==='gte'){ ok=v>=r.v; detail=ok?'符合':'实测 '+v+' '+def.unit+' 低于标准 '+def.std; }
  else if(r.type==='lte'){ ok=v<=r.v; detail=ok?'符合':'实测 '+v+' '+def.unit+' 高于标准 '+def.std; }
  else if(r.type==='range'){ ok=v>=r.lo&&v<=r.hi; detail=ok?'符合':'实测 '+v+' '+def.unit+' 超出标准 '+def.std; }
  else if(r.type==='abs'){ ok=Math.abs(v)<=r.v; detail=ok?'符合':'|实测| '+Math.abs(v)+' 超出标准 '+def.std; }
  else if(r.type==='absdev'){
    const nom=parseFloat(nominal);
    if(isNaN(nom)) return {error:'校准品偏差需填写标示值'};
    const dev=v-nom; ok=Math.abs(dev)<=r.v;
    detail=(ok?'符合':'偏差 '+dev.toFixed(1)+' '+def.unit+' 超出标准 '+def.std)+'（标示 '+nom+'）';
  }
  return {product,key,name:def.name,unit:def.unit,standard:def.std,measured:v,nominal:nominal||'',judge:ok?'合格':'需核查',detail};
}

/* 数据契约生成（来自交接方案 §10-B 统一中间结构） */
function insBuildContract(o){
  o=o||{};
  const d=new Date();
  const dateStr=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  return {
    product:o.product||'', product_name:o.productName||'', stage:o.stage||'',
    batch_no:o.batch||'', inspect_date:o.inspectDate||dateStr,
    sheet_name:(INS_SHEETS.find(s=>s.product===(o.productName||'')&&s.stage===(o.stage||''))||{}).name||'',
    values:o.values||[], anomalies:o.anomalies||[], missing:o.missing||[],
    output_name:insOutputName(o.product,o.stage,o.productName,d),
    generated:dateStr, source:'质启 QMS 平台 · 检验数据管理技能工作台'
  };
}

/* 输出命名：{产品}-{阶段}-{YYYYMMDD}.xlsx，G15 可用显示名 */
function insOutputName(product, stage, productName, dateObj){
  const d=dateObj||new Date();
  const ds=d.getFullYear()+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0');
  /* 与 prepare_output.py 一致：提供 product_name 时用显示名（如 环孢霉素/雷帕霉素），否则用产品代码 */
  const label=(productName&&String(productName).trim())?String(productName).trim():(product||'产品');
  return label+'-'+(stage||'阶段')+'-'+ds+'.xlsx';
}

/* 模板工作表定位 */
function insSheetsFor(productCode, productName, stage){
  const name=productName||'';
  return INS_SHEETS.filter(s=>{
    const codeMatch=s.name.indexOf(productCode)===0;
    const nameMatch=name?s.product===name:false;
    const stageMatch=s.stage===stage||s.stage.indexOf(stage)>=0;
    return codeMatch&&(name?nameMatch:true)&&stageMatch;
  });
}

/* 异常清单 HTML（8 列固定表头） */
function insAnomalyTable(rows){
  if(!rows||!rows.length) return '<div class="empty">未发现异常</div>';
  return '<div class="table-wrap"><table><thead><tr><th>序号</th><th>产品</th><th>检验阶段</th><th>检测项目</th><th>单元格</th><th>质量标准</th><th>实测值</th><th>判定</th></tr></thead><tbody>'
    +rows.map((a,i)=>`<tr><td class="mono">${i+1}</td><td>${esc(a.product||'')}</td><td>${esc(a.stage||'')}</td><td>${esc(a.item||a.name||'')}</td><td class="mono">${esc(a.cell||'')}</td><td class="small">${esc(a.standard||'')}</td><td class="small mono">${esc(a.measured||'')}</td><td>${esc(a.judge||'需核查')}</td></tr>`).join('')
    +'</tbody></table></div>';
}

/* 会话同步指令：把数据契约交给 WorkBuddy 执行真实回填 */
function insSessionCmd(contract){
  const c=contract||insBuildContract({});
  const lines=[
    '请按《检验数据管理技能交接包》执行检验数据回填，参数如下：',
    '产品：'+c.product+' '+c.product_name+'；检验阶段：'+c.stage+'；批号：'+c.batch_no+'；检验日期：'+c.inspect_date,
    '目标工作表：'+(c.sheet_name||'（按 A1 标题定位）'),
    '输出文件名：'+c.output_name+'；输出目录：D:\\质量部\\3-检验数据管理与分析Agent',
    '数据契约：'+JSON.stringify(c.values||[]),
    '异常清单：'+JSON.stringify(c.anomalies||[]),
    '待确认/缺失项：'+JSON.stringify(c.missing||[]),
    '执行要求：①先运行 scripts/prepare_output.py --product '+c.product+' --stage '+c.stage+' 复制模板（同名追加序号，不覆盖）；②用 sheet-agent 只写空白输入格，公式列/判定列/模板常量/质量标准文本禁止覆盖，合并单元格只写左上角；③模板示例数据先清空；④保留全部工作表与条件格式；⑤对超标原始填入值高亮，新增「异常清单」工作表；⑥手写模糊/遮挡/截断标记「待确认」不得猜测，缺失项在回复中逐条列出。'
  ];
  return lines.join('\n');
}

/* ============================ 工作台视图 ============================ */

/* 注入资产查看器：把技能规则原文以 HTML 呈现 */
function insAssetHtml(kind){
  if(kind==='workflow'){
    return '<h2>7 步工作流</h2>'+INS_WORKFLOW.map(w=>`<h3>${esc(w[0])}</h3><p>${esc(w[1])}</p>`).join('');
  }
  if(kind==='products'){
    return '<h2>产品与阶段识别规则</h2><h3>优先级</h3><p>原始报告标题 &gt; 项目名称 &gt; 用户文字说明 &gt; 文件名；相互矛盾时向用户确认。</p>'
      +'<h3>产品关键词</h3><div class="table-wrap"><table><thead><tr><th>代码</th><th>产品</th><th>关键词</th><th>说明</th></tr></thead><tbody>'
      +INS_PRODUCTS.map(p=>`<tr><td class="mono">${esc(p.code)}</td><td>${esc(p.name)}${p.hidden?' <span class="badge amber">隐藏表</span>':''}</td><td class="small">${esc(p.keywords.join('、'))}</td><td class="small muted">${esc(p.note||'')}</td></tr>`).join('')
      +'</tbody></table></div><h3>阶段关键词</h3><div class="table-wrap"><table><thead><tr><th>标准阶段</th><th>别名</th></tr></thead><tbody>'
      +INS_STAGES.map(s=>`<tr><td>${esc(s.code)}</td><td class="small">${esc(s.keywords.join('、'))}</td></tr>`).join('')+'</tbody></table></div>';
  }
  if(kind==='sheets'){
    return '<h2>23 张工作表映射（以 A1 标题判产品）</h2><div class="table-wrap"><table><thead><tr><th>表名</th><th>A1 产品</th><th>阶段</th><th>状态</th><th>A1 标题关键字</th></tr></thead><tbody>'
      +INS_SHEETS.map(s=>`<tr><td class="mono small">${esc(s.name)}</td><td>${esc(s.product)}</td><td class="small">${esc(s.stage)}</td><td><span class="badge ${s.state==='隐藏'?'amber':'gray'}">${esc(s.state)}</span></td><td class="small muted">${esc(s.a1)}</td></tr>`).join('')
      +'</tbody></table></div><p class="tiny muted" style="margin-top:10px">表名尾部带空格（G14 半成品 / G15 半成品 / G16 成品）为模板原样，引用时保持一致；隐藏表仅在原始标题明确匹配且用户确认后使用。</p>';
  }
  if(kind==='fields'){
    return '<h2>表头标识字段地址</h2><p class="small muted">规律：标签在 A/D/G/J 列，值在右侧 B/E/H/K 列；B2 项目名称一般已预填。</p>'
      +'<div class="table-wrap"><table><thead><tr><th>工作表组</th><th>字段 → 单元格</th><th>说明</th></tr></thead><tbody>'
      +INS_HEADER_FIELDS.map(f=>`<tr><td>${esc(f.group)}</td><td class="small">${esc(f.cells)}</td><td class="small muted">${esc(f.note)}</td></tr>`).join('')+'</tbody></table></div>';
  }
  if(kind==='threshold'){
    let h='<h2>通用异常判定阈值</h2><p class="small muted">优先级：模板单元格质量标准文本 &gt; 下表通用阈值 &gt; 模板 IF 判定列。判定列保持公式，不手写。</p>';
    Object.keys(INS_CHECKS).forEach(code=>{
      h+='<h3>'+code+'</h3><div class="table-wrap"><table><thead><tr><th>检查项</th><th>质量标准</th></tr></thead><tbody>'
        +INS_CHECKS[code].map(c=>`<tr><td>${esc(c.name)}</td><td class="mono">${esc(c.std)}</td></tr>`).join('')+'</tbody></table></div>';
    });
    return h;
  }
  if(kind==='prohibits'){
    return '<h2>禁止事项</h2>'+INS_PROHIBITS.map(p=>`<div class="check-item" style="margin-bottom:8px"><span class="dot" style="color:#c0392b"></span><span class="small">${esc(p)}</span></div>`).join('')
      +'<h3 style="margin-top:18px">交付前自检</h3><ol class="sop-ol"><li>表头字段与检测模块均已检查，未遗漏可见数据区。</li><li>所有写入格均为输入格；公式格、判定列、模板常量、质量标准文本未被覆盖。</li><li>合并单元格只写左上角格；数字格式未被改成文本。</li><li>示例数据已清空（如适用）；隐藏表未被删除或取消隐藏。</li><li>输出文件名符合规范，同名文件未被覆盖。</li></ol>';
  }
  if(kind==='case'){
    return '<h2>验收案例：G15 环孢霉素半成品</h2>'
      +'<p class="small">输入 4 页原始数据照片 → 识别产品 '+esc(INS_CASE.product+' '+INS_CASE.productName)+'、阶段 '+esc(INS_CASE.stage)+'、批号 '+esc(INS_CASE.batch)+'、检验日期 '+esc(INS_CASE.date)+'。输出 '+esc(INS_CASE.output)+'。</p>'
      +'<h3>回填结果</h3><p class="small">写入 <b>'+INS_CASE.filled+'</b> 格；'+esc(INS_CASE.formula)+'。'+esc(INS_CASE.workbook)+'。</p>'
      +'<h3>异常清单（3 条）</h3>'+insAnomalyTable(INS_CASE.anomalies)
      +'<h3 style="margin-top:16px">缺失项（未编造）</h3><ul>'+INS_CASE.missing.map(m=>`<li class="small">${esc(m)}</li>`).join('')+'</ul>'
      +'<h3>待确认</h3><ul>'+INS_CASE.pending.map(m=>`<li class="small">${esc(m)}</li>`).join('')+'</ul>';
  }
  if(kind==='assets'){
    return '<h2>技能包结构与资产</h2><div class="table-wrap"><table><thead><tr><th>资产</th><th>内容</th><th>平台用途</th></tr></thead><tbody>'
      +[['SKILL.md','触发条件 / 7步工作流 / 禁止事项','已注入工作台工作流与禁止事项'],
        ['references/template-map.md','23 表映射 / 字段地址 / 公式区','已注入「工作表映射」「表头字段」查看器'],
        ['references/extraction-rules.md','识别规则 / 数值规范 / 异常阈值','已注入「识别规则」「异常阈值」查看器'],
        ['scripts/prepare_output.py','模板匹配 / 日期命名 / 复制','接口已注入会话指令，脚本原文件可下载'],
        ['assets/QC检验模板汇总.xlsx','内嵌主模板（23 表）','平台提供模板下载'],
        ['验收样例 环孢霉素-半成品','真实回填结果（161 格 / 3 异常）','已注入验收案例']
      ].map(r=>`<tr><td class="mono small">${esc(r[0])}</td><td class="small">${esc(r[1])}</td><td class="small muted">${esc(r[2])}</td></tr>`).join('')+'</tbody></table></div>';
  }
  return '<p class="small">未找到资产。</p>';
}

/* 主工作台视图 */
function insSkillView(){
  const caps=INS_SKILL.capability.map((x,i)=>`<div class="ra-cap"><span class="ra-cap-n">${i+1}</span><div><b>${esc(x[0])}</b><div class="tiny muted">${esc(x[1])}</div></div></div>`).join('');
  const detect=window.__insDetect||null;
  const detectHtml=detect?`<div class="ins-out">
    <div class="row"><span class="badge ${detect.needConfirm?'amber':'green'}">${detect.needConfirm?'需人工确认':'识别完成'}</span><b>${esc(detect.summary)}</b></div>
    ${detect.hidden?'<div class="note" style="margin-top:8px;color:#b45309">命中 G15 隐藏他克莫司表，须先向用户确认后再处理。</div>':''}
    ${detect.trace.length?'<div class="tiny muted" style="margin-top:8px">识别轨迹：'+detect.trace.map(t=>`${esc(t.label)}「${esc(String(t.val).slice(0,40))}」`).join(' → ')+'</div>':''}
  </div>`:'';
  const judge=window.__insJudge||null;
  const judgeHtml=judge?`<div class="ins-out">${judge.error?`<span class="badge red">${esc(judge.error)}</span>`:`<div class="row"><span class="badge ${judge.judge==='合格'?'green':'red'}">${esc(judge.judge)}</span><b>${esc(judge.name)}</b><span class="small muted">实测 ${esc(String(judge.measured))} ${esc(judge.unit)} · 标准 ${esc(judge.standard)}</span></div><div class="tiny muted" style="margin-top:6px">${esc(judge.detail)}</div>`}</div>`:'';
  const contract=window.__insContract||null;
  const contractHtml=contract?`<div class="ins-out"><div class="row"><span class="badge blue">已生成</span><b>${esc(contract.output_name)}</b></div><div class="tiny muted" style="margin-top:6px">product ${esc(contract.product)} · stage ${esc(contract.stage)} · values ${contract.values.length} · anomalies ${contract.anomalies.length} · missing ${contract.missing.length}</div></div>`:'';

  return `<div class="card ins-hero">
    <div class="row"><div class="ra-avatar">检</div><div><h3 style="margin:0">检验数据管理技能<span class="badge blue">v1.0.0</span></h3>
      <div class="sub">QC 检验数据回填 Agent · 已接入检验与数据模块 · 来源：${esc(INS_SKILL.source)}</div></div></div>
    <div class="ra-caps">${caps}</div>
    <div class="note blue" style="margin-top:12px"><b>接入说明</b>：${esc(INS_SKILL.integrationNote)}</div>
  </div>

  <div class="grid g2" style="margin:14px 0">
    <div class="card"><div class="card-head"><div><h3>① 产品与阶段识别</h3><div class="sub">优先级：报告标题 &gt; 项目名称 &gt; 用户说明 &gt; 文件名</div></div></div>
      <p class="small muted">输入原始检验报告标题/项目信息，按关键词识别 G16/G15/G14/G9 与五个阶段；G15 按 A1 标题区分环孢霉素/他克莫司，歧义时列出候选。</p>
      <div class="row" style="margin-top:10px">${btn('ins-detect-form','运行识别','','soft btn-sm')}</div>${detectHtml}</div>
    <div class="card"><div class="card-head"><div><h3>② 异常判定器</h3><div class="sub">按通用阈值判定单项实测值（单元格质量标准优先）</div></div></div>
      <p class="small muted">选择产品与检查项，填写实测值（校准品偏差另填标示值），自动判定合格/需核查。</p>
      <div class="row" style="margin-top:10px">${btn('ins-judge-form','判定单项','','soft btn-sm')}${btn('ins-asset','阈值表','threshold','ghost btn-sm')}</div>${judgeHtml}</div>
  </div>

  <div class="grid g2" style="margin-bottom:14px">
    <div class="card"><div class="card-head"><div><h3>③ 数据契约生成器</h3><div class="sub">统一中间结构 JSON，可直接下载交给 sheet-agent</div></div></div>
      <p class="small muted">按交接方案数据契约汇总产品、阶段、批号、实测值、异常与缺失项，并生成规范输出文件名。</p>
      <div class="row" style="margin-top:10px">${btn('ins-contract-form','生成契约','','soft btn-sm')}${contract?btn('ins-download-contract','下载 JSON','','ghost btn-sm'):''}</div>${contractHtml}</div>
    <div class="card"><div class="card-head"><div><h3>④ 会话同步（回填执行）</h3><div class="sub">交给 WorkBuddy 执行真实 Excel 回填与交付</div></div></div>
      <p class="small muted">复制同步指令到 WorkBuddy，按 prepare_output + sheet-agent 流程复制模板、只写输入格、高亮异常、新增异常清单并交付。</p>
      <div class="row" style="margin-top:10px">${btn('ins-session-cmd','复制回填指令','','soft btn-sm')}${btn('ins-asset','验收案例','case','ghost btn-sm')}</div></div>
  </div>

  <div class="card"><div class="card-head"><div><h3>注入资产与规则</h3><div class="sub">7步工作流 / 识别规则 / 23表映射 / 字段地址 / 异常阈值 / 禁止事项 / 验收案例</div></div></div>
    <div class="row" style="margin-top:6px;flex-wrap:wrap">
      ${btn('ins-asset','7步工作流','workflow','soft btn-sm')}
      ${btn('ins-asset','识别规则','products','ghost btn-sm')}
      ${btn('ins-asset','23表映射','sheets','ghost btn-sm')}
      ${btn('ins-asset','字段地址','fields','ghost btn-sm')}
      ${btn('ins-asset','异常阈值','threshold','ghost btn-sm')}
      ${btn('ins-asset','禁止事项','prohibits','ghost btn-sm')}
      ${btn('ins-asset','验收案例','case','ghost btn-sm')}
      ${btn('ins-asset','技能资产','assets','ghost btn-sm')}
    </div>
    <div class="divider"></div>
    <div class="row" style="flex-wrap:wrap">
      <a class="btn soft btn-sm" href="skill-assets/inspection/assets/QC检验模板汇总.xlsx" download>⬇ 下载内嵌主模板（23表）</a>
      <a class="btn ghost btn-sm" href="skill-assets/inspection/验收样例/环孢霉素-半成品-20261203.xlsx" download>⬇ 下载验收样例</a>
      <a class="btn ghost btn-sm" href="skill-assets/inspection/SKILL.md" target="_blank" rel="noopener">📄 查看 SKILL.md</a>
      <a class="btn ghost btn-sm" href="skill-assets/inspection/scripts/prepare_output.py" target="_blank" rel="noopener">📄 查看 prepare_output.py</a>
    </div>
    <div class="tiny muted" style="margin-top:10px">模板文件保持原结构，平台不重写公式；真实写入请在 WorkBuddy 环境按会话指令执行，遵循"识别不清不猜测、缺失逐条披露"红线。</div>
  </div>`;
}
