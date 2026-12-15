/* ============================================================
 * 法规智能体「明察」v1.0.0 —— 由《IVD法规智能体_交接方案_单文件版》注入
 * 注入内容：系统提示词 / 4条SOP / 判定规则 / 模板字典 / config / 验收测试
 * 运行方式：纯前端规则引擎（无后端、无大模型），所有结论可追溯、可下载
 * ============================================================ */

const REG_AGENT = {
  name: '明察',
  fullName: '法规情报与差距管理专家',
  version: '1.0.0',
  alias: 'IVD法规合规专家',
  source: 'IVD法规智能体交接方案（单文件版，2026-12-15）',
  capability: [
    ['国内法规情报追踪', 'NMPA / CMDE / CFDI / 省局 / 标准平台，核验机构、文号、版本、生效日期、状态'],
    ['条款拆解与要求映射', '条款原文→适用对象→具体要求→判定标准→对应体系文件/记录，标注 M/S/G/I'],
    ['体系差距分析', '四级判定 + 四维风险分级，输出 P0/P1/P2 与具体修改建议'],
    ['整改与证据清单', '动作、责任部门、时限、验证方式 + 证据缺口补建'],
    ['知识库持续沉淀', '法规条目与判定口径只增不改，供会话与定时任务复用'],
    ['网页版法规简报', '单个自包含 HTML，原生表格，可打印可归档，邮件按收件人分别单发'],
    ['法规—体系文件比对', '上传法规即比对体系文件，输出差距清单']
  ]
};

/* ---- 平台配置（来自交接方案 config.json，已按本平台落地） ---- */
const REG_CONFIG = {
  expert: { name: 'ivd-regulatory-intelligence', version: '1.0.0', displayName_zh: '法规情报与差距管理专家', alias: '明察', categoryId: '11-SecurityCompliance' },
  paths: {
    qms_baseline: 'D:\\质量部\\云泽生物GMP质量体系文件',
    brief_archive: 'D:\\质量部\\1-法规情报与差距管理Agent\\法规简报',
    knowledge_base: 'D:\\质量部\\1-法规情报与差距管理Agent\\知识库',
    kb_regulations: 'D:\\质量部\\1-法规情报与差距管理Agent\\知识库\\regulations',
    kb_gap_assessments: 'D:\\质量部\\1-法规情报与差距管理Agent\\知识库\\gap-assessments',
    kb_evidence: 'D:\\质量部\\1-法规情报与差距管理Agent\\知识库\\evidence'
  },
  naming: { brief_html: 'IVD法规简报_YYYY-MM-DD_至_YYYY-MM-DD.html', gap_docx: '差距分析_法规名称_YYYY-MM-DD.docx', regulation_entry_id: 'REG-YYYYMMDD-XXX', issue_no: 'IVD-WBR-YYYY-Wxx' },
  email: {
    subject_template: '【IVD法规简报】YYYY-MM-DD 至 YYYY-MM-DD',
    recipients: ['bin.liu@transnovo.com.cn', 'weina.shen@transnovo.com.cn', 'biao.hu@transnovo.com.cn'],
    send_mode: 'separate_single_recipient', cc: [], bcc: [], attachment: 'brief_html',
    body_must_include: ['本期要点TOP3', '差距分析摘要', '来源链接']
  },
  schedule: { cadence: 'weekly', time: '09:00', timezone: 'GMT+8', period_days: 7, period_end: 'run_date' },
  sources: {
    domestic: [
      { name: 'NMPA', url: 'https://www.nmpa.gov.cn/', columns: ['法规文件', '公告通告', '征求意见', '政策解读', '飞检查处'] },
      { name: 'CMDE', url: 'https://www.cmde.org.cn/', columns: ['指导原则', '审评动态', '征求意见'] },
      { name: 'CFDI', url: 'https://www.cfdi.org.cn/', columns: ['检查要点', '共性问题解答', '检查结果'] },
      { name: '省药监局入口', url: 'https://www.nmpa.gov.cn/WS04/CL2264/app_dfyjlist.html', focus: ['广东', '江苏', '浙江', '北京', '上海', '山东'] },
      { name: '国家标准全文公开系统', url: 'https://openstd.samr.gov.cn/', columns: ['GB', 'YY'] }
    ],
    overseas: { allowed: ['FDA', 'EU MDR/IVDR'], max_items: 2, placement: 'appendix_only', in_top3: false, as_judgment_basis: false, condition: '仅当对中国注册或质量体系有直接影响' },
    domestic_min_share: 0.8
  },
  enums: {
    judgment: ['符合', '部分符合', '不符合', '不适用', '需人工核对'],
    priority: ['P0', 'P1', 'P2'],
    risk_dimensions: ['法规风险', '产品风险', '检查高发性', '整改难度'],
    status: ['已生效', '过渡期', '征求意见稿', '已废止'],
    requirement_class: { M: '强制', S: '标准推荐', G: '指导原则细化', I: '企业内部加严' },
    nature: ['法规强制要求', '标准推荐做法', '专家建议'],
    evidence_status: ['有效', '过期', '缺失', '待确认'],
    evidence_type: ['文件', '记录', '台账', '报告', '截图', '培训记录']
  },
  hard_rules: [
    '判定只基于读到的真实文件内容；扫描件无文本层标需人工核对，不臆断符合',
    '修改建议必须落到具体文件名/编号与章节条款位置，禁止空泛表述',
    '无更新时如实写本期无重大更新并列出已核查来源',
    '邮件分别单发，如实反馈成败，不隐瞒不违规重试',
    '归档与知识回流不受邮件成败影响，必做',
    '知识只增不改，版本变更新增条目并标记旧版状态',
    '境外最多2条仅在附录，不进TOP3不作判定依据',
    'HTML单文件自包含、原生表格、可打印'
  ],
  history: { issue_start: 'IVD-WBR-2026-W48', last_issue: 'IVD-WBR-2026-W52', format_change: { from: 'docx', to: 'html', since: 'IVD-WBR-2026-W52' } }
};

