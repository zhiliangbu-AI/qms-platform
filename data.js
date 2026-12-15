/* 演示数据：全部为虚构内容，仅用于平台功能演示。 */
const CLUSTERS = [
  {
    id: 'reg', no: '01', name: '法规与体系', sub: '法规跟踪 · 文件生命周期 · 记录合规',
    color: '#0e7490', soft: '#e6f4f7', route: 'regulatory',
    agents: [
      { id: 'reg-intel', name: '法规情报 Agent', desc: '追踪 NMPA / CMDE 指导原则、IVDR / FDA、医保与集采动态并评估影响' },
      { id: 'doc-agent', name: '体系文件 Agent', desc: 'SOP 起草修订、版本管理与一键归档' },
      { id: 'compliance', name: '合规审核 Agent', desc: 'ALCOA+ 记录检查，偏差记录实时提醒' },
      { id: 'data-integrity', name: '数据完整性 Agent', desc: '审计追踪与数据完整性风险自检' }
    ]
  },
  {
    id: 'lab', no: '02', name: '检验与数据', sub: '原始记录 · SPC · OOS/OOT · 稳定性',
    color: '#0d9488', soft: '#e6f6f3', route: 'inspection',
    agents: [
      { id: 'lab-entry', name: '检验数据 Agent', desc: '检验记录 OCR 与结构化录入，原始记录即时电子化' },
      { id: 'spc', name: '质量分析 Agent', desc: 'SPC 与 QC 七大工具自动出图，异常趋势提醒' },
      { id: 'oos', name: 'OOS / OOT Agent', desc: '超标 / 超趋势智能判定，调查路径一键生成' },
      { id: 'stability', name: '稳定性研究 Agent', desc: '长期稳定性数据分析，趋势与货架期预警' }
    ]
  },
  {
    id: 'improve', no: '03', name: '问题与改进', sub: '偏差 · CAPA · 不合格品 · 变更',
    color: '#b45309', soft: '#fff5e6', route: 'improvement',
    agents: [
      { id: 'deviation', name: '偏差管理 Agent', desc: '偏差报告智能分类分级，调查路径与方案推荐' },
      { id: 'capa', name: 'CAPA Agent', desc: '纠正预防措施智能生成，执行跟踪与有效性验证' },
      { id: 'nc', name: '不合格品 Agent', desc: '处置建议：隔离 / 返工 / 报废智能判定' },
      { id: 'change', name: '变更控制 Agent', desc: '变更影响分析自动化，任务智能分解与跟踪' }
    ]
  },
  {
    id: 'supply', no: '04', name: '供应与市场', sub: '供应商 · 投诉 · 警戒 · 不良事件',
    color: '#6d5bd0', soft: '#f0edfd', route: 'supply',
    agents: [
      { id: 'supplier', name: '供应商质量 Agent', desc: '绩效趋势与风险评估，现场审计计划智能生成' },
      { id: 'complaint', name: '投诉管理 Agent', desc: '投诉智能分类与风险升级，预警工单自动派发' },
      { id: 'signal', name: '警戒监测 Agent', desc: '信号智能监测与评价，个例报告在线生成' },
      { id: 'ae', name: '不良事件 Agent', desc: '不良事件智能研判，报告要素完整性与一致性校验' }
    ]
  },
  {
    id: 'audit', no: '05', name: '审计与知识', sub: '内审 · 培训 · 问答 · 报告',
    color: '#2563a8', soft: '#eaf2fb', route: 'audit',
    agents: [
      { id: 'internal-audit', name: '内审 Agent', desc: '审计计划与检查表自动生成，发现整改闭环跟踪' },
      { id: 'training', name: '培训 Agent', desc: '培训需求识别与课件生成，题库与档案自动更新' },
      { id: 'qa', name: '智能问答 Agent', desc: '基于知识库的 SOP / RAG 问答，体系文件秒级响应' },
      { id: 'report', name: '质量报告 Agent', desc: '质量周报 / 月报自动汇总，多维度对比与亮点提炼' }
    ]
  },
  {
    id: 'decision', no: '06', name: '决策与生态', sub: '质量驾驶舱 · 智能质量大脑',
    color: '#1e7d53', soft: '#e8f6ef', route: 'decision',
    agents: [
      { id: 'dashboard', name: '质量仪表盘', desc: '关键质量指标实时汇聚与多维下钻' },
      { id: 'brain', name: '智能质量大脑', desc: '跨域风险研判与资源优先级建议' },
      { id: 'kpi', name: '效率目标追踪', desc: '文件编制 / 录入差错 / 报告产出 / 审计准备' }
    ]
  }
];

