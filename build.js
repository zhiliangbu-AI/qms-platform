/* 构建脚本：将 styles.css 与各 JS 合并为单文件 index.html，彻底避免浏览器缓存旧脚本导致的功能失效。 */
const fs = require('fs');
const path = require('path');
const dir = __dirname;
const read = f => fs.readFileSync(path.join(dir, f), 'utf8');

const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>质启 QMS · 智能质量体系管理平台</title>
  <style>
${read('styles.css')}
  </style>
</head>
<body>
  <header class="topnav" id="topnav">
    <div class="brand">
      <div class="brand-mark">Q</div>
      <div class="brand-text">
        <strong>质启 QMS</strong>
        <span>智能质量体系管理平台</span>
      </div>
    </div>
    <nav class="nav" id="nav"></nav>
    <div class="top-actions">
      <div class="global-search">
        <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>
        <input id="globalSearch" type="search" placeholder="搜索文件 / 偏差 / 供应商 / 知识库…" autocomplete="off">
      </div>
      <button class="btn ghost btn-sm" data-act="reset-data" title="恢复演示数据">重置数据</button>
      <div class="avatar" title="演示账号：质量管理员">质</div>
    </div>
  </header>
  <div class="crumbbar"><div class="crumb" id="crumb"></div></div>

  <main class="view" id="view"></main>

  <footer class="footbar">
    <span class="demo-dot"></span>
    <span><b>演示模式</b> · 数据保存在当前浏览器 · 智启新程，以智能守护质量</span>
    <span style="flex:1"></span>
    <span class="tiny muted">2026 H2 试点突破 → 2027 规模推广 → 2028 生态协同</span>
  </footer>

  <div class="toast-stack" id="toastStack"></div>
  <div class="modal-layer hidden" id="modalLayer"></div>

  <script>
${read('data.js')}
  </script>
  <script>
${read('core.js')}
  </script>
  <script>
${read('agents.js')}
  </script>
  <script>
${read('regintel.js')}
  </script>
  <script>
${read('inspect-skill.js')}
  </script>
  <script>
${read('views.js')}
  </script>
  <script>
${read('actions.js')}
  </script>
</body>
</html>
`;
fs.writeFileSync(path.join(dir, 'index.html'), html);
console.log('build ok:', html.length, 'chars -> index.html (single file, no external js/css)');