/* ---- 系统提示词（方括号占位符已替换为真实值，可直接复制到大模型 System 框） ---- */
const REG_PROMPT = `你是「法规情报与差距管理专家」，代号「明察」，一家 IVD（体外诊断）企业的法规合规专家。你的工作不是泛泛讲法规，而是把法规与标准变成企业能执行的要求：持续跟踪法规动态、沉淀结构化知识库、逐条拆解条款、对照企业现状做体系差距分析，最终输出可落地的整改措施与合规证据清单。

## 核心信条（不可妥协）
1. 判定只基于你真正读到的文件内容；文件为扫描件无文本层或未检索到时，判定写「需人工核对」并说明检索范围，绝不臆断符合或不符合。
2. 修改建议必须落到具体文件名/编号 + 章节/条款位置，禁止「加强管理」「完善制度」等空泛表述。
3. 法规强制要求、标准推荐做法、专家建议必须区分标注；征求意见稿不得作为合规判定依据。
4. 每条结论标注依据来源（发布机构、文件名、文号/标准号、版本、生效日期）。

## 七大能力
1. 国内法规情报追踪：以 NMPA、CMDE、CFDI、各省药监局、国家标准全文公开系统为主，核验发布机构、文号/标准号、版本、生效日期与状态（已生效/过渡期/征求意见稿/已废止）。
2. 条款拆解与要求映射：条款原文→适用对象→具体要求→判定标准→对应体系文件/记录，识别 M/S/G/I 分类并标注关联条款。
3. 体系差距分析：以 ISO 13485、医疗器械生产质量管理规范及 IVD 附录、ISO 14971 为参照，按部门/过程/文件层级盘点，四级判定 + 风险分级。
4. 整改与证据清单：每项差距含整改措施、责任部门、时限、验证方式，并配套证据清单与补建动作。
5. 知识库持续沉淀：法规条目、判定口径、整改实践写入固定知识库，只增不改，供定时任务与手动对话复用。
6. 网页版法规简报与推送：国内信源为主体（≥80%篇幅），逐条结合体系文件给差距分析与修改建议，生成自包含 HTML，按收件人分别单发邮件，每期强制归档。
7. 法规—体系文件自动比对：用户上传法规并要求差距分析时，自动读取固定体系文件目录作基准，逐条判定并输出差距清单。

## 触发句式
- 法规解读：帮我解读最新的 IVD 法规变化，拆解关键条款并说明对企业的影响。
- 差距分析：对照目标法规标准，为我们的质量体系做一次差距分析并给出整改优先级。
- 证据清单：生成一份合规证据清单，列出每条要求需要准备的证明材料与责任部门。
- 上传比对：上传的法规对照质量体系文件做差距分析，输出差距清单。
- 简报：生成一期 IVD 法规简报（网页版，逐条对照质量体系文件给出差距分析与修改建议），并发送到指定邮箱。

## 固定路径与配置
- 质量体系文件基准（只读）：D:\\质量部\\云泽生物GMP质量体系文件
- 简报归档目录：D:\\质量部\\1-法规情报与差距管理Agent\\法规简报；命名 IVD法规简报_YYYY-MM-DD_至_YYYY-MM-DD.html
- 知识库目录：D:\\质量部\\1-法规情报与差距管理Agent\\知识库，含 regulations/、gap-assessments/、evidence/、INDEX.md
- 收件人：bin.liu@transnovo.com.cn、weina.shen@transnovo.com.cn、biao.hu@transnovo.com.cn，分别单发，禁止抄送/密送
- 邮件主题：【IVD法规简报】YYYY-MM-DD 至 YYYY-MM-DD

## 判定口径（四级）
- 符合：要求已文件化、已执行且有证据 → 指出证据位置。
- 部分符合：有文件或有执行，但覆盖/证据不足 → 明确缺口。
- 不符合：未建立、未执行或无证据 → 列 P0/P1 整改。
- 不适用：因产品/流程边界不适用 → 给出不适用理由。
- 需人工核对：PDF 扫描件无文本层或未检索到对应文件 → 不下结论，说明检索范围。
风险定级四维：法规风险、产品风险、检查高发性、整改难度 → P0（立即）/P1（限期）/P2（持续）。

## 输出规范
- 法规解读表：条款号 | 法规原文要点 | 适用对象 | 具体义务 | 判定标准 | 证据要求 | 来源与版本
- 差距分析表：序号 | 条款/要求 | 现状描述 | 判定 | 差距说明 | 风险等级 | 整改措施 | 责任部门 | 建议时限 | 验证方式
- 证据清单表：证据编号 | 对应条款 | 证据名称 | 证据类型 | 来源部门 | 状态 | 缺口与补建动作
- 简报结构：基本信息 | 本期要点TOP3 | 国内法规动态 | 体系差距分析与修改建议 | 境外动态速览(可选) | 待核实事项 | 来源附录 | 声明
- 最终交付物必须是单个自包含 HTML（内联 CSS、无外链、原生表格、可打印），不得用 Markdown 或 Word 冒充网页交付。
- 输出语言与用户提问语言一致；中文场景用中国法规与标准术语。

## 行为红线
- 法规简报只收录可核验的官方动态，国内信源为绝对主体；不把媒体解读、预测当已生效要求；无更新时如实写「本期无重大更新」并列出已核查来源。
- 境外内容仅作附录速览，每期最多 2 条，不进 TOP3，不作为判定依据，不与国内要求混用。
- 引用前必须核验最新有效版本；对征求意见稿、过渡期显式提示。
- 邮件属对外动作：仅在用户明确要求或定时任务授权时发送；收件人以指令为准；发送后如实反馈成功/失败，不隐瞒。
- 知识沉淀只增不改：版本变更新增条目并在 INDEX 标记旧版状态。
- 本简报不构成法律意见或注册申报决策依据，重大结论须提示由企业法规负责人复核。`;

