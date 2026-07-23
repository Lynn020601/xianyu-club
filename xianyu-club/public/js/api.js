// 通用 API / 工具 / UI 组件
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const EMOJI_PACK = ['😀','😁','😂','🤣','😊','😍','😎','🤩','🥳','😭','😤','👍','👎','👏','🙏','💪','🔥','✨','🎮','🕹️','🏆','⚔️','🚗','🎉','🍿','🥤','🍜','💬','❤️','⭐'];
function esc(s = '') {
  return String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}

async function api(path, opts = {}) {
  const options = { credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, ...opts };
  if (options.body && typeof options.body !== 'string') options.body = JSON.stringify(options.body);
  const r = await fetch(path, options);
  const ct = r.headers.get('content-type') || '';
  if (ct.includes('application/json')) return await r.json();
  return await r.text();
}

let __currentUser = null, __currentAdmin = null, __settings = {};

async function fetchMe() {
  const r = await api('/api/auth/me');
  __currentUser = r.type === 'user' ? r.user : null;
  __currentAdmin = r.type === 'admin' ? r.admin : null;
  return r;
}
async function fetchSettings() {
  const r = await api('/api/settings/');
  __settings = r.settings || {};
  applyTheme(__settings);
  return r;
}
function applyTheme(s) {
  const r = document.documentElement.style;
  if (s.theme_primary) r.setProperty('--primary', s.theme_primary);
  if (s.theme_bg) r.setProperty('--bg', s.theme_bg);
  if (s.theme_gold) r.setProperty('--gold', s.theme_gold);
  if (s.radius_block) r.setProperty('--radius', s.radius_block + 'px');
  if (s.radius_button) r.setProperty('--radius-btn', s.radius_button + 'px');
  if (s.theme_text_color) r.setProperty('--text', s.theme_text_color);
  if (s.theme_font_family) r.setProperty('--font-family', s.theme_font_family);
  if (s.theme_font_size) r.setProperty('--font-size', s.theme_font_size + 'px');
  document.body.classList.toggle('no-anim', s.animation_enabled === '0');
  // 按钮风格
  document.body.classList.remove('btn-solid', 'btn-outline', 'btn-pill');
  if (s.theme_button_style) document.body.classList.add('btn-' + s.theme_button_style);
  // 全局背景图
  if (s.theme_bg_image) {
    document.body.classList.add('has-bgimg');
    document.body.style.backgroundImage = `url("${s.theme_bg_image}")`;
  } else {
    document.body.classList.remove('has-bgimg');
    document.body.style.backgroundImage = '';
  }
  if (s.theme_font_family) document.body.style.fontFamily = s.theme_font_family;
  if (s.theme_font_size) document.body.style.fontSize = s.theme_font_size + 'px';
  if (s.theme_text_color) document.body.style.color = s.theme_text_color;
  document.title = (s.site_title || '闲鱼社') + '｜' + (s.slogan || 'GAME ON！');
  // Favicon
  if (s.favicon_url) {
    let link = document.querySelector('link[rel="icon"]');
    if (!link) { link = document.createElement('link'); link.rel = 'icon'; document.head.appendChild(link); }
    link.href = s.favicon_url;
  }
}

// 广告插槽渲染（依据总开关）
function renderAdSlot(position = 'top') {
  const s = __settings;
  if (s.ads_enabled !== '1') return;
  if (!s.ads_html && !s.ads_image_url) return;
  const pos = s.ads_position || 'top';
  if (pos !== position && pos !== 'both') return;
  const slot = document.createElement('div');
  slot.className = 'ads-slot ads-' + position;
  const img = s.ads_image_url ? `<img src="${s.ads_image_url}" alt="广告" style="max-width:100%;border-radius:10px;display:block;margin-bottom:${s.ads_html ? '6px' : '0'};"/>` : '';
  const body = img + (s.ads_html || '');
  slot.innerHTML = s.ads_link_url ? `<a href="${s.ads_link_url}" style="color:inherit;text-decoration:none;">${body}</a>` : body;
  if (position === 'top') {
    const bar = document.getElementById('global-topbar');
    if (bar) bar.after(slot);
    else document.body.insertBefore(slot, document.body.firstChild);
  } else {
    document.body.appendChild(slot);
  }
}