/* WorkBuddy 资料库文件（由 WorkBuddy 会话同步，链接为真实资料库节点） */
const LIBRARY_SPACE_URL='https://www.workbuddy.cn/space/s/aZ1rnALITELzBRoNG72s6Q';
const LIBRARY_SYNC_AT='2026-12-11 14:08';
const LIBRARY_SYNC_CMD='请同步 WorkBuddy 资料库文件清单到质量平台：检索资料库全部文件，把文件名、类别、链接、更新时间同步到平台「文件资料库」（workbuddy.cn/space/d/ 真实节点链接），并发布更新后的平台。';
const LIBRARY_SEED=[
  { id:'LIB-001', name:'IVD法规简报_2026-11-01_至_2026-11-30.html', kind:'网页简报', topic:'法规情报',
    url:'https://www.workbuddy.cn/space/d/WmNTF8kgCLSc08TuyDxSBa', owner:'质量公共账号', updated:'2026-12-02',
    note:'NMPA / CMDE / CFDI 官方动态 12 条、体系差距分析与修改建议、待核实事项' },
  { id:'LIB-002', name:'和 Agent 一起用资料库', kind:'使用指南', topic:'其他',
    url:'https://www.workbuddy.cn/space/d/Bijrdu9KmvEFrqm09vrMbX', owner:'质量公共账号', updated:'2026-11-17',
    note:'WorkBuddy 资料库使用说明文档' }
];

const NAV_GROUPS = [
  { label: '总览', items: [
    { route: 'agents', name: 'Agent 中心', icon: 'M12 2a4 4 0 110 8 4 4 0 010-8zm-7 20a7 7 0 0114 0M5 10v4m-2-2h4m12-2v4m-2-2h4' }
  ]},
  { label: '质量业务域', items: [
    { route: 'regulatory', name: '法规与体系', icon: 'M6 3h9l4 4v14H6V3zm9 0v5h4M9 12h7M9 16h7' },
    { route: 'inspection', name: '检验与数据', icon: 'M4 19V9m5 10V5m5 14v-7m5 7V7' },
    { route: 'improvement', name: '问题与改进', icon: 'M12 3l9 16H3l9-16zm0 6v5m0 3v.5' }
  ]},
  { label: '协同与知识域', items: [
    { route: 'supply', name: '供应与市场', icon: 'M3 7l9-4 9 4-9 4-9-4zm0 0v10l9 4 9-4V7M12 11v10' },
    { route: 'audit', name: '审计与知识', icon: 'M9 5H5v14h14V5h-4M9 3h6v4H9V3zm3 8v5m0 3v.5' },
    { route: 'library', name: '文件资料库', icon: 'M4 5h7l2 2h7v12H4V5zm3 5h10m-10 4h10' },
    { route: 'decision', name: '质量决策', icon: 'M4 20V10m5 10V4m5 16v-6m5 6V8' }
  ]}
];