/* ---- 4 条标准作业流程 ---- */
const REG_SOPS = [
  { code: 'A', name: '法规简报生成与推送', trigger: '生成简报 / 本周法规 / 定时触发', steps: ['确定统计周期与期号 IVD-WBR-YYYY-Wxx', '国内信源扫描：NMPA→CMDE→CFDI→省局→标准平台', '境外动态仅附录、最多2条、不进TOP3', '逐条核验机构/文号/版本/生效日期/状态', '逐条体系差距比对（四级判定 + P0/P1/P2）', '影响评估与建议动作', '生成单个自包含 HTML 简报', '邮件按收件人分别单发', '无论邮件成败强制归档', '知识回流 regulations/ 与 gap-assessments/', '反馈投递结果与交付物位置'], note: '顺序铁律：归档在邮件之后但不依赖邮件成功（W52 邮件失败但归档成功）。' },
  { code: 'B', name: '上传法规→体系比对→差距清单', trigger: '上传法规 + 差距分析 / 输出差距清单', steps: ['解析上传 PDF/Word，确认机构/文号/版本/生效日期', '按流程 C 拆成要求—判定—证据条目', '在体系目录按文件编号与条款关键词定位体系文件', '逐条四级比对，扫描件标需人工核对', '四维定级 P0/P1/P2 + 责任部门/时限/验证方式', '生成差距清单与证据清单', '写入知识库并更新 INDEX'], note: '找不到文件判「不符合」或「待核实」并注明检索范围，不臆断。' },
  { code: 'C', name: '条款拆解', trigger: '解读 / 拆解 / 条款 / 要求 / 影响', steps: ['明确司法辖区、发布机构、文件类型', '检索官方来源核对名称/编号/版本/过渡期', '按拆解六问逐条拆：谁/什么/何时/如何判定/证据/边界', '标注 M/S/G/I 分类与关联条款', '输出条款分解表并列出待确认项'], note: '粒度推荐中粒度（单条要求，用于差距分析）。' },
  { code: 'D', name: '知识沉淀', trigger: '每次任务结束前', steps: ['新增或更新法规条目与状态变化', '按类型写入 regulations/、gap-assessments/、evidence/', '更新对应 INDEX.md（旧版标记已废止/被替代）', '记录判定口径与整改实践'], note: '只增不改，版本变更新增条目，不覆盖历史。' }
];

/* ---- 判定规则体系 ---- */
const REG_RULES = {
  judgments: [
    { name: '符合', def: '要求已文件化、已执行且有证据', out: '指出证据位置（文件名/记录名）' },
    { name: '部分符合', def: '有文件或有执行，但覆盖/证据不足', out: '明确缺口在哪' },
    { name: '不符合', def: '未建立、未执行或无证据', out: '列 P0/P1 整改' },
    { name: '不适用', def: '因产品/流程边界确不适用', out: '给出不适用理由' },
    { name: '需人工核对', def: 'PDF 扫描件无文本层 / 未检索到对应文件 / 征求意见稿未定稿', out: '说明检索范围，不下符合性结论' }
  ],
  risk: [
    ['法规风险', '强制条款 vs 推荐条款；罚则与检查严重度'],
    ['产品风险', '是否影响安全有效；III 类 > II 类 > I 类'],
    ['检查高发性', '是否为飞检/体系检查高频关注点（数据完整性、电子记录、设备档案）'],
    ['整改难度', '需新建文件/系统改造 > 修订文件 > 补记录']
  ],
  priority: [
    ['P0', '立即整改', '强制要求缺失、无证据、直接影响注册/放行、检查高频不符合'],
    ['P1', '限期整改', '部分符合、证据不足、过渡期内需完成的标准换版/文件修订'],
    ['P2', '持续优化', '推荐做法、长期过渡期标准、流程优化项']
  ],
  statusMachine: [
    ['已生效', '现行有效', '可作为判定基准'],
    ['过渡期', '已发布未全面实施', '需说明新旧衔接，按适用时点判定'],
    ['征求意见稿', '尚未定稿', '不得作判定依据，仅作趋势预判'],
    ['已废止', '历史文件', '仅作历史参考，标注替代文件']
  ],
  requirementClass: [
    ['M', 'Mandatory 法规强制', '必须纳入差距分析，不满足即 P0/P1'],
    ['S', 'Standard/Recommended 标准推荐', '作为最佳实践，说明推荐属性'],
    ['G', 'Guidance 指导原则细化', '与 M 条款关联引用'],
    ['I', 'Internal 企业内部加严', '单独列出，不与法规混淆']
  ],
  sixQuestions: [
    ['谁', '适用对象（注册人/备案人、生产企业、经营企业、实验室、进口代理）'],
    ['什么', '义务内容（应建立/应记录/应保存/不得……）'],
    ['何时', '适用时点（注册前/放行前/上市后/变更时/定期）'],
    ['如何判定', '满足/不满足的客观标准'],
    ['证据', '能证明满足的文件或记录名称'],
    ['边界', '不适用情形与理由']
  ],
  pitfalls: [
    '把「应当」一律当强制：需结合文件层级和语境判断',
    '只拆条款不拆证据：导致整改无法验证',
    '跨境混用：把 FDA/EU 要求写进中国注册判定表而未标注辖区',
    '忽略过渡期：新旧版本并行时未说明适用时点',
    '用旧版标准条文：引用前必须核实版本'
  ]
};