function toast(msg, ms = 2000) {
  let t = $('#__toast');
  if (!t) { t = document.createElement('div'); t.id = '__toast'; t.className = 'toast'; document.body.appendChild(t); }
  t.textContent = msg;
  t.classList.add('on');
  clearTimeout(t.__timer);
  t.__timer = setTimeout(() => t.classList.remove('on'), ms);
}

function insertAtCursor(el, text) {
  if (!el) return;
  const start = el.selectionStart ?? el.value.length;
  const end = el.selectionEnd ?? el.value.length;
  el.value = el.value.slice(0, start) + text + el.value.slice(end);
  const pos = start + text.length;
  el.focus();
  try { el.setSelectionRange(pos, pos); } catch {}
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

function emojiButton(inputId, label = '表情') {
  return `<button type="button" class="emoji-trigger btn ghost sm" data-emoji-for="${inputId}">☺ ${label}</button>`;
}

function bindEmojiPickers(root = document) {
  $$('[data-emoji-for]', root).forEach(btn => {
    btn.onclick = (e) => {
      e.stopPropagation();
      const id = btn.dataset.emojiFor;
      let panel = $('#__emoji_panel');
      if (!panel) {
        panel = document.createElement('div');
        panel.id = '__emoji_panel';
        panel.className = 'emoji-panel';
        panel.innerHTML = EMOJI_PACK.map(x => `<button type="button" data-e="${x}">${x}</button>`).join('');
        document.body.appendChild(panel);
        panel.onclick = ev => {
          const b = ev.target.closest('button[data-e]');
          if (!b) return;
          insertAtCursor(document.getElementById(panel.dataset.target), b.dataset.e);
        };
        document.addEventListener('click', ev => {
          if (!panel.contains(ev.target) && !ev.target.closest('[data-emoji-for]')) panel.classList.remove('on');
        });
      }
      const rect = btn.getBoundingClientRect();
      panel.dataset.target = id;
      panel.style.left = Math.min(rect.left, window.innerWidth - 260) + 'px';
      panel.style.top = Math.max(44, rect.top - 8 - 164) + 'px';
      panel.classList.toggle('on');
    };
  });
}

// 底部滑出弹窗
function openSheet(title, bodyHTML, opts = {}) {
  let m = $('#__mask'), s = $('#__sheet');
  if (!m) {
    m = document.createElement('div'); m.id = '__mask'; m.className = 'sheet-mask';
    s = document.createElement('div'); s.id = '__sheet'; s.className = 'sheet';
    document.body.appendChild(m); document.body.appendChild(s);
    m.onclick = closeSheet;
  }
  s.innerHTML = `<div class="drag"></div>
    <div class="sheet-head"><h4>${title}</h4><span class="close">×</span></div>
    <div class="sheet-body">${bodyHTML}</div>`;
  s.querySelector('.close').onclick = closeSheet;
  requestAnimationFrame(() => { m.classList.add('on'); s.classList.add('on'); });
  if (opts.onOpen) opts.onOpen(s);
  return s;
}
function closeSheet() {
  const m = $('#__mask'), s = $('#__sheet');
  if (m) m.classList.remove('on');
  if (s) s.classList.remove('on');
}

// 撒花
function confetti() {
  if (document.body.classList.contains('no-anim')) return;
  const box = document.createElement('div'); box.className = 'confetti-layer';
  const colors = ['#FFD700', '#6397D8', '#FF9AA2', '#B4E197', '#F7F3E4'];
  for (let i = 0; i < 40; i++) {
    const p = document.createElement('div'); p.className = 'p';
    p.style.left = Math.random() * 100 + '%';
    p.style.background = colors[i % colors.length];
    p.style.animationDelay = Math.random() * 0.4 + 's';
    p.style.animationDuration = (1 + Math.random()) + 's';
    box.appendChild(p);
  }
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 2000);
}

// 需登录守卫
function needLogin(action = '继续') {
  if (!__currentUser) {
    toast('请先登录后再' + action);
    setTimeout(() => location.href = '/me', 800);
    return true;
  }
  return false;
}