const SEED = {
  regulations: [
    { id:'REG-001', title:'医疗器械监督管理条例（国务院令第739号）配套细则修订动态', source:'NMPA', date:'2026-11-18', level:'高', domain:'注册管理', impact:'体外诊断试剂注册人主体责任进一步落实，需复核质量体系文件 6 份', url:'https://www.gov.cn/zhengce/content/2021-03/18/content_5593739.htm', status:'待评估', owner:'法规事务', due:'2026-12-12' },
    { id:'REG-002', title:'体外诊断试剂注册与备案管理办法（总局令第48号）常见问题解答（第三批）', source:'CMDE', date:'2026-11-25', level:'高', domain:'注册管理', impact:'自测版 / POCT 产品说明书与预期用途表述需按 Q&A 更新', url:'https://www.cmde.org.cn/', status:'评估中', owner:'注册部', due:'2026-12-15' },
    { id:'REG-003', title:'肿瘤标志物类定量检测试剂注册审查指导原则（2026 年修订）', source:'CMDE', date:'2026-11-02', level:'中', domain:'注册管理', impact:'分析性能评估方案需补充精密度与检出限验证章节', url:'https://www.cmde.org.cn/', status:'评估中', owner:'注册部 / QA', due:'2026-12-20' },
    { id:'REG-004', title:'欧盟 IVDR（EU 2017/746）过渡期延长公告与 EUDAMED 提交要求', source:'欧盟委员会', date:'2026-10-28', level:'高', domain:'国际法规', impact:'CE 证书转换计划需更新，性能评估报告（PER）按新格式提交', url:'https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32017R0746', status:'已转化', owner:'国际注册', due:'2026-11-30' },
    { id:'REG-005', title:'医疗器械唯一标识（UDI）第三批产品目录实施要求', source:'国家药监局', date:'2026-10-15', level:'中', domain:'质量合规', impact:'IVD 试剂需赋码 UDI-DI 并上传数据库，LIMS 需新增字段', url:'https://udid.nmpa.gov.cn/', status:'已转化', owner:'IT / QA', due:'2026-12-08' },
    { id:'REG-006', title:'省级体外诊断试剂集中带量采购公告（化学发光类）', source:'省医保局', date:'2026-11-20', level:'高', domain:'支付与集采', impact:'中选价格与供货承诺影响报价策略，需启动价格影响评估', url:'https://www.nhsa.gov.cn/', status:'待评估', owner:'市场准入', due:'2026-12-18' },
    { id:'REG-007', title:'医疗服务项目医保支付调整与 DRG/DIP 病组支付标准更新', source:'国家医保局', date:'2026-11-08', level:'中', domain:'支付与集采', impact:'检验类项目收费与成本核算需重新测算，关注医保编码映射', url:'https://www.nhsa.gov.cn/', status:'待评估', owner:'市场准入 / 财务', due:'2026-12-25' },
    { id:'REG-008', title:'FDA LDT 最终规则过渡安排通报', source:'FDA', date:'2026-09-22', level:'低', domain:'国际法规', impact:'美国 LDT 业务合规路径转向 IVD 器械申报，评估市场策略', url:'https://www.fda.gov/medical-devices', status:'已关闭', owner:'国际注册', due:'2026-10-31' }
  ],
  /* 法规转化任务：由「法规情报→转化任务」生成，落在质量体系行动项台账 */
  regTasks: [
    { id:'TRF-2026-001', regId:'REG-004', regTitle:'欧盟 IVDR（EU 2017/746）过渡期延长公告与 EUDAMED 提交要求', title:'更新 CE 证书转换计划至新过渡期节点', action:'按延长后的过渡期重排 IVDR 转换里程碑，更新注册台账并报管理层批准', owner:'国际注册', due:'2026-12-20', priority:'高', status:'进行中', created:'2026-11-30', source:'法规情报转化' },
    { id:'TRF-2026-002', regId:'REG-004', regTitle:'欧盟 IVDR（EU 2017/746）过渡期延长公告与 EUDAMED 提交要求', title:'按新格式改版性能评估报告（PER）模板', action:'依据 IVDR 新格式修订 PER 模板，选取 1 个代表产品试填并复核', owner:'注册部 / QA', due:'2026-12-28', priority:'高', status:'待执行', created:'2026-11-30', source:'法规情报转化' },
    { id:'TRF-2026-003', regId:'REG-005', regTitle:'医疗器械唯一标识（UDI）第三批产品目录实施要求', title:'LIMS 新增 UDI-DI 字段并验证', action:'在 LIMS 试剂主数据新增 UDI-DI 字段，完成数据迁移与接口联调验证', owner:'IT 组', due:'2026-12-15', priority:'中', status:'已完成', created:'2026-10-20', source:'法规情报转化' },
    { id:'TRF-2026-004', regId:'REG-005', regTitle:'医疗器械唯一标识（UDI）第三批产品目录实施要求', title:'IVD 试剂 UDI 赋码并上传数据库', action:'完成第三批目录内 IVD 试剂的 UDI-DI 赋码，按国家药监局要求上传数据库并留存回执', owner:'注册部 / QA', due:'2026-12-22', priority:'中', status:'进行中', created:'2026-10-20', source:'法规情报转化' }
  ],
  docs: [
    { id:'SOP-QA-001', title:'偏差管理标准操作规程', dept:'质量保证部', version:'V3.2', status:'受控', updated:'2026-10-12', owner:'张工' },
    { id:'SOP-QC-014', title:'OOS/OOT 结果调查规程', dept:'质量控制部', version:'V2.1', status:'受控', updated:'2026-09-28', owner:'李工' },
    { id:'SOP-QA-020', title:'CAPA 管理与有效性验证规程', dept:'质量保证部', version:'V2.0', status:'修订中', updated:'2026-11-20', owner:'张工' },
    { id:'SOP-PUR-007', title:'供应商准入与绩效评价规程', dept:'采购部', version:'V1.4', status:'受控', updated:'2026-07-16', owner:'王工' },
    { id:'SOP-QA-033', title:'数据完整性与审计追踪管理规程', dept:'质量保证部', version:'V1.0', status:'草稿', updated:'2026-12-01', owner:'张工' },
    { id:'SOP-RD-009', title:'设计变更控制规程', dept:'研发部', version:'V2.3', status:'受控', updated:'2026-08-05', owner:'陈工' }
  ],
  complianceItems: [
    { id:'ALCOA-1', item:'可归属（Attributable）', detail:'每条记录可追溯到操作者与时间', checked:true },
    { id:'ALCOA-2', item:'清晰可读（Legible）', detail:'记录清晰、持久、可辨认', checked:true },
    { id:'ALCOA-3', item:'同步记录（Contemporaneous）', detail:'操作发生时即时记录', checked:false },
    { id:'ALCOA-4', item:'原始真实（Original）', detail:'保留原始记录或经验证的真实副本', checked:true },
    { id:'ALCOA-5', item:'准确（Accurate）', detail:'无差错，必要时有更正痕迹', checked:false },
    { id:'ALCOA-6', item:'完整（Complete）', detail:'含所有数据与相关元数据', checked:true },
    { id:'ALCOA-7', item:'一致（Consistent）', detail:'按时间顺序、格式统一', checked:true },
    { id:'ALCOA-8', item:'持久（Enduring）', detail:'保存期限内可读可用', checked:true },
    { id:'ALCOA-9', item:'可获得（Available）', detail:'审计与检查时可及时调取', checked:true },
    { id:'ALCOA-OTHER', item:'其他（自定义检查项）', detail:'点击右侧「编辑」可自由填写本项的检查名称与内容', checked:false, custom:true }
  ],
  docRevisions: [
    { id:'REV-2601', docId:'SOP-QA-001', source:'ALCOA-3', sourceTitle:'同步记录（Contemporaneous）',
      conclusion:'偏差记录存在事后集中补录情况，不符合"操作发生时即时记录"要求',
      clause:'4.2 记录与报告', before:'偏差发生后 2 个工作日内完成记录填写。',
      after:'活动发生时应当即时记录；确需补录的，须经 QA 审核批准，并注明原因、实际发生时间与操作人。',
      reason:'合规审核 Agent 结论：ALCOA-3 未符合，须收紧补录控制', status:'待接受', proposer:'合规审核 Agent', date:'2026-12-01', handledAt:'', handler:'' },
    { id:'REV-2602', docId:'SOP-QC-014', source:'ALCOA-5', sourceTitle:'准确（Accurate）',
      conclusion:'检验原始记录更正未统一采用"划单线 + 签名 + 注明原因"的可追溯更正方式',
      clause:'3.4 原始数据更正', before:'原始记录写错时可以涂改，以最终结果为准。',
      after:'原始记录更正应划单线保留原内容清晰可读，更正人签名并注明日期与原因，禁止涂改、覆盖与橡皮擦除。',
      reason:'合规审核 Agent 结论：ALCOA-5 未符合，须规范更正痕迹要求', status:'待接受', proposer:'合规审核 Agent', date:'2026-12-01', handledAt:'', handler:'' },
    { id:'REV-2603', docId:'SOP-QA-020', source:'ALCOA-3', sourceTitle:'同步记录（Contemporaneous）',
      conclusion:'CAPA 有效性验证数据存在批量事后录入，验证记录与实际活动时间不一致',
      clause:'5.1 有效性验证', before:'CAPA 关闭前完成有效性验证并记录结果。',
      after:'有效性验证活动与记录应当同步进行，记录须包含数据产生的时间戳；禁止事后批量补录验证数据。',
      reason:'合规审核 Agent 结论：ALCOA-3 未符合，验证记录须同步留痕', status:'待接受', proposer:'合规审核 Agent', date:'2026-12-02', handledAt:'', handler:'' },
    { id:'REV-2600', docId:'SOP-PUR-007', source:'ALCOA-1', sourceTitle:'可归属（Attributable）',
      conclusion:'供应商绩效评价记录部分无评分人签名，无法归属到操作者',
      clause:'4.5 绩效评价记录', before:'绩效评价结果由采购部统一汇总填写。',
      after:'绩效评价记录须由评分人本人签署姓名与日期；汇总表须登记各评分人及其评分明细，确保可归属。',
      reason:'合规审核 Agent 结论：ALCOA-1 已整改，修订已接受', status:'已接受', proposer:'合规审核 Agent', date:'2026-11-18', handledAt:'2026-11-20 10:24', handler:'张工' }
  ],
  revTemplates: {
    'ALCOA-3': { docId:'SOP-QA-033', clause:'4.1 记录同步性',
      before:'各类记录应当在活动完成后及时填写。',
      after:'各类记录必须在活动发生的同时（同步）完成填写；电子系统应开启审计追踪，纸质记录当场签署日期时间。' },
    'ALCOA-5': { docId:'SOP-QA-033', clause:'4.3 数据更正',
      before:'数据录入错误时可在系统中直接修改保存。',
      after:'电子数据修改须保留审计追踪（修改前后值、修改人、时间、原因）；关键数据修改须经双人复核。' }
  },
  inspections: [
    { id:'INSP-26001', sample:'Batch-261101', item:'含量测定', unit:'%', lower:95, upper:105, values:[99.2,98.8,100.1,99.6,97.9,99.4,100.3,98.7,99.8,99.1], date:'2026-11-03', analyst:'李工', result:'合格' },
    { id:'INSP-26002', sample:'Batch-261105', item:'溶出度', unit:'%', lower:80, upper:100, values:[88.4,87.9,89.1,88.6,88.2,89.4,88.8,87.7,88.9,88.3], date:'2026-11-05', analyst:'李工', result:'合格' },
    { id:'INSP-26003', sample:'Batch-261108', item:'有关物质', unit:'%', lower:0, upper:2.0, values:[0.31,0.28,0.35,0.33,0.29,0.36,0.30,0.34,0.32,0.31], date:'2026-11-08', analyst:'赵工', result:'合格' },
    { id:'INSP-26004', sample:'Batch-261112', item:'含量测定', unit:'%', lower:95, upper:105, values:[98.9,99.3,99.1,98.7,99.5,99.0,98.8,99.2,99.4,93.8], date:'2026-11-12', analyst:'李工', result:'OOS' },
    { id:'INSP-26005', sample:'Batch-261120', item:'水分', unit:'%', lower:3.0, upper:5.0, values:[4.02,4.11,4.05,3.98,4.08,4.13,4.00,4.06,4.09,4.04], date:'2026-11-20', analyst:'赵工', result:'合格' },
    { id:'INSP-26006', sample:'Batch-261125', item:'溶出度', unit:'%', lower:80, upper:100, values:[81.2,82.5,81.8,80.9,82.1,81.5,82.3,81.0,81.7,82.0], date:'2026-11-25', analyst:'李工', result:'OOT' },
    { id:'INSP-26007', sample:'Batch-261128', item:'含量测定', unit:'%', lower:95, upper:105, values:[99.8,100.2,99.6,100.4,99.9,100.1,99.7,100.3,99.5,100.0], date:'2026-11-28', analyst:'李工', result:'合格' }
  ],
  stability: [
    { id:'STB-01', product:'产品 A（片剂）', batch:'Batch-260301', values:[99.8,99.6,99.3,99.0,98.7,98.2], points:['0月','3月','6月','9月','12月','18月'], spec:'≥ 90.0%', status:'正常' },
    { id:'STB-02', product:'产品 B（胶囊）', batch:'Batch-260502', values:[99.5,98.7,97.6,96.1,94.4,92.0], points:['0月','3月','6月','9月','12月','18月'], spec:'≥ 90.0%', status:'关注' },
    { id:'STB-03', product:'产品 C（注射剂）', batch:'Batch-260701', values:[100.1,99.8,99.6,99.4,99.1,98.8], points:['0月','3月','6月','9月','12月','18月'], spec:'≥ 95.0%', status:'正常' }
  ],
  deviations: [
    { id:'DEV-2026-041', title:'灌装线无菌检查取样环境偏差', source:'生产现场', level:'重大', status:'调查中', date:'2026-12-01', owner:'张工', description:'灌装过程中 A 级区粒子计数器报警，取样点浓度超出行动限，已暂停批次放行。' },
    { id:'DEV-2026-040', title:'Batch-261112 含量测定 OOS', source:'QC 实验室', level:'主要', status:'待调查', date:'2026-11-12', owner:'李工', description:'第 10 个平行样结果 93.8%，低于 95.0% 标准下限，其余结果正常。' },
    { id:'DEV-2026-039', title:'原料仓库温度记录缺失 2 小时', source:'仓储', level:'次要', status:'已关闭', date:'2026-10-23', owner:'王工', description:'温控系统网络中断，10:00-12:00 温度记录缺失，已人工补录并评估。' },
    { id:'DEV-2026-038', title:'标签打印批次号错误', source:'包装', level:'主要', status:'CAPA 中', date:'2026-10-08', owner:'陈工', description:'包装线打印模板配置错误，导致 300 盒标签批号错误，已隔离。' }
  ],
  capas: [
    { id:'CAPA-2026-018', devId:'DEV-2026-041', action:'修订 A 级区环境监测频次并开展人员再培训', owner:'张工', due:'2026-12-20', status:'执行中', effectiveness:'' },
    { id:'CAPA-2026-017', devId:'DEV-2026-040', action:'增加进样前系统适用性确认与平行样复核规则', owner:'李工', due:'2026-12-15', status:'待验证', effectiveness:'' },
    { id:'CAPA-2026-016', devId:'DEV-2026-038', action:'标签打印模板双人复核并上线批号自动校验', owner:'陈工', due:'2026-11-30', status:'已关闭', effectiveness:'连续 30 天无同类问题，验证通过' },
    { id:'CAPA-2026-015', devId:'DEV-2026-039', action:'温控系统增加本地缓存与断网报警', owner:'IT 组', due:'2026-11-15', status:'已关闭', effectiveness:'模拟断网测试通过，验证通过' }
  ],
  nonconformities: [
    { id:'NC-2026-075', item:' Batch-261112 成品含量不合格', qty:'1,200 盒', level:'主要', status:'隔离中', suggestion:'隔离待验 → 复测确认 → 评估影响 → 报废或让步接收', date:'2026-11-12' },
    { id:'NC-2026-074', item:'外包装标签批号错误', qty:'300 盒', level:'主要', status:'返工中', suggestion:'隔离 → 重新贴标 → 全检确认 → 放行', date:'2026-10-08' },
    { id:'NC-2026-073', item:'原料水分超标（供应商批次）', qty:'25 kg', level:'次要', status:'已关闭', suggestion:'退货处理并启动供应商绩效扣分', date:'2026-09-19' }
  ],
  changes: [
    { id:'CHG-2026-032', title:'灌装机更换高效过滤器型号', type:'设备变更', status:'评估中', owner:'工程部', date:'2026-11-28', impact:'涉及 SOP-QA-001、验证方案、环境监测点位；需完成 IQ/OQ/PQ 再确认', tasks:'① 变更申请 ② 影响评估 ③ 验证方案 ④ 执行与记录 ⑤ 关闭与培训' },
    { id:'CHG-2026-031', title:'LIMS 系统升级至 V4.2', type:'系统变更', status:'实施中', owner:'IT 组', date:'2026-11-10', impact:'涉及电子记录与审计追踪、接口 3 个、权限矩阵；需 CSV 验证', tasks:'① 需求确认 ② 风险评估 ③ 验证 ④ 数据迁移 ⑤ 上线与培训' },
    { id:'CHG-2026-030', title:'原料供应商切换（辅料 A）', type:'供应商变更', status:'已关闭', owner:'采购部', date:'2026-09-05', impact:'需完成小试、稳定性对比与供应商现场审计', tasks:'① 供应商评估 ② 样品检验 ③ 工艺验证 ④ 文件更新' }
  ],
  suppliers: [
    { id:'SUP-001', name:'华康原料有限公司', category:'关键原料', quality:92, delivery:88, response:90, risk:'低', auditDate:'2026-09-12' },
    { id:'SUP-002', name:'瑞泰辅料科技', category:'辅料', quality:78, delivery:82, response:75, risk:'中', auditDate:'2026-08-20' },
    { id:'SUP-003', name:'恒信包材集团', category:'内包材', quality:88, delivery:91, response:86, risk:'低', auditDate:'2026-10-08' },
    { id:'SUP-004', name:'新源生物科技', category:'关键原料', quality:64, delivery:70, response:62, risk:'高', auditDate:'2026-06-15' },
    { id:'SUP-005', name:'安捷检测仪器', category:'设备服务', quality:85, delivery:80, response:92, risk:'低', auditDate:'2026-07-30' }
  ],
  complaints: [
    { id:'CMP-2026-112', product:'产品 A', customer:'华东区域', category:'外观缺陷', level:'中', status:'处理中', date:'2026-11-28', owner:'市场部', note:'外盒压痕，批量待评估' },
    { id:'CMP-2026-111', product:'产品 B', customer:'华南区域', category:'疗效质疑', level:'高', status:'升级调查', date:'2026-11-19', owner:'医学部', note:'已启动不良反应关联性评价' },
    { id:'CMP-2026-110', product:'产品 C', customer:'华北区域', category:'包装破损', level:'低', status:'已关闭', date:'2026-10-30', owner:'市场部', note:'物流原因，已赔付' },
    { id:'CMP-2026-109', product:'产品 A', customer:'西南区域', category:'标签疑问', level:'中', status:'待派单', date:'2026-12-02', owner:'—', note:'批号印刷位置变更引起疑问' }
  ],
  signals: [
    { id:'SIG-2026-023', source:'投诉 + 文献', description:'产品 B 与胃肠道不适的聚集性信号（3 例）', date:'2026-11-22', assessment:'需进一步评价', status:'待评价' },
    { id:'SIG-2026-022', source:'监管通报', description:'同类产品批次召回信息，涉及有关物质限度', date:'2026-11-05', assessment:'无直接影响', status:'已评价' },
    { id:'SIG-2026-021', source:'内部检测', description:'产品 C 有关物质呈现缓慢上升趋势', date:'2026-10-18', assessment:'纳入趋势监测', status:'监测中' }
  ],
  adverseEvents: [
    { id:'AE-2026-087', case:'CN-2026-0871', product:'产品 B', event:'恶心、头晕', completeness:'完整', consistency:'一致', status:'已上报', date:'2026-11-20' },
    { id:'AE-2026-086', case:'CN-2026-0865', product:'产品 A', event:'皮疹', completeness:'缺报告人信息', consistency:'待核验', status:'补充中', date:'2026-11-14' },
    { id:'AE-2026-085', case:'CN-2026-0852', product:'产品 C', event:'注射部位疼痛', completeness:'完整', consistency:'一致', status:'已上报', date:'2026-10-29' }
  ],
  audits: [
    { id:'AUD-2026-014', title:'2026 年度 GMP 内审（生产与 QC）', scope:'生产车间、QC 实验室、数据仓库', date:'2026-11-18', status:'整改中', findings:7, closed:4 },
    { id:'AUD-2026-013', title:'供应商现场审计（新源生物）', scope:'原料生产、变更控制、检验能力', date:'2026-10-22', status:'已完成', findings:5, closed:5 },
    { id:'AUD-2026-012', title:'数据完整性专项内审', scope:'LIMS、色谱数据系统、纸质记录', date:'2026-09-15', status:'已完成', findings:3, closed:3 }
  ],
  auditChecklist: [
    { id:'CHK-01', clause:'ISO 13485 7.5.1', item:'生产控制：作业指导书是否现行有效', result:'符合' },
    { id:'CHK-02', clause:'GMP 第 84 条', item:'批生产记录是否完整、同步', result:'观察项' },
    { id:'CHK-03', clause:'ISO 13485 7.6', item:'监视测量设备校准状态与标识', result:'符合' },
    { id:'CHK-04', clause:'GMP 第 223 条', item:'偏差调查是否含根因与影响评估', result:'不符合' },
    { id:'CHK-05', clause:'21 CFR 11.10', item:'电子记录审计追踪是否开启且复核', result:'符合' },
    { id:'CHK-06', clause:'GMP 第 144 条', item:'供应商绩效评价是否定期执行', result:'观察项' }
  ],
  trainings: [
    { id:'TRN-001', role:'QC 检验员', course:'OOS/OOT 调查与判定', hours:2, status:'已完成', due:'2026-11-30', score:92 },
    { id:'TRN-002', role:'生产操作员', course:'A 级区无菌操作规范', hours:3, status:'进行中', due:'2026-12-15', score:0 },
    { id:'TRN-003', role:'QA 工程师', course:'数据完整性与 ALCOA+', hours:2, status:'未开始', due:'2026-12-25', score:0 },
    { id:'TRN-004', role:'采购 / 供应商管理员', course:'供应商质量风险管理', hours:1.5, status:'已完成', due:'2026-10-20', score:88 }
  ],
  kb: [
    { id:'KB-01', title:'SOP-QC-014 OOS/OOT 结果调查规程', type:'SOP', tags:['OOS','OOT','调查','复测'], content:'检验结果超出质量标准（OOS）时，检验员应在 1 个工作日内报告 QC 负责人，启动实验室初步调查，内容包括：仪器状态、试剂批号、方法执行、计算过程、样品制备与人员操作。初步调查无法确认实验室原因时，应启动全面调查并评估对已放行批次的影响。复测须经 QA 批准，不得仅凭复测合格判定原结果无效。' },
    { id:'KB-02', title:'SOP-QA-001 偏差管理规程', type:'SOP', tags:['偏差','分级','调查','5Why'], content:'偏差按影响程度分为次要、主要、重大三级。重大偏差须在 24 小时内上报 QA 负责人并成立调查小组。调查应使用 5Why、鱼骨图等工具识别根本原因，并在 30 个工作日内完成调查与 CAPA 制定。偏差关闭前须完成影响评估与有效性确认。' },
    { id:'KB-03', title:'SOP-QA-020 CAPA 管理与有效性验证', type:'SOP', tags:['CAPA','有效性','验证','纠正措施'], content:'CAPA 应明确措施、责任人、完成期限与验证方式。纠正措施消除已发生问题的原因，预防措施消除潜在原因。有效性验证应在措施完成后 1-3 个月内执行，方式包括趋势数据对比、抽样检查与审计确认；验证不通过须重新分析原因。' },
    { id:'KB-04', title:'数据完整性与 ALCOA+ 要求', type:'指南', tags:['数据完整性','ALCOA','审计追踪','电子记录'], content:'ALCOA+ 包括可归属、清晰可读、同步记录、原始真实、准确、完整、一致、持久、可获得。电子系统须开启审计追踪，禁止共享账号，关键数据修改需书面说明并经复核。纸质记录更正应划单线、签名日期并注明原因。' },
    { id:'KB-05', title:'法规情报：2026 版药典微生物限度更新', type:'法规', tags:['药典','微生物','检验','标准'], content:'2026 版药典对部分剂型微生物限度检查方法进行了修订，QC 需在方法转移前完成方法学确认，并更新相应 SOP 与检验记录模板。变更执行前应完成变更控制评估。' },
    { id:'KB-06', title:'供应商分级与现场审计周期', type:'指南', tags:['供应商','审计','风险','绩效'], content:'关键供应商每年至少一次现场审计；高风险供应商每半年一次。绩效评价维度包括质量（40%）、交付（30%）、响应（30%），总分低于 70 分触发风险升级与整改要求。' }
  ],
  trends: [
    { month:'1月', deviations:12, oos:3, capaOnTime:82, complaints:8 },
    { month:'2月', deviations:10, oos:2, capaOnTime:85, complaints:6 },
    { month:'3月', deviations:14, oos:4, capaOnTime:79, complaints:9 },
    { month:'4月', deviations:11, oos:2, capaOnTime:88, complaints:7 },
    { month:'5月', deviations:9, oos:3, capaOnTime:90, complaints:5 },
    { month:'6月', deviations:13, oos:3, capaOnTime:84, complaints:8 },
    { month:'7月', deviations:8, oos:1, capaOnTime:92, complaints:6 },
    { month:'8月', deviations:10, oos:2, capaOnTime:90, complaints:5 },
    { month:'9月', deviations:7, oos:2, capaOnTime:94, complaints:4 },
    { month:'10月', deviations:9, oos:1, capaOnTime:91, complaints:5 },
    { month:'11月', deviations:6, oos:2, capaOnTime:95, complaints:4 },
    { month:'12月', deviations:4, oos:1, capaOnTime:96, complaints:3 }
  ],
  efficiencyTargets: [
    { key:'doc', name:'文件编制', value:'-50%', current:38, note:'SOP 起草与修订工时下降' },
    { key:'entry', name:'录入差错', value:'-80%', current:72, note:'检验原始记录结构化录入' },
    { key:'report', name:'报告产出', value:'-60%', current:55, note:'周报/月报自动汇总' },
    { key:'audit', name:'审计准备', value:'-40%', current:34, note:'检查表与证据自动归集' }
  ]
};

/* 法规官方原文链接映射（用于旧数据迁移回填） */
const REG_URLS={'REG-001':'https://www.gov.cn/zhengce/content/2021-03/18/content_5593739.htm',
'REG-002':'https://www.cmde.org.cn/',
'REG-003':'https://www.cmde.org.cn/',
'REG-004':'https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32017R0746',
'REG-005':'https://udid.nmpa.gov.cn/',
'REG-006':'https://www.nhsa.gov.cn/',
'REG-007':'https://www.nhsa.gov.cn/',
'REG-008':'https://www.fda.gov/medical-devices'};