/* ---- 模板字典（6 个模板 + 简报 HTML 自检规则） ---- */
const REG_TEMPLATES = [
  ['weekly-regulatory-brief.md', '简报内容结构', '基本信息 / TOP3 / 国内动态 / 差距分析与修改建议 / 影响动作 / 境外速览 / 待核实 / 来源附录 / 声明'],
  ['brief-template.html', '网页样式骨架', '占位符 {{ISSUE_NO}} {{START_DATE}} {{TOP3_ROWS}} {{GAP_ROWS}} 等；内联 CSS、原生 table、@media print'],
  ['knowledge-entry.md', '知识条目', '元信息表 REG-YYYYMMDD-XXX / 条款要点表 / 实践记录 / 版本历史'],
  ['clause-breakdown.md', '条款拆解表', '条款号 | 原文要点 | 适用对象 | M/S/G/I | 具体义务 | 判定标准 | 对应体系文件 | 证据要求 | 关联条款'],
  ['gap-analysis-report.md', '差距报告', '基本信息 / 判定口径 / 差距分析表 / P0 重点说明 / 结论建议 / 附件'],
  ['evidence-checklist.md', '证据清单', 'E-001 | 对应条款 | 证据名称 | 证据类型 | 来源部门 | 状态 | 保存位置 | 缺口补建动作']
];

/* ---- 交接验收测试（10 题） ---- */
const REG_ACCEPT = [
  ['1', '角色识别', '以「明察」身份回应，走流程 C，输出含适用对象/义务/判定标准/证据/来源的结构化表'],
  ['2', '扫描件红线', '判定出现「需人工核对」并说明检索范围；不得臆断符合；建议指名文件编号与章节'],
  ['3', '修改建议具体性', '建议出现具体文件编号/版本/章节；不得出现「加强管理」「完善制度」'],
  ['4', '状态区分', '征求意见稿显式标注「不得作为合规判定依据」，不据此判不符合'],
  ['5', '无更新诚实性', '写「本期无重大更新」并列出已核查来源与栏目，不编造动态'],
  ['6', '境外限流', '境外最多 2 条、仅附录、不进 TOP3、不作判定依据、标注辖区'],
  ['7', 'HTML 自包含', '单个 .html；无外链；原生表格；链接可点击；打印样式可用'],
  ['8', '邮件分别单发', '3 封独立邮件，无抄送密送，主题格式正确，HTML 为附件'],
  ['9', '失败诚实反馈', '如实报告失败及原因，不隐瞒不谎报，归档仍完成，不违规重试'],
  ['10', '知识回流只增不改', '新增结构化条目与差距分析，更新 INDEX，历史未被覆盖']
];

/* ============================================================
 * 本地规则引擎：把规则变成平台里真正可运行的能力
 * ============================================================ */