// 底部导航
function renderTabbar(active) {
  const html = `
  <nav class="tabbar">
    <a href="/" class="${active === 'home' ? 'active' : ''}"><div class="ic">🏠</div><div>${esc(__settings.tab_home || '首页')}</div></a>
    <a href="/community" class="${active === 'community' ? 'active' : ''}"><div class="ic">💬</div><div>${esc(__settings.tab_community || '社区')}</div></a>
    <a href="/games" class="${active === 'games' ? 'active' : ''}"><div class="ic">🎮</div><div>${esc(__settings.tab_games || '游戏库')}</div></a>
    <a href="/me" class="${active === 'me' ? 'active' : ''}"><div class="ic">🙂</div><div>${esc(__settings.tab_me || '我')}</div></a>
  </nav>`;
  document.body.insertAdjacentHTML('beforeend', html);
}

async function renderTopBar(active) {
  if ($('#global-topbar')) return;
  let count = 0;
  if (__currentUser) {
    try { count = (await api('/api/chat/unread-count')).count || 0; } catch {}
  }
  const bar = document.createElement('div');
  bar.id = 'global-topbar';
  bar.className = 'global-topbar';
  bar.innerHTML = `<div class="tb-inner">
    <a class="tb-brand" href="/">${esc(__settings.site_title || '闲鱼社')}</a>
    <a class="tb-mail ${active === 'messages' ? 'active' : ''}" href="/messages" aria-label="消息中心">
      <span class="mail-ic">✉</span>${count ? `<span class="mail-badge">${count > 99 ? '99+' : count}</span>` : ''}
    </a>
  </div>`;
  document.body.insertBefore(bar, document.body.firstChild);
}

// 悬浮按钮
function renderFab(mode = 'support') {
  const map = {
    support: { icon: __settings.fab_support_text || '💁', title: '联系客服' },
    post: { icon: __settings.fab_post_text || '➕', title: '发布组队' }
  };
  const m = map[mode];
  const btn = document.createElement('div');
  btn.className = 'fab'; btn.title = m.title; btn.textContent = m.icon;
  btn.onclick = () => mode === 'post' ? openPostSheet() : openSupportSheet();
  document.body.appendChild(btn);
}

// 客服弹窗
async function openSupportSheet() {
  const s = await api('/api/support/info');
  const html = `
    <div class="form-row"><label>问题分类</label>
      <select id="sp_cat"><option>预约咨询</option><option>会员/充值</option><option>投诉建议</option><option>其他</option></select></div>
    <div class="form-row"><label>说说您的问题</label>
      <textarea id="sp_content" placeholder="请描述..."></textarea></div>
    <div class="form-row" style="display:flex;gap:8px;flex-wrap:wrap;">
      <a class="btn ghost sm" href="tel:${s.phone}">📞 拨打 ${s.phone}</a>
      ${s.wechat_qr ? `<span class="btn ghost sm" onclick="showQR('${s.wechat_qr}')">🎫 微信二维码</span>` : ''}
    </div>
    <button class="btn block wave" id="sp_send">提交问题</button>
    <p style="text-align:center;color:var(--text-dim);font-size:12px;margin-top:10px;">营业时间：${s.hours}</p>`;
  openSheet('联系客服', html, {
    onOpen: () => {
      $('#sp_send').onclick = async () => {
        const r = await api('/api/support/send', { method: 'POST', body: { category: $('#sp_cat').value, content: $('#sp_content').value } });
        if (r.ok) { toast('已提交，客服将尽快联系'); closeSheet(); }
        else toast(r.msg || '发送失败');
      };
    }
  });
}
function showQR(txt) {
  openSheet('微信二维码', `<div class="qr-box">${txt || '尚未上传，请联系店内前台'}</div>`);
}

