/* =============================================================
   GLOBAL AUTO MARKET BOARD — app (v2: + china brands + export intel)
   ============================================================= */
(function () {
  const D = window.__DATA__;

  const REGIONS = [
    { id: 'europe',  name: '欧洲',        color: '#7aa2f7' },
    { id: 'na',      name: '北美',        color: '#e9b44c' },
    { id: 'latam',   name: '拉丁美洲',    color: '#df6b73' },
    { id: 'mena',    name: '中东与非洲',  color: '#c07fd6' },
    { id: 'apac',    name: '亚太',        color: '#5bb8c4' },
    { id: 'oceania', name: '大洋洲',      color: '#8fa6c4' },
    { id: 'cis',     name: '独联体',      color: '#a3c46a' },
    { id: 'sasia',   name: '南亚与高加索', color: '#d99a62' }
  ];
  const R = Object.fromEntries(REGIONS.map(r => [r.id, r]));
  const SEG = [
    { id: 'car',    name: '轿车',   color: '#7aa2f7' },
    { id: 'suv',    name: 'SUV',    color: '#e9b44c' },
    { id: 'pickup', name: '皮卡',   color: '#a3c46a' },
    { id: 'mpv',    name: 'MPV/厢式', color: '#c07fd6' },
    { id: 'ev',     name: '纯电',   color: '#5bb8c4' }
  ];
  const TAGS = { '政策': 'policy', '新车': 'newcar', '市场': 'market', '产业': 'industry', '电动化': 'ev' };
  const FX_ANOMALY = ['IR', 'TM'];

  const state = {
    view: 'overview', region: 'all', q: '', country: null, sort: 'sales',
    nRegion: 'all', nTag: 'all', nQ: '',
    spreadMode: 'model', spreadSort: 'ratio',
    cnSort: 'share', intelRegion: 'all', intelQ: '',
    lkModel: undefined, lkYear: null, lkCountry: 'all', lkSort: 'price', lkQuery: ''
  };

  if (!D || !D.countries || !D.countries.length) {
    document.querySelector('main').innerHTML = '<div class="empty">数据未注入。</div>';
    return;
  }

  /* ---------------- helpers ---------------- */
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cty = code => code ? `<span class="cty">${esc(code.toUpperCase())}</span>` : '';

  function compact(n) {
    if (n == null || !isFinite(n)) return '—';
    const a = Math.abs(n);
    if (a >= 1e8) return (n / 1e8).toFixed(a >= 1e9 ? 1 : 2) + '亿';
    if (a >= 1e4) return (n / 1e4).toFixed(a >= 1e5 ? 1 : 2) + '万';
    return Math.round(n).toLocaleString('en-US');
  }
  function money(n) {
    if (n == null || !isFinite(n)) return '—';
    return '$' + Math.round(n).toLocaleString('en-US');
  }
  function local(n, cur) {
    if (n == null || !isFinite(n)) return '—';
    return (Math.abs(n) >= 1e7 ? compact(n) : Math.round(n).toLocaleString('en-US')) + ' ' + cur;
  }
  function pct(v) { return v == null || !isFinite(v) ? '—' : (v > 0 ? '+' : '') + Number(v).toFixed(1) + '%'; }
  function median(arr) {
    const a = arr.filter(v => v != null && isFinite(v)).sort((x, y) => x - y);
    if (!a.length) return null;
    const m = Math.floor(a.length / 2);
    return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
  }

  const countries = D.countries.map(c => {
    const fx = (D.meta.fx && D.meta.fx[c.currency]) || c.fx || 1;
    c.fx = fx;
    c.models = (c.models || []).filter(m => m && m.name);
    c.models.forEach(m => {
      m.usd = m.price_local != null ? m.price_local / fx : null;
      m.seg = normSeg(m.segment, m.name);
      m.brand = brandOf(m.name);
    });
    c.medUSD = median(c.models.map(m => m.usd));
    c.top = c.models.slice().sort((a, b) => (b.sales || 0) - (a.sales || 0))[0] || c.models[0];
    c.maxSales = Math.max(0, ...c.models.map(m => m.sales || 0));
    c.maxAtt = Math.max(0, ...c.models.map(m => m.attention || 0));
    c.usedShare = c.models.filter(m => m.price_basis === 'used').length / (c.models.length || 1);
    if (c.cn && c.cn.models) c.cn.models.forEach(m => { m.usd = m.price_local != null ? m.price_local / fx : null; });
    return c;
  });

  function brandOf(name) {
    const n = String(name || '').trim();
    const two = ['Mercedes-Benz', 'Land Rover', 'Alfa Romeo', 'Range Rover', 'Aston Martin', 'Great Wall'];
    for (const t of two) if (n.toLowerCase().startsWith(t.toLowerCase())) return t;
    return n.split(/\s+/)[0] || '';
  }

  function normSeg(seg, name) {
    const k = ((seg || '') + ' ' + (name || '')).toLowerCase();
    if (/pick|hilux|ranger|f-150|f150|amarok|navara|triton|tacoma|d-max|dmax|colorado|tundra|strada|saveiro|torque|皮卡/.test(k)) return 'pickup';
    if (/mpv|van|minivan|alphard|odyssey|sienna|厢式|微型客车/.test(k)) return 'mpv';
    if (/\bev\b|electric|bev|纯电|电动|model y|model 3|ioniq|\bleaf\b|atto|byd|dolphin|seal|id\.?[34]|e-tron/.test(k)) return 'ev';
    if (/suv|crossover|跨界|qashqai|puma|rav4|cr-v|sportage|tucson|creta|pajero|patrol|land cruiser|jolion|tiggo|x5|q5|x-trail|hr-v|kicks|duster|captur|seltos|sonet|kuga|t-roc|tiguan|santa fe|sorento|highlander|prado|fortuner|everest|mu-x|territory|outlander|asx|vitara|jimny|wrangler|bronco|explorer|tahoe|suburban|escalade|defender|discovery|range rover|macan|cayenne|song plus|coolray|monjaro/.test(k)) return 'suv';
    return 'car';
  }

  const byRegion = rid => countries.filter(c => c.region === rid);
  const allModels = () => countries.flatMap(c => c.models.map(m => Object.assign({}, m, { _c: c })));
  const allNews = () => countries.flatMap(c => (c.news || []).map(n => Object.assign({}, n, { _c: c })));
  const cnCountries = () => countries.filter(c => c.cn && c.cn.share != null);
  const cnExport = () => cnCountries().filter(c => c.code !== 'CN');

  /* ---------------- tooltip ---------------- */
  const tip = $('#tip');
  function showTip(e, html) { tip.innerHTML = html; tip.classList.add('on'); moveTip(e); }
  function moveTip(e) {
    const pad = 14; let x = e.clientX + pad, y = e.clientY + pad;
    const r = tip.getBoundingClientRect();
    if (x + r.width > innerWidth - 8) x = e.clientX - r.width - pad;
    if (y + r.height > innerHeight - 8) y = e.clientY - r.height - pad;
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  }
  function hideTip() { tip.classList.remove('on'); }
  function bindTip(el, html) {
    el.addEventListener('mouseenter', e => showTip(e, html));
    el.addEventListener('mousemove', moveTip);
    el.addEventListener('mouseleave', hideTip);
  }

  /* ---------------- header ---------------- */
  $('#snapDate').textContent = D.meta.snapshot || '2026-12-03';
  const sn = $('#snapNote'); if (sn) sn.textContent = D.meta.snapshot || '—';
  $('#snapCount').textContent = countries.length;
  const totalModels = allModels().length;
  const totalNews = allNews().length;
  $('#tabC1').textContent = countries.length;
  $('#tabC2').textContent = totalModels;
  $('#tabC3').textContent = cnCountries().length;
  $('#tabC4').textContent = countries.filter(c => c.intel && c.intel.tariff).length;

  /* =========================================================
     OVERVIEW
     ========================================================= */
  function renderOverview() {
    const meds = countries.map(c => c.medUSD).filter(v => v != null);
    const sortedMed = countries.filter(c => c.medUSD != null).sort((a, b) => a.medUSD - b.medUSD);
    const lo = sortedMed[0], hi = sortedMed[sortedMed.length - 1];
    const gMed = median(meds);
    const cnMk = cnExport();

    $('#lede').innerHTML =
      `覆盖 <b>${countries.length}</b> 个市场、<b>${allModels().length}</b> 款主流车型，其中 <b>${cnMk.length}</b> 个市场有中国品牌份额口径。` +
      `最便宜的主流车市场是 <b>${esc(lo.name_zh)}</b>（${lo.usedShare >= .6 ? '二手为主，' : ''}中位价 ${money(lo.medUSD)}），` +
      `最贵的是 <b>${esc(hi.name_zh)}</b>（${money(hi.medUSD)}），相差 <b>${(hi.medUSD / lo.medUSD).toFixed(1)}×</b>。` +
      `出口情报层收录 <b>${(D.meta.intel && D.meta.intel.factories ? D.meta.intel.factories.length : 0)}</b> 座海外工厂与 ${totalNews} 条本地资讯。`;

    $('#heroSide').innerHTML = [
      ['市场', countries.length],
      ['收录车型', totalModels],
      ['全球中位价', money(gMed)],
      ['价格区间', money(lo.medUSD) + ' – ' + money(hi.medUSD)],
      ['中国品牌样本', cnMk.length + ' 市场'],
      ['汇率基准', D.meta.fxDate || '2026-12-03']
    ].map(([k, v]) => `<div class="row"><span>${k}</span><b>${v}</b></div>`).join('');

    const withSales = allModels().filter(m => m.sales);
    const sumSales = withSales.reduce((s, m) => s + m.sales, 0);
    const cnSales = cnMk.reduce((s, c) => s + (c.cn.sales || 0), 0);
    $('#kpis').innerHTML = [
      ['市场覆盖', countries.length, '8 大区域', `${byRegion('europe').length} 欧洲 · ${byRegion('mena').length} 中东非`],
      ['收录车型', totalModels, '主流在售', `${withSales.length} 款有销量口径`],
      ['价格中位数', money(gMed), 'USD', `区间 ${money(lo.medUSD)}–${money(hi.medUSD)}`],
      ['中国品牌样本销量', compact(cnSales), '台', `${cnMk.length} 个市场合计`],
      ['资讯条目', totalNews, '条', '近 3–6 个月本地媒体']
    ].map(([l, v, u, m]) => `<div class="kpi"><div class="lbl">${l}</div><div class="val">${v}<small>${u}</small></div><div class="meta">${m}</div></div>`).join('');

    renderLadder(sortedMed);
    renderDonut();
    renderInsights(lo, hi, gMed);
    renderCnMini();
    renderSpread();
    renderRegionBand();
    renderOvFilters();
    renderCountryGrid();
    renderFx();
  }

  function renderLadder(list) {
    const vals = list.map(c => c.medUSD);
    const min = Math.min(...vals) * 0.92, max = Math.max(...vals) * 1.06;
    const lmin = Math.log(min), lmax = Math.log(max);
    const pos = v => ((Math.log(v) - lmin) / (lmax - lmin)) * 100;
    const ticks = [];
    for (let e = 2; e <= 5; e++) [1, 2, 3, 5, 7].forEach(k => { const v = k * Math.pow(10, e); if (v >= min && v <= max) ticks.push(v); });

    const row = (c, i) => {
      const p = pos(c.medUSD);
      const cls = i === 0 ? 'lo' : (i === list.length - 1 ? 'hi' : '');
      return `<div class="lrow">
        <div class="c" data-c="${c.code}" role="button" tabindex="0" aria-label="${esc(c.name_zh)} 车型明细">
          <span class="fl">${cty(c.code)}</span><span class="nm">${esc(c.name_zh)}</span>${c.usedShare >= .6 ? '<span class="ub">二手</span>' : ''}
        </div>
        <div class="track"><span class="bar" style="left:0;width:${p}%"></span><span class="dot ${cls}" style="left:${p}%" data-c="${c.code}"></span></div>
        <div class="p">${money(c.medUSD)}</div>
      </div>`;
    };
    const axis = `<div class="axis"><span>国家 / 市场</span><span style="position:relative;height:12px">${ticks.map(t =>
      `<span style="position:absolute;left:${pos(t)}%;transform:translateX(-50%)">${t >= 1000 ? (t / 1000) + 'k' : t}</span>`).join('')}</span><span style="text-align:right">中位价</span></div>`;

    const half = Math.ceil(list.length / 2);
    const cols = [list.slice(0, half), list.slice(half)];
    $('#ladder').innerHTML = cols.map((col, ci) =>
      `<div class="lcol">${col.map((c, i) => row(c, ci === 0 ? i : half + i)).join('')}${axis}</div>`).join('');
    $('#ladderScale').textContent = money(min) + ' → ' + money(max);

    $$('#ladder .dot').forEach(d => {
      const c = countries.find(x => x.code === d.dataset.c);
      bindTip(d, `<div class="t">${c.code} ${esc(c.name_zh)} · ${esc(c.name_en)}</div>
        <div>中位价 <b>${money(c.medUSD)}</b></div>
        <div class="m">${c.models.length} 款样本 · 货币 ${c.currency}${c.usedShare >= .6 ? ' · 二手车挂价为主' : ''}</div>`);
      d.addEventListener('click', () => go('models', c.code));
    });
    $$('#ladder .c').forEach(el => {
      el.addEventListener('click', () => go('models', el.dataset.c));
      el.addEventListener('keydown', e => { if (e.key === 'Enter') go('models', el.dataset.c); });
    });
  }

  function renderDonut() {
    const counts = {}; SEG.forEach(s => counts[s.id] = 0);
    allModels().forEach(m => counts[m.seg] = (counts[m.seg] || 0) + 1);
    const total = allModels().length;
    const C = 2 * Math.PI * 52;
    let off = 0;
    const arcs = SEG.map(s => {
      const v = counts[s.id]; if (!v) return '';
      const len = (v / total) * C;
      const el = `<circle r="52" cx="66" cy="66" fill="none" stroke="${s.color}" stroke-width="13"
        stroke-dasharray="${Math.max(len - 2.5, 0)} ${C - Math.max(len - 2.5, 0)}"
        stroke-dashoffset="${-off}" transform="rotate(-90 66 66)" opacity=".9"></circle>`;
      off += len; return el;
    }).join('');
    $('#donut').innerHTML = `<svg width="132" height="132" viewBox="0 0 132 132" role="img" aria-label="车型细分结构">
      <circle r="52" cx="66" cy="66" fill="none" stroke="#222a31" stroke-width="13"></circle>${arcs}
      <text x="66" y="62" text-anchor="middle" fill="#eceae3" font-family="var(--mono)" font-size="21">${total}</text>
      <text x="66" y="78" text-anchor="middle" fill="#6d7883" font-family="var(--mono)" font-size="8" letter-spacing="1.6">MODELS</text>
    </svg>`;
    $('#donutLegend').innerHTML = SEG.map(s =>
      `<div class="li"><span class="sw" style="background:${s.color}"></span>${s.name}<span class="pc">${counts[s.id] || 0} · ${Math.round((counts[s.id] || 0) / total * 100)}%</span></div>`).join('');
  }

  function renderInsights(lo, hi, gMed) {
    const items = [];
    items.push(`<div class="it"><span class="ic">01</span><div><span class="tg">价格断层</span><p><b>${esc(hi.name_zh)}</b> 的主流车中位价是 <b>${esc(lo.name_zh)}</b> 的 ${(hi.medUSD / lo.medUSD).toFixed(1)} 倍，关税、税费与人均收入共同决定终端价，而非厂商定价。</p></div></div>`);

    const fams = modelSpread();
    if (fams.length) {
      const best = fams[0];
      items.push(`<div class="it"><span class="ic">02</span><div><span class="tg">同款价差</span><p><b>${esc(best.label)}</b> 在 ${best.n} 个市场出现：<b>${esc(best.mn.c.name_zh)}</b> ${money(best.mn.usd)} vs <b>${esc(best.mx.c.name_zh)}</b> ${money(best.mx.usd)}，价差 <b>${best.ratio.toFixed(1)}×</b>。</p></div></div>`);
    }

    const cn = cnExport().slice().sort((a, b) => b.cn.share - a.cn.share);
    if (cn.length) {
      items.push(`<div class="it"><span class="ic">03</span><div><span class="tg">中国品牌</span><p>份额最高的是 <b>${esc(cn[0].name_zh)}</b>（${cn[0].cn.share.toFixed(1)}%），${cn[1] ? `<b>${esc(cn[1].name_zh)}</b> ${cn[1].cn.share.toFixed(1)}%、` : ''}中位市场约 <b>${median(cn.map(c => c.cn.share)).toFixed(1)}%</b>。</p></div></div>`);
    }

    const regMeds = REGIONS.map(r => ({ r, v: median(byRegion(r.id).map(c => c.medUSD)) })).filter(x => x.v).sort((a, b) => b.v - a.v);
    if (regMeds.length) {
      items.push(`<div class="it"><span class="ic">04</span><div><span class="tg">区域</span><p><b>${regMeds[0].r.name}</b> 中位价最高（${money(regMeds[0].v)}），<b>${regMeds[regMeds.length - 1].r.name}</b> 最低（${money(regMeds[regMeds.length - 1].v)}）。</p></div></div>`);
    }
    $('#insights').innerHTML = items.join('');
  }

  function renderCnMini() {
    const brands = cnBrandRank().slice(0, 5);
    const el = $('#cnMini');
    if (!brands.length) {
      el.innerHTML = `<div class="panel-head"><h2>中国品牌</h2></div><div class="cnmini"><p style="font-size:11.5px;color:var(--ink-3);margin:0">暂无中国品牌份额数据。</p></div>`;
      return;
    }
    el.innerHTML = `<div class="panel-head"><h2>中国品牌</h2><span class="hint">覆盖市场数</span></div>
      <div class="cnmini">${brands.map((b, i) => `<div class="row">
        <span class="rk">0${i + 1}</span><span class="nm">${esc(b.name)}</span><span class="sh">${b.n} 市场</span>
      </div>`).join('')}
      <div class="more" id="cnMiniMore"><span>${cnExport().length} 个市场 · 合计 ${compact(cnExport().reduce((s, c) => s + (c.cn.sales || 0), 0))} 台</span><span>查看全部 →</span></div></div>`;
    $('#cnMiniMore').addEventListener('click', () => go('cn'));
  }

  /* ---------------- spread: model & brand×segment ---------------- */
  function modelSpread() {
    const map = new Map();
    countries.forEach(c => {
      if (FX_ANOMALY.includes(c.code)) return;
      c.models.forEach(m => {
        if (!m.usd || m.price_basis !== 'new') return;
        const k = m.name.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
        if (!k) return;
        if (!map.has(k)) map.set(k, { label: m.name, zh: m.name_zh, entries: [] });
        map.get(k).entries.push({ c, m, usd: m.usd });
      });
    });
    const out = [];
    map.forEach(v => {
      const e = v.entries;
      if (e.length < 3) return;
      const sorted = e.slice().sort((a, b) => a.usd - b.usd);
      const mn = sorted[0], mx = sorted[sorted.length - 1], mid = sorted[Math.floor(sorted.length / 2)];
      if (mx.usd / mn.usd < 1.15) return;
      out.push({ label: v.label, zh: v.zh, n: e.length, mn, mx, mid, ratio: mx.usd / mn.usd });
    });
    return out.sort((a, b) => b.ratio - a.ratio);
  }

  function brandSpread() {
    const map = new Map();
    countries.forEach(c => {
      if (FX_ANOMALY.includes(c.code)) return;
      const groups = new Map();
      c.models.forEach(m => {
        if (!m.usd || m.price_basis !== 'new' || !m.brand) return;
        const key = m.brand + '|' + m.seg;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(m.usd);
      });
      groups.forEach((arr, key) => {
        if (!map.has(key)) map.set(key, []);
        map.get(key).push({ c, usd: median(arr), cnt: arr.length });
      });
    });
    const out = [];
    map.forEach((arr, key) => {
      if (arr.length < 3) return;
      const [brand, seg] = key.split('|');
      const sorted = arr.slice().sort((a, b) => a.usd - b.usd);
      const mn = sorted[0], mx = sorted[sorted.length - 1], mid = sorted[Math.floor(sorted.length / 2)];
      if (mx.usd / mn.usd < 1.15) return;
      out.push({ label: `${brand} · ${segLabel(seg)}`, zh: '', n: arr.length, mn, mx, mid, ratio: mx.usd / mn.usd, brand, seg });
    });
    return out.sort((a, b) => b.ratio - a.ratio);
  }

  function renderSpread() {
    const el = $('#spreadPanel');
    if (!el) return;
    const model = state.spreadMode === 'model';
    let rows = model ? modelSpread() : brandSpread();
    if (state.spreadSort === 'n') rows = rows.slice().sort((a, b) => b.n - a.n || b.ratio - a.ratio);
    rows = rows.slice(0, 12);
    if (!rows.length) { el.style.display = 'none'; return; }

    const vals = rows.flatMap(f => [f.mn.usd, f.mx.usd]);
    const lo = Math.min(...vals) * 0.85, hi = Math.max(...vals) * 1.08;
    const pos = v => ((Math.log(v) - Math.log(lo)) / (Math.log(hi) - Math.log(lo))) * 100;

    const rowHtml = f => `<div class="srow">
      <div class="sl"><b>${esc(f.label)}</b><span>${f.n} 市场</span></div>
      <div class="st">
        <span class="sline" style="left:${pos(f.mn.usd)}%;width:${Math.max(pos(f.mx.usd) - pos(f.mn.usd), 1)}%"></span>
        <span class="mid" style="left:${pos(f.mid.usd)}%"></span>
        <span class="sdot" style="left:${pos(f.mn.usd)}%"></span>
        <span class="sdot hi" style="left:${pos(f.mx.usd)}%"></span>
      </div>
      <div class="sr">×${f.ratio.toFixed(2)}<span>${money(f.mn.usd)} – ${money(f.mx.usd)}</span></div>
    </div>`;

    el.innerHTML = `<div class="panel-head">
        <h2>跨国价差 TOP 12</h2>
        <span class="hint">新车口径 · 剔除汇率双轨市场</span>
        <div class="spread-head-tools">
          <button class="chip" data-mode="model" aria-pressed="${model}">车型级</button>
          <button class="chip" data-mode="brand" aria-pressed="${!model}">品牌×级别</button>
          <button class="chip" data-sort="ratio" aria-pressed="${state.spreadSort === 'ratio'}">按倍数</button>
          <button class="chip" data-sort="n" aria-pressed="${state.spreadSort === 'n'}">按覆盖</button>
        </div>
      </div>
      <div class="spread2">${rows.map(rowHtml).join('')}</div>`;

    $$('#spreadPanel .chip').forEach(b => b.addEventListener('click', () => {
      if (b.dataset.mode) state.spreadMode = b.dataset.mode;
      if (b.dataset.sort) state.spreadSort = b.dataset.sort;
      renderSpread();
    }));
    $$('#spreadPanel .srow').forEach((r, i) => {
      const f = rows[i];
      bindTip(r.querySelector('.st'), `<div class="t">${esc(f.label)}</div>
        <div class="m">${esc(f.mn.c.name_zh)} ${money(f.mn.usd)} · 中位 ${money(f.mid.usd)} · ${esc(f.mx.c.name_zh)} ${money(f.mx.usd)}</div>
        <div class="m">${f.n} 个市场 · 倍数 ×${f.ratio.toFixed(2)}</div>`);
    });
  }

  function renderRegionBand() {
    $('#regionBand').innerHTML = REGIONS.map(r => {
      const cs = byRegion(r.id);
      if (!cs.length) return '';
      const med = median(cs.map(c => c.medUSD));
      return `<div class="rcard" data-r="${r.id}" role="button" tabindex="0">
        <div class="rn"><span class="sw" style="background:${r.color}"></span>${r.name}</div>
        <div class="rv">${med ? money(med) : '—'}<small>中位</small></div>
        <div class="rm">${cs.length} 市场 · ${cs.reduce((s, c) => s + c.models.length, 0)} 车型</div>
      </div>`;
    }).join('');
    $$('#regionBand .rcard').forEach(el => el.addEventListener('click', () => {
      state.region = state.region === el.dataset.r ? 'all' : el.dataset.r;
      renderOvFilters(); renderCountryGrid();
    }));
  }

  function renderOvFilters() {
    const counts = {}; REGIONS.forEach(r => counts[r.id] = byRegion(r.id).length);
    $('#ovFilters').innerHTML =
      `<button class="chip" data-r="all" aria-pressed="${state.region === 'all'}">全部 <span class="n">${countries.length}</span></button>` +
      REGIONS.filter(r => counts[r.id]).map(r => `<button class="chip" data-r="${r.id}" aria-pressed="${state.region === r.id}">${r.name} <span class="n">${counts[r.id]}</span></button>`).join('') +
      `<div class="search"><span class="ic">⌕</span><input id="ovSearch" placeholder="搜索市场 / 车型" value="${esc(state.q)}"></div>`;
    $$('#ovFilters .chip').forEach(b => b.addEventListener('click', () => {
      state.region = b.dataset.r; renderOvFilters(); renderCountryGrid();
    }));
    const os = $('#ovSearch');
    if (os) os.addEventListener('input', e => { state.q = e.target.value; renderCountryGrid(); });
  }

  function renderCountryGrid() {
    let list = countries.filter(c => state.region === 'all' || c.region === state.region);
    if (state.q) {
      const q = state.q.toLowerCase();
      list = list.filter(c => (c.name_zh + c.name_en + c.code).toLowerCase().includes(q) ||
        c.models.some(m => (m.name + m.name_zh).toLowerCase().includes(q)));
    }
    $('#ccCount').textContent = list.length + ' / ' + countries.length;
    if (!list.length) { $('#countryGrid').innerHTML = '<div class="empty">没有匹配的市场。</div>'; return; }
    $('#countryGrid').innerHTML = list.map(c => {
      const r = R[c.region] || { color: '#444' };
      const top = c.models.slice().sort((a, b) => (b.sales || 0) - (a.sales || 0)).slice(0, 3);
      return `<article class="ccard" data-c="${c.code}" style="--rc:${r.color}" role="button" tabindex="0">
        <div class="ch"><span class="fl">${cty(c.code)}</span><span class="cn">${esc(c.name_zh)}</span><span class="cc">${c.currency}</span></div>
        <div class="mn">${esc(c.market_note || '')}</div>
        <div class="top3">${top.map((m, i) => `<div class="tr">
          <span class="rk">0${i + 1}</span><span class="mm">${esc(m.name_zh || m.name)}</span><span class="pp">${m.usd ? money(m.usd) : '—'}</span>
        </div>`).join('')}</div>
        <div class="cf">${confDots(c.models)}${c.cn && c.cn.share != null ? `<span class="cnsh">中国 ${c.cn.share.toFixed(0)}%</span>` : ''}</div>
      </article>`;
    }).join('');
    $$('#countryGrid .ccard').forEach(el => {
      el.addEventListener('click', () => go('models', el.dataset.c));
      el.addEventListener('keydown', e => { if (e.key === 'Enter') go('models', el.dataset.c); });
    });
  }

  function confDots(models) {
    const cnt = { A: 0, B: 0, C: 0 };
    models.forEach(m => { const k = (m.conf || 'C').toUpperCase(); if (cnt[k] != null) cnt[k]++; });
    return `<span class="cf">${['A', 'B', 'C'].filter(k => cnt[k]).map(k =>
      `<i class="cdot on-${k.toLowerCase()}"></i><span class="lb">${k}${cnt[k]}</span>`).join('')}</span>`;
  }

  function renderFx() {
    const codes = [...new Set(countries.map(c => c.currency))];
    $('#fxList').innerHTML = codes.map(cur => {
      const rate = (D.meta.fx || {})[cur];
      return `<span>${cur} ${rate ? (rate >= 100 ? Math.round(rate).toLocaleString('en-US') : rate.toFixed(rate < 10 ? 3 : 2)) : '—'}</span>`;
    }).join('');
  }

  /* =========================================================
     MODELS
     ========================================================= */
  function renderModels() {
    if (!state.country) state.country = (countries.find(c => c.code === 'GB') || countries[0]).code;
    renderIndex();
    const c = countries.find(x => x.code === state.country) || countries[0];
    const r = R[c.region] || { name: '', color: '#888' };

    let models = c.models.slice();
    if (state.sort === 'sales') models.sort((a, b) => (b.sales || 0) - (a.sales || 0) || (a.usd || 0) - (b.usd || 0));
    if (state.sort === 'price_asc') models.sort((a, b) => (a.usd || 1e9) - (b.usd || 1e9));
    if (state.sort === 'price_desc') models.sort((a, b) => (b.usd || 0) - (a.usd || 0));
    if (state.sort === 'name') models.sort((a, b) => a.name.localeCompare(b.name));

    const med = median(models.map(m => m.usd));
    const withSales = models.filter(m => m.sales);
    const sumS = withSales.reduce((s, m) => s + m.sales, 0);
    $('#mCount').textContent = `${allModels().length} 款 · ${countries.length} 市场`;

    const sortBtns = [['sales', '按销量'], ['price_asc', '价格升序'], ['price_desc', '价格降序'], ['name', '按名称']]
      .map(([k, v]) => `<button class="chip" data-sort="${k}" aria-pressed="${state.sort === k}">${v}</button>`).join('');

    $('#mFilters').innerHTML = sortBtns +
      `<div class="search"><span class="ic">⌕</span><input id="mSearch" placeholder="搜索车型 / 市场" value="${esc(state.q)}"></div>`;

    const cnBlock = c.cn && c.cn.share != null ? `<div class="cnbox">
        <div class="cnb-h"><span class="eyebrow">中国品牌</span><b>${c.cn.share.toFixed(1)}%</b><span class="cnb-y">${pct(c.cn.yoy)}</span></div>
        <div class="cnb-b">${(c.cn.brands || []).slice(0, 5).map(b => `<span class="bc">${esc(b.name)}${b.share != null ? `<i>${b.share.toFixed(1)}%</i>` : ''}</span>`).join('')}</div>
        <div class="cnb-n">${esc(c.cn.note || '')}</div>
      </div>` : '';

    $('#modelDetail').innerHTML = `
      <div class="detail-head">
        <span class="fl">${cty(c.code)}</span>
        <div class="dh">
          <h3>${esc(c.name_zh)} <span style="font-family:var(--mono);font-size:12px;color:var(--ink-3);letter-spacing:.1em">${esc(c.name_en || '')}</span></h3>
          <div class="meta"><span>${r.name}</span><span>货币 <b>${c.currency}</b></span><span>1 USD = <b>${fmtRate(c.fx)}</b></span><span><b>${c.models.length}</b> 款样本</span>${sumS ? `<span>样本销量 <b>${compact(sumS)}</b></span>` : ''}${c.intel && c.intel.tariff ? `<span>关税 <b>${esc(c.intel.tariff)}</b></span>` : ''}</div>
          <p class="note">${esc(c.market_note || '')}</p>
        </div>
        <div class="right"><div class="big">${med ? money(med) : '—'}</div><div class="cap">中位价 USD</div></div>
      </div>
      ${cnBlock}
      <div class="thint">← 横向滑动查看完整表格 →</div>
      <div class="tscroll">
      <table class="mtable">
        <thead><tr>
          <th>#</th><th>车型</th><th>级别</th><th style="text-align:right">当地挂价</th><th style="text-align:right">折合美元</th>
          <th style="text-align:right">销量 / 关注</th><th>份额</th><th style="text-align:center">置信</th>
        </tr></thead>
        <tbody>${models.map((m, i) => {
          const share = m.sales && c.maxSales ? m.sales / c.maxSales : (m.attention && c.maxAtt ? m.attention / c.maxAtt : 0);
          const isAtt = !m.sales && m.attention;
          return `<tr>
            <td class="rk">${String(i + 1).padStart(2, '0')}</td>
            <td><span class="mn">${esc(m.name)}</span><span class="mz">${esc(m.name_zh || '')}${m.price_note ? ' · ' + esc(m.price_note) : ''}</span></td>
            <td><span class="seg">${segLabel(m.seg)}</span></td>
            <td class="pl" title="${esc(local(m.price_local, c.currency))}">${local(m.price_local, c.currency)}<span style="display:block;font-size:9px;color:var(--ink-3)">${m.price_basis === 'used' ? '二手挂价' : '新车起价'}</span></td>
            <td class="pu">${m.usd ? money(m.usd) : '—'}</td>
            <td class="sa">${m.sales ? compact(m.sales) + ' 台' : (m.attention ? '≈' + compact(m.attention) + ' 条' : '<span style="color:var(--ink-3)">未公开</span>')}
              <span style="display:block;font-size:9px;color:var(--ink-3)">${m.sales ? (m.sales_period || '') : (isAtt ? '在售车源' : '官方未披露')}</span></td>
            <td class="sbar"><div class="track2"><div class="fill" style="width:${(share * 100).toFixed(1)}%;${isAtt ? 'background:var(--amber)' : ''}"></div></div></td>
            <td style="text-align:center">${confBadge(m.conf)}</td>
          </tr>`;
        }).join('')}</tbody>
      </table>
      </div>
      <div class="srcbar"><span class="lb">信源</span>${(c.sources || []).map(s =>
        `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}<span class="ty">${esc(s.type || '')}</span></a>`).join('')}</div>
      ${c.news && c.news.length ? `<div class="sec-head" style="margin:24px 0 10px"><h3 style="font-size:16px">该国近期资讯</h3><span class="cnt">${c.news.length} 条</span></div>
      <div class="ngrid" style="margin-top:0">${c.news.map(n => newsCard(n, c)).join('')}</div>` : ''}`;

    $$('#mFilters .chip').forEach(b => b.addEventListener('click', () => { state.sort = b.dataset.sort; renderModels(); }));
    const ms = $('#mSearch');
    if (ms) ms.addEventListener('input', e => { state.q = e.target.value; renderIndex(); });
  }

  function filteredCountries() {
    if (!state.q) return countries;
    const q = state.q.toLowerCase();
    return countries.filter(c => (c.name_zh + c.name_en + c.code).toLowerCase().includes(q) ||
      c.models.some(m => (m.name + ' ' + (m.name_zh || '')).toLowerCase().includes(q)));
  }

  function renderIndex() {
    const list = filteredCountries();
    const groups = REGIONS.map(rr => ({ r: rr, cs: list.filter(c => c.region === rr.id) })).filter(g => g.cs.length);
    $('#countryIndex').innerHTML = `<div class="idx-head">市场索引 · ${list.length}</div>` + (groups.length ? groups.map(g =>
      `<div class="idx-reg" style="color:${g.r.color}">${g.r.name}</div>` +
      g.cs.map(c => `<button class="idx-item" data-c="${c.code}" aria-current="${state.country === c.code}">
        <span class="fl">${cty(c.code)}</span><span class="n">${esc(c.name_zh)}</span>
        <span class="v">${c.medUSD ? money(c.medUSD) : '—'}</span></button>`).join('')
    ).join('') : '<div style="padding:16px 12px;font-size:11.5px;color:var(--ink-3)">没有匹配的市场。</div>');
    $$('#countryIndex .idx-item').forEach(b => b.addEventListener('click', () => {
      state.country = b.dataset.c; renderModels(); window.scrollTo({ top: 0, behavior: 'smooth' });
    }));
  }

  function fmtRate(v) { return v >= 100 ? Math.round(v).toLocaleString('en-US') : v.toFixed(v < 10 ? 3 : 2); }
  function segLabel(id) { const s = SEG.find(x => x.id === id); return s ? s.name : '—'; }
  function confBadge(c) {
    const k = (c || 'C').toUpperCase();
    return `<span class="cf" title="置信度 ${k}"><span class="cdot on-${k.toLowerCase()}"></span><span class="lb">${k}</span></span>`;
  }

  /* =========================================================
     CHINA BRANDS
     ========================================================= */
  function cnBrandRank() {
    const m = new Map();
    cnExport().forEach(c => (c.cn.brands || []).forEach(b => {
      if (!b || !b.name) return;
      if (!m.has(b.name)) m.set(b.name, { name: b.name, n: 0, sales: 0, shares: [], yoy: [] });
      const o = m.get(b.name);
      o.n++; if (b.sales) o.sales += b.sales; if (b.share != null) o.shares.push(b.share); if (b.yoy != null) o.yoy.push(b.yoy);
    }));
    return [...m.values()].map(o => ({ ...o, medShare: median(o.shares), medYoy: median(o.yoy) }))
      .sort((a, b) => b.n - a.n || b.sales - a.sales);
  }

  function renderCn() {
    const list = cnCountries().slice();
    const exportList = cnExport();
    const byShare = exportList.slice().sort((a, b) => b.cn.share - a.cn.share);
    const totalSales = exportList.reduce((s, c) => s + (c.cn.sales || 0), 0);
    $('#cnCount').textContent = `${list.length} 市场 · ${totalSales ? compact(totalSales) + ' 台' : '份额口径'}`;

    const medShare = median(exportList.map(c => c.cn.share));
    const fast = exportList.filter(c => c.cn.yoy != null).sort((a, b) => b.cn.yoy - a.cn.yoy)[0];
    $('#cnKpis').innerHTML = [
      ['覆盖市场', exportList.length, '个', `${exportList.filter(c => c.cn.conf === 'A').length} 个为官方口径`],
      ['样本合计销量', compact(totalSales), '台', '混合年度/单月口径'],
      ['份额中位数', medShare == null ? '—' : medShare.toFixed(1) + '%', '', '各市场中位'],
      ['份额最高', byShare[0] ? esc(byShare[0].name_zh) : '—', '', byShare[0] ? byShare[0].cn.share.toFixed(1) + '%' : ''],
      ['增速最高', fast ? esc(fast.name_zh) : '—', '', fast ? pct(fast.cn.yoy) : '']
    ].map(([l, v, u, m]) => `<div class="kpi"><div class="lbl">${l}</div><div class="val">${v}<small>${u}</small></div><div class="meta">${m}</div></div>`).join('');

    let rows = list.slice().sort((a, b) => (a.code === 'CN' ? 1 : 0) - (b.code === 'CN' ? 1 : 0));
    if (state.cnSort === 'share') rows.sort((a, b) => b.cn.share - a.cn.share);
    if (state.cnSort === 'sales') rows.sort((a, b) => (b.cn.sales || 0) - (a.cn.sales || 0));
    if (state.cnSort === 'yoy') rows.sort((a, b) => (b.cn.yoy ?? -999) - (a.cn.yoy ?? -999));
    rows = rows.filter(r => r.code !== 'CN').concat(rows.filter(r => r.code === 'CN'));

    $('#cnTableHint').textContent = rows.length + ' 市场';
    $$('#view-cn .chip[data-cnsort]').forEach(b => b.setAttribute('aria-pressed', b.dataset.cnsort === state.cnSort));
    $('#cnTable tbody').innerHTML = rows.map(c => {
      const b = c.cn;
      const ycls = b.yoy == null ? '' : (b.yoy >= 0 ? 'up' : 'dn');
      const mdl = (b.models || [])[0];
      return `<tr>
        <td><span class="cty">${c.code}</span> <span style="margin-left:6px">${esc(c.name_zh)}</span>${c.code === 'CN' ? '<span class="bc" style="margin-left:6px">基准</span>' : ''}</td>
        <td class="cn-share">${b.share.toFixed(1)}%</td>
        <td class="cn-sales">${b.sales ? compact(b.sales) : '—'}<span style="display:block;font-size:8.5px;color:var(--ink-3)">${esc(b.period || '')}</span></td>
        <td class="cn-yoy ${ycls}">${pct(b.yoy)}</td>
        <td><div class="bchips">${(b.brands || []).slice(0, 4).map(x => `<span class="bc">${esc(x.name)}${x.share != null ? `<i>${x.share.toFixed(1)}</i>` : ''}</span>`).join('')}</div></td>
        <td>${mdl && mdl.price_local != null ? `<span class="mdl">${esc(mdl.brand)} ${esc(mdl.model)} · ${local(mdl.price_local, c.currency)}</span>` : `<span class="mdl">${esc(b.note || '')}</span>`}</td>
        <td style="text-align:center">${confBadge(b.conf)}</td>
      </tr>`;
    }).join('');

    const brands = cnBrandRank();
    const maxN = Math.max(...brands.map(b => b.n), 1);
    $('#cnBrands').innerHTML = `<div class="cnmini" style="gap:6px">${brands.slice(0, 12).map((b, i) => `
      <div class="row" style="grid-template-columns:16px minmax(0,1fr) 62px 44px">
        <span class="rk">${String(i + 1).padStart(2, '0')}</span>
        <span class="nm">${esc(b.name)}</span>
        <span class="sh" style="color:var(--ink-3);font-size:9.5px">${b.n} 市场</span>
        <span class="sh">${b.medShare != null ? b.medShare.toFixed(1) + '%' : '—'}</span>
      </div>`).join('')}
      <div class="more"><span>份额为该品牌在各市场中位</span><span>${brands.length} 个品牌</span></div></div>`;

    const bars = byShare.filter(c => c.cn.share > 0).slice(0, 24);
    const mx = Math.max(...bars.map(c => c.cn.share), 1);
    $('#cnBarHint').textContent = `TOP ${bars.length} · 上限 ${mx.toFixed(1)}%`;
    $('#cnBars').innerHTML = bars.map(c => {
      const rr = R[c.region] || { color: '#888' };
      return `<div class="cnbar">
        <span class="nm">${esc(c.name_zh)}</span>
        <span class="tr"><span class="fl" style="width:${c.cn.share / mx * 100}%;background:${rr.color}"></span></span>
        <span class="vl">${c.cn.share.toFixed(1)}%</span>
        <span class="rg">${rr.name.slice(0, 2)}</span>
      </div>`;
    }).join('');

    $$('#view-cn .chip[data-cnsort]').forEach(b => b.addEventListener('click', () => { state.cnSort = b.dataset.cnsort; renderCn(); }));
    renderCnScatter();
  }

  function renderCnScatter() {
    const pts = countries.filter(c => c.code !== 'CN' && c.cn && c.cn.share != null && c.intel && c.intel.tariff_pct != null && !FX_ANOMALY.includes(c.code));
    const box = $('#cnScatter');
    if (!pts.length) { box.innerHTML = '<div class="empty">暂无关税与份额同时可用的市场。</div>'; return; }
    const W = 960, H = 330, L = 46, R = 18, T = 14, B = 34;
    const xMax = Math.max(60, Math.ceil(Math.max(...pts.map(p => p.intel.tariff_pct)) / 20) * 20);
    const yMax = Math.max(20, Math.ceil(Math.max(...pts.map(p => p.cn.share)) / 10) * 10);
    const maxSales = Math.max(...pts.map(p => p.cn.sales || 0), 1);
    const X = v => L + (Math.min(v, xMax) / xMax) * (W - L - R);
    const Y = v => T + (1 - Math.min(v, yMax) / yMax) * (H - T - B);
    const r = s => 3.5 + Math.sqrt((s || 0) / maxSales) * 11;

    const xTicks = []; for (let v = 0; v <= xMax; v += xMax / 4) xTicks.push(v);
    const yTicks = []; for (let v = 0; v <= yMax; v += yMax / 4) yTicks.push(v);

    const grid = xTicks.map(v => `<line x1="${X(v)}" y1="${T}" x2="${X(v)}" y2="${H - B}" stroke="#222a31" stroke-width="1"/>`).join('') +
      yTicks.map(v => `<line x1="${L}" y1="${Y(v)}" x2="${W - R}" y2="${Y(v)}" stroke="#222a31" stroke-width="1"/>`).join('');
    const xLabels = xTicks.map(v => `<text x="${X(v)}" y="${H - B + 15}" fill="#6d7883" font-size="9" font-family="var(--mono)" text-anchor="middle">${Math.round(v)}%</text>`).join('');
    const yLabels = yTicks.map(v => `<text x="${L - 8}" y="${Y(v) + 3}" fill="#6d7883" font-size="9" font-family="var(--mono)" text-anchor="end">${Math.round(v)}%</text>`).join('');

    const dots = pts.map(p => {
      const rr = R[p.region] || { color: '#888' };
      return `<circle cx="${X(p.intel.tariff_pct)}" cy="${Y(p.cn.share)}" r="${r(p.cn.sales)}" fill="${rr.color}" opacity=".55" stroke="${rr.color}" stroke-width="1"></circle>`;
    }).join('');

    const hot = pts.slice().sort((a, b) => b.cn.share - a.cn.share).slice(0, 5);
    const labels = hot.map(p => `<text x="${X(p.intel.tariff_pct) + 6}" y="${Y(p.cn.share) - 5}" fill="#a3acb4" font-size="9" font-family="var(--mono)">${esc(p.name_zh)} ${p.cn.share.toFixed(0)}%</text>`).join('');

    box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto" role="img" aria-label="关税与份额散点图">
      ${grid}
      <line x1="${L}" y1="${H - B}" x2="${W - R}" y2="${H - B}" stroke="#2e3942"/>
      <line x1="${L}" y1="${T}" x2="${L}" y2="${H - B}" stroke="#2e3942"/>
      ${xLabels}${yLabels}
      <text x="${W - R}" y="${H - 6}" fill="#6d7883" font-size="8.5" font-family="var(--mono)" text-anchor="end">关税 →</text>
      <text x="${L}" y="${T - 2}" fill="#6d7883" font-size="8.5" font-family="var(--mono)">↑ 份额</text>
      ${dots}${labels}
    </svg>`;
    $$('#cnScatter circle').forEach((el, i) => {
      const p = pts[i];
      bindTip(el, `<div class="t">${esc(p.name_zh)} · ${p.code}</div>
        <div>中国品牌份额 <b>${p.cn.share.toFixed(1)}%</b> · 关税 ${p.intel.tariff_pct}%</div>
        <div class="m">${p.cn.sales ? '销量 ' + compact(p.cn.sales) + ' 台' : '销量未公开'} · ${p.cn.period || ''}</div>`);
    });
  }

  /* =========================================================
     EXPORT INTEL
     ========================================================= */
  const CN_OEMS = ['比亚迪', '奇瑞', '上汽', '吉利', '长城', '长安', '零跑', '小鹏', '广汽', '江淮', '哪吒', '东风', '一汽', '北汽', 'Belgee', 'Proton', 'MG'];
  function isCnFactory(f) {
    if (f.group) return f.group === 'china';
    const b = String(f.brand || f.oem || '');
    return CN_OEMS.some(x => b.includes(x));
  }

  function renderIntel() {
    const withIntel = countries.filter(c => c.intel && c.intel.tariff);
    const facs = ((D.meta.intel && D.meta.intel.factories) || []).filter(isCnFactory);
    const tariffs = withIntel.map(c => c.intel.tariff_pct).filter(v => v != null);
    const maxT = withIntel.slice().sort((a, b) => (b.intel.tariff_pct ?? -1) - (a.intel.tariff_pct ?? -1))[0];
    $('#intelCount').textContent = `${withIntel.length} 市场 · ${facs.length} 工厂`;

    $('#intelKpis').innerHTML = [
      ['关税口径市场', withIntel.length, '个', '中国产乘用车整车'],
      ['样本平均关税', tariffs.length ? (tariffs.reduce((a, b) => a + b, 0) / tariffs.length).toFixed(1) + '%' : '—', '', '仅统计有数值市场'],
      ['最高关税', maxT ? esc(maxT.name_zh) : '—', '', maxT && maxT.intel.tariff_pct != null ? maxT.intel.tariff_pct + '%' : ''],
      ['海外工厂', facs.length, '座', '整车 / KD'],
      ['政策预警', ((D.meta.intel && D.meta.intel.alerts) || []).length, '条', '情报台快照']
    ].map(([l, v, u, m]) => `<div class="kpi"><div class="lbl">${l}</div><div class="val">${v}<small>${u}</small></div><div class="meta">${m}</div></div>`).join('');

    renderIntelFilters();

    let list = withIntel.filter(c => state.intelRegion === 'all' || c.region === state.intelRegion);
    if (state.intelQ) {
      const q = state.intelQ.toLowerCase();
      list = list.filter(c => (c.name_zh + c.code).toLowerCase().includes(q));
    }
    list = list.slice().sort((a, b) => (b.intel.tariff_pct ?? -1) - (a.intel.tariff_pct ?? -1));

    $('#tariffHint').textContent = `${list.length} 市场 · 按关税降序`;
    $('#tariffTable tbody').innerHTML = list.map(c => {
      const it = c.intel;
      const fac = facs.filter(f => f.country === c.name_zh || (f.country && c.name_zh.includes(f.country)));
      return `<tr>
        <td><span class="cty">${c.code}</span> <span style="margin-left:6px">${esc(c.name_zh)}</span></td>
        <td><span class="tar">${esc(it.tariff || '—')}</span></td>
        <td><span class="tar ev">${esc(it.ev_tariff || '同燃油')}</span></td>
        <td><span class="nt">${esc(it.non_tariff || '—')}</span></td>
        <td class="imp">${it.import_new ? compact(it.import_new) : '—'}</td>
        <td class="imp">${it.import_used ? compact(it.import_used) : '—'}</td>
        <td class="imp">${c.cn && c.cn.share != null ? c.cn.share.toFixed(1) + '%' : '—'}</td>
        <td>${fac.length ? `<span class="fab">${esc(fac[0].brand || fac[0].oem)} · ${esc(fac[0].city || fac[0].country)}</span>` : '<span class="fab none">—</span>'}</td>
      </tr>`;
    }).join('');

    const order = { production: 0, expansion: 1, trial: 2, construction: 3, planned: 4, paused: 5 };
    const fs = facs.slice().sort((a, b) => (order[a.status] ?? 9) - (order[b.status] ?? 9) || (b.capacity || 0) - (a.capacity || 0));
    $('#factoryHint').textContent = `${fs.length} 座 · ${fs.filter(f => f.status === 'production').length} 座已投产`;
    $('#factoryTable tbody').innerHTML = fs.map(f => `<tr>
      <td><span class="oem">${esc(f.oem || f.brand)}</span>${f.brand && f.brand !== f.oem ? `<span class="loc">${esc(f.brand)}</span>` : ''}</td>
      <td>${esc(f.country)}${f.city && f.city !== '未定' ? `<span class="loc">${esc(f.city)}</span>` : ''}</td>
      <td><span class="seg">${esc(f.type || '整车')}</span></td>
      <td><span class="badge ${esc(f.status || 'planned')}">${statusLabel(f.status)}</span></td>
      <td class="cap">${f.capacity ? compact(f.capacity) : '—'}</td>
      <td style="font-family:var(--mono);font-size:10.5px;color:var(--ink-3)">${esc(f.sop || '—')}</td>
      <td><span class="nt">${esc(f.products || '')}</span></td>
    </tr>`).join('');

    const alerts = ((D.meta.intel && D.meta.intel.alerts) || []).slice(0, 6);
    const policyNews = allNews().filter(n => n.tag === '政策').sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 4);
    $('#intelAlerts').innerHTML = alerts.map((a, i) => `<div class="it">
      <span class="ic" style="color:${a.level === 'high' ? 'var(--red)' : 'var(--amber)'}">${a.level === 'high' ? '●' : '○'}</span>
      <div><span class="tg">${esc(a.topic || '')} · ${esc(a.country || '')}</span><p>${esc(a.title)}</p></div>
    </div>`).join('') + policyNews.map(n => `<div class="it">
      <span class="ic" style="color:var(--blue)">○</span>
      <div><span class="tg">${esc(n._c.name_zh)} · ${esc(n.date || '')}</span><p>${esc(n.title)}</p></div>
    </div>`).join('');

    $('#intelNote').innerHTML = `关税为最惠国/协定税率，不含增值税、消费税与本地认证成本；进口量为最近完整年度海关口径，二手含平行进口。<b style="color:var(--ink-2)">政策预警与部分进口结构来自「汽车出口情报台」内置快照（估算中值，仅作结构参考）</b>，其余为中国品牌份额与本看板资讯层。海外工厂以公开报道为准，产能为设计值。数据快照 ${esc(D.meta.snapshot)}。`;
  }

  function statusLabel(s) {
    return ({ production: '投产', trial: '试生产', construction: '在建', planned: '规划', expansion: '扩产', paused: '暂停' })[s] || s || '—';
  }

  function renderIntelFilters() {
    const counts = {}; REGIONS.forEach(r => counts[r.id] = countries.filter(c => c.region === r.id && c.intel && c.intel.tariff).length);
    $('#intelFilters').innerHTML =
      `<button class="chip" data-r="all" aria-pressed="${state.intelRegion === 'all'}">全部 <span class="n">${countries.filter(c => c.intel && c.intel.tariff).length}</span></button>` +
      REGIONS.filter(r => counts[r.id]).map(r => `<button class="chip" data-r="${r.id}" aria-pressed="${state.intelRegion === r.id}">${r.name} <span class="n">${counts[r.id]}</span></button>`).join('') +
      `<div class="search"><span class="ic">⌕</span><input id="intelSearch" placeholder="搜索市场" value="${esc(state.intelQ)}"></div>`;
    $$('#intelFilters .chip').forEach(b => b.addEventListener('click', () => {
      state.intelRegion = b.dataset.r; renderIntel();
    }));
    const s = $('#intelSearch');
    if (s) s.addEventListener('input', e => { state.intelQ = e.target.value; renderIntel(); });
  }

  /* =========================================================
     NEWS
     ========================================================= */
  function newsCard(n, c) {
    const cls = TAGS[n.tag] || 'other';
    return `<a class="ncard" href="${esc(n.url || '#')}" target="_blank" rel="noopener">
      <div class="meta"><span>${cty(c.code)} ${esc(c.name_zh)}</span><span class="src">${esc(n.source || '')}</span><span style="margin-left:auto">${esc(n.date || '')}</span></div>
      <h4>${esc(n.title)}</h4>
      <p>${esc(n.summary || '')}</p>
      <div class="cf"><span class="tag ${cls}">${esc(n.tag || '资讯')}</span><span class="cc" style="margin-left:auto">${cty(c.code)}</span></div>
    </a>`;
  }

  function renderNews() {
    let list = allNews();
    const TAG_ORDER = ['政策', '新车', '市场', '产业', '电动化'];
    const tags = [...new Set(list.map(n => n.tag).filter(Boolean))]
      .sort((a, b) => (TAG_ORDER.indexOf(a) + 1 || 99) - (TAG_ORDER.indexOf(b) + 1 || 99));
    list.sort((a, b) => (b.date || '').localeCompare(a.date || ''));

    $('#nFilters').innerHTML =
      `<button class="chip" data-r="all" aria-pressed="${state.nRegion === 'all'}">全部市场 <span class="n">${countries.length}</span></button>` +
      REGIONS.filter(r => byRegion(r.id).length).map(r => `<button class="chip" data-r="${r.id}" aria-pressed="${state.nRegion === r.id}">${r.name} <span class="n">${byRegion(r.id).length}</span></button>`).join('') +
      `<span style="width:1px;height:18px;background:var(--line);margin:0 4px"></span>` +
      `<button class="chip" data-t="all" aria-pressed="${state.nTag === 'all'}">全部类型</button>` +
      tags.map(t => `<button class="chip" data-t="${esc(t)}" aria-pressed="${state.nTag === t}">${esc(t)}</button>`).join('') +
      `<div class="search"><span class="ic">⌕</span><input id="nSearch" placeholder="搜索标题 / 来源" value="${esc(state.nQ)}"></div>`;

    let filtered = list.filter(n => state.nRegion === 'all' || n._c.region === state.nRegion);
    if (state.nTag !== 'all') filtered = filtered.filter(n => n.tag === state.nTag);
    if (state.nQ) {
      const q = state.nQ.toLowerCase();
      filtered = filtered.filter(n => (n.title + n.source + n.summary + n._c.name_zh).toLowerCase().includes(q));
    }
    $('#nCount').textContent = `${filtered.length} / ${list.length} 条`;

    const leads = filtered.slice(0, 3);
    $('#newsHero').innerHTML = leads.length ? leads.map(n => `<a class="nlead" href="${esc(n.url || '#')}" target="_blank" rel="noopener">
      <div class="top"><span class="tag ${TAGS[n.tag] || 'other'}">${esc(n.tag || '资讯')}</span><span>${cty(n._c.code)} ${esc(n._c.name_zh)}</span><span style="margin-left:auto">${esc(n.date || '')}</span></div>
      <h3>${esc(n.title)}</h3>
      <p>${esc(n.summary || '')}</p>
      <div class="foot"><span>${esc(n.source || '')}</span><span>原文 ↗</span></div>
    </a>`).join('') : `<div class="nlead" style="grid-column:1/-1"><p>没有匹配的资讯。</p></div>`;

    $('#newsGrid').innerHTML = filtered.slice(3).map(n => newsCard(n, n._c)).join('');

    $$('#nFilters .chip').forEach(b => b.addEventListener('click', () => {
      if (b.dataset.r) state.nRegion = b.dataset.r;
      if (b.dataset.t) state.nTag = b.dataset.t;
      renderNews();
    }));
    const ns = $('#nSearch');
    if (ns) ns.addEventListener('input', e => { state.nQ = e.target.value; renderNews(); });
  }

  /* =========================================================
     METHOD
     ========================================================= */
  function renderMethod() {
    const uniq = new Map();
    countries.forEach(c => (c.sources || []).forEach(s => { if (s && s.url && !uniq.has(s.url)) uniq.set(s.url, s); }));
    const intelSrc = (D.meta.intel && D.meta.intel.sources) || [];
    $('#sourceList').innerHTML =
      `<div class="srcgrid">` + countries.map(c => `<div class="srcrow">
        <span class="cs">${cty(c.code)} ${esc(c.name_zh)}</span>
        <div class="links">${(c.sources || []).map(s => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a>`).join('')}</div>
      </div>`).join('') + `</div>` +
      `<div class="srctotal">${uniq.size} 个独立信源 · 交易平台 / 行业协会 / 本地媒体 / 出口情报台</div>` +
      (intelSrc.length ? `<div style="padding:0 16px 16px;font-size:11px;color:var(--ink-3)">出口情报层附加：${intelSrc.map(s => `<a href="${esc(s.url)}" target="_blank" rel="noopener" style="border-bottom:1px dotted var(--line-2);margin-right:8px">${esc(s.name)}</a>`).join('')}</div>` : '');
  }

  /* =========================================================
     MODEL LOOKUP
     ========================================================= */
  const L = (D.listings && (D.listings.listings || D.listings)) || [];
  const BM = (D.benchmarks && (D.benchmarks.benchmarks || D.benchmarks)) || [];
  const MP = (D.marketplaces && (D.marketplaces.marketplaces || D.marketplaces)) || [];
  const LK_YEARS = ['new', 2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018, 2016];
  function lkYearsWithData() {
    const ys = new Set();
    L.forEach(l => { if (l.year) ys.add(Number(l.year)); });
    BM.forEach(b => { if (b.year) ys.add(Number(b.year)); });
    return ['new', ...[...ys].sort((a, b) => b - a)];
  }
  let LK_CAT = null;

  function lkKey(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }

  function lkCatalog() {
    if (LK_CAT) return LK_CAT;
    const m = new Map();
    L.forEach(l => {
      const k = l.model_key || lkKey(l.model);
      if (!k) return;
      if (!m.has(k)) m.set(k, { key: k, name: l.model || k, n: 0, bm: 0, years: new Set() });
      const o = m.get(k); o.n++; if (l.year) o.years.add(Number(l.year));
    });
    BM.forEach(b => {
      const k = b.model_key || lkKey(b.model);
      if (!k) return;
      if (!m.has(k)) m.set(k, { key: k, name: b.model || k, n: 0, bm: 0, years: new Set() });
      const o = m.get(k); o.bm = (o.bm || 0) + 1; if (b.year) o.years.add(Number(b.year));
    });
    countries.forEach(c => c.models.forEach(x => {
      const k = lkKey(x.name);
      if (!k) return;
      if (!m.has(k)) m.set(k, { key: k, name: x.name, n: 0, bm: 0, years: new Set(), zh: x.name_zh || '' });
      else if (!m.get(k).zh) m.get(k).zh = x.name_zh || '';
    }));
    LK_CAT = [...m.values()].sort((a, b) => (b.n + b.bm) - (a.n + a.bm) || a.name.localeCompare(b.name));
    return LK_CAT;
  }

  function lkModelName(key) {
    const c = lkCatalog().find(x => x.key === key);
    return c ? c.name : key;
  }

  function lkQ() {
    return encodeURIComponent(`${lkModelName(state.lkModel)} ${state.lkYear === 'new' ? '' : state.lkYear}`.trim());
  }

  function mpFor(code) {
    return MP.find(m => m.code === code);
  }

  function mpLink(code) {
    const m = mpFor(code);
    if (!m || !m.search) return '';
    return m.search.replace('{q}', lkQ());
  }

  function lkDefaults() {
    const cat = lkCatalog();
    const PREF = ['toyota corolla', 'toyota hilux', 'volkswagen golf', 'honda civic', 'toyota rav4', 'tesla model 3'];
    if (state.lkModel === undefined) {
      const withData = cat.find(x => x.n > 0);
      const pref = PREF.map(k => cat.find(x => x.key === k)).find(Boolean);
      const top = withData || pref || cat[0];
      state.lkModel = top ? top.key : 'toyota corolla';
    }
    if (!state.lkYear && state.lkModel) {
      const ys = {};
      L.filter(l => l.model_key === state.lkModel).forEach(l => { ys[l.year] = (ys[l.year] || 0) + 1; });
      const best = Object.keys(ys).sort((a, b) => ys[b] - ys[a])[0];
      state.lkYear = best ? Number(best) : 'new';
    }
    if (!state.lkCountry) state.lkCountry = 'all';
  }

  function lkSelect(key, setInput = true) {
    state.lkModel = key;
    state.lkQuery = '';
    const ys = {};
    L.filter(l => l.model_key === key).forEach(l => { ys[l.year] = (ys[l.year] || 0) + 1; });
    const best = Object.keys(ys).sort((a, b) => ys[b] - ys[a])[0];
    state.lkYear = best ? Number(best) : 'new';
    state.lkCountry = 'all';
    const inp = $('#lkModel');
    if (inp && setInput) inp.value = lkModelName(key);
  }

  function renderLkNotFound() {
    const q = state.lkQuery || '';
    const cat = lkCatalog();
    const PREF = ['toyota corolla', 'toyota hilux', 'volkswagen golf', 'honda civic', 'toyota rav4', 'tesla model 3'];
    const pops = PREF.map(k => cat.find(x => x.key === k)).filter(Boolean);
    const covered = new Set(L.map(l => l.model_key)).size;
    $('#lkResult').innerHTML = `<div class="lk-empty">
      未收录「<b>${esc(q)}</b>」的车源样本。<br>
      车源库目前覆盖 ${covered} 款车（${L.length} 条真实在售）；全部 ${cat.length} 款车型可在「车型价格」里查各国参考价。
      <div class="lk-pop">${pops.map(x => `<button class="lk-chip" data-m="${x.key}">${esc(x.name)}${x.n ? ' · ' + x.n : ''}</button>`).join('')}</div>
      <div style="margin-top:14px"><a class="lk-chip" href="#models" style="text-decoration:none">去车型价格页查参考价 →</a></div>
    </div>`;
    $$('#lkResult .lk-chip[data-m]').forEach(b => b.addEventListener('click', () => {
      lkSelect(b.dataset.m); renderLkChips(); renderLkResult();
    }));
  }

  function lkListings() {
    let ls = L.filter(l => l.model_key === state.lkModel);
    if (state.lkYear !== 'new') ls = ls.filter(l => Number(l.year) === Number(state.lkYear));
    else ls = [];
    return ls;
  }

  function fxOf(cur) { return (D.meta.fx && D.meta.fx[cur]) || 1; }

  function lkBm() {
    if (state.lkYear === 'new') return [];
    return BM.filter(x => x.model_key === state.lkModel && Number(x.year) === Number(state.lkYear));
  }

  function lkRows() {
    const ls = lkListings();
    const by = new Map();
    ls.forEach(l => { if (!by.has(l.code)) by.set(l.code, []); by.get(l.code).push(l); });
    const rows = [];
    by.forEach((arr, code) => {
      const c = countries.find(x => x.code === code) || { code, name_zh: code, name_en: code, currency: arr[0].currency };
      const usd = arr.map(l => l.price_local / fxOf(l.currency)).filter(v => isFinite(v));
      if (!usd.length) return;
      rows.push({
        code, c, arr, n: arr.length, med: median(usd), min: Math.min(...usd), max: Math.max(...usd),
        medLocal: median(arr.map(l => l.price_local)), cur: arr[0].currency
      });
    });
    // benchmark-only countries (no listing sample for this model+year)
    const have = new Set(rows.map(r => r.code));
    const bmBy = new Map();
    lkBm().forEach(x => {
      if (have.has(x.code)) return;
      if (!bmBy.has(x.code)) bmBy.set(x.code, []);
      bmBy.get(x.code).push(x);
    });
    bmBy.forEach((arr, code) => {
      const c = countries.find(x => x.code === code) || { code, name_zh: code, name_en: code, currency: arr[0].currency };
      const usd = arr.map(x => x.price_local / fxOf(x.currency)).filter(v => isFinite(v));
      if (!usd.length) return;
      rows.push({
        code, c, arr: [], bmArr: arr, bm: true, n: arr.length,
        med: median(usd), min: Math.min(...usd), max: Math.max(...usd),
        medLocal: median(arr.map(x => x.price_local)), cur: arr[0].currency
      });
    });
    if (state.lkYear === 'new') {
      countries.forEach(c => {
        const ms = c.models.filter(m => lkKey(m.name) === state.lkModel && m.price_basis === 'new' && m.usd);
        if (!ms.length) return;
        const usd = ms.map(m => m.usd);
        rows.push({ code: c.code, c, arr: [], n: ms.length, med: median(usd), min: Math.min(...usd), max: Math.max(...usd), cur: c.currency, ref: ms[0], medLocal: median(ms.map(m => m.price_local)) });
      });
    }
    return rows.sort((a, b) => a.med - b.med);
  }

  function renderLookup() {
    lkDefaults();
    const mL = new Set([...L.map(l => l.model_key), ...BM.map(b => b.model_key)]).size;
    const cL = new Set([...L.map(l => l.code), ...BM.map(b => b.code)]).size;
    $('#lkCount').textContent = `${L.length} 条车源 · ${mL} 款 · ${cL} 国${BM.length ? ` · ${BM.length} 条行情基准` : ''}`;
    renderLkModels();
    renderLkChips();
    if (state.lkModel === null) renderLkNotFound();
    else renderLkResult();
    bindLkInput();
  }

  function renderLkModels() {
    const cat = lkCatalog().filter(x => x.n > 0 || x.bm > 0).sort((a, b) => (b.n + b.bm) - (a.n + a.bm) || a.name.localeCompare(b.name));
    $('#lkLibHint').textContent = `${cat.length} 款 · ${L.length} 条车源 · ${BM.length} 条基准`;
    $('#lkModels').innerHTML = cat.map(x => {
      const rows = L.filter(l => l.model_key === x.key);
      const years = [...new Set(rows.concat(BM.filter(b => b.model_key === x.key)).map(l => l.year))].sort((a, b) => b - a);
      const cns = new Set([...rows.map(l => l.code), ...BM.filter(b => b.model_key === x.key).map(b => b.code)]).size;
      return `<button class="lk-model" data-m="${esc(x.key)}" aria-pressed="${state.lkModel === x.key}">
        ${esc(x.name)}<small>${x.n || (x.bm + '基准')}</small><i>${years.length}年${cns ? '·' + cns + '国' : ''}</i></button>`;
    }).join('');
    $$('#lkModels .lk-model').forEach(b => b.addEventListener('click', () => {
      lkSelect(b.dataset.m, true);
      location.hash = 'lookup';
      renderLkModels(); renderLkChips(); renderLkResult();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }));
  }

  function renderLkChips() {
    const ls = L.filter(l => l.model_key === state.lkModel);
    const yc = {};
    ls.forEach(l => { yc[l.year] = (yc[l.year] || 0) + 1; });
    $('#lkYears').innerHTML = lkYearsWithData().map(y => {
      const n = y === 'new' ? 0 : (yc[y] || 0);
      return `<button class="lk-chip" data-y="${y}" aria-pressed="${String(state.lkYear) === String(y)}">${y === 'new' ? '新车指导价' : y + ' 年'}<small>${n || ''}</small></button>`;
    }).join('');

    const rows = lkRows();
    const opts = [{ code: 'all', name: '全部市场' }].concat(rows.map(r => ({ code: r.code, name: r.c.name_zh, n: r.n })));
    $('#lkCountries').innerHTML = opts.map(o =>
      `<button class="lk-chip" data-c="${o.code}" aria-pressed="${state.lkCountry === o.code}">${esc(o.name)}${o.n ? `<small>${o.n}</small>` : ''}</button>`).join('');

    $$('#lkYears .lk-chip').forEach(b => b.addEventListener('click', () => {
      state.lkYear = b.dataset.y === 'new' ? 'new' : Number(b.dataset.y);
      state.lkCountry = 'all';
      renderLkChips(); renderLkResult();
    }));
    $$('#lkCountries .lk-chip[data-c]').forEach(b => b.addEventListener('click', () => {
      state.lkCountry = b.dataset.c;
      location.hash = 'lookup' + (state.lkCountry === 'all' ? '' : '/' + state.lkCountry);
      renderLkChips(); renderLkResult();
    }));
  }

  function renderLkResult() {
    const box = $('#lkResult');
    if (state.lkModel === null) { renderLkNotFound(); return; }
    const rows = lkRows();
    const name = lkModelName(state.lkModel);
    const yearLabel = state.lkYear === 'new' ? '新车指导价' : state.lkYear + ' 年款';

    if (state.lkCountry !== 'all') {
      const row = rows.find(r => r.code === state.lkCountry);
      if (row) { box.innerHTML = lkCountryView(row, name, yearLabel); bindLkCountry(); return; }
    }

    if (!rows.length) {
      const years = [...new Set(L.filter(l => l.model_key === state.lkModel).map(l => l.year))].sort((a, b) => b - a);
      const PREF = ['toyota corolla', 'toyota hilux', 'volkswagen golf', 'honda civic', 'toyota rav4', 'tesla model 3'];
      const cat = PREF.map(k => lkCatalog().find(x => x.key === k)).filter(Boolean);
      const yearChips = years.map(y => `<button class="lk-chip" data-yr="${y}">${y} 年</button>`).join('');
      box.innerHTML = `<div class="lk-empty">没有找到 <b>${esc(name)} · ${yearLabel}</b> 的车源样本。<br>
        ${years.length ? `该车型有样本的年份：<div class="lk-pop">${yearChips}</div>` : `换一个年限，或从热门车型开始：`}
        <div class="lk-pop">${cat.map(x => `<button class="lk-chip" data-m="${x.key}">${esc(x.name)}${x.n ? ' · ' + x.n : ''}</button>`).join('')}</div></div>`;
      $$('#lkResult .lk-chip[data-yr]').forEach(b => b.addEventListener('click', () => {
        state.lkYear = Number(b.dataset.yr); state.lkCountry = 'all';
        renderLkChips(); renderLkResult();
      }));
      $$('#lkResult .lk-chip[data-m]').forEach(b => b.addEventListener('click', () => {
        lkSelect(b.dataset.m); renderLkChips(); renderLkResult();
      }));
      return;
    }

    const total = rows.reduce((s, r) => s + (r.bm ? 0 : r.n), 0);
    const nBm = rows.reduce((s, r) => s + (r.bm ? r.n : 0), 0);
    const lo = rows[0], hi = rows[rows.length - 1];
    const gMed = median(rows.map(r => r.med));
    const have = new Set(rows.map(r => r.code));
    const refOnly = countries.filter(c => !have.has(c.code) && c.models.some(m => lkKey(m.name) === state.lkModel))
      .map(c => {
        const m = c.models.find(x => lkKey(x.name) === state.lkModel);
        return { c, m };
      }).filter(x => x.m.usd).sort((a, b) => a.m.usd - b.m.usd);
    const vals = rows.map(r => r.med);
    const vmin = Math.min(...rows.map(r => r.min)), vmax = Math.max(...rows.map(r => r.max));
    const pos = v => ((Math.log(v) - Math.log(vmin * .9)) / (Math.log(vmax * 1.05) - Math.log(vmin * .9))) * 100;

    const bars = rows.map(r => `<div class="lkbar">
      <span class="nm" data-c="${r.code}">${esc(r.c.name_zh)}</span>
      <span class="tr">
        <span class="ln" style="left:${pos(r.min)}%;width:${Math.max(pos(r.max) - pos(r.min), .8)}%"></span>
        <span class="dt" style="left:${pos(r.med)}%"></span>
      </span>
      <span class="vl">${money(r.min)} – ${money(r.max)}</span>
    </div>`).join('');

    const tableRows = rows.map(r => {
      const ex = (r.arr || []).slice(0, 2).map(l => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.platform || '车源')} ↗</a>`).join(' · ');
      const search = mpLink(r.code) ? `<a href="${esc(mpLink(r.code))}" target="_blank" rel="noopener" style="color:var(--ink-3)">检索</a>` : '';
      const bmLink = r.bm && r.bmArr && r.bmArr[0] ? `<a href="${esc(r.bmArr[0].source)}" target="_blank" rel="noopener">${esc(r.bmArr[0].basis || '行情')} ↗</a>` : '';
      return `<tr>
        <td><span class="cty">${r.code}</span> <span style="margin-left:6px">${esc(r.c.name_zh)}</span>${r.bm ? ' <span class="bm-tag">基准</span>' : ''}</td>
        <td class="pl">${local(r.medLocal, r.cur)}</td>
        <td class="pu">${money(r.med)}</td>
        <td class="sa">${money(r.min)} – ${money(r.max)}</td>
        <td class="sa">${r.n}${r.bm ? ' 基准' : ''}</td>
        <td style="font-size:10px;color:var(--ink-3)">${r.ref ? '官方指导价' : (r.bm ? bmLink : (ex || '—'))} ${search}</td>
      </tr>`;
    }).join('');

    box.innerHTML = `
      <div class="lk-sum">
        <h3>${esc(name)}</h3><span class="yr">${yearLabel}</span>
        <span class="meta">${rows.length} 个市场 · ${total} 条车源${nBm ? ` + ${nBm} 条行情基准` : ''} · 按中位价排序</span>
      </div>
      <div class="lk-kpis">
        <div class="lk-kpi"><div class="lbl">覆盖市场</div><div class="val">${rows.length}</div><div class="sub">${total} 条车源${nBm ? ' · ' + nBm + ' 条基准' : ''}${refOnly.length ? ' · 另有 ' + refOnly.length + ' 国仅参考价' : ''}</div></div>
        <div class="lk-kpi"><div class="lbl">全球中位价</div><div class="val">${money(gMed)}</div><div class="sub">各国中位价再取中位</div></div>
        <div class="lk-kpi"><div class="lbl">最低 / 最高</div><div class="val">${esc(lo.c.name_zh)}</div><div class="sub">${rows.length > 1 ? money(lo.med) + ' · ' + esc(hi.c.name_zh) + ' ' + money(hi.med) : money(lo.med) + ' · 仅 1 国样本'}</div></div>
        <div class="lk-kpi"><div class="lbl">价差</div><div class="val">${rows.length > 1 ? '×' + (hi.med / lo.med).toFixed(2) : '—'}</div><div class="sub">最贵 / 最便宜</div></div>
      </div>

      <div class="panel" style="margin-top:14px">
        <div class="panel-head"><h2>各国价格带</h2><span class="hint">细线 = 该国最低–最高，点 = 中位价</span></div>
        <div class="lkbars">${bars}</div>
      </div>

      <div class="panel" style="margin-top:14px">
        <div class="panel-head"><h2>逐国比价</h2><span class="hint">点击国家查看该国车源</span></div>
        <div class="tscroll">
          <table class="mtable lktable">
            <thead><tr><th>市场</th><th style="text-align:right">中位价（本币）</th><th style="text-align:right">折合美元</th><th style="text-align:right">价格区间</th><th style="text-align:right">样本</th><th>示例车源</th></tr></thead>
            <tbody>${tableRows}</tbody>
          </table>
        </div>
      </div>
      ${refOnly.length ? `<div class="panel" style="margin-top:14px">
        <div class="panel-head"><h2>其他市场参考价</h2><span class="hint">该国有此车型挂价，但没有该年款样本 · 仅作量级参考</span></div>
        <div class="lkbars">${refOnly.slice(0, 16).map(x => `<div class="lkbar ref" style="grid-template-columns:118px minmax(0,1fr) 190px">
          <span class="nm">${esc(x.c.name_zh)}</span>
          <span class="tr"></span>
          <span class="vl">${local(x.m.price_local, x.c.currency)} · ${money(x.m.usd)}</span>
        </div>`).join('')}</div>
      </div>` : ''}`;

    $$('#lkResult .lkbar:not(.ref) .nm').forEach(el => el.addEventListener('click', () => {
      state.lkCountry = el.dataset.c; renderLkChips(); renderLkResult();
    }));
    $$('#lkResult .lktable tbody tr').forEach((tr, i) => tr.addEventListener('click', e => {
      if (e.target.closest('a')) return;
      state.lkCountry = rows[i].code; renderLkChips(); renderLkResult();
    }));
  }

  function lkCountryView(row, name, yearLabel) {
    const c = row.c;
    const isBm = !!row.bm;
    const src = isBm ? (row.bmArr || []) : (row.arr || []);
    const arr = src.slice().sort((a, b) => {
      if (!isBm && state.lkSort === 'mileage') return (a.mileage_km ?? 9e9) - (b.mileage_km ?? 9e9);
      return a.price_local - b.price_local;
    });
    const m = mpFor(c.code);
    const sortTools = isBm ? '' : `<span class="spread-head-tools" style="margin-left:auto">
        <button class="chip" data-lksort="price" aria-pressed="${state.lkSort !== 'mileage'}">按价格</button>
        <button class="chip" data-lksort="mileage" aria-pressed="${state.lkSort === 'mileage'}">按里程</button>
      </span>`;
    const cards = arr.length ? (isBm
      ? arr.map(b => `<article class="lcard">
        <div class="t">${esc(b.model)} · ${b.year}</div>
        <div class="m"><span class="bm-tag">行情基准</span><span>${esc(b.basis || '')}</span></div>
        <div class="p"><b>${local(b.price_local, b.currency)}</b><span>${money(b.price_local / fxOf(b.currency))}</span></div>
        <div class="f"><span>${esc(b.note || '')}</span><a href="${esc(b.source)}" target="_blank" rel="noopener">来源 ↗</a></div>
      </article>`).join('')
      : arr.map(l => `<article class="lcard">
        <div class="t">${esc(l.title || l.model)}</div>
        <div class="m"><span>${l.year}</span><span>${l.mileage_km ? Math.round(l.mileage_km).toLocaleString('en-US') + ' km' : '里程未披露'}</span><span>${esc(l.platform || '')}</span></div>
        <div class="p"><b>${local(l.price_local, l.currency)}</b><span>${money(l.price_local / fxOf(l.currency))}</span></div>
        <div class="f"><span>${esc(l.date || '')}</span><a href="${esc(l.url)}" target="_blank" rel="noopener">查看车源 ↗</a></div>
      </article>`).join('')) : '';
    return `<div class="lk-sum">
        <button class="lk-chip" id="lkBack" style="align-self:center">← 返回全部市场</button>
        <h3>${esc(c.name_zh)}</h3><span class="yr">${esc(name)} · ${yearLabel}</span>
        <span class="meta">${arr.length} 条${isBm ? '行情基准（媒体/平台披露）' : '在售车源'}${row.ref ? ' · 官方指导价' : ''}</span>
        ${sortTools}
      </div>
      <div class="lk-kpis">
        <div class="lk-kpi"><div class="lbl">最低</div><div class="val">${money(row.min)}</div><div class="sub">${local(arr.length ? arr[0].price_local : 0, c.currency)}</div></div>
        <div class="lk-kpi"><div class="lbl">中位</div><div class="val">${money(row.med)}</div><div class="sub">${isBm ? '基准样本' : '车源样本'} ${row.n}</div></div>
        <div class="lk-kpi"><div class="lbl">最高</div><div class="val">${money(row.max)}</div><div class="sub">${local(arr.length ? arr[arr.length - 1].price_local : 0, c.currency)}</div></div>
        <div class="lk-kpi"><div class="lbl">${isBm ? '来源' : '平台'}</div><div class="val" style="font-size:14px">${isBm ? (arr[0] && arr[0].basis ? esc(arr[0].basis) : '—') : (m ? esc(m.name) : '—')}</div><div class="sub">${m ? '<a href="' + esc(mpLink(c.code)) + '" target="_blank" rel="noopener" style="color:var(--ink-2);border-bottom:1px dotted var(--line-2)">查看该国全部车源 ↗</a>' : (isBm ? '价格来自公开行情页' : '未收录平台')}</div></div>
      </div>
      ${arr.length ? `<div class="lkgrid">${cards}</div>` : `<div class="lk-empty">该国该年款暂无抽样车源。${m ? `<div class="lk-pop"><a class="lk-chip" href="${esc(mpLink(c.code))}" target="_blank" rel="noopener">去 ${esc(m.name)} 检索 ↗</a></div>` : ''}</div>`}`;
  }

  function bindLkCountry() {
    const b = $('#lkBack');
    if (b) b.addEventListener('click', () => { state.lkCountry = 'all'; location.hash = 'lookup'; renderLkChips(); renderLkResult(); });
    $$('#lkResult .chip[data-lksort]').forEach(x => x.addEventListener('click', () => {
      state.lkSort = x.dataset.lksort; renderLkResult();
    }));
  }

  function bindLkInput() {
    const input = $('#lkModel');
    const sug = $('#lkSug');
    if (!input || input.dataset.bound) {
      if (input && document.activeElement !== input) {
        input.value = state.lkModel === null ? (state.lkQuery || '') : lkModelName(state.lkModel);
      }
      return;
    }
    input.dataset.bound = '1';
    input.value = state.lkModel === null ? (state.lkQuery || '') : lkModelName(state.lkModel);
    const cat = lkCatalog();

    function hits() {
      const raw = input.value.trim().toLowerCase();
      const q = lkKey(input.value);
      if (!q && !raw) return [];
      return cat.filter(x =>
        (q && (x.key.includes(q) || lkKey(x.name).includes(q))) ||
        (raw && (x.zh || '').toLowerCase().includes(raw))
      ).slice(0, 10);
    }
    function show() {
      const h = hits();
      if (!h.length) { sug.classList.remove('on'); return; }
      sug.innerHTML = h.map(x => `<button data-m="${esc(x.key)}">${esc(x.name)}${x.zh ? ` <span style="color:var(--ink-3)">${esc(x.zh)}</span>` : ''}<span class="n">${x.n ? x.n + ' 条车源' : '无样本'}</span></button>`).join('');
      sug.classList.add('on');
      $$('#lkSug button').forEach(b => b.addEventListener('mousedown', e => {
        e.preventDefault();
        lkSelect(b.dataset.m, true);
        sug.classList.remove('on');
        renderLkChips(); renderLkResult();
      }));
    }
    function commit() {
      const raw = input.value.trim();
      if (!raw) return;
      const exact = cat.find(x => x.key === lkKey(raw));
      const pick = exact || hits()[0];
      sug.classList.remove('on');
      if (pick) {
        lkSelect(pick.key, true);
        renderLkChips();
        renderLkResult();
      } else {
        state.lkModel = null;
        state.lkQuery = raw;
        renderLkChips();
        renderLkResult();
      }
    }
    input.addEventListener('input', () => {
      state.lkQuery = input.value;
      const exact = cat.find(x => x.key === lkKey(input.value));
      if (exact && exact.key !== state.lkModel) {
        lkSelect(exact.key, false);
        renderLkChips();
        renderLkResult();
      } else if (!exact && !hits().length && input.value.trim().length >= 2 && state.lkModel !== null) {
        state.lkModel = null;
        renderLkChips();
        renderLkResult();
      }
      show();
    });
    input.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); commit(); }
    });
    input.addEventListener('focus', show);
    input.addEventListener('blur', () => setTimeout(() => sug.classList.remove('on'), 120));
  }

  { const t6 = $('#tabC6'); if (t6) t6.textContent = L.length; }

  /* =========================================================
     ROUTER
     ========================================================= */
  function go(view, code) {
    state.view = view;
    if (code) state.country = code;
    $$('.tab').forEach(t => t.setAttribute('aria-selected', t.dataset.view === view));
    $$('.view').forEach(v => v.hidden = v.id !== 'view-' + view);
    location.hash = view + (code ? '/' + code : '');
    if (view === 'models') renderModels();
    if (view === 'news') renderNews();
    if (view === 'method') renderMethod();
    if (view === 'cn') renderCn();
    if (view === 'intel') renderIntel();
    if (view === 'lookup') renderLookup();
    if (view === 'overview') renderOverview();
  }

  $$('.tab').forEach(t => t.addEventListener('click', () => go(t.dataset.view)));
  $('#btnMethod').addEventListener('click', () => go('method'));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') hideTip(); });

  /* initial */
  renderOverview();
  renderCountryGrid();
  const rawHash = (location.hash || '').replace('#', '');
  const [pathPart, qsPart] = rawHash.split('?');
  const params = new URLSearchParams(qsPart || '');
  const h = pathPart.split('/');
  if (h[0] && ['overview', 'models', 'news', 'method', 'cn', 'intel', 'lookup'].includes(h[0])) {
    if (h[0] === 'lookup') {
      if (params.get('q')) { state.lkQuery = params.get('q'); state.lkModel = null; }
      else if (params.get('m')) {
        state.lkModel = lkKey(params.get('m'));
        state.lkYear = params.get('y') ? (params.get('y') === 'new' ? 'new' : Number(params.get('y'))) : null;
        state.lkCountry = (params.get('c') || 'all').toUpperCase();
      }
      if (h[1]) state.lkCountry = h[1].toUpperCase();
    } else if (h[1]) {
      state.country = h[1].toUpperCase();
    }
    go(h[0]);
  }
})();