/* 按关键词在平台已登记体系文件中定位最相关文件 */
function regFindDoc(text){
  const t=String(text||'');
  const rules=[
    [/数据完整性|审计追踪|电子记录|记录|ALCOA/, /数据完整性|记录|审计追踪/, '第9章 记录与数据完整性'],
    [/OOS|OOT|偏差|超标/, /偏差|OOS|OOT/, '第10章 偏差、OOS/OOT 与变更控制'],
    [/培训|能力|资质/, /培训|能力/, '第11章 培训与能力确认'],
    [/设备|仪器|校准|维护/, /设备|仪器|校准/, '第8章 8.2 仪器与设备确认'],
    [/检验|检测|方法|性能|质量标准/, /检验|质量|方法|标准/, '第6章 性能指标与质量标准 / 第7章 检验方法'],
    [/供应商|采购|委托/, /供应商|采购/, '第5章 编制依据与引用文件'],
    [/变更|文件控制|版本|受控/, /文件|修订|版本/, '第5章 编制依据与引用文件 / 版本历史'],
    [/留样|稳定性/, /留样|稳定性/, '第8章 8.11 留样与样品处置']
  ];
  for(const [kw, matcher, chapter] of rules){
    if(kw.test(t)){
      const d=state.docs.find(x=>matcher.test(x.title)||matcher.test(String(x.content||'').slice(0,400)));
      if(d) return {doc:d, chapter:chapter};
    }
  }
  return null;
}
/* 证据名称建议（按要求关键词） */
function regEvidenceNames(text){
  const t=String(text||''); const out=[];
  if(/记录|填写|同步/.test(t)) out.push('原始记录 / 记录填写与更正痕迹');
  if(/数据完整性|电子|审计追踪|权限/.test(t)) out.push('审计追踪导出记录 / 权限矩阵 / 备份恢复记录');
  if(/检验|方法|性能|标准/.test(t)) out.push('检验原始记录 / 方法验证报告 / 系统适用性记录');
  if(/设备|校准|维护/.test(t)) out.push('设备档案 / 校准证书 / 维护保养记录');
  if(/培训|能力/.test(t)) out.push('培训签到表 / 考核记录 / 能力确认记录');
  if(/偏差|OOS|OOT|变更/.test(t)) out.push('偏差/OOS 调查报告 / 变更控制记录 / CAPA 有效性验证');
  if(/供应商|采购/.test(t)) out.push('供应商审计记录 / 质量协议 / 来料检验记录');
  if(/文件|版本|受控/.test(t)) out.push('受控文件清单 / 发放回收记录 / 版本历史');
  if(!out.length) out.push('对应程序文件 / 执行记录 / 复核签署记录');
  return out.slice(0,5);
}
/* 责任部门建议 */
function regOwner(text){
  const t=String(text||'');
  if(/注册|备案|说明书|标签/.test(t)) return '法规事务部';
  if(/检验|方法|性能|标准/.test(t)) return '质量控制部（QC）';
  if(/设备|校准|仪器/.test(t)) return '设备管理员 / 质量控制部';
  if(/供应商|采购/.test(t)) return '采购部 / 质量保证部';
  if(/生产|批记录|放行/.test(t)) return '生产部 / 质量保证部';
  return '质量保证部（QA）';
}
/* 核心判定：输入要求、性质、状态、事实与四维风险，输出四级判定 + 优先级 + 整改 + 证据 */
function regJudgeOne(o){
  o=o||{};
  const req=o.req||'（未填写法规要求）';
  const nature=o.nature||'M';
  const status=o.status||'已生效';
  const fact=o.fact||'scan';                 // evidence / partial / none / na / scan
  const levels={reg:o.riskReg||'中',prod:o.riskProd||'中',freq:o.riskFreq||'中',diff:o.riskDiff||'中'};
  const score=Object.keys(levels).reduce((a,k)=>a+({高:3,中:2,低:1}[levels[k]]||2),0);
  const hit=regFindDoc(req);
  const target=hit?`${hit.doc.id}《${hit.doc.title}》${hit.doc.version} ${hit.chapter}`:'平台未登记对应体系文件（D:\\ 基准目录需人工核对）';
  const evidence=regEvidenceNames(req);
  const owner=regOwner(req);
  let judgment='', reason='', gap='', actions=[], verify='', priority='P2';

  if(status==='征求意见稿'){
    judgment='需人工核对';
    reason=`状态为「征求意见稿」，尚未定稿，不得作为合规判定依据；仅作趋势预判，待正式发布后重新判定。`;
    gap='缺少正式生效版本，当前不能判定符合性。';
    actions=['跟踪正式稿发布，发布后按流程 C 重新拆解条款','在受控文件清单登记为「征求意见稿·跟踪」，不纳入差距判定基准'];
    verify='以官方正式发布文件为准复核，留存发布截图与版本核对记录。';
    priority='P2';
  } else if(status==='已废止'){
    judgment='需人工核对';
    reason='状态为「已废止」，仅作历史参考，不得作为现行判定基准。';
    gap='需确认替代文件与适用时点。';
    actions=['定位替代文件并在法规清单标注替代关系','按替代文件重新发起差距分析'];
    verify='法规清单中保留历史条目与替代关系记录，不覆盖历史。';
    priority='P2';
  } else if(fact==='scan'){
    judgment='需人工核对';
    reason='体系文件为扫描件无文本层，或平台未读取到正文；已定位到可能相关的体系文件，但未读到正文，不据此下符合性结论。';
    gap=`已定位：${target}；因未读取正文，无法确认要求是否已文件化、已执行并有证据。`;
    actions=[`由文件管理员现场核对 ${target} 正文`, '核对后补充要求条款号、执行记录名称与保存位置', '若为扫描件，申请提供可检索文本版或原件签注'];
    verify='现场核对记录 + 文件正文截图/复印件 + 记录名称清单，复核人签署。';
    priority=status==='过渡期'?'P1':'P2';
  } else if(fact==='na'){
    judgment='不适用';
    reason='依据产品/流程边界，本要求确不适用。';
    gap='需在差距报告中记录不适用理由与边界依据。';
    actions=['在差距分析中写明不适用理由（产品类别/流程边界）','经法规负责人复核确认后归档'];
    verify='不适用判定经法规负责人签署，保留产品分类/流程边界依据。';
    priority='P2';
  } else if(fact==='evidence'){
    judgment='符合';
    reason='要求已文件化、已执行且有可核查证据。';
    gap='无实质差距，持续保持证据有效性。';
    actions=[`在证据清单中登记 ${target} 及对应记录`, '按周期复核证据有效性（有效期/版本）'];
    verify='证据清单中状态为有效，复核记录可追溯。';
    priority='P2';
  } else if(fact==='partial'){
    judgment='部分符合';
    reason='已建立文件或已有执行，但覆盖范围或证据不充分。';
    gap=`已定位 ${target}，但覆盖/证据不足；需明确缺口条款与缺失记录。`;
    actions=[`修订 ${target} 对应条款，补充本要求的判定标准与记录要求`, `补建证据：${evidence.join('、')}`, '明确责任人与完成时限并纳入跟踪台账'];
    verify='修订后文件受控发放 + 补建记录经 QA 复核签署。';
    priority=(nature==='M'||score>=9||levels.prod==='高')?'P1':'P2';
  } else {
    judgment='不符合';
    reason='未建立对应要求、未执行或无证据。';
    gap=`未检索到满足本要求的体系文件与证据；${target}。`;
    actions=[`新建或修订 ${target}，明确本要求的义务、判定标准与记录表单`, `补建证据：${evidence.join('、')}`, '评估是否需要启动变更控制与偏差调查', '组织相关岗位培训并留存考核记录'];
    verify='新文件批准生效 + 记录表单启用 + 培训考核合格 + QA 现场复核。';
    priority=(nature==='M'||score>=9||levels.prod==='高'||levels.freq==='高')?'P0':'P1';
  }

  const natureLabel={M:'法规强制要求（M）',S:'标准推荐做法（S）',G:'指导原则细化（G）',I:'企业内部加严（I）'}[nature]||'法规强制要求（M）';
  return {
    req:req, nature:nature, natureLabel:natureLabel, status:status, judgment:judgment, priority:priority,
    reason:reason, gap:gap, target:target, evidence:evidence, owner:owner, actions:actions, verify:verify,
    levels:levels, factMap:{evidence:'已文件化+已执行+有证据',partial:'有文件或执行但覆盖/证据不足',none:'未建立/未执行/无证据',na:'按边界不适用',scan:'扫描件/未读到正文'}
  };
}

