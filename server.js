const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFile } = require('child_process');

const ROOT_DIR = __dirname;
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const STORE_FILE = path.join(DATA_DIR, 'rules_store.json');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 10 * 1024 * 1024) {
        reject(new Error('请求体过大'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (err) {
        reject(new Error('无效的 JSON 数据'));
      }
    });
    req.on('error', reject);
  });
}

function runPowerShell(script) {
  return new Promise((resolve, reject) => {
    const encoded = Buffer.from(script, 'utf16le').toString('base64');
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded],
      { maxBuffer: 8 * 1024 * 1024, timeout: 15000 },
      (err, stdout, stderr) => {
        if (err) {
          return reject(new Error(stderr || err.message));
        }
        resolve(stdout.trim());
      }
    );
  });
}

function loadStore() {
  try {
    if (fs.existsSync(STORE_FILE)) {
      const content = fs.readFileSync(STORE_FILE, 'utf8');
      return JSON.parse(content);
    }
  } catch (_) {}
  return {
    rules: [
      {
        id: 'init-1',
        type: 'IP-CIDR',
        value: '192.168.0.0/16',
        policy: 'DIRECT',
        noResolve: true,
        enabled: true,
        note: '局域网地址直连',
      },
      {
        id: 'init-2',
        type: 'IP-CIDR',
        value: '10.0.0.0/8',
        policy: 'DIRECT',
        noResolve: true,
        enabled: true,
        note: '内网地址直连',
      },
      {
        id: 'init-3',
        type: 'DOMAIN-SUFFIX',
        value: 'local',
        policy: 'DIRECT',
        noResolve: false,
        enabled: true,
        note: '本地域名直连',
      },
    ],
    defaultPolicy: 'DIRECT',
    proxyPolicies: ['DIRECT', 'PROXY', 'REJECT'],
    scriptMode: 'unshift',
    loadedFilePath: '',
  };
}

function saveStore(data) {
  fs.writeFileSync(STORE_FILE, JSON.stringify(data, null, 2), 'utf8');
}