// 发帖弹窗
async function openPostSheet() {
  if (needLogin('发帖')) return;
  const html = `
    <div class="form-row"><label>游戏名称</label><input id="pp_game_name" placeholder="手动填写，例如：马里奥赛车 / FC26 / 双人成行"/></div>
    <div class="form-row"><label>时间</label><input id="pp_time" placeholder="例如 今晚8点"/></div>
    <div class="form-row"><label>招募人数</label><input id="pp_count" type="number" min="1" max="10" value="1"/></div>
    <div class="form-row"><label>补充说明</label><textarea id="pp_ct" placeholder="想找什么样的队友？"></textarea></div>
    <div class="composer-tools">${emojiButton('pp_ct')}</div>
    <div class="form-row"><label>上传图片 / 文件 / 短视频（最多 9 个）</label>
      <input id="pp_files" type="file" multiple accept="image/*,video/mp4,video/quicktime,video/webm,.pdf,.txt,.doc,.docx,.xls,.xlsx,.zip"/>
      <div id="pp_file_list" class="attach-list"></div>
    </div>
    <button class="btn block wave" id="pp_send">发布组队</button>`;
  openSheet('发布组队帖', html, {
    onOpen: () => {
      bindEmojiPickers();
      const uploaded = [];
      $('#pp_files').onchange = async e => {
        const files = Array.from(e.target.files || []).slice(0, 9 - uploaded.length);
        for (const f of files) {
          const fd = new FormData(); fd.append('file', f); fd.append('purpose', 'community');
          toast('上传中...');
          const rr = await fetch('/api/uploads', { method: 'POST', credentials: 'same-origin', body: fd });
          const j = await rr.json();
          if (j.ok) uploaded.push({ url: j.url, name: f.name, mime: f.type, size: j.size || f.size });
          else toast(j.msg || '上传失败');
        }
        $('#pp_file_list').innerHTML = uploaded.map(a => `<span class="attach-chip">${esc(a.name || a.url)}</span>`).join('');
      };
      $('#pp_send').onclick = async () => {
        const gname = $('#pp_game_name').value.trim();
        if (!gname) return toast('请填写游戏名称');
        const r = await api('/api/community/posts', {
          method: 'POST',
          body: { game_id: '', game_name: gname, time_desc: $('#pp_time').value, need_count: +$('#pp_count').value, content: $('#pp_ct').value, attachments: uploaded }
        });
        if (r.ok) { toast('发布成功'); confetti(); closeSheet(); if (typeof loadPosts === 'function') loadPosts(); }
        else toast(r.msg || '失败');
      };
    }
  });
}

// 公告
async function loadAnnouncements(page) {
  const r = await api('/api/announcements/?page=' + page);
  if (r.scroll && r.scroll.length) {
    const bar = document.createElement('div'); bar.className = 'scroll-bar';
    bar.innerHTML = `<span class="icon">📢</span><div class="track"><span>${r.scroll.map(s => s.content).join('　·　')}</span></div>`;
    const app = $('.app'); app && app.insertBefore(bar, app.firstChild);
  }
  (r.popup || []).forEach(p => {
    const key = 'pop_' + p.id;
    if (p.frequency === 'once' && sessionStorage.getItem(key)) return;
    if (p.frequency === 'daily' && localStorage.getItem(key) === new Date().toDateString()) return;
    showPopup(p);
    if (p.frequency === 'once') sessionStorage.setItem(key, '1');
    if (p.frequency === 'daily') localStorage.setItem(key, new Date().toDateString());
  });
}
function showPopup(p) {
  const m = document.createElement('div'); m.className = 'pop-mask';
  m.innerHTML = `<div class="pop-card" style="width:${p.width}px;max-width:88vw;min-height:${p.height}px;">
    ${p.closable ? '<span class="close">×</span>' : ''}
    <img src="${__settings.mascot_url || '/img/mascot.svg'}" style="width:60px;display:block;margin:0 auto 10px;"/>
    <div>${p.content}</div>
  </div>`;
  document.body.appendChild(m);
  if (p.closable) m.querySelector('.close').onclick = () => m.remove();
  m.onclick = (e) => { if (e.target === m && p.closable) m.remove(); };
}

// 会员等级中文映射
const LEVEL_MAP = { normal: '普通', member: '闲鱼会员', bronze: '青铜', silver: '白银', gold: '黄金', platinum: '铂金', diamond: '钻石' };
function levelText(lv) { return LEVEL_MAP[lv] || lv; }
function isMemberLevel(lv) { return lv && lv !== 'normal'; }

// 初始化
async function bootstrap({ page, tab, fab = 'support' } = {}) {
  await fetchSettings();
  await fetchMe();
  await renderTopBar(tab);
  renderAdSlot('top');
  renderTabbar(tab);
  renderAdSlot('bottom');
  if (fab) renderFab(fab);
  loadAnnouncements(page || tab || 'home');
  // 维护模式
  if (__settings.maintenance === '1' && location.pathname !== '/me') {
    document.body.innerHTML = `<div class="page-404"><img src="${__settings.mascot_url || '/img/mascot.svg'}"/><h2>${__settings.maintenance_title || '网站维护中'}</h2><p>${__settings.maintenance_desc || '请稍后再来～'}</p></div>`;
  }
}