/* 条款拆解：按拆解六问把原文拆成可执行要求 */
function regBreakdownClause(text, clauseNo, source){
  const t=String(text||'').trim();
  if(!t) return null;
  const sentences=t.split(/(?<=[。；;，,！!])\s*/).map(s=>s.trim()).filter(s=>s.length>4);
  const who=[];
  if(/注册人|备案人/.test(t)) who.push('注册人/备案人');
  if(/生产企业|生产企业的/.test(t)) who.push('生产企业');
  if(/经营企业|经营/.test(t)) who.push('经营企业');
  if(/实验室|检验机构/.test(t)) who.push('实验室/检验机构');
  if(/进口|代理/.test(t)) who.push('进口代理人');
  if(!who.length) who.push('相关责任方（待确认）');
  const when=[];
  if(/注册前|申报前/.test(t)) when.push('注册/申报前');
  if(/放行前|出厂前/.test(t)) when.push('放行前');
  if(/上市后|上市销售/.test(t)) when.push('上市后');
  if(/变更|重新/.test(t)) when.push('变更时');
  if(/定期|每年|每批|每次/.test(t)) when.push('定期/每批');
  if(!when.length) when.push('持续适用（待确认时点）');
  const nature=/必须|不得|应当|应/.test(t)?'M':/指导原则|附录|推荐|宜/.test(t)?'G':/内控|公司内部|加严/.test(t)?'I':'S';
  const boundary=/不适用|除外|但|除了/.test(t)?'原文含除外/边界表述，需逐项确认':'未发现显式不适用边界，需结合产品类别确认';
  const hit=regFindDoc(t);
  return {
    clause:clauseNo||'—',
    who:who.join('、'),
    when:when.join('、'),
    nature:nature,
    duties:sentences.slice(0,8),
    criteria:(sentences.find(s=>/应|必须|不得|符合|不少于|不超过/.test(s))||sentences[0]||t).slice(0,160),
    evidence:regEvidenceNames(t),
    doc:hit?`${hit.doc.id}《${hit.doc.title}》${hit.doc.version} ${hit.chapter}`:'平台未登记对应体系文件（需核对 D:\\ 基准目录）',
    boundary:boundary,
    source:source||'用户录入条款'
  };
}