// Parse Clash/FlClash YAML for rules and proxy-groups without destroying original formatting
function parseClashYaml(yamlText) {
  const lines = yamlText.replace(/\r\n/g, '\n').split('\n');
  const rules = [];
  const proxyGroups = new Set(['DIRECT', 'PROXY', 'REJECT']);

  let section = null;
  let inProxyGroups = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    // Detect top-level key
    if (/^[a-zA-Z0-9_-]+\s*:/.test(line)) {
      const key = line.split(':')[0].trim();
      section = key;
      inProxyGroups = key === 'proxy-groups';
      continue;
    }

    if (inProxyGroups) {
      const nameMatch = line.match(/^\s*-\s*name\s*:\s*(.+)$/) || line.match(/^\s+name\s*:\s*(.+)$/);
      if (nameMatch) {
        let name = nameMatch[1].trim();
        name = name.replace(/^['"]|['"]$/g, '').trim();
        if (name) proxyGroups.add(name);
      }
    }

    if (section === 'rules') {
      if (!trimmed || trimmed.startsWith('#')) continue;
      const itemMatch = line.match(/^\s*-\s+(.+)$/);
      if (itemMatch) {
        let rawRule = itemMatch[1].trim();
        let note = '';

        // Strip trailing inline comment outside quotes
        const commentIdx = findInlineCommentIndex(rawRule);
        if (commentIdx !== -1) {
          note = rawRule.slice(commentIdx + 1).trim();
          rawRule = rawRule.slice(0, commentIdx).trim();
        }
        rawRule = rawRule.replace(/^['"]|['"]$/g, '').trim();
        const parsed = parseRuleLine(rawRule, note);
        if (parsed) {
          rules.push(parsed);
          if (parsed.policy) proxyGroups.add(parsed.policy);
        }
      }
    }
  }

  return {
    rules,
    proxyGroups: Array.from(proxyGroups),
  };
}

function findInlineCommentIndex(str) {
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === "'" && !inDouble) inSingle = !inSingle;
    else if (ch === '"' && !inSingle) inDouble = !inDouble;
    else if (ch === '#' && !inSingle && !inDouble && (i === 0 || /\s/.test(str[i - 1]))) {
      return i;
    }
  }
  return -1;
}

function parseRuleLine(raw, note = '') {
  if (!raw) return null;
  const parts = raw.split(',').map((s) => s.trim());
  if (parts.length < 2) return null;

  const type = parts[0].toUpperCase();
  if (type === 'MATCH') {
    return {
      id: 'imp-' + Math.random().toString(36).slice(2, 10),
      type: 'MATCH',
      value: '',
      policy: parts[1] || 'PROXY',
      noResolve: false,
      enabled: true,
      note,
    };
  }

  const value = parts[1] || '';
  const policy = parts[2] || 'DIRECT';
  const extras = parts.slice(3).map((e) => e.toLowerCase());
  const noResolve = extras.includes('no-resolve');

  return {
    id: 'imp-' + Math.random().toString(36).slice(2, 10),
    type,
    value,
    policy,
    noResolve,
    enabled: true,
    note,
  };
}

function formatRuleString(rule) {
  if (rule.type === 'MATCH') {
    return `MATCH,${rule.policy}`;
  }
  let line = `${rule.type},${rule.value},${rule.policy}`;
  if (rule.noResolve && (rule.type === 'IP-CIDR' || rule.type === 'IP-CIDR6' || rule.type === 'GEOIP')) {
    line += ',no-resolve';
  }
  return line;
}

function updateYamlRulesSection(yamlText, rules, mode = 'replace') {
  const eol = yamlText.includes('\r\n') ? '\r\n' : '\n';
  const lines = yamlText.replace(/\r\n/g, '\n').split('\n');
  const activeRules = rules.filter((r) => r.enabled !== false);
  const formattedLines = activeRules.map((r) => {
    const str = formatRuleString(r);
    const needsQuote = /[:#]/.test(str) || str.includes('\\');
    const rulePart = needsQuote ? `'${str.replace(/'/g, "''")}'` : str;
    return r.note ? `  - ${rulePart} # ${r.note}` : `  - ${rulePart}`;
  });

  let rulesStart = -1;
  let rulesEnd = lines.length;

  for (let i = 0; i < lines.length; i++) {
    if (/^rules\s*:/.test(lines[i])) {
      rulesStart = i;
      for (let j = i + 1; j < lines.length; j++) {
        if (/^[a-zA-Z0-9_-]+\s*:/.test(lines[j])) {
          rulesEnd = j;
          break;
        }
      }
      break;
    }
  }

  if (rulesStart === -1) {
    const trimmedEnd = yamlText.trimEnd();
    return `${trimmedEnd}${eol}${eol}rules:${eol}${formattedLines.join(eol)}${eol}`;
  }

  if (mode === 'prepend') {
    const before = lines.slice(0, rulesStart + 1);
    const existing = lines.slice(rulesStart + 1, rulesEnd);
    const after = lines.slice(rulesEnd);
    return [...before, ...formattedLines, ...existing, ...after].join(eol);
  }

  // replace
  const before = lines.slice(0, rulesStart + 1);
  const after = lines.slice(rulesEnd);
  return [...before, ...formattedLines, ...after].join(eol);
}

function detectFlClashProfiles() {
  const candidates = [];
  const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
  const localAppData = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');

  const dirs = [
    path.join(appData, 'com.follow.clash', 'profiles'),
    path.join(appData, 'FlClash', 'profiles'),
    path.join(localAppData, 'com.follow.clash', 'profiles'),
    path.join(os.homedir(), '.config', 'clash', 'profiles'),
    path.join(os.homedir(), '.config', 'mihomo'),
  ];

  for (const dir of dirs) {
    if (fs.existsSync(dir)) {
      try {
        const files = fs.readdirSync(dir);
        for (const file of files) {
          if (/\.(ya?ml)$/i.test(file)) {
            const fullPath = path.join(dir, file);
            const stat = fs.statSync(fullPath);
            candidates.push({
              name: file,
              path: fullPath,
              dir,
              size: stat.size,
              mtime: stat.mtime.toISOString(),
            });
          }
        }
      } catch (_) {}
    }
  }

  candidates.sort((a, b) => new Date(b.mtime) - new Date(a.mtime));
  return candidates;
}

async function getRunningProcesses() {
  const psScript = `
    $OutputEncoding = [System.Text.Encoding]::UTF8
    [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
    $procs = Get-Process | Where-Object { $_.ProcessName -ne 'Idle' -and $_.ProcessName -ne 'System' } | ForEach-Object {
      $p = $null
      try { $p = $_.Path } catch {}
      [PSCustomObject]@{
        name = ($_.ProcessName + '.exe')
        title = $_.MainWindowTitle
        path = if ($p) { $p } else { '' }
      }
    }
    $unique = $procs | Group-Object -Property name | ForEach-Object {
      $best = $_.Group | Where-Object { $_.path -ne '' } | Select-Object -First 1
      if (-not $best) { $best = $_.Group | Select-Object -First 1 }
      $withTitle = $_.Group | Where-Object { $_.title -ne '' } | Select-Object -First 1
      [PSCustomObject]@{
        name = $best.name
        title = if ($withTitle) { $withTitle.title } else { '' }
        path = $best.path
        hasWindow = [bool]($null -ne $withTitle)
      }
    } | Sort-Object -Property @{Expression='hasWindow';Descending=$true}, @{Expression='name';Ascending=$true}
    $unique | ConvertTo-Json -Compress
  `;
  const output = await runPowerShell(psScript);
  if (!output) return [];
  const parsed = JSON.parse(output);
  return Array.isArray(parsed) ? parsed : [parsed];
}

async function openFileDialog(filter, title) {
  const safeFilter = filter.replace(/'/g, "''");
  const safeTitle = title.replace(/'/g, "''");
  const psScript = `
    $OutputEncoding = [System.Text.Encoding]::UTF8
    [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
    Add-Type -AssemblyName System.Windows.Forms
    $dialog = New-Object System.Windows.Forms.OpenFileDialog
    $dialog.Title = '${safeTitle}'
    $dialog.Filter = '${safeFilter}'
    $dialog.Multiselect = $false
    $top = New-Object System.Windows.Forms.Form
    $top.TopMost = $true
    $result = $dialog.ShowDialog($top)
    $top.Dispose()
    if ($result -eq [System.Windows.Forms.DialogResult]::OK) {
      Write-Output $dialog.FileName
    }
  `;
  return await runPowerShell(psScript);
}

async function handleApi(req, res, urlObj) {
  const pathname = urlObj.pathname;

  try {
    if (req.method === 'GET' && pathname === '/api/store') {
      return sendJson(res, 200, { ok: true, data: loadStore() });
    }

    if (req.method === 'POST' && pathname === '/api/store') {
      const body = await readJsonBody(req);
      saveStore(body);
      return sendJson(res, 200, { ok: true });
    }

    if (req.method === 'GET' && pathname === '/api/processes') {
      const processes = await getRunningProcesses();
      return sendJson(res, 200, { ok: true, processes });
    }

    if (req.method === 'GET' && pathname === '/api/flclash-profiles') {
      const profiles = detectFlClashProfiles();
      return sendJson(res, 200, { ok: true, profiles });
    }

    if (req.method === 'POST' && pathname === '/api/pick-exe') {
      const filePath = await openFileDialog('应用程序 (*.exe)|*.exe|所有文件 (*.*)|*.*', '选择要添加规则的程序');
      if (!filePath) return sendJson(res, 200, { ok: true, cancelled: true });
      return sendJson(res, 200, {
        ok: true,
        cancelled: false,
        path: filePath,
        name: path.basename(filePath),
      });
    }

    if (req.method === 'POST' && pathname === '/api/pick-yaml') {
      const filePath = await openFileDialog('Clash 配置文件 (*.yaml;*.yml)|*.yaml;*.yml|所有文件 (*.*)|*.*', '选择 FL Clash YAML 配置文件');
      if (!filePath) return sendJson(res, 200, { ok: true, cancelled: true });
      const content = fs.readFileSync(filePath, 'utf8');
      const parsed = parseClashYaml(content);
      return sendJson(res, 200, {
        ok: true,
        cancelled: false,
        path: filePath,
        name: path.basename(filePath),
        rules: parsed.rules,
        proxyGroups: parsed.proxyGroups,
      });
    }

    if (req.method === 'POST' && pathname === '/api/load-yaml') {
      const { filePath } = await readJsonBody(req);
      if (!filePath || !fs.existsSync(filePath)) {
        return sendJson(res, 404, { ok: false, error: '文件不存在' });
      }
      const content = fs.readFileSync(filePath, 'utf8');
      const parsed = parseClashYaml(content);
      return sendJson(res, 200, {
        ok: true,
        path: filePath,
        name: path.basename(filePath),
        rules: parsed.rules,
        proxyGroups: parsed.proxyGroups,
      });
    }

    if (req.method === 'POST' && pathname === '/api/save-yaml') {
      const { filePath, rules, mode } = await readJsonBody(req);
      if (!filePath || !fs.existsSync(filePath)) {
        return sendJson(res, 404, { ok: false, error: '目标 YAML 文件不存在' });
      }
      const original = fs.readFileSync(filePath, 'utf8');
      const backupPath = `${filePath}.bak`;
      fs.writeFileSync(backupPath, original, 'utf8');
      const updated = updateYamlRulesSection(original, rules || [], mode || 'replace');
      fs.writeFileSync(filePath, updated, 'utf8');
      return sendJson(res, 200, {
        ok: true,
        filePath,
        backupPath,
      });
    }

    return sendJson(res, 404, { ok: false, error: '未找到接口' });
  } catch (err) {
    return sendJson(res, 500, { ok: false, error: err.message || '服务器内部错误' });
  }
}

function serveStatic(req, res, urlObj) {
  let reqPath = urlObj.pathname === '/' ? '/index.html' : urlObj.pathname;
  const safePath = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, '');
  const fullPath = path.join(PUBLIC_DIR, safePath);

  if (!fullPath.startsWith(PUBLIC_DIR) || !fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404 Not Found');
    return;
  }

  const ext = path.extname(fullPath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    'Cache-Control': 'no-cache',
  });
  fs.createReadStream(fullPath).pipe(res);
}

const server = http.createServer((req, res) => {
  const urlObj = new URL(req.url, `http://${req.headers.host || '127.0.0.1'}`);
  if (urlObj.pathname.startsWith('/api/')) {
    return handleApi(req, res, urlObj);
  }
  return serveStatic(req, res, urlObj);
});

const requestedPort = parseInt(process.env.PORT || '17890', 10);

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    server.listen(0, '127.0.0.1');
  } else {
    console.error('Server error:', err);
    process.exit(1);
  }
});

server.listen(requestedPort, '127.0.0.1', () => {
  const addr = server.address();
  const url = `http://127.0.0.1:${addr.port}`;
  console.log(`FL Clash 规则快速编辑器已启动: ${url}`);
  if (process.argv.includes('--open')) {
    execFile('cmd.exe', ['/c', 'start', '', url], () => {});
  }
});
