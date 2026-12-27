(() => {
  const $ = (id) => document.getElementById(id);

  // ---------------- Curated Presets & Community Rule-Providers ----------------
  const RULE_PRESETS = [
    {
      title: '局域网 & 本机直连',
      group: '局域网直连',
      desc: '排除内网 IP、路由器、localhost 及 .local 域名',
      rules: [
        { type: 'IP-CIDR', value: '127.0.0.0/8', policy: 'DIRECT', noResolve: true, note: '本机回环' },
        { type: 'IP-CIDR', value: '192.168.0.0/16', policy: 'DIRECT', noResolve: true, note: '局域网直连' },
        { type: 'IP-CIDR', value: '10.0.0.0/8', policy: 'DIRECT', noResolve: true, note: '内网直连' },
        { type: 'IP-CIDR', value: '172.16.0.0/12', policy: 'DIRECT', noResolve: true, note: '内网直连' },
        { type: 'DOMAIN-SUFFIX', value: 'local', policy: 'DIRECT', noResolve: false, note: '本地域名' },
      ],
    },
    {
      title: '国内常用聊天 / 办公软件',
      group: '国内常用软件',
      desc: '微信、QQ、钉钉、飞书、企业微信走直连',
      rules: [
        { type: 'PROCESS-NAME', value: 'WeChat.exe', policy: 'DIRECT', note: '微信' },
        { type: 'PROCESS-NAME', value: 'Weixin.exe', policy: 'DIRECT', note: '微信 4.x' },
        { type: 'PROCESS-NAME', value: 'QQ.exe', policy: 'DIRECT', note: 'QQ' },
        { type: 'PROCESS-NAME', value: 'DingTalk.exe', policy: 'DIRECT', note: '钉钉' },
        { type: 'PROCESS-NAME', value: 'WXWork.exe', policy: 'DIRECT', note: '企业微信' },
        { type: 'PROCESS-NAME', value: 'Feishu.exe', policy: 'DIRECT', note: '飞书' },
      ],
    },
    {
      title: '下载工具 & 网盘直连',
      group: '下载与网盘',
      desc: '迅雷、百度网盘、阿里云盘、夸克网盘、qBittorrent 直连省流量',
      rules: [
        { type: 'PROCESS-NAME', value: 'Thunder.exe', policy: 'DIRECT', note: '迅雷' },
        { type: 'PROCESS-NAME', value: 'baidunetdisk.exe', policy: 'DIRECT', note: '百度网盘' },
        { type: 'PROCESS-NAME', value: 'aDrive.exe', policy: 'DIRECT', note: '阿里云盘' },
        { type: 'PROCESS-NAME', value: 'QuarkCloudDrive.exe', policy: 'DIRECT', note: '夸克网盘' },
        { type: 'PROCESS-NAME', value: 'qbittorrent.exe', policy: 'DIRECT', note: 'qBittorrent' },
      ],
    },
    {
      title: '国内视频 & 购物网站',
      group: '国内常用网站',
      desc: 'B站、淘宝、京东、抖音、知乎、网易云音乐直连',
      rules: [
        { type: 'DOMAIN-SUFFIX', value: 'bilibili.com', policy: 'DIRECT', note: 'B站' },
        { type: 'DOMAIN-SUFFIX', value: 'taobao.com', policy: 'DIRECT', note: '淘宝' },
        { type: 'DOMAIN-SUFFIX', value: 'jd.com', policy: 'DIRECT', note: '京东' },
        { type: 'DOMAIN-SUFFIX', value: 'douyin.com', policy: 'DIRECT', note: '抖音' },
        { type: 'DOMAIN-SUFFIX', value: 'zhihu.com', policy: 'DIRECT', note: '知乎' },
        { type: 'DOMAIN-SUFFIX', value: 'music.163.com', policy: 'DIRECT', note: '网易云音乐' },
      ],
    },
    {
      title: 'Steam / 游戏下载直连',
      group: '游戏直连',
      desc: 'Steam 内容 CDN 及常见国内游戏启动器直连',
      rules: [
        { type: 'DOMAIN-SUFFIX', value: 'steamcontent.com', policy: 'DIRECT', note: 'Steam 游戏下载 CDN' },
        { type: 'DOMAIN-SUFFIX', value: 'steamserver.net', policy: 'DIRECT', note: 'Steam 服务器' },
        { type: 'PROCESS-NAME', value: 'WeGame.exe', policy: 'DIRECT', note: 'WeGame' },
      ],
    },
    {
      title: '远程桌面 & 内网工具',
      group: '远程工具',
      desc: '向日葵、ToDesk、RustDesk 直连低延迟',
      rules: [
        { type: 'PROCESS-NAME', value: 'SunloginClient.exe', policy: 'DIRECT', note: '向日葵' },
        { type: 'PROCESS-NAME', value: 'ToDesk.exe', policy: 'DIRECT', note: 'ToDesk' },
        { type: 'PROCESS-NAME', value: 'rustdesk.exe', policy: 'DIRECT', note: 'RustDesk' },
      ],
    },
  ];

  const COMMUNITY_PROVIDERS = [
    {
      name: 'reject',
      title: '广告与追踪拦截 (Loyalsoldier)',
      desc: '主流广告、弹窗与隐私追踪域名拦截',
      behavior: 'domain',
      defaultPolicy: 'REJECT',
      url: 'https://cdn.jsdelivr.net/gh/Loyalsoldier/clash-rules@release/reject.txt',
      interval: 86400,
    },
    {
      name: 'direct',
      title: '中国大陆直连域名 (Loyalsoldier)',
      desc: '国内常用网站与 CDN 域名白名单',
      behavior: 'domain',
      defaultPolicy: 'DIRECT',
      url: 'https://cdn.jsdelivr.net/gh/Loyalsoldier/clash-rules@release/direct.txt',
      interval: 86400,
    },
    {
      name: 'private',
      title: '私有网络 & 局域网域名',
      desc: '路由器管理、局域网与保留域名直连',
      behavior: 'domain',
      defaultPolicy: 'DIRECT',
      url: 'https://cdn.jsdelivr.net/gh/Loyalsoldier/clash-rules@release/private.txt',
      interval: 86400,
    },
    {
      name: 'cncidr',
      title: '中国大陆 IP 段 (CNCIDR)',
      desc: '大陆 IPv4 网段直连规则集',
      behavior: 'ipcidr',
      defaultPolicy: 'DIRECT',
      url: 'https://cdn.jsdelivr.net/gh/Loyalsoldier/clash-rules@release/cncidr.txt',
      interval: 86400,
    },
    {
      name: 'apple',
      title: 'Apple / iCloud 国内加速',
      desc: '苹果商店、更新与国内 CDN 域名直连',
      behavior: 'domain',
      defaultPolicy: 'DIRECT',
      url: 'https://cdn.jsdelivr.net/gh/Loyalsoldier/clash-rules@release/apple.txt',
      interval: 86400,
    },
    {
      name: 'openai-ai',
      title: 'AI 服务分流 (OpenAI / Claude / Gemini)',
      desc: '常见海外 AI 平台域名规则集',
      behavior: 'classical',
      defaultPolicy: 'PROXY',
      url: 'https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Clash/OpenAI/OpenAI.yaml',
      interval: 86400,
    },
    {
      name: 'telegramcidr',
      title: 'Telegram IP 网段',
      desc: 'Telegram 官方服务器 IP CIDR 走代理',
      behavior: 'ipcidr',
      defaultPolicy: 'PROXY',
      url: 'https://cdn.jsdelivr.net/gh/Loyalsoldier/clash-rules@release/telegramcidr.txt',
      interval: 86400,
    },
    {
      name: 'proxy-gfw',
      title: '常见海外代理域名 (Loyalsoldier)',
      desc: '常见需要走代理访问的海外服务域名',
      behavior: 'domain',
      defaultPolicy: 'PROXY',
      url: 'https://cdn.jsdelivr.net/gh/Loyalsoldier/clash-rules@release/proxy.txt',
      interval: 86400,
    },
  ];

  // ---------------- App State ----------------
  const state = {
    version: 2,
    activeProfileId: 'default',
    profiles: [],
    clashConfig: { url: 'http://127.0.0.1:9090', secret: '' },
    settings: { minimizeToTray: true, hotkeyEnabled: true },

    outputFormat: 'flclash-js',
    groupView: false,
    collapsedGroups: new Set(),
    onlyConflicts: false,
    diagnosticsMap: new Map(),

    undoStack: [],
    redoStack: [],

    runningProcesses: [],
    installedApps: [],
    procTab: 'running',

    connections: [],
    connTimer: null,

    editingRuleId: null,
    dragSrcId: null,
  };

  function createEmptyProfile(name = '默认方案') {
    return {
      id: 'p-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 5),
      name,
      rules: [],
      proxyPolicies: ['DIRECT', 'PROXY', 'REJECT'],
      scriptMode: 'unshift',
      loadedFilePath: '',
      advancedOverrides: {
        syncDirectDomainsToFakeIp: false,
        customFakeIpFilters: ['+.lan', '+.local'],
        syncDirectIpsToTunExclude: false,
        customTunExcludeAddresses: [],
        snifferSkipDomains: [],
      },
      ruleProviders: [],
    };
  }

  function getActiveProfile() {
    let p = state.profiles.find((x) => x.id === state.activeProfileId);
    if (!p) {
      if (!state.profiles.length) state.profiles.push(createEmptyProfile('默认方案'));
      p = state.profiles[0];
      state.activeProfileId = p.id;
    }
    if (!p.advancedOverrides) {
      p.advancedOverrides = {
        syncDirectDomainsToFakeIp: false,
        customFakeIpFilters: ['+.lan', '+.local'],
        syncDirectIpsToTunExclude: false,
        customTunExcludeAddresses: [],
        snifferSkipDomains: [],
      };
    }
    if (!Array.isArray(p.ruleProviders)) p.ruleProviders = [];
    if (!Array.isArray(p.proxyPolicies)) p.proxyPolicies = ['DIRECT', 'PROXY', 'REJECT'];
    if (!Array.isArray(p.rules)) p.rules = [];
    return p;
  }

  // ---------------- Utilities ----------------
  function genId() {
    return 'r-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatBytes(bytes) {
    if (!bytes || bytes <= 0) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB'];
    let i = 0;
    let v = bytes;
    while (v >= 1024 && i < units.length - 1) {
      v /= 1024;
      i++;
    }
    return `${v.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
  }

  function showToast(message, type = 'info') {
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = message;
    $('toastContainer').appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.2s ease';
      setTimeout(() => el.remove(), 220);
    }, 2800);
  }

  async function api(path, options = {}) {
    const res = await fetch(path, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
    });
    const data = await res.json();
    if (!res.ok || data.ok === false) {
      throw new Error(data.error || `请求失败 (${res.status})`);
    }
    return data;
  }

  let saveTimer = null;
  function persistStore() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      api('/api/store', {
        method: 'POST',
        body: JSON.stringify({
          version: 2,
          activeProfileId: state.activeProfileId,
          profiles: state.profiles,
          clashConfig: state.clashConfig,
          settings: state.settings,
        }),
      }).catch(() => {});
    }, 220);
  }

  // ---------------- Undo / Redo ----------------
  function pushUndoSnapshot() {
    const prof = getActiveProfile();
    state.undoStack.push(JSON.parse(JSON.stringify(prof.rules)));
    if (state.undoStack.length > 50) state.undoStack.shift();
    state.redoStack = [];
    updateUndoButtons();
  }

  function updateUndoButtons() {
    $('btnUndo').disabled = state.undoStack.length === 0;
    $('btnRedo').disabled = state.redoStack.length === 0;
  }

  function doUndo() {
    if (!state.undoStack.length) return;
    const prof = getActiveProfile();
    state.redoStack.push(JSON.parse(JSON.stringify(prof.rules)));
    prof.rules = state.undoStack.pop();
    persistStore();
    renderAll();
    showToast('已撤销上一步操作', 'info');
  }

  function doRedo() {
    if (!state.redoStack.length) return;
    const prof = getActiveProfile();
    state.undoStack.push(JSON.parse(JSON.stringify(prof.rules)));
    prof.rules = state.redoStack.pop();
    persistStore();
    renderAll();
    showToast('已重做操作', 'info');
  }

  // ---------------- IPv4 / CIDR & Diagnostics Engine (Feature 2) ----------------
  function parseIPv4(ip) {
    const parts = ip.split('.');
    if (parts.length !== 4) return null;
    let num = 0;
    for (const p of parts) {
      if (!/^\d{1,3}$/.test(p)) return null;
      const n = Number(p);
      if (n < 0 || n > 255) return null;
      num = (num << 8) | n;
    }
    return num >>> 0;
  }

  function parseCidr4(str) {
    const m = String(str || '').trim().match(/^(\d{1,3}(?:\.\d{1,3}){3})\/(\d{1,2})$/);
    if (!m) return null;
    const ip = parseIPv4(m[1]);
    const prefix = Number(m[2]);
    if (ip === null || prefix < 0 || prefix > 32) return null;
    const mask = prefix === 0 ? 0 : (~0 << (32 - prefix)) >>> 0;
    return { ip, prefix, mask, network: (ip & mask) >>> 0 };
  }

  function cidr4Contains(outer, inner) {
    if (!outer || !inner) return false;
    if (outer.prefix > inner.prefix) return false;
    return ((inner.network & outer.mask) >>> 0) === outer.network;
  }

  function ipv4InCidr(ipStr, cidrStr) {
    const ip = parseIPv4(ipStr);
    const cidr = parseCidr4(cidrStr);
    if (ip === null || !cidr) return false;
    return ((ip & cidr.mask) >>> 0) === cidr.network;
  }

  function domainEndsWith(domain, suffix) {
    const d = domain.toLowerCase();
    const s = suffix.toLowerCase();
    return d === s || d.endsWith('.' + s);
  }

  function analyzeRules(rules) {
    const map = new Map();
    const validTypes = new Set([
      'DOMAIN', 'DOMAIN-SUFFIX', 'DOMAIN-KEYWORD', 'PROCESS-NAME', 'PROCESS-PATH',
      'IP-CIDR', 'IP-CIDR6', 'DST-PORT', 'SRC-PORT', 'GEOSITE', 'GEOIP', 'RULE-SET', 'MATCH',
    ]);

    const seenEnabled = [];
    let matchSeenAt = -1;

    rules.forEach((r, idx) => {
      const issues = [];
      const rowNum = idx + 1;

      // Syntax checks
      if (!validTypes.has(r.type)) {
        issues.push({ level: 'error', msg: `未知规则类型: ${r.type}` });
      }
      if (r.type !== 'MATCH' && !String(r.value || '').trim()) {
        issues.push({ level: 'error', msg: '匹配值为空' });
      }
      if (r.type === 'IP-CIDR' && !parseCidr4(r.value)) {
        issues.push({ level: 'error', msg: 'IP-CIDR 格式无效（应如 192.168.0.0/16）' });
      }
      if (r.type === 'DST-PORT' || r.type === 'SRC-PORT') {
        const portNum = Number(r.value);
        if (!/^\d{1,5}$/.test(String(r.value)) || portNum < 1 || portNum > 65535) {
          issues.push({ level: 'error', msg: '端口号无效（应为 1-65535）' });
        }
      }

      if (r.enabled !== false) {
        if (matchSeenAt !== -1) {
          issues.push({ level: 'warn', msg: `位于第 #${matchSeenAt} 条 MATCH 兜底规则之后，永远不会生效` });
        }

        // Check shadowing by earlier enabled rules
        for (const prev of seenEnabled) {
          const p = prev.rule;
          const pv = (p.value || '').toLowerCase();
          const rv = (r.value || '').toLowerCase();

          if (p.type === r.type && pv === rv && r.type !== 'MATCH') {
            issues.push({
              level: 'warn',
              msg:
                p.policy === r.policy
                  ? `与第 #${prev.num} 条规则完全重复`
                  : `被第 #${prev.num} 条规则 (${p.policy}) 覆盖，本条 (${r.policy}) 不会生效`,
            });
            break;
          }

          if (p.type === 'DOMAIN-SUFFIX' && (r.type === 'DOMAIN' || r.type === 'DOMAIN-SUFFIX')) {
            if (domainEndsWith(rv, pv)) {
              issues.push({
                level: 'warn',
                msg: `被第 #${prev.num} 条 DOMAIN-SUFFIX,${p.value} (${p.policy}) 覆盖`,
              });
              break;
            }
          }

          if (p.type === 'DOMAIN-KEYWORD' && (r.type === 'DOMAIN' || r.type === 'DOMAIN-SUFFIX')) {
            if (pv && rv.includes(pv)) {
              issues.push({
                level: 'warn',
                msg: `可能被第 #${prev.num} 条 DOMAIN-KEYWORD,${p.value} (${p.policy}) 提前拦截`,
              });
              break;
            }
          }

          if (p.type === 'IP-CIDR' && r.type === 'IP-CIDR') {
            const c1 = parseCidr4(p.value);
            const c2 = parseCidr4(r.value);
            if (c1 && c2 && cidr4Contains(c1, c2)) {
              issues.push({
                level: 'warn',
                msg: `网段已被第 #${prev.num} 条 IP-CIDR,${p.value} (${p.policy}) 包含`,
              });
              break;
            }
          }
        }

        if (r.type === 'MATCH' && matchSeenAt === -1) {
          matchSeenAt = rowNum;
        }
        seenEnabled.push({ rule: r, num: rowNum });
      }

      if (issues.length) {
        map.set(r.id, issues);
      }
    });

    return map;
  }

  // ---------------- Rule Hit Simulator (Feature 2) ----------------
  function runSimulation() {
    const prof = getActiveProfile();
    let rawHost = $('simHost').value.trim();
    let host = '';
    if (rawHost) {
      try {
        const u = new URL(/^https?:\/\//i.test(rawHost) ? rawHost : `https://${rawHost}`);
        host = u.hostname.toLowerCase();
      } catch (_) {
        host = rawHost.toLowerCase();
      }
    }
    const rawProc = $('simProcess').value.trim();
    const procName = rawProc ? rawProc.split(/[\\/]/).pop().toLowerCase() : '';
    const procPath = rawProc.toLowerCase();
    const ip = $('simIp').value.trim() || (parseIPv4(host) !== null ? host : '');
    const port = $('simPort').value.trim();

    if (!host && !procName && !ip && !port) {
      $('simResult').innerHTML = '<div class="empty-state">请至少输入网址/域名、程序名、IP 或端口之一</div>';
      return;
    }

    const matches = [];
    prof.rules.forEach((r, idx) => {
      if (r.enabled === false) return;
      const val = (r.value || '').trim();
      const valL = val.toLowerCase();
      let hit = false;

      if (r.type === 'DOMAIN' && host && host === valL) hit = true;
      else if (r.type === 'DOMAIN-SUFFIX' && host && domainEndsWith(host, valL)) hit = true;
      else if (r.type === 'DOMAIN-KEYWORD' && host && valL && host.includes(valL)) hit = true;
      else if (r.type === 'PROCESS-NAME' && procName && procName === valL) hit = true;
      else if (r.type === 'PROCESS-PATH' && procPath && procPath === valL) hit = true;
      else if (r.type === 'IP-CIDR' && ip && ipv4InCidr(ip, val)) hit = true;
      else if (r.type === 'DST-PORT' && port && port === val) hit = true;
      else if (r.type === 'MATCH') hit = true;

      if (hit) {
        matches.push({ index: idx + 1, rule: r });
      }
    });

    const box = $('simResult');
    if (!matches.length) {
      box.innerHTML = `
        <div class="sim-win-card none">
          <strong>未命中自定义规则</strong>
          <div style="margin-top:4px;color:var(--text-muted);font-size:12px;">
            请求（${escapeHtml([host, procName, ip, port ? ':' + port : ''].filter(Boolean).join(' · '))}）将继续交由 FL Clash 原订阅规则处理。
          </div>
        </div>
      `;
      return;
    }

    const winner = matches[0];
    const cls =
      winner.rule.policy === 'DIRECT'
        ? ''
        : winner.rule.policy === 'REJECT'
        ? 'reject'
        : 'proxy';

    let html = `
      <div class="sim-win-card ${cls}">
        <div style="font-size:12px;opacity:0.85;">最终命中规则（第 #${winner.index} 条）</div>
        <div style="font-size:17px;font-weight:700;margin:4px 0;">
          策略：${escapeHtml(winner.rule.policy)}
        </div>
        <code style="font-family:Consolas,monospace;font-size:12.5px;">${escapeHtml(formatRuleLine(winner.rule))}</code>
        ${winner.rule.note ? `<div style="font-size:12px;margin-top:4px;">备注：${escapeHtml(winner.rule.note)}</div>` : ''}
      </div>
    `;

    if (matches.length > 1) {
      html += `<div style="font-size:12px;color:var(--text-muted);margin-top:4px;">下方还有 ${matches.length - 1} 条可匹配规则（因优先级较低未被触发）：</div>`;
      html += matches
        .slice(1)
        .map(
          (m) => `
          <div class="proc-item">
            <div class="proc-info">
              <div class="proc-name">#${m.index} · ${escapeHtml(formatRuleLine(m.rule))}</div>
              ${m.rule.note ? `<div class="proc-path">${escapeHtml(m.rule.note)}</div>` : ''}
            </div>
            <span class="badge ${getPolicyClass(m.rule.policy)}">${escapeHtml(m.rule.policy)}</span>
          </div>
        `
        )
        .join('');
    }
    box.innerHTML = html;
  }

  // ---------------- Smart Input Detection ----------------
  function detectRuleFromInput(rawInput) {
    let text = rawInput.trim();
    if (!text) return null;
    text = text.replace(/^-\s+/, '').trim();
    if ((text.startsWith('"') && text.endsWith('"')) || (text.startsWith("'") && text.endsWith("'"))) {
      text = text.slice(1, -1).trim();
    }

    const knownTypes = [
      'DOMAIN-SUFFIX', 'DOMAIN', 'DOMAIN-KEYWORD', 'PROCESS-NAME', 'PROCESS-PATH',
      'IP-CIDR', 'IP-CIDR6', 'DST-PORT', 'SRC-PORT', 'GEOSITE', 'GEOIP', 'RULE-SET', 'MATCH',
    ];
    const commaParts = text.split(',').map((s) => s.trim());
    if (commaParts.length >= 2 && knownTypes.includes(commaParts[0].toUpperCase())) {
      const type = commaParts[0].toUpperCase();
      if (type === 'MATCH') {
        return { type: 'MATCH', value: '', policy: commaParts[1] || 'PROXY', noResolve: false, label: '已解析完整 Clash 规则' };
      }
      const extras = commaParts.slice(3).map((e) => e.toLowerCase());
      return {
        type,
        value: commaParts[1],
        policy: commaParts[2] || null,
        noResolve: extras.includes('no-resolve'),
        label: `已解析完整 ${type} 规则`,
      };
    }

    if (/^[a-zA-Z]:\\.+/.test(text)) {
      return { type: 'PROCESS-PATH', value: text, noResolve: false, label: '识别为 Windows 程序完整路径 (PROCESS-PATH)' };
    }

    if (/^[^/\\:\s]+\.(exe|dll|bat|cmd|msi|app)$/i.test(text)) {
      return { type: 'PROCESS-NAME', value: text, noResolve: false, label: '识别为程序进程名 (PROCESS-NAME)' };
    }

    const ipv4Match = text.match(/^(\d{1,3}(?:\.\d{1,3}){3})(\/(\d{1,2}))?$/);
    if (ipv4Match) {
      const val = ipv4Match[2] ? text : `${ipv4Match[1]}/32`;
      return {
        type: 'IP-CIDR',
        value: val,
        noResolve: true,
        label: `识别为 IPv4 网段 (IP-CIDR${ipv4Match[2] ? '' : '，已补全 /32'})`,
      };
    }

    if (text.includes(':') && /^[0-9a-fA-F:]+(\/\d{1,3})?$/.test(text) && !text.startsWith('http')) {
      const val = text.includes('/') ? text : `${text}/128`;
      return { type: 'IP-CIDR6', value: val, noResolve: true, label: '识别为 IPv6 网段 (IP-CIDR6)' };
    }

    if (/^\d{1,5}$/.test(text) && Number(text) >= 1 && Number(text) <= 65535) {
      return { type: 'DST-PORT', value: text, noResolve: false, label: '识别为目标端口 (DST-PORT)' };
    }

    if (/^https?:\/\//i.test(text) || text.includes('/')) {
      try {
        const urlStr = /^https?:\/\//i.test(text) ? text : `https://${text}`;
        const u = new URL(urlStr);
        let host = u.hostname;
        if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
          return { type: 'IP-CIDR', value: `${host}/32`, noResolve: true, label: `已从网址提取 IP：${host}/32` };
        }
        if (host.startsWith('www.')) host = host.slice(4);
        return { type: 'DOMAIN-SUFFIX', value: host, noResolve: false, label: `已从网址提取域名：${host} (DOMAIN-SUFFIX)` };
      } catch (_) {}
    }

    const cleanedDomain = text.replace(/^\*\./, '').replace(/^\./, '').toLowerCase();
    if (/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(cleanedDomain)) {
      return { type: 'DOMAIN-SUFFIX', value: cleanedDomain, noResolve: false, label: `识别为域名后缀：${cleanedDomain} (DOMAIN-SUFFIX)` };
    }

    return { type: 'DOMAIN-KEYWORD', value: text, noResolve: false, label: '识别为域名关键词 (DOMAIN-KEYWORD)' };
  }

  // ---------------- Code & Override Generation (Features 3 & 5) ----------------
  function formatRuleLine(rule) {
    if (rule.type === 'MATCH') return `MATCH,${rule.policy}`;
    let line = `${rule.type},${rule.value},${rule.policy}`;
    if (rule.noResolve && (rule.type === 'IP-CIDR' || rule.type === 'IP-CIDR6' || rule.type === 'GEOIP')) {
      line += ',no-resolve';
    }
    return line;
  }

  function formatYamlRuleEntry(rule) {
    const str = formatRuleLine(rule);
    const needsQuote = /[:#\\]/.test(str);
    const safeStr = needsQuote ? `'${str.replace(/'/g, "''")}'` : str;
    return rule.note ? `  - ${safeStr} # ${rule.note}` : `  - ${safeStr}`;
  }

  function computeAdvancedLists(prof) {
    const ov = prof.advancedOverrides || {};
    const activeRules = prof.rules.filter((r) => r.enabled !== false);

    const fakeIpSet = new Set((ov.customFakeIpFilters || []).map((s) => s.trim()).filter(Boolean));
    if (ov.syncDirectDomainsToFakeIp) {
      activeRules.forEach((r) => {
        if (r.policy !== 'DIRECT') return;
        if (r.type === 'DOMAIN-SUFFIX' && r.value) fakeIpSet.add(`+.${r.value}`);
        else if (r.type === 'DOMAIN' && r.value) fakeIpSet.add(r.value);
      });
    }

    const tunSet = new Set((ov.customTunExcludeAddresses || []).map((s) => s.trim()).filter(Boolean));
    if (ov.syncDirectIpsToTunExclude) {
      activeRules.forEach((r) => {
        if (r.policy !== 'DIRECT') return;
        if ((r.type === 'IP-CIDR' || r.type === 'IP-CIDR6') && r.value) tunSet.add(r.value);
      });
    }

    const snifferSet = new Set((ov.snifferSkipDomains || []).map((s) => s.trim()).filter(Boolean));

    return {
      fakeIpFilters: Array.from(fakeIpSet),
      tunExcludes: Array.from(tunSet),
      snifferSkips: Array.from(snifferSet),
      providers: (prof.ruleProviders || []).filter((p) => p.enabled !== false),
    };
  }

  function generateCode() {
    const prof = getActiveProfile();
    const activeRules = prof.rules.filter((r) => r.enabled !== false);
    const extras = computeAdvancedLists(prof);

    if (state.outputFormat === 'flclash-js') {
      const ruleLines = activeRules.map((r) => {
        const escaped = formatRuleLine(r).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
        const comment = r.note ? ` // ${r.note}` : '';
        return `    "${escaped}",${comment}`;
      });
      const method = prof.scriptMode === 'push' ? 'push' : 'unshift';
      const lines = [
        `// FL Clash 覆写脚本 · 方案：${prof.name}`,
        '// 由 FL Clash 网络规则快速编辑器生成 · 构建by星汐&zejiew',
        'function main(config) {',
        '  if (!Array.isArray(config.rules)) config.rules = [];',
        '  const customRules = [',
        ...(ruleLines.length ? ruleLines : ['    // 暂无启用的规则']),
        '  ];',
        `  config.rules.${method}(...customRules);`,
      ];

      if (extras.providers.length) {
        lines.push('');
        lines.push('  // 远程规则集 (rule-providers)');
        lines.push('  config["rule-providers"] = config["rule-providers"] || {};');
        extras.providers.forEach((p) => {
          lines.push(`  config["rule-providers"][${JSON.stringify(p.name)}] = {`);
          lines.push('    type: "http",');
          lines.push(`    behavior: ${JSON.stringify(p.behavior || 'classical')},`);
          lines.push(`    url: ${JSON.stringify(p.url)},`);
          lines.push(`    path: ${JSON.stringify('./ruleset/' + p.name + '.yaml')},`);
          lines.push(`    interval: ${Number(p.interval) || 86400},`);
          lines.push('  };');
        });
      }

      if (extras.fakeIpFilters.length) {
        lines.push('');
        lines.push('  // DNS Fake-IP 过滤（防止直连/内网域名在 Fake-IP 模式下异常）');
        lines.push('  config.dns = config.dns || {};');
        lines.push('  const existingFakeIp = Array.isArray(config.dns["fake-ip-filter"]) ? config.dns["fake-ip-filter"] : [];');
        lines.push(`  const extraFakeIp = ${JSON.stringify(extras.fakeIpFilters, null, 2).replace(/\n/g, '\n  ')};`);
        lines.push('  config.dns["fake-ip-filter"] = Array.from(new Set([...existingFakeIp, ...extraFakeIp]));');
      }

      if (extras.tunExcludes.length) {
        lines.push('');
        lines.push('  // TUN 网卡路由排除（指定网段彻底绕过虚拟网卡）');
        lines.push('  config.tun = config.tun || {};');
        lines.push('  const existingTunEx = Array.isArray(config.tun["route-exclude-address"]) ? config.tun["route-exclude-address"] : [];');
        lines.push(`  const extraTunEx = ${JSON.stringify(extras.tunExcludes, null, 2).replace(/\n/g, '\n  ')};`);
        lines.push('  config.tun["route-exclude-address"] = Array.from(new Set([...existingTunEx, ...extraTunEx]));');
      }

      if (extras.snifferSkips.length) {
        lines.push('');
        lines.push('  // 域名嗅探跳过 (sniffer.skip-domain)');
        lines.push('  config.sniffer = config.sniffer || {};');
        lines.push('  const existingSkip = Array.isArray(config.sniffer["skip-domain"]) ? config.sniffer["skip-domain"] : [];');
        lines.push(`  const extraSkip = ${JSON.stringify(extras.snifferSkips, null, 2).replace(/\n/g, '\n  ')};`);
        lines.push('  config.sniffer["skip-domain"] = Array.from(new Set([...existingSkip, ...extraSkip]));');
      }

      lines.push('');
      lines.push('  return config;');
      lines.push('}');
      return lines.join('\n');
    }

    if (state.outputFormat === 'yaml-full') {
      const blocks = [`# FL Clash 完整覆写 YAML · 方案：${prof.name} · 构建by星汐&zejiew`];
      if (extras.fakeIpFilters.length) {
        blocks.push('dns:\n  fake-ip-filter:\n' + extras.fakeIpFilters.map((d) => `    - '${d}'`).join('\n'));
      }
      if (extras.tunExcludes.length) {
        blocks.push('tun:\n  route-exclude-address:\n' + extras.tunExcludes.map((c) => `    - '${c}'`).join('\n'));
      }
      if (extras.snifferSkips.length) {
        blocks.push('sniffer:\n  skip-domain:\n' + extras.snifferSkips.map((d) => `    - '${d}'`).join('\n'));
      }
      if (extras.providers.length) {
        const provYaml = extras.providers
          .map(
            (p) =>
              `  ${p.name}:\n    type: http\n    behavior: ${p.behavior || 'classical'}\n    url: "${p.url}"\n    path: ./ruleset/${p.name}.yaml\n    interval: ${Number(p.interval) || 86400}`
          )
          .join('\n');
        blocks.push('rule-providers:\n' + provYaml);
      }
      blocks.push('rules:\n' + (activeRules.length ? activeRules.map(formatYamlRuleEntry).join('\n') : '  # 暂无启用的规则'));
      return blocks.join('\n\n');
    }

    if (state.outputFormat === 'yaml-rules') {
      if (!activeRules.length) return 'rules:\n  # 暂无启用的规则';
      return 'rules:\n' + activeRules.map(formatYamlRuleEntry).join('\n');
    }

    // payload
    if (!activeRules.length) return 'payload:\n  # 暂无启用的规则';
    const payloadLines = activeRules
      .filter((r) => r.type !== 'MATCH' && r.type !== 'RULE-SET')
      .map((r) => {
        const str = `${r.type},${r.value}`;
        const safe = /[:#\\]/.test(str) ? `'${str.replace(/'/g, "''")}'` : str;
        return r.note ? `  - ${safe} # ${r.note}` : `  - ${safe}`;
      });
    return 'payload:\n' + payloadLines.join('\n');
  }

  // ---------------- Rendering ----------------
  function getCategory(type) {
    if (type.startsWith('DOMAIN') || type === 'GEOSITE') return 'domain';
    if (type.startsWith('PROCESS')) return 'process';
    if (type.startsWith('IP-') || type.includes('PORT') || type === 'GEOIP') return 'ip';
    if (type === 'RULE-SET') return 'ruleset';
    return 'other';
  }

  function getPolicyClass(policy) {
    if (policy === 'DIRECT') return 'policy-DIRECT';
    if (policy === 'PROXY') return 'policy-PROXY';
    if (policy === 'REJECT') return 'policy-REJECT';
    return 'policy-OTHER';
  }

  function renderProfileSwitcher() {
    const sel = $('profileSelect');
    sel.innerHTML = state.profiles
      .map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)} (${p.rules.length})</option>`)
      .join('');
    sel.value = state.activeProfileId;
  }

  function renderPolicyAndGroupOptions() {
    const prof = getActiveProfile();
    const policies = Array.from(new Set(['DIRECT', 'PROXY', 'REJECT', ...prof.proxyPolicies]));
    const selectPolicy = $('selectPolicy');
    const prevVal = selectPolicy.value || 'DIRECT';

    selectPolicy.innerHTML =
      policies
        .map((p) => {
          let label = p;
          if (p === 'DIRECT') label = 'DIRECT (排除 / 直连)';
          else if (p === 'PROXY') label = 'PROXY (走代理)';
          else if (p === 'REJECT') label = 'REJECT (拦截拒绝)';
          return `<option value="${escapeHtml(p)}">${escapeHtml(label)}</option>`;
        })
        .join('') + `<option value="__CUSTOM__">+ 自定义策略组...</option>`;
    selectPolicy.value = policies.includes(prevVal) ? prevVal : 'DIRECT';

    const batchPolicy = $('batchPolicy');
    const prevBatch = batchPolicy.value || 'DIRECT';
    batchPolicy.innerHTML = policies.map((p) => `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`).join('');
    batchPolicy.value = policies.includes(prevBatch) ? prevBatch : 'DIRECT';

    $('policyDatalist').innerHTML = policies.map((p) => `<option value="${escapeHtml(p)}"></option>`).join('');

    // Groups
    const groups = Array.from(new Set(['默认分组', ...prof.rules.map((r) => r.group || '默认分组')]));
    $('groupDatalist').innerHTML = groups.map((g) => `<option value="${escapeHtml(g)}"></option>`).join('');
    const fg = $('filterGroup');
    const prevG = fg.value || 'all';
    fg.innerHTML =
      '<option value="all">全部分组</option>' +
      groups.map((g) => `<option value="${escapeHtml(g)}">${escapeHtml(g)}</option>`).join('');
    fg.value = groups.includes(prevG) ? prevG : 'all';
  }

  function renderRuleItemHtml(r, showGroupChip = true) {
    const disabledCls = r.enabled === false ? 'disabled' : '';
    const polCls = getPolicyClass(r.policy);
    const valueDisplay = r.type === 'MATCH' ? '(匹配所有剩余流量)' : r.value;
    const issues = state.diagnosticsMap.get(r.id) || [];
    const hasErr = issues.some((i) => i.level === 'error');
    const hasWarn = !hasErr && issues.length > 0;
    const diagCls = hasErr ? 'has-error' : hasWarn ? 'has-warn' : '';

    const metaParts = [];
    if (r.noResolve && (r.type === 'IP-CIDR' || r.type === 'IP-CIDR6' || r.type === 'GEOIP')) {
      metaParts.push('no-resolve');
    }
    if (r.note) metaParts.push(r.note);

    const diagBadges = issues
      .map(
        (i) =>
          `<span class="diag-msg ${i.level === 'error' ? 'diag-error' : 'diag-warn'}">${
            i.level === 'error' ? '⛔' : '⚠️'
          } ${escapeHtml(i.msg)}</span>`
      )
      .join('');

    return `
      <div class="rule-item ${disabledCls} ${diagCls}" data-id="${r.id}" draggable="true">
        <span class="drag-handle" title="拖动调整优先级">⋮⋮</span>
        <input type="checkbox" class="rule-toggle" ${r.enabled !== false ? 'checked' : ''} title="启用/禁用此规则" />
        <span class="rule-type-tag" title="${escapeHtml(r.type)}">${escapeHtml(r.type)}</span>
        <div class="rule-main">
          <div class="rule-value-row">
            <span class="rule-value" title="${escapeHtml(valueDisplay)}">${escapeHtml(valueDisplay)}</span>
            ${showGroupChip && r.group ? `<span class="group-chip">${escapeHtml(r.group)}</span>` : ''}
          </div>
          ${metaParts.length || diagBadges ? `<div class="rule-meta">${escapeHtml(metaParts.join(' · '))} ${diagBadges}</div>` : ''}
        </div>
        <button class="rule-policy-btn ${polCls}" title="点击快速切换策略">${escapeHtml(r.policy)}</button>
        <div class="rule-actions">
          <button class="icon-btn btn-up" title="上移">↑</button>
          <button class="icon-btn btn-down" title="下移">↓</button>
          <button class="icon-btn btn-edit" title="编辑">✎</button>
          <button class="icon-btn del btn-del" title="删除">✕</button>
        </div>
      </div>
    `;
  }

  function renderRulesList() {
    const prof = getActiveProfile();
    state.diagnosticsMap = analyzeRules(prof.rules);

    const conflictCount = state.diagnosticsMap.size;
    const cBadge = $('conflictBadge');
    if (conflictCount > 0) {
      cBadge.textContent = `⚠️ ${conflictCount} 条冲突/异常`;
      cBadge.classList.remove('hidden');
      cBadge.classList.toggle('active', state.onlyConflicts);
    } else {
      cBadge.classList.add('hidden');
      state.onlyConflicts = false;
    }

    const query = $('searchRules').value.trim().toLowerCase();
    const cat = $('filterCategory').value;
    const pol = $('filterPolicy').value;
    const grp = $('filterGroup').value;

    const filtered = prof.rules.filter((r) => {
      if (state.onlyConflicts && !state.diagnosticsMap.has(r.id)) return false;
      if (cat !== 'all' && getCategory(r.type) !== cat) return false;
      if (pol !== 'all' && r.policy !== pol) return false;
      if (grp !== 'all' && (r.group || '默认分组') !== grp) return false;
      if (query) {
        const hay = `${r.type} ${r.value} ${r.policy} ${r.group || ''} ${r.note || ''}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    const enabledCount = prof.rules.filter((r) => r.enabled !== false).length;
    $('ruleCountBadge').textContent = `${enabledCount} / ${prof.rules.length} 条启用`;
    $('btnToggleGroupView').textContent = state.groupView ? '📋 优先级视图' : '📑 分组视图';

    const container = $('rulesList');
    if (!filtered.length) {
      container.innerHTML = `<div class="empty-state">${
        prof.rules.length === 0
          ? '还没有规则。你可以输入网址/程序名、把桌面软件图标拖进窗口，或点击「📡 实时连接」一键排除！'
          : '没有匹配当前筛选条件的规则。'
      }</div>`;
      return;
    }

    if (!state.groupView) {
      container.innerHTML = filtered.map((r) => renderRuleItemHtml(r, true)).join('');
      return;
    }

    // Grouped accordion view
    const grouped = new Map();
    filtered.forEach((r) => {
      const g = r.group || '默认分组';
      if (!grouped.has(g)) grouped.set(g, []);
      grouped.get(g).push(r);
    });

    let html = '';
    for (const [gName, items] of grouped.entries()) {
      const collapsed = state.collapsedGroups.has(gName);
      const allEnabled = items.every((i) => i.enabled !== false);
      const enabledInGroup = items.filter((i) => i.enabled !== false).length;
      html += `
        <div class="group-block" data-group="${escapeHtml(gName)}">
          <div class="group-header">
            <div class="group-header-left">
              <span>${collapsed ? '▸' : '▾'}</span>
              <span>${escapeHtml(gName)}</span>
              <span class="count-pill">${enabledInGroup}/${items.length}</span>
            </div>
            <button class="btn btn-xs btn-secondary btn-group-toggle" data-group="${escapeHtml(gName)}">
              ${allEnabled ? '整组禁用' : '整组启用'}
            </button>
          </div>
          ${collapsed ? '' : `<div class="group-body">${items.map((r) => renderRuleItemHtml(r, false)).join('')}</div>`}
        </div>
      `;
    }
    container.innerHTML = html;
  }

  function renderPreviewAndBadges() {
    const prof = getActiveProfile();
    const extras = computeAdvancedLists(prof);

    // Topbar badges
    const ovCount = extras.fakeIpFilters.length + extras.tunExcludes.length + extras.snifferSkips.length;
    $('overrideBadge').textContent = ovCount;
    $('overrideBadge').classList.toggle('hidden', ovCount === 0);

    $('providerBadge').textContent = extras.providers.length;
    $('providerBadge').classList.toggle('hidden', extras.providers.length === 0);

    // Extras chips above preview
    const chips = [];
    if (extras.fakeIpFilters.length) chips.push(`fake-ip-filter (${extras.fakeIpFilters.length})`);
    if (extras.tunExcludes.length) chips.push(`TUN 排除 (${extras.tunExcludes.length})`);
    if (extras.snifferSkips.length) chips.push(`嗅探跳过 (${extras.snifferSkips.length})`);
    if (extras.providers.length) chips.push(`远程规则集 (${extras.providers.length})`);
    const bar = $('previewExtrasBar');
    if (chips.length && (state.outputFormat === 'flclash-js' || state.outputFormat === 'yaml-full')) {
      bar.innerHTML = chips.map((c) => `<span class="extra-chip">✓ ${escapeHtml(c)}</span>`).join('');
      bar.classList.remove('hidden');
    } else {
      bar.classList.add('hidden');
    }

    $('codePreview').textContent = generateCode();
    $('jsModeBar').classList.toggle('hidden', state.outputFormat !== 'flclash-js');

    const tip = $('usageTip');
    if (state.outputFormat === 'flclash-js') {
      tip.innerHTML =
        '<strong>在 FL Clash 中使用方法：</strong>打开 FL Clash → <strong>配置 / 覆写 (Script)</strong> → 粘贴上方代码并启用，包含规则、fake-ip-filter、TUN 排除与远程规则集。';
    } else if (state.outputFormat === 'yaml-full') {
      tip.innerHTML =
        '<strong>完整覆写 YAML：</strong>包含 <code>dns.fake-ip-filter</code>、<code>tun.route-exclude-address</code>、<code>rule-providers</code> 与 <code>rules</code>，可直接用于 Clash / Mihomo Merge 覆写。';
    } else if (state.outputFormat === 'yaml-rules') {
      tip.innerHTML =
        '<strong>YAML rules 片段：</strong>可直接粘贴到配置文件的 <code>rules:</code> 顶部，或关联本地 YAML 后点击顶部按钮直接写回并热重载。';
    } else {
      tip.innerHTML =
        '<strong>payload 规则集：</strong>保存为独立 <code>.yaml</code>，供 <code>rule-providers</code> (<code>behavior: classical</code>) 引用。';
    }
  }

  function renderYamlBanner() {
    const prof = getActiveProfile();
    const banner = $('yamlBanner');
    if (prof.loadedFilePath) {
      $('yamlBannerPath').textContent = prof.loadedFilePath;
      banner.classList.remove('hidden');
    } else {
      banner.classList.add('hidden');
    }
  }

  function renderAll() {
    renderProfileSwitcher();
    renderPolicyAndGroupOptions();
    renderRulesList();
    renderPreviewAndBadges();
    renderYamlBanner();
    updateUndoButtons();
  }

  // ---------------- Rule Mutations ----------------
  function addRuleObj(rule, { prepend = true, silent = false, recordUndo = true } = {}) {
    const prof = getActiveProfile();
    const clean = {
      id: genId(),
      type: rule.type || 'DOMAIN-SUFFIX',
      value: (rule.value || '').trim(),
      policy: (rule.policy || 'DIRECT').trim() || 'DIRECT',
      noResolve: Boolean(rule.noResolve),
      enabled: rule.enabled !== false,
      note: (rule.note || '').trim(),
      group: (rule.group || '').trim() || '默认分组',
    };
    if (clean.type !== 'MATCH' && !clean.value) return false;

    const exists = prof.rules.some(
      (r) => r.type === clean.type && r.value.toLowerCase() === clean.value.toLowerCase() && r.policy === clean.policy
    );
    if (exists) {
      if (!silent) showToast('该规则已存在，已跳过重复添加', 'info');
      return false;
    }

    if (recordUndo) pushUndoSnapshot();

    if (!prof.proxyPolicies.includes(clean.policy)) {
      prof.proxyPolicies.push(clean.policy);
    }
    if (prepend) prof.rules.unshift(clean);
    else prof.rules.push(clean);

    persistStore();
    return true;
  }

  function handleQuickAdd() {
    const raw = $('inputValue').value.trim();
    const type = $('selectType').value;
    if (type !== 'MATCH' && !raw) {
      showToast('请输入网址、域名、IP 或程序名', 'error');
      $('inputValue').focus();
      return;
    }

    let policy = $('selectPolicy').value;
    if (policy === '__CUSTOM__') {
      policy = $('inputCustomPolicy').value.trim();
      if (!policy) {
        showToast('请输入自定义策略组名称', 'error');
        $('inputCustomPolicy').focus();
        return;
      }
    }

    let finalValue = raw;
    let finalPolicy = policy;
    if ($('checkAutoDetect').checked && raw) {
      const detected = detectRuleFromInput(raw);
      if (detected) {
        finalValue = detected.value;
        if (detected.policy) finalPolicy = detected.policy;
      }
    }

    const ok = addRuleObj({
      type,
      value: finalValue,
      policy: finalPolicy,
      noResolve: $('checkNoResolve').checked,
      group: $('inputGroup').value.trim() || '默认分组',
      note: $('inputNote').value.trim(),
    });

    if (ok) {
      $('inputValue').value = '';
      $('inputNote').value = '';
      $('smartHint').textContent = '粘贴网址/域名/IP/程序名，或直接将桌面图标 (.lnk/.exe) 拖进窗口';
      $('smartHint').classList.remove('detected');
      renderAll();
      showToast(`已添加规则：${type},${finalValue || ''},${finalPolicy}`, 'success');
    }
  }

  // ---------------- Modals ----------------
  function openModal(id) {
    $(id).classList.remove('hidden');
  }
  function closeModal(id) {
    $(id).classList.add('hidden');
    if (id === 'modalConnections') stopConnAutoRefresh();
  }

  // ---- Feature 1: Live FL Clash Connections Monitor ----
  function stopConnAutoRefresh() {
    if (state.connTimer) {
      clearInterval(state.connTimer);
      state.connTimer = null;
    }
    $('checkAutoRefreshConns').checked = false;
  }

  function saveClashConfigFromInputs() {
    state.clashConfig.url = $('clashUrl').value.trim() || 'http://127.0.0.1:9090';
    state.clashConfig.secret = $('clashSecret').value.trim();
    persistStore();
  }

  async function detectClashController() {
    const prof = getActiveProfile();
    const status = $('clashStatusLine');
    status.className = 'status-line';
    status.textContent = '正在扫描本机 FL Clash 外部控制端口...';
    try {
      const qs = prof.loadedFilePath ? `?filePath=${encodeURIComponent(prof.loadedFilePath)}` : '';
      const res = await api('/api/clash/detect' + qs);
      if (res.found) {
        $('clashUrl').value = res.url;
        if (res.secret) $('clashSecret').value = res.secret;
        saveClashConfigFromInputs();
        status.className = 'status-line ok';
        status.textContent = res.needsSecret
          ? `检测到控制端口 ${res.url}，但需要填写 Secret 密钥`
          : `✓ 已自动发现 FL Clash 控制端口 ${res.url}（内核版本：${res.version}）`;
        if (!res.needsSecret) fetchClashConnections();
      } else {
        status.className = 'status-line err';
        status.textContent = `未检测到运行中的控制端口（已尝试 ${res.tried.join(', ')}），请在 FL Clash 设置中确认已开启 External Controller，或手动填写地址。`;
      }
    } catch (err) {
      status.className = 'status-line err';
      status.textContent = `检测失败：${err.message}`;
    }
  }

  async function testClashController() {
    saveClashConfigFromInputs();
    const status = $('clashStatusLine');
    try {
      const res = await api('/api/clash/test', {
        method: 'POST',
        body: JSON.stringify(state.clashConfig),
      });
      status.className = 'status-line ok';
      status.textContent = `✓ 连接成功！内核版本：${res.data?.version || 'Mihomo'}`;
      fetchClashConnections();
    } catch (err) {
      status.className = 'status-line err';
      status.textContent = err.message;
    }
  }

  async function fetchClashConnections() {
    saveClashConfigFromInputs();
    const status = $('clashStatusLine');
    try {
      const res = await api('/api/clash/connections', {
        method: 'POST',
        body: JSON.stringify(state.clashConfig),
      });
      state.connections = res.connections || [];
      status.className = 'status-line ok';
      status.textContent = `✓ 活跃连接 ${state.connections.length} 条 · 总下载 ${formatBytes(res.downloadTotal)} / 总上传 ${formatBytes(res.uploadTotal)}`;
      renderConnectionsList();
    } catch (err) {
      status.className = 'status-line err';
      status.textContent = err.message;
    }
  }

  function renderConnectionsList() {
    const q = $('connSearch').value.trim().toLowerCase();
    const cf = $('connFilterChain').value;

    const list = state.connections.filter((c) => {
      const chainStr = (c.chains || []).join(' → ');
      const isDirect = chainStr.toUpperCase().includes('DIRECT');
      if (cf === 'direct' && !isDirect) return false;
      if (cf === 'proxy' && isDirect) return false;
      if (q) {
        const hay = `${c.host} ${c.dstIP} ${c.process} ${c.rule} ${chainStr}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const box = $('connList');
    if (!list.length) {
      box.innerHTML = '<div class="empty-state">当前没有匹配的活跃连接</div>';
      return;
    }

    box.innerHTML = list
      .map((c, idx) => {
        const target = c.host || c.dstIP;
        const chainStr = (c.chains || []).slice().reverse().join(' → ') || '-';
        const isDirect = chainStr.toUpperCase().includes('DIRECT');
        const badgeCls = isDirect ? 'policy-DIRECT' : 'policy-PROXY';
        return `
          <div class="conn-item">
            <div>
              <div class="conn-host">${escapeHtml(target)}:${escapeHtml(c.dstPort)}</div>
              <div class="conn-sub">
                <span>程序：<strong>${escapeHtml(c.process || '未知')}</strong></span>
                <span>命中：${escapeHtml(c.rule)}${c.rulePayload ? ` (${escapeHtml(c.rulePayload)})` : ''}</span>
              </div>
            </div>
            <div>
              <span class="badge ${badgeCls}">${escapeHtml(chainStr)}</span>
              <div class="conn-sub" style="margin-top:3px;">
                ↓ ${formatBytes(c.download)} · ↑ ${formatBytes(c.upload)}
              </div>
            </div>
            <div class="conn-actions">
              ${
                c.host
                  ? `<button class="btn btn-xs btn-success btn-conn-act" data-idx="${idx}" data-act="host-direct">域名直连</button>
                     <button class="btn btn-xs btn-secondary btn-conn-act" data-idx="${idx}" data-act="host-proxy">域名代理</button>`
                  : `<button class="btn btn-xs btn-success btn-conn-act" data-idx="${idx}" data-act="ip-direct">IP直连</button>`
              }
              ${
                c.process
                  ? `<button class="btn btn-xs btn-outline btn-conn-act" data-idx="${idx}" data-act="proc-direct">程序直连</button>`
                  : ''
              }
              <button class="btn btn-xs btn-danger-ghost btn-conn-act" data-idx="${idx}" data-act="close" title="断开此连接使新规则立即生效">断开</button>
            </div>
          </div>
        `;
      })
      .join('');

    box.querySelectorAll('.btn-conn-act').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const c = list[Number(btn.dataset.idx)];
        const act = btn.dataset.act;
        if (act === 'close') {
          try {
            await api('/api/clash/close-connection', {
              method: 'POST',
              body: JSON.stringify({ ...state.clashConfig, id: c.id }),
            });
            showToast('已断开该连接', 'info');
            fetchClashConnections();
          } catch (err) {
            showToast(err.message, 'error');
          }
          return;
        }

        let rule = null;
        if (act === 'host-direct' || act === 'host-proxy') {
          const dom = c.host.startsWith('www.') ? c.host.slice(4) : c.host;
          rule = {
            type: 'DOMAIN-SUFFIX',
            value: dom,
            policy: act === 'host-direct' ? 'DIRECT' : 'PROXY',
            group: '实时抓包添加',
            note: c.process ? `来自 ${c.process}` : '',
          };
        } else if (act === 'ip-direct') {
          rule = {
            type: 'IP-CIDR',
            value: `${c.dstIP}/32`,
            policy: 'DIRECT',
            noResolve: true,
            group: '实时抓包添加',
            note: c.process ? `来自 ${c.process}` : '',
          };
        } else if (act === 'proc-direct') {
          rule = {
            type: 'PROCESS-NAME',
            value: c.process,
            policy: 'DIRECT',
            group: '实时抓包添加',
            note: c.processPath || '',
          };
        }

        if (rule && addRuleObj(rule)) {
          renderAll();
          showToast(`已添加：${rule.type},${rule.value},${rule.policy}`, 'success');
        }
      });
    });
  }

  // ---- Feature 3: Advanced Overrides ----
  function openOverridesModal() {
    const ov = getActiveProfile().advancedOverrides;
    $('ovSyncFakeIp').checked = Boolean(ov.syncDirectDomainsToFakeIp);
    $('ovFakeIpList').value = (ov.customFakeIpFilters || []).join('\n');
    $('ovSyncTun').checked = Boolean(ov.syncDirectIpsToTunExclude);
    $('ovTunList').value = (ov.customTunExcludeAddresses || []).join('\n');
    $('ovSnifferList').value = (ov.snifferSkipDomains || []).join('\n');
    openModal('modalOverrides');
  }

  function saveOverridesFromModal() {
    const prof = getActiveProfile();
    const parseLines = (id) =>
      $(id)
        .value.split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);
    prof.advancedOverrides = {
      syncDirectDomainsToFakeIp: $('ovSyncFakeIp').checked,
      customFakeIpFilters: parseLines('ovFakeIpList'),
      syncDirectIpsToTunExclude: $('ovSyncTun').checked,
      customTunExcludeAddresses: parseLines('ovTunList'),
      snifferSkipDomains: parseLines('ovSnifferList'),
    };
    persistStore();
    closeModal('modalOverrides');
    renderAll();
    showToast('已更新进阶覆写设置，右侧脚本/YAML 已同步刷新', 'success');
  }

  // ---- Feature 5: Community Rule-Providers ----
  function renderProvidersModal() {
    const prof = getActiveProfile();
    const enabledMap = new Map((prof.ruleProviders || []).map((p) => [p.name, p]));
    const allItems = [
      ...COMMUNITY_PROVIDERS,
      ...(prof.ruleProviders || []).filter((p) => !COMMUNITY_PROVIDERS.some((c) => c.name === p.name)),
    ];

    const grid = $('providerCatalog');
    grid.innerHTML = allItems
      .map((item, idx) => {
        const active = enabledMap.has(item.name);
        return `
          <div class="provider-card ${active ? 'enabled' : ''}">
            <div class="provider-card-top">
              <strong>${escapeHtml(item.title || item.name)}</strong>
              <span class="badge ${getPolicyClass(item.defaultPolicy || 'DIRECT')}">${escapeHtml(item.defaultPolicy || 'DIRECT')}</span>
            </div>
            <div class="preset-desc">${escapeHtml(item.desc || item.url)}</div>
            <div style="display:flex;align-items:center;justify-content:space-between;margin-top:auto;padding-top:6px;">
              <code style="font-size:11px;color:var(--text-muted);">${escapeHtml(item.name)} (${escapeHtml(item.behavior)})</code>
              <button class="btn btn-xs ${active ? 'btn-danger-ghost' : 'btn-primary'} btn-toggle-prov" data-idx="${idx}">
                ${active ? '移除' : '＋ 启用'}
              </button>
            </div>
          </div>
        `;
      })
      .join('');

    grid.querySelectorAll('.btn-toggle-prov').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = allItems[Number(btn.dataset.idx)];
        const idxInProf = prof.ruleProviders.findIndex((p) => p.name === item.name);
        if (idxInProf !== -1) {
          pushUndoSnapshot();
          prof.ruleProviders.splice(idxInProf, 1);
          prof.rules = prof.rules.filter((r) => !(r.type === 'RULE-SET' && r.value === item.name));
          showToast(`已移除规则集 ${item.name}`, 'info');
        } else {
          prof.ruleProviders.push({
            name: item.name,
            title: item.title || item.name,
            behavior: item.behavior || 'classical',
            defaultPolicy: item.defaultPolicy || 'DIRECT',
            url: item.url,
            interval: item.interval || 86400,
            enabled: true,
          });
          addRuleObj(
            {
              type: 'RULE-SET',
              value: item.name,
              policy: item.defaultPolicy || 'DIRECT',
              group: '远程规则集',
              note: item.title || '远程规则集',
            },
            { prepend: false, silent: true }
          );
          showToast(`已启用规则集 ${item.name} 并添加对应 RULE-SET 规则`, 'success');
        }
        persistStore();
        renderProvidersModal();
        renderAll();
      });
    });
  }

  // ---- Feature 4: Running Processes & Installed Apps ----
  async function loadProgramsTab(forceRefresh = false) {
    const listEl = $('procList');
    if (state.procTab === 'running') {
      listEl.innerHTML = '<div class="empty-state">正在扫描运行中的程序...</div>';
      try {
        const data = await api('/api/processes');
        state.runningProcesses = data.processes || [];
        renderProgramList();
      } catch (err) {
        listEl.innerHTML = `<div class="empty-state">扫描失败：${escapeHtml(err.message)}</div>`;
      }
    } else {
      listEl.innerHTML = '<div class="empty-state">正在扫描 Windows 开始菜单与已安装软件...</div>';
      try {
        const data = await api(`/api/installed-apps?refresh=${forceRefresh ? '1' : '0'}`);
        state.installedApps = data.apps || [];
        renderProgramList();
      } catch (err) {
        listEl.innerHTML = `<div class="empty-state">扫描失败：${escapeHtml(err.message)}</div>`;
      }
    }
  }

  function renderProgramList() {
    const q = $('procSearch').value.trim().toLowerCase();
    const rawList = state.procTab === 'running' ? state.runningProcesses : state.installedApps;
    const list = rawList.filter((p) => {
      if (!q) return true;
      return (
        (p.name || '').toLowerCase().includes(q) ||
        (p.title || p.displayName || '').toLowerCase().includes(q) ||
        (p.path || '').toLowerCase().includes(q)
      );
    });

    const container = $('procList');
    if (!list.length) {
      container.innerHTML = '<div class="empty-state">未找到匹配的程序</div>';
      return;
    }

    container.innerHTML = list
      .map((p, idx) => {
        const label = p.displayName || p.title || '';
        return `
          <div class="proc-item">
            <div class="proc-info">
              <div class="proc-name">
                <span>${escapeHtml(p.name)}</span>
                ${label ? `<span class="proc-title">— ${escapeHtml(label)}</span>` : ''}
              </div>
              <div class="proc-path">${escapeHtml(p.path || '无路径信息')}</div>
            </div>
            <button class="btn btn-sm btn-primary btn-add-proc" data-idx="${idx}">＋ 添加</button>
          </div>
        `;
      })
      .join('');

    container.querySelectorAll('.btn-add-proc').forEach((btn) => {
      btn.addEventListener('click', () => {
        const proc = list[Number(btn.dataset.idx)];
        const matchType = $('procMatchType').value;
        const policy = $('procPolicy').value;
        const finalType = matchType === 'PROCESS-PATH' && proc.path ? 'PROCESS-PATH' : 'PROCESS-NAME';
        const val = finalType === 'PROCESS-PATH' ? proc.path : proc.name;
        const note = (proc.displayName || proc.title || '').slice(0, 28);
        const added = addRuleObj({
          type: finalType,
          value: val,
          policy,
          group: '程序排除',
          note,
        });
        if (added) {
          renderAll();
          btn.textContent = '✓ 已添加';
          btn.disabled = true;
          showToast(`已添加 ${val} → ${policy}`, 'success');
        }
      });
    });
  }

  // ---- Feature 5: YAML Profiles, Backups & Workspaces ----
  function applyLoadedYaml(data) {
    const prof = getActiveProfile();
    pushUndoSnapshot();
    prof.loadedFilePath = data.path;
    prof.rules = (data.rules || []).map((r) => ({ ...r, group: r.group || '导入规则' }));
    prof.proxyPolicies = Array.from(new Set(['DIRECT', 'PROXY', 'REJECT', ...(data.proxyGroups || [])]));
    if (data.controller) {
      let url = data.controller.trim();
      if (url.startsWith(':')) url = 'http://127.0.0.1' + url;
      else if (!url.startsWith('http')) url = 'http://' + url;
      state.clashConfig.url = url.replace('0.0.0.0', '127.0.0.1');
    }
    if (data.secret) state.clashConfig.secret = data.secret;
    persistStore();
    renderAll();
    showToast(`已载入 ${data.name}（共 ${prof.rules.length} 条规则）`, 'success');
  }

  async function saveBackToYaml(mode, alsoReload = false) {
    const prof = getActiveProfile();
    if (!prof.loadedFilePath) return;
    const label = mode === 'prepend' ? '前置插入' : '覆写替换';
    if (
      !confirm(
        `确定要将当前启用的规则「${label}」写入以下文件吗？\n\n${prof.loadedFilePath}\n\n（写入前会自动保存时间戳快照备份，可随时回滚）`
      )
    ) {
      return;
    }
    try {
      await api('/api/save-yaml', {
        method: 'POST',
        body: JSON.stringify({
          filePath: prof.loadedFilePath,
          rules: prof.rules,
          mode,
        }),
      });
      if (alsoReload) {
        try {
          await api('/api/clash/reload', {
            method: 'POST',
            body: JSON.stringify({ ...state.clashConfig, filePath: prof.loadedFilePath }),
          });
          showToast('已保存备份、写回 YAML 并通知 FL Clash 热重载生效！', 'success');
        } catch (reloadErr) {
          showToast(`YAML 已保存并备份，但热重载失败：${reloadErr.message}`, 'error');
        }
      } else {
        showToast('已保存快照备份并成功写回 YAML！', 'success');
      }
    } catch (err) {
      showToast(`保存失败：${err.message}`, 'error');
    }
  }

  async function openBackupsModal() {
    openModal('modalBackups');
    const prof = getActiveProfile();
    const listEl = $('backupsList');
    listEl.innerHTML = '<div class="empty-state">正在加载历史备份快照...</div>';
    try {
      const qs = prof.loadedFilePath ? `?filePath=${encodeURIComponent(prof.loadedFilePath)}` : '';
      const data = await api('/api/yaml-backups' + qs);
      const bks = data.backups || [];
      if (!bks.length) {
        listEl.innerHTML = '<div class="empty-state">暂无 YAML 写入备份记录。每次写回本地 YAML 时会自动创建快照。</div>';
        return;
      }
      listEl.innerHTML = bks
        .map(
          (b) => `
          <div class="profile-item">
            <div class="proc-info">
              <div class="proc-name">
                <span>${escapeHtml(b.fileName)}</span>
                <span class="proc-title">${escapeHtml(b.timestamp)} · ${escapeHtml(b.reason || '')}</span>
              </div>
              <div class="proc-path">${escapeHtml(b.originalPath)}（含 ${b.ruleCount} 条规则 · ${formatBytes(b.size)}）</div>
            </div>
            <button class="btn btn-sm btn-secondary btn-restore-bk" data-id="${escapeHtml(b.id)}">↺ 还原此版本</button>
          </div>
        `
        )
        .join('');

      listEl.querySelectorAll('.btn-restore-bk').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!confirm('确定要还原到此历史备份吗？（还原前会先自动备份当前文件）')) return;
          try {
            const res = await api('/api/restore-yaml-backup', {
              method: 'POST',
              body: JSON.stringify({ backupId: btn.dataset.id }),
            });
            applyLoadedYaml(res);
            closeModal('modalBackups');
            showToast('已成功还原到选定历史版本！', 'success');
          } catch (err) {
            showToast(`还原失败：${err.message}`, 'error');
          }
        });
      });
    } catch (err) {
      listEl.innerHTML = `<div class="empty-state">加载失败：${escapeHtml(err.message)}</div>`;
    }
  }

  function renderWorkspacesModal() {
    const box = $('workspacesList');
    box.innerHTML = state.profiles
      .map(
        (p) => `
        <div class="profile-item">
          <div class="proc-info">
            <div class="proc-name">
              <span>${escapeHtml(p.name)}</span>
              ${p.id === state.activeProfileId ? '<span class="badge policy-DIRECT">当前使用</span>' : ''}
            </div>
            <div class="proc-path">${p.rules.length} 条规则 · ${(p.ruleProviders || []).length} 个远程规则集</div>
          </div>
          <div style="display:flex;gap:4px;">
            ${p.id !== state.activeProfileId ? `<button class="btn btn-xs btn-primary btn-ws-use" data-id="${p.id}">切换</button>` : ''}
            <button class="btn btn-xs btn-secondary btn-ws-dup" data-id="${p.id}">复制</button>
            <button class="btn btn-xs btn-ghost btn-ws-ren" data-id="${p.id}">重命名</button>
            ${state.profiles.length > 1 ? `<button class="btn btn-xs btn-danger-ghost btn-ws-del" data-id="${p.id}">删除</button>` : ''}
          </div>
        </div>
      `
      )
      .join('');

    box.querySelectorAll('.btn-ws-use').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activeProfileId = btn.dataset.id;
        state.undoStack = [];
        state.redoStack = [];
        persistStore();
        renderWorkspacesModal();
        renderAll();
      });
    });

    box.querySelectorAll('.btn-ws-dup').forEach((btn) => {
      btn.addEventListener('click', () => {
        const src = state.profiles.find((x) => x.id === btn.dataset.id);
        if (!src) return;
        const copy = JSON.parse(JSON.stringify(src));
        copy.id = 'p-' + Date.now().toString(36);
        copy.name = src.name + ' (副本)';
        state.profiles.push(copy);
        state.activeProfileId = copy.id;
        persistStore();
        renderWorkspacesModal();
        renderAll();
      });
    });

    box.querySelectorAll('.btn-ws-ren').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = state.profiles.find((x) => x.id === btn.dataset.id);
        if (!target) return;
        const name = prompt('输入新的方案名称：', target.name);
        if (name && name.trim()) {
          target.name = name.trim();
          persistStore();
          renderWorkspacesModal();
          renderAll();
        }
      });
    });

    box.querySelectorAll('.btn-ws-del').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (state.profiles.length <= 1) return;
        if (!confirm('确定删除该场景方案及其规则吗？')) return;
        state.profiles = state.profiles.filter((x) => x.id !== btn.dataset.id);
        if (state.activeProfileId === btn.dataset.id) {
          state.activeProfileId = state.profiles[0].id;
        }
        persistStore();
        renderWorkspacesModal();
        renderAll();
      });
    });
  }

  function renderPresets() {
    const grid = $('presetGrid');
    grid.innerHTML = RULE_PRESETS.map(
      (group, idx) => `
      <div class="preset-card" data-idx="${idx}">
        <div class="preset-title">${escapeHtml(group.title)}</div>
        <div class="preset-desc">${escapeHtml(group.desc)}</div>
        <div class="preset-count">包含 ${group.rules.length} 条规则 · 点击一键导入</div>
      </div>
    `
    ).join('');

    grid.querySelectorAll('.preset-card').forEach((card) => {
      card.addEventListener('click', () => {
        const group = RULE_PRESETS[Number(card.dataset.idx)];
        pushUndoSnapshot();
        let count = 0;
        group.rules.forEach((r) => {
          if (addRuleObj({ ...r, group: group.group }, { prepend: true, silent: true, recordUndo: false })) count++;
        });
        if (count === 0) state.undoStack.pop();
        renderAll();
        showToast(
          count > 0 ? `已从「${group.title}」导入 ${count} 条规则` : `「${group.title}」的规则已全部存在`,
          count > 0 ? 'success' : 'info'
        );
      });
    });
  }

  async function scanFlClashProfiles() {
    openModal('modalProfiles');
    const listEl = $('profilesList');
    listEl.innerHTML = '<div class="empty-state">正在检测本机 FL Clash 配置目录...</div>';
    try {
      const data = await api('/api/flclash-profiles');
      const profiles = data.profiles || [];
      if (!profiles.length) {
        listEl.innerHTML = '<div class="empty-state">未在默认目录检测到 .yaml 配置文件，请点击下方「手动浏览选择」。</div>';
        return;
      }
      listEl.innerHTML = profiles
        .map(
          (p, i) => `
          <div class="profile-item">
            <div class="proc-info">
              <div class="proc-name">${escapeHtml(p.name)}</div>
              <div class="proc-path">${escapeHtml(p.path)}</div>
            </div>
            <button class="btn btn-sm btn-primary btn-load-profile" data-idx="${i}">载入编辑</button>
          </div>
        `
        )
        .join('');

      listEl.querySelectorAll('.btn-load-profile').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const p = profiles[Number(btn.dataset.idx)];
          try {
            const loaded = await api('/api/load-yaml', {
              method: 'POST',
              body: JSON.stringify({ filePath: p.path }),
            });
            applyLoadedYaml(loaded);
            closeModal('modalProfiles');
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
      });
    } catch (err) {
      listEl.innerHTML = `<div class="empty-state">检测失败：${escapeHtml(err.message)}</div>`;
    }
  }

  // ---------------- Native Bridges (Feature 4: Drag-Drop & Clipboard Hotkey) ----------------
  window.__onNativeFileDrop = async (resolved) => {
    $('dropOverlay').classList.add('hidden');
    if (!resolved) return;
    const apps = resolved.apps || [];
    const yamls = resolved.yamls || [];

    if (apps.length) {
      pushUndoSnapshot();
      let added = 0;
      apps.forEach((app) => {
        const ok = addRuleObj(
          {
            type: 'PROCESS-NAME',
            value: app.name,
            policy: 'DIRECT',
            group: '拖入程序',
            note: app.displayName || app.path || '',
          },
          { prepend: true, silent: true, recordUndo: false }
        );
        if (ok) added++;
      });
      if (added === 0) state.undoStack.pop();
      renderAll();
      showToast(
        added > 0 ? `已从拖入图标添加 ${added} 个直连排除程序！` : '拖入的程序已在规则列表中',
        added > 0 ? 'success' : 'info'
      );
    }

    if (yamls.length) {
      try {
        const loaded = await api('/api/load-yaml', {
          method: 'POST',
          body: JSON.stringify({ filePath: yamls[0] }),
        });
        applyLoadedYaml(loaded);
      } catch (err) {
        showToast(`载入拖入的 YAML 失败：${err.message}`, 'error');
      }
    }
  };

  window.__onQuickClipboardCapture = (text) => {
    const clean = (text || '').trim().split(/\r?\n/)[0].trim();
    if (!clean) {
      showToast('剪贴板为空，请先复制网址或程序名', 'info');
      return;
    }
    $('inputValue').value = clean;
    $('inputValue').dispatchEvent(new Event('input'));
    $('inputValue').focus();
    $('inputValue').select();
    showToast(`已捕获剪贴板内容，按回车即可快速添加`, 'success');
  };

  function updateNoResolveVisibility() {
    const t = $('selectType').value;
    const relevant = t === 'IP-CIDR' || t === 'IP-CIDR6' || t === 'GEOIP';
    $('noResolveWrap').style.opacity = relevant ? '1' : '0.45';
  }

  // ---------------- Event Bindings ----------------
  function bindEvents() {
    // Visual Drag Overlay for external files (avoid triggering on internal rule drag)
    let dragCounter = 0;
    document.addEventListener('dragenter', (e) => {
      if (state.dragSrcId) return;
      if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) {
        dragCounter++;
        $('dropOverlay').classList.remove('hidden');
      }
    });
    document.addEventListener('dragleave', () => {
      if (state.dragSrcId) return;
      dragCounter = Math.max(0, dragCounter - 1);
      if (dragCounter === 0) $('dropOverlay').classList.add('hidden');
    });
    document.addEventListener('drop', () => {
      dragCounter = 0;
      $('dropOverlay').classList.add('hidden');
    });

    // Global keyboard shortcuts inside window (Undo / Redo / ESC)
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        document.querySelectorAll('.modal:not(.hidden)').forEach((m) => closeModal(m.id));
        return;
      }
      const tag = (document.activeElement?.tagName || '').toLowerCase();
      const inInput = tag === 'input' || tag === 'textarea';
      if (!inInput && e.ctrlKey && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        doUndo();
      } else if (!inInput && e.ctrlKey && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) {
        e.preventDefault();
        doRedo();
      }
    });

    // Theme
    $('btnTheme').addEventListener('click', () => {
      const html = document.documentElement;
      const next = html.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      html.setAttribute('data-theme', next);
      localStorage.setItem('flclash-editor-theme', next);
    });

    // Profile switcher & manager
    $('profileSelect').addEventListener('change', () => {
      state.activeProfileId = $('profileSelect').value;
      state.undoStack = [];
      state.redoStack = [];
      persistStore();
      renderAll();
      showToast(`已切换到方案：${getActiveProfile().name}`, 'info');
    });
    $('btnManageWorkspaces').addEventListener('click', () => {
      renderWorkspacesModal();
      openModal('modalWorkspaces');
    });
    $('btnCreateWorkspace').addEventListener('click', () => {
      const name = $('newWorkspaceName').value.trim();
      if (!name) return showToast('请输入方案名称', 'error');
      const p = createEmptyProfile(name);
      state.profiles.push(p);
      state.activeProfileId = p.id;
      $('newWorkspaceName').value = '';
      persistStore();
      renderWorkspacesModal();
      renderAll();
      showToast(`已创建并切换到方案：${name}`, 'success');
    });

    // Live Connections modal
    $('btnConnections').addEventListener('click', () => {
      $('clashUrl').value = state.clashConfig.url || 'http://127.0.0.1:9090';
      $('clashSecret').value = state.clashConfig.secret || '';
      openModal('modalConnections');
      fetchClashConnections();
    });
    $('btnDetectClash').addEventListener('click', detectClashController);
    $('btnTestClash').addEventListener('click', testClashController);
    $('btnRefreshConns').addEventListener('click', fetchClashConnections);
    $('connSearch').addEventListener('input', renderConnectionsList);
    $('connFilterChain').addEventListener('change', renderConnectionsList);
    $('checkAutoRefreshConns').addEventListener('change', (e) => {
      if (e.target.checked) {
        fetchClashConnections();
        state.connTimer = setInterval(fetchClashConnections, 2000);
      } else {
        stopConnAutoRefresh();
      }
    });

    // Simulator modal
    $('btnSimulator').addEventListener('click', () => {
      openModal('modalSimulator');
      setTimeout(() => $('simHost').focus(), 40);
    });
    $('btnRunSim').addEventListener('click', runSimulation);
    ['simHost', 'simProcess', 'simIp', 'simPort'].forEach((id) => {
      $(id).addEventListener('keydown', (e) => {
        if (e.key === 'Enter') runSimulation();
      });
    });

    // Advanced Overrides modal
    $('btnOverrides').addEventListener('click', openOverridesModal);
    $('btnSaveOverrides').addEventListener('click', saveOverridesFromModal);
    $('btnPresetFakeIp').addEventListener('click', () => {
      const defaults = ['+.lan', '+.local', '+.msftconnecttest.com', '+.msftncsi.com', 'time.*.com', 'ntp.*.com', '+.stun.*.*', '+.qq.com', 'localhost.ptlogin2.qq.com'];
      const cur = new Set($('ovFakeIpList').value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean));
      defaults.forEach((d) => cur.add(d));
      $('ovFakeIpList').value = Array.from(cur).join('\n');
    });
    $('btnPresetTun').addEventListener('click', () => {
      const defaults = ['192.168.0.0/16', '10.0.0.0/8', '172.16.0.0/12', '127.0.0.0/8'];
      const cur = new Set($('ovTunList').value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean));
      defaults.forEach((d) => cur.add(d));
      $('ovTunList').value = Array.from(cur).join('\n');
    });
    $('btnPresetSniffer').addEventListener('click', () => {
      const defaults = ['Mijia Cloud', '+.push.apple.com', '+.wechat.com'];
      const cur = new Set($('ovSnifferList').value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean));
      defaults.forEach((d) => cur.add(d));
      $('ovSnifferList').value = Array.from(cur).join('\n');
    });

    // Rule Providers modal
    $('btnProviders').addEventListener('click', () => {
      renderProvidersModal();
      openModal('modalProviders');
    });
    $('btnAddCustomProvider').addEventListener('click', () => {
      const name = $('cpName').value.trim();
      const url = $('cpUrl').value.trim();
      const behavior = $('cpBehavior').value;
      const defaultPolicy = $('cpPolicy').value;
      if (!name || !url) return showToast('请填写规则集名称和 URL', 'error');
      const prof = getActiveProfile();
      if (prof.ruleProviders.some((p) => p.name === name)) return showToast('已存在同名规则集', 'error');
      prof.ruleProviders.push({ name, title: name, behavior, defaultPolicy, url, interval: 86400, enabled: true });
      addRuleObj({ type: 'RULE-SET', value: name, policy: defaultPolicy, group: '远程规则集', note: '自定义规则集' }, { prepend: false, silent: true });
      $('cpName').value = '';
      $('cpUrl').value = '';
      persistStore();
      renderProvidersModal();
      renderAll();
      showToast(`已添加自定义规则集 ${name}`, 'success');
    });

    // Smart input
    $('inputValue').addEventListener('input', () => {
      if (!$('checkAutoDetect').checked) return;
      const raw = $('inputValue').value.trim();
      const hint = $('smartHint');
      if (!raw) {
        hint.textContent = '粘贴网址/域名/IP/程序名，或直接将桌面图标 (.lnk/.exe) 拖进窗口';
        hint.classList.remove('detected');
        return;
      }
      const detected = detectRuleFromInput(raw);
      if (detected) {
        const prof = getActiveProfile();
        $('selectType').value = detected.type;
        if (detected.policy) {
          if (!prof.proxyPolicies.includes(detected.policy)) {
            prof.proxyPolicies.push(detected.policy);
            renderPolicyAndGroupOptions();
          }
          $('selectPolicy').value = detected.policy;
        }
        $('checkNoResolve').checked = Boolean(detected.noResolve);
        updateNoResolveVisibility();
        hint.textContent = `✨ ${detected.label}`;
        hint.classList.add('detected');
      }
    });
    $('inputValue').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') handleQuickAdd();
    });
    $('btnAddRule').addEventListener('click', handleQuickAdd);
    $('selectType').addEventListener('change', updateNoResolveVisibility);
    $('selectPolicy').addEventListener('change', () => {
      const isCustom = $('selectPolicy').value === '__CUSTOM__';
      $('inputCustomPolicy').classList.toggle('hidden', !isCustom);
      if (isCustom) $('inputCustomPolicy').focus();
    });

    // Clipboard quick capture button
    $('btnClipboardCapture').addEventListener('click', async () => {
      try {
        const res = await api('/api/clipboard');
        window.__onQuickClipboardCapture(res.text || '');
      } catch (_) {
        try {
          const text = await navigator.clipboard.readText();
          window.__onQuickClipboardCapture(text);
        } catch (err) {
          showToast('无法读取剪贴板', 'error');
        }
      }
    });

    // Undo / Redo / Conflict Filter / Group View
    $('btnUndo').addEventListener('click', doUndo);
    $('btnRedo').addEventListener('click', doRedo);
    $('conflictBadge').addEventListener('click', () => {
      state.onlyConflicts = !state.onlyConflicts;
      renderRulesList();
    });
    $('btnToggleGroupView').addEventListener('click', () => {
      state.groupView = !state.groupView;
      renderRulesList();
    });

    // Rules list click delegation
    const rulesList = $('rulesList');
    rulesList.addEventListener('click', (e) => {
      const grpToggle = e.target.closest('.btn-group-toggle');
      if (grpToggle) {
        e.stopPropagation();
        const gName = grpToggle.dataset.group;
        const prof = getActiveProfile();
        const members = prof.rules.filter((r) => (r.group || '默认分组') === gName);
        const allEnabled = members.every((r) => r.enabled !== false);
        pushUndoSnapshot();
        members.forEach((r) => (r.enabled = !allEnabled));
        persistStore();
        renderAll();
        return;
      }

      const grpHeader = e.target.closest('.group-header');
      if (grpHeader) {
        const gName = grpHeader.closest('.group-block').dataset.group;
        if (state.collapsedGroups.has(gName)) state.collapsedGroups.delete(gName);
        else state.collapsedGroups.add(gName);
        renderRulesList();
        return;
      }

      const item = e.target.closest('.rule-item');
      if (!item) return;
      const prof = getActiveProfile();
      const id = item.dataset.id;
      const idx = prof.rules.findIndex((r) => r.id === id);
      if (idx === -1) return;

      if (e.target.classList.contains('rule-toggle')) {
        pushUndoSnapshot();
        prof.rules[idx].enabled = e.target.checked;
        persistStore();
        renderAll();
        return;
      }

      if (e.target.classList.contains('rule-policy-btn')) {
        pushUndoSnapshot();
        const cycle = ['DIRECT', 'PROXY', 'REJECT'];
        const curIdx = cycle.indexOf(prof.rules[idx].policy);
        prof.rules[idx].policy = cycle[(curIdx + 1) % cycle.length];
        persistStore();
        renderAll();
        return;
      }

      if (e.target.classList.contains('btn-up') && idx > 0) {
        pushUndoSnapshot();
        const [moved] = prof.rules.splice(idx, 1);
        prof.rules.splice(idx - 1, 0, moved);
        persistStore();
        renderAll();
        return;
      }

      if (e.target.classList.contains('btn-down') && idx < prof.rules.length - 1) {
        pushUndoSnapshot();
        const [moved] = prof.rules.splice(idx, 1);
        prof.rules.splice(idx + 1, 0, moved);
        persistStore();
        renderAll();
        return;
      }

      if (e.target.classList.contains('btn-edit')) {
        const r = prof.rules[idx];
        state.editingRuleId = r.id;
        $('editType').value = r.type;
        $('editValue').value = r.value;
        $('editPolicy').value = r.policy;
        $('editGroup').value = r.group || '默认分组';
        $('editNote').value = r.note || '';
        $('editNoResolve').checked = Boolean(r.noResolve);
        openModal('modalEdit');
        return;
      }

      if (e.target.classList.contains('btn-del')) {
        pushUndoSnapshot();
        prof.rules.splice(idx, 1);
        persistStore();
        renderAll();
      }
    });

    // Drag & Drop Rule Reordering
    rulesList.addEventListener('dragstart', (e) => {
      const item = e.target.closest('.rule-item');
      if (!item) return;
      state.dragSrcId = item.dataset.id;
      item.classList.add('dragging');
    });
    rulesList.addEventListener('dragend', () => {
      rulesList.querySelectorAll('.rule-item').forEach((el) => el.classList.remove('dragging', 'drag-over'));
      state.dragSrcId = null;
    });
    rulesList.addEventListener('dragover', (e) => {
      if (!state.dragSrcId) return;
      e.preventDefault();
      const item = e.target.closest('.rule-item');
      rulesList.querySelectorAll('.drag-over').forEach((el) => el.classList.remove('drag-over'));
      if (item && item.dataset.id !== state.dragSrcId) item.classList.add('drag-over');
    });
    rulesList.addEventListener('drop', (e) => {
      if (!state.dragSrcId) return;
      e.preventDefault();
      const target = e.target.closest('.rule-item');
      if (!target || target.dataset.id === state.dragSrcId) return;
      const prof = getActiveProfile();
      const fromIdx = prof.rules.findIndex((r) => r.id === state.dragSrcId);
      const toIdx = prof.rules.findIndex((r) => r.id === target.dataset.id);
      if (fromIdx === -1 || toIdx === -1) return;
      pushUndoSnapshot();
      const [moved] = prof.rules.splice(fromIdx, 1);
      prof.rules.splice(toIdx, 0, moved);
      persistStore();
      renderAll();
    });

    // Filters
    ['searchRules', 'filterCategory', 'filterPolicy', 'filterGroup'].forEach((id) => {
      $(id).addEventListener('input', renderRulesList);
      $(id).addEventListener('change', renderRulesList);
    });

    // Bulk actions
    $('btnDedupe').addEventListener('click', () => {
      const prof = getActiveProfile();
      const seen = new Set();
      const before = prof.rules.length;
      const next = prof.rules.filter((r) => {
        const key = `${r.type}|${r.value.toLowerCase()}|${r.policy}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      const removed = before - next.length;
      if (removed > 0) {
        pushUndoSnapshot();
        prof.rules = next;
        persistStore();
        renderAll();
        showToast(`已移除 ${removed} 条重复规则`, 'success');
      } else {
        showToast('没有重复规则', 'info');
      }
    });

    $('btnEnableAll').addEventListener('click', () => {
      const prof = getActiveProfile();
      pushUndoSnapshot();
      prof.rules.forEach((r) => (r.enabled = true));
      persistStore();
      renderAll();
      showToast('已启用全部规则', 'success');
    });

    $('btnClearAll').addEventListener('click', () => {
      const prof = getActiveProfile();
      if (!prof.rules.length) return;
      if (!confirm('确定要清空当前方案的所有规则吗？（可用 Ctrl+Z 撤销）')) return;
      pushUndoSnapshot();
      prof.rules = [];
      persistStore();
      renderAll();
      showToast('已清空全部规则（可按 Ctrl+Z 撤销）', 'info');
    });

    // Preview tabs & JS mode
    document.querySelectorAll('.panel-right .tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.panel-right .tab').forEach((t) => t.classList.remove('active'));
        tab.classList.add('active');
        state.outputFormat = tab.dataset.format;
        renderPreviewAndBadges();
      });
    });

    document.querySelectorAll('input[name="jsMode"]').forEach((radio) => {
      radio.addEventListener('change', () => {
        getActiveProfile().scriptMode = radio.value;
        persistStore();
        renderPreviewAndBadges();
      });
    });

    $('btnCopyCode').addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(generateCode());
        showToast('已复制到剪贴板，可直接粘贴到 FL Clash！', 'success');
      } catch (_) {
        const ta = document.createElement('textarea');
        ta.value = generateCode();
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
        showToast('已复制到剪贴板！', 'success');
      }
    });

    $('btnDownloadCode').addEventListener('click', async () => {
      const code = generateCode();
      const filename =
        state.outputFormat === 'flclash-js'
          ? 'flclash-override-script.js'
          : state.outputFormat === 'yaml-full'
          ? 'flclash-full-override.yaml'
          : state.outputFormat === 'yaml-rules'
          ? 'flclash-rules.yaml'
          : 'flclash-rule-provider.yaml';
      try {
        const res = await api('/api/save-file', {
          method: 'POST',
          body: JSON.stringify({ filename, content: code }),
        });
        if (!res.cancelled) showToast(`已保存到：${res.path}`, 'success');
        return;
      } catch (_) {}
      const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    });

    // Programs modal (Running + Installed)
    $('btnScanProcs').addEventListener('click', () => {
      openModal('modalProcs');
      loadProgramsTab(false);
    });
    document.querySelectorAll('[data-proctab]').forEach((tab) => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('[data-proctab]').forEach((t) => t.classList.remove('active'));
        tab.classList.add('active');
        state.procTab = tab.dataset.proctab;
        loadProgramsTab(false);
      });
    });
    $('btnRefreshProcs').addEventListener('click', () => loadProgramsTab(true));
    $('procSearch').addEventListener('input', renderProgramList);

    $('btnPickExe').addEventListener('click', async () => {
      try {
        const res = await api('/api/pick-exe', { method: 'POST' });
        if (res.cancelled) return;
        const added = addRuleObj({
          type: 'PROCESS-NAME',
          value: res.name,
          policy: $('selectPolicy').value === '__CUSTOM__' ? 'DIRECT' : $('selectPolicy').value,
          group: '程序排除',
          note: res.displayName || res.path,
        });
        if (added) {
          renderAll();
          showToast(`已添加程序规则：${res.name}`, 'success');
        }
      } catch (err) {
        showToast(`选择程序失败：${err.message}`, 'error');
      }
    });

    // Batch import
    $('btnBatchModal').addEventListener('click', () => {
      $('batchTextarea').value = '';
      openModal('modalBatch');
      setTimeout(() => $('batchTextarea').focus(), 40);
    });
    $('btnConfirmBatch').addEventListener('click', () => {
      const lines = $('batchTextarea')
        .value.split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l && !l.startsWith('#') && !l.startsWith('//'));
      const defaultPolicy = $('batchPolicy').value || 'DIRECT';
      const group = $('batchGroup').value.trim() || '批量导入';
      const note = $('batchNote').value.trim();
      pushUndoSnapshot();
      let count = 0;
      lines.reverse().forEach((line) => {
        const d = detectRuleFromInput(line);
        if (!d) return;
        const ok = addRuleObj(
          { type: d.type, value: d.value, policy: d.policy || defaultPolicy, noResolve: Boolean(d.noResolve), group, note },
          { prepend: true, silent: true, recordUndo: false }
        );
        if (ok) count++;
      });
      if (count === 0) state.undoStack.pop();
      closeModal('modalBatch');
      renderAll();
      showToast(`批量导入完成，共新增 ${count} 条规则`, count > 0 ? 'success' : 'info');
    });

    // Presets
    $('btnPresets').addEventListener('click', () => {
      renderPresets();
      openModal('modalPresets');
    });

    // YAML open / detect / save / backups
    async function pickAndOpenYaml() {
      try {
        const res = await api('/api/pick-yaml', { method: 'POST' });
        if (res.cancelled) return;
        applyLoadedYaml(res);
        closeModal('modalProfiles');
      } catch (err) {
        showToast(`打开 YAML 失败：${err.message}`, 'error');
      }
    }
    $('btnOpenYaml').addEventListener('click', pickAndOpenYaml);
    $('btnBrowseYamlFromModal').addEventListener('click', pickAndOpenYaml);
    $('btnScanProfiles').addEventListener('click', scanFlClashProfiles);
    $('btnBackups').addEventListener('click', openBackupsModal);
    $('btnSaveYamlReplace').addEventListener('click', () => saveBackToYaml('replace', false));
    $('btnSaveYamlPrepend').addEventListener('click', () => saveBackToYaml('prepend', false));
    $('btnSaveAndReload').addEventListener('click', () => saveBackToYaml('replace', true));
    $('btnCloseYaml').addEventListener('click', () => {
      getActiveProfile().loadedFilePath = '';
      persistStore();
      renderYamlBanner();
      showToast('已断开 YAML 文件关联', 'info');
    });

    // Desktop settings modal
    $('btnSettings').addEventListener('click', () => {
      $('setMinimizeToTray').checked = state.settings.minimizeToTray !== false;
      $('setHotkeyEnabled').checked = state.settings.hotkeyEnabled !== false;
      openModal('modalSettings');
    });
    const syncSettings = () => {
      state.settings.minimizeToTray = $('setMinimizeToTray').checked;
      state.settings.hotkeyEnabled = $('setHotkeyEnabled').checked;
      api('/api/app/settings', { method: 'POST', body: JSON.stringify(state.settings) }).catch(() => {});
      persistStore();
    };
    $('setMinimizeToTray').addEventListener('change', syncSettings);
    $('setHotkeyEnabled').addEventListener('change', syncSettings);
    $('btnQuitApp').addEventListener('click', () => {
      api('/api/app/quit', { method: 'POST' }).catch(() => window.close());
    });

    // Edit rule confirm
    $('btnConfirmEdit').addEventListener('click', () => {
      const prof = getActiveProfile();
      const idx = prof.rules.findIndex((r) => r.id === state.editingRuleId);
      if (idx === -1) return;
      const type = $('editType').value;
      const value = $('editValue').value.trim();
      const policy = $('editPolicy').value.trim() || 'DIRECT';
      if (type !== 'MATCH' && !value) return showToast('匹配值不能为空', 'error');
      pushUndoSnapshot();
      prof.rules[idx] = {
        ...prof.rules[idx],
        type,
        value,
        policy,
        group: $('editGroup').value.trim() || '默认分组',
        note: $('editNote').value.trim(),
        noResolve: $('editNoResolve').checked,
      };
      if (!prof.proxyPolicies.includes(policy)) prof.proxyPolicies.push(policy);
      closeModal('modalEdit');
      persistStore();
      renderAll();
      showToast('规则已更新', 'success');
    });

    // Modal close buttons
    document.querySelectorAll('[data-close]').forEach((el) => {
      el.addEventListener('click', () => closeModal(el.dataset.close));
    });
  }

  async function init() {
    const savedTheme = localStorage.getItem('flclash-editor-theme');
    if (savedTheme === 'light' || savedTheme === 'dark') {
      document.documentElement.setAttribute('data-theme', savedTheme);
    }

    bindEvents();
    updateNoResolveVisibility();

    try {
      const res = await api('/api/store');
      const data = res.data || {};
      if (Array.isArray(data.profiles) && data.profiles.length) {
        state.profiles = data.profiles;
        state.activeProfileId = data.activeProfileId || data.profiles[0].id;
      } else {
        state.profiles = [createEmptyProfile('默认方案')];
        state.activeProfileId = state.profiles[0].id;
      }
      if (data.clashConfig) state.clashConfig = data.clashConfig;
      if (data.settings) state.settings = { ...state.settings, ...data.settings };
      const radio = document.querySelector(`input[name="jsMode"][value="${getActiveProfile().scriptMode || 'unshift'}"]`);
      if (radio) radio.checked = true;
    } catch (_) {
      state.profiles = [createEmptyProfile('默认方案')];
      state.activeProfileId = state.profiles[0].id;
    }

    renderAll();
  }

  init();
})();