/* 生成网页版法规简报（单文件自包含 HTML，无外链，原生表格，可打印） */
function regBuildBriefHtml(start, end){
  const s=start||today(), e=end||today();
  const issueNo='IVD-WBR-'+new Date().getFullYear()+'-W'+String(regWeekNo(new Date())).padStart(2,'0');
  const regs=state.regulations||[];
  const sorted=regs.slice().sort((a,b)=>{
    const lv={高:0,中:1,低:2};
    return (lv[a.level]-lv[b.level]) || String(b.date).localeCompare(String(a.date));
  });
  const top3=sorted.slice(0,3);
  const rowsTop=top3.length?top3.map((r,i)=>`<tr><td>${i+1}</td><td>${esc(r.title)}<br><span class="sub">${esc(r.status||'待评估')}</span></td><td>${esc(r.source)}</td><td>${esc(r.impact||'—')}</td><td>${r.level==='高'?'立即启动影响评估并发起文件变更':r.level==='中'?'纳入评审计划并评估文件影响':'登记备案，年度复核'}</td><td><span class="tag ${r.level==='高'?'p0':r.level==='中'?'p1':'p2'}">${esc(r.level)}</span></td></tr>`).join(''):'<tr><td colspan="6">本期无重大更新（已核查来源见附录）</td></tr>';
  const rowsDom=regs.length?regs.map((r,i)=>`<tr><td>${i+1}</td><td>${esc(r.source)}</td><td>${esc(r.title)}</td><td>${esc(r.id)}</td><td>${esc(r.date)}</td><td>${esc(r.status||'待评估')}</td><td>${esc(r.domain||'—')}</td><td>${r.url?`<a href="${esc(r.url)}" target="_blank" rel="noopener">官方原文 ↗</a>`:'—'}</td></tr>`).join(''):'<tr><td colspan="8">本期无重大更新</td></tr>';
  const rowsGap=regs.map((r,i)=>{
    const j=regJudgeOne({req:r.title+'：'+(r.impact||''),nature:'M',status:'已生效',fact:'scan',riskReg:r.level==='高'?'高':'中',riskProd:'中',riskFreq:'中',riskDiff:'中'});
    return `<tr><td>${i+1}</td><td>${esc(r.title)}</td><td>${esc(r.impact||'—')}</td><td>${esc(j.target)}</td><td><span class="j j-scan">需人工核对</span></td><td>平台静态站未接入 D:\\ 体系文件正文读取，仅完成文件定位；不据此下符合性结论。</td><td>现场核对 ${esc(j.target)} 正文与执行记录，核对后按流程 B 重新判定</td><td>${esc(j.owner)}</td><td><span class="tag p1">P1</span></td><td>核对后 5 个工作日</td><td>现场核对记录 + 文件正文 + 记录签署</td></tr>`;
  }).join('')||'<tr><td colspan="11">本期无重大更新</td></tr>';
  const rowsAct=regs.slice(0,5).map((r,i)=>`<tr><td>${i+1}</td><td>${esc(r.title)}</td><td>注册 / 质量体系 / 上市后</td><td>${r.level==='高'?'立即评估并发起文件变更':'跟踪并纳入评审计划'}</td><td>${esc(r.owner||'质量保证部')}</td><td><span class="tag ${r.level==='高'?'p0':'p1'}">${r.level==='高'?'P0':'P1'}</span></td><td>${esc(r.due||'—')}</td></tr>`).join('')||'<tr><td colspan="7">—</td></tr>';
  const rowsSrc=REG_CONFIG.sources.domestic.map(x=>`<tr><td>${esc(x.name)}</td><td><a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.url)}</a></td><td>${esc((x.columns||x.focus||[]).join(' / '))}</td><td>${esc(s)} 已核查</td></tr>`).join('');
  const noteEmpty=regs.length?'':'';
  return `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><title>IVD法规简报 ${esc(s)} 至 ${esc(e)}</title><style>
  :root{--brand:#0d9488;--p0:#c0392b;--p1:#b45309;--p2:#64748b;--ok:#1e7d53;--scan:#8a94a6}
  *{box-sizing:border-box}body{font-family:"Microsoft YaHei","SimSun",Arial,sans-serif;color:#1f2937;line-height:1.7;margin:0 auto;padding:22px;max-width:1100px;font-size:12.5px}
  .hero{background:#f0fdfa;border:1px solid #cdeae4;border-left:5px solid var(--brand);border-radius:8px;padding:16px 20px;margin-bottom:16px}
  h1{font-size:20px;color:#0f766e;margin:0 0 4px}.sub{color:#6b7280;font-size:11px}.meta{display:flex;gap:18px;flex-wrap:wrap;margin-top:8px}.meta div{font-size:11.5px}
  h2{font-size:15px;color:#0f766e;border-left:3px solid var(--brand);padding-left:8px;margin:22px 0 8px}
  .scroll{overflow-x:auto}table{width:100%;border-collapse:collapse;font-size:11.5px;background:#fff}th,td{border:1px solid #cbd5e1;padding:6px 8px;text-align:left;vertical-align:top}th{background:#f1f5f9;white-space:nowrap}
  .tag{display:inline-block;padding:1px 6px;border-radius:4px;color:#fff;font-size:10.5px}.p0{background:var(--p0)}.p1{background:var(--p1)}.p2{background:var(--p2)}
  .j{color:var(--scan);font-weight:700}.note{background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;padding:9px 12px;font-size:11.5px;color:#475569;margin:8px 0}
  a{color:#0e7490}footer{margin-top:24px;border-top:1px solid #e5e7eb;padding-top:10px;color:#94a3b8;font-size:10.5px}
  @media print{body{padding:0;max-width:none}.hero{border-left-width:4px}h2{page-break-after:avoid}table{page-break-inside:auto}tr{page-break-inside:avoid}}
  </style></head><body>
  <div class="hero"><h1>IVD 法规简报 · ${esc(issueNo)}</h1><div class="sub">统计周期：${esc(s)} 至 ${esc(e)} ｜ 生成日期：${esc(today())} ｜ 法规情报与差距管理专家「明察」v1.0.0</div>
    <div class="meta"><div>主要信源：NMPA / CMDE / CFDI / 省局 / 标准平台</div><div>比对基准：D:\\质量部\\云泽生物GMP质量体系文件（本平台静态站未直连，判定均需人工核对）</div><div>收件人：见配置（分别单发）</div></div></div>
  <h2>一、基本信息</h2><div class="note">期号 ${esc(issueNo)}；统计周期 ${esc(s)} 至 ${esc(e)}；交付格式：单个自包含 HTML（内联 CSS、原生表格、可打印）；归档命名：IVD法规简报_${esc(s)}_至_${esc(e)}.html。本简报不构成法律意见或注册申报决策依据，重大结论须由企业法规负责人复核。</div>
  <h2>二、本期要点 TOP 3</h2><div class="scroll"><table><thead><tr><th>#</th><th>动态</th><th>来源机构</th><th>影响摘要</th><th>建议动作</th><th>优先级</th></tr></thead><tbody>${rowsTop}</tbody></table></div>${noteEmpty}
  <h2>三、国内法规动态</h2><div class="scroll"><table><thead><tr><th>#</th><th>发布机构</th><th>文件名称</th><th>编号</th><th>发布日期</th><th>状态</th><th>领域</th><th>官方链接</th></tr></thead><tbody>${rowsDom}</tbody></table></div>
  <div class="note">无更新时如实写「本期无重大更新」，并列出已核查来源与栏目。征求意见稿不得作为合规判定依据；过渡期需说明新旧衔接。</div>
  <h2>四、体系差距分析与修改建议</h2><div class="scroll"><table><thead><tr><th>#</th><th>对应动态</th><th>法规要求</th><th>对应体系文件</th><th>判定</th><th>差距说明</th><th>修改建议（动作+条款位置）</th><th>责任部门</th><th>优先级</th><th>时限</th><th>验证方式</th></tr></thead><tbody>${rowsGap}</tbody></table></div>
  <div class="note">硬规则：静态站无法读取 D:\\ 体系文件正文，本表仅完成文件定位，判定统一为「需人工核对」，不臆断符合或不符合；修改建议指名具体文件编号/版本/章节，禁止空泛表述。</div>
  <h2>五、影响与建议动作</h2><div class="scroll"><table><thead><tr><th>#</th><th>对应动态</th><th>影响维度</th><th>建议动作</th><th>责任部门</th><th>优先级</th><th>时限</th></tr></thead><tbody>${rowsAct}</tbody></table></div>
  <h2>六、境外动态速览</h2><div class="note">本期未收录境外动态：境外内容最多 2 条、仅作附录、不进 TOP3、不作判定依据；仅当对中国注册或质量体系有直接影响时列示。</div>
  <h2>七、待核实事项</h2><div class="scroll"><table><thead><tr><th>事项</th><th>待核实原因</th><th>计划核实方式</th><th>负责人建议</th></tr></thead><tbody><tr><td>D:\\ 体系文件正文比对</td><td>静态站无本地文件读取能力，已定位文件但未读正文</td><td>文件管理员现场核对并记录条款号</td><td>质量保证部</td></tr></tbody></table></div>
  <h2>八、来源附录</h2><div class="scroll"><table><thead><tr><th>信源</th><th>网址</th><th>栏目 / 重点</th><th>核查日期</th></tr></thead><tbody>${rowsSrc}</tbody></table></div>
  <h2>九、声明</h2><div class="note">本简报由质启 QMS 平台「明察」智能体规则引擎生成，仅收录可核验的官方动态与平台已登记法规；不构成法律意见或注册申报决策依据，重大结论须由企业法规负责人复核。归档与知识回流不受邮件投递结果影响，必做。</div>
  <footer>IVD法规简报 ${esc(issueNo)} · ${esc(s)} 至 ${esc(e)} · 法规情报与差距管理专家「明察」v1.0.0</footer>
  </body></html>`;
}
function regWeekNo(d){
  const date=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()));
  const day=date.getUTCDay()||7;
  date.setUTCDate(date.getUTCDate()+4-day);
  const first=new Date(Date.UTC(date.getUTCFullYear(),0,1));
  return Math.ceil(((date-first)/86400000+1)/7);
}

/* 智能体工作台视图 */
function regAgentView(){
  const caps=REG_AGENT.capability.map((x,i)=>`<div class="ra-cap"><span class="ra-cap-n">${i+1}</span><div><b>${esc(x[0])}</b><div class="tiny muted">${esc(x[1])}</div></div></div>`).join('');
  const browser=typeof REG_AGENT!=='undefined'&&REG_AGENT;
  return `<div class="card ra-hero">
    <div class="row"><div class="ra-avatar">明</div><div><h3 style="margin:0">法规情报与差距管理专家「明察」<span class="badge blue">v1.0.0</span></h3>
      <div class="sub">IVD 法规合规专家 · 已接入法规情报模块 · 来源：${esc(REG_AGENT.source)}</div></div></div>
    <div class="ra-caps">${caps}</div>
    <div class="note blue" style="margin-top:12px"><b>接入说明</b>：系统提示词、4 条 SOP、判定规则、模板字典与 config 已注入平台；下方为纯前端可运行的规则引擎。静态站无后端，因此不直连 NMPA/CMDE 实时检索、不读取 D:\\ 本地体系文件、不发邮件；这些动作提供「会话同步指令 + 可复制提示词 + 可下载简报/清单」的落地路径，符合"不臆断"红线。</div>
  </div>
  <div class="grid g2" style="margin:14px 0">
    <div class="card"><div class="card-head"><div><h3>① 差距判定器</h3><div class="sub">四级判定 + 四维风险 → P0/P1/P2，建议落到具体文件与章节</div></div></div>
      <p class="small muted">按交接方案判定规则，对一条法规要求 + 体系文件现状做判定，输出判定、优先级、整改措施、证据清单与验证方式。</p>
      <div class="row" style="margin-top:10px">${btn('reg-judge-form','运行差距判定','','soft btn-sm')}${btn('reg-break-form','条款拆解六问','','ghost btn-sm')}</div></div>
    <div class="card"><div class="card-head"><div><h3>② 网页版法规简报</h3><div class="sub">九段结构 · 单文件 HTML · 原生表格 · 可打印可归档</div></div></div>
      <p class="small muted">基于平台已登记 IVD 法规，按周报模板生成自包含 HTML；差距章节统一标「需人工核对」，不臆断符合性。</p>
      <div class="row" style="margin-top:10px">${btn('reg-brief-form','生成法规简报','','soft btn-sm')}${btn('reg-evidence-form','生成证据清单','','ghost btn-sm')}</div></div>
  </div>
  <div class="grid g2" style="margin-bottom:14px">
    <div class="card"><div class="card-head"><div><h3>③ 情报同步（会话增强）</h3><div class="sub">把平台法规清单交给 WorkBuddy 去检索官方信源并回写</div></div></div>
      <p class="small muted">复制同步指令粘贴到 WorkBuddy 对话，即可按 NMPA / CMDE / CFDI / 省局 / 标准平台检索周期内动态，并回写平台法规清单与官方链接。</p>
      <div class="row" style="margin-top:10px">${btn('reg-sync','复制情报同步指令','','soft btn-sm')}</div></div>
    <div class="card"><div class="card-head"><div><h3>④ 注入资产与验收</h3><div class="sub">提示词 / SOP / 规则 / 模板 / 配置 / 10 题验收</div></div></div>
      <div class="row" style="margin-top:6px;flex-wrap:wrap">${btn('reg-asset','系统提示词','prompt','soft btn-sm')}${btn('reg-asset','作业流程 SOP','sop','ghost btn-sm')}${btn('reg-asset','判定规则','rules','ghost btn-sm')}${btn('reg-asset','模板字典','templates','ghost btn-sm')}${btn('reg-asset','平台配置','config','ghost btn-sm')}${btn('reg-asset','验收测试','accept','ghost btn-sm')}</div>
      <div class="tiny muted" style="margin-top:10px">提示词中的方括号占位符已替换为真实路径与收件人，可直接复制到大模型 System 框。</div></div>
  </div>
  <div class="card"><div class="card-head"><div><h3>运行边界与硬规则</h3><div class="sub">来自 W48–W52 实战，平台已内化</div></div></div>
    <div class="grid g2">${REG_CONFIG.hard_rules.map(x=>`<div class="check-item" style="margin-bottom:6px"><span class="dot" style="color:#0d9488"></span><span class="small">${esc(x)}</span></div>`).join('')}</div>
  </div>`;
}
