// 后台管理主控 - 单页应用
const root = document.getElementById('root');
let __admin = null;

// 结构化改造：后台一级导航统一为 5 组，系统设置仅店主可见
const MODULE_GROUPS = [
  { key: 'data', name: '数据中心', items: [
    { key: 'dashboard', name: '📊 数据看板' },
    { key: 'seat_monitor', name: '🖥 机位房态监控' },
    { key: 'reports', name: '📈 经营统计报表' },
    { key: 'logs', name: '🧾 系统操作日志' },
    { key: 'finance', name: '💹 收支记账' },
  ]},
  { key: 'store_trade', name: '门店交易', items: [
    { key: 'station_management', name: '🎮 机位&场地管理' },
    { key: 'reservations', name: '📅 预约订单管理' },
    { key: 'orders', name: '📋 订单管理' },
    { key: 'snacks', name: '🍿 零食商城' },
  ]},
  { key: 'user_ops', name: '用户运营', items: [
    { key: 'users', name: '👥 会员管理' },
    { key: 'balance', name: '💰 充值流水' },
    { key: 'consume_logs', name: '🧾 消费流水' },
    { key: 'member_stats', name: '📊 会员数据统计' },
    { key: 'recharge', name: '💳 充值活动' },
    { key: 'coupons', name: '🎫 优惠券管理' },
    { key: 'support', name: '📞 客服消息' },
  ]},
  { key: 'content_ops', name: '内容运营', items: [
    { key: 'home_ops', name: '🏠 首页运营与顶部轮播' },
    { key: 'games', name: '🎮 游戏库' },
    { key: 'stats', name: '📈 游戏数据统计' },
    { key: 'game_guides', name: '📖 游戏攻略' },
    { key: 'tournaments', name: '🏆 赛事管理' },
    { key: 'announcements', name: '📢 公告弹窗' },
    { key: 'ads', name: '📣 广告位总开关' },
    { key: 'reviews', name: '⭐ 评价&图集' },
    { key: 'community', name: '💬 社区中心' },
    { key: 'replies', name: '📝 帖子回复' },
    { key: 'chat', name: '💌 聊天社群' },
    { key: 'friends_admin', name: '👥 好友/黑名单查看' },
    { key: 'emoji_packs', name: '😀 表情包库' },
  ]},
  { key: 'system', name: '系统设置', ownerOnly: true, items: [
    { key: 'settings', name: '⚙️ 全局设置' },
    { key: 'sections', name: '🧭 导航栏目' },
    { key: 'uploads', name: '🖼 图片素材库' },
    { key: 'switches', name: '🔘 预约功能开关' },
    { key: 'theme_editor', name: '🎨 主题编辑器' },
    { key: 'admins', name: '🛡 管理员权限管理' },
    { key: 'notification_config', name: '🔔 消息通知配置' },
    { key: 'audit_config', name: '✅ 内容审核配置' },
    { key: 'business_params', name: '🏪 门店业务参数' },
  ]},
];
const MODULES = MODULE_GROUPS.flatMap(g => g.items);

let __module = 'dashboard';

(async () => {
  await fetchSettings();
  await fetchMe();
  if (!__currentAdmin) return renderLogin();
  __admin = __currentAdmin;
  renderLayout();
})();

function renderLogin() {
  root.innerHTML = `
    <div class="admin-login">
      <div class="box">
        <img src="/img/mascot.svg"/>
        <h2>闲鱼社 · 后台管理</h2>
        <p>GAME ON！门店运营中枢</p>
        <div class="form-row"><label>管理员手机号</label><input id="ap_phone" placeholder="11位手机号"/></div>
        <div class="form-row"><label>密码</label><input id="ap_pw" type="password"/></div>
        <button class="btn block wave" id="ap_ok">登录后台</button>
        <p style="color:var(--text-dim);font-size:12px;text-align:center;margin-top:10px;">初始账号：13953081202 / Liuyun2002</p>
      </div>
    </div>`;
  $('#ap_ok').onclick = async () => {
    const r = await api('/api/auth/admin/login', { method: 'POST', body: { phone: $('#ap_phone').value, password: $('#ap_pw').value } });
    if (r.ok) { toast('登录成功'); await fetchMe(); __admin = __currentAdmin; renderLayout(); }
    else toast(r.msg);
  };
}

function navStorageKey(type) {
  const id = __admin?.id || __admin?.phone || 'guest';
  return `xy_admin_${id}_${type}`;
}

function canAccessGroup(group) {
  return !(group.ownerOnly && __admin?.role !== 'super');
}

function getVisibleGroups() {
  return MODULE_GROUPS
    .filter(canAccessGroup)
    .map(g => ({ ...g, items: g.items.filter(item => canAccessItem(item)) }))
    .filter(g => g.items.length);
}

function canAccessItem(item) {
  return !(item.ownerOnly && __admin?.role !== 'super');
}

function navFavorites() {
  try {
    const keys = JSON.parse(localStorage.getItem(navStorageKey('favorites')) || '[]');
    const visibleItems = getVisibleGroups().flatMap(g => g.items);
    return keys
      .map(k => visibleItems.find(m => m.key === k))
      .filter(Boolean)
      .slice(0, 8);
  } catch {
    return [];
  }
}

function saveNavFavorites(keys) {
  localStorage.setItem(navStorageKey('favorites'), JSON.stringify(keys.slice(0, 8)));
}

function isNavFavorite(key) {
  return navFavorites().some(m => m.key === key);
}

function toggleNavFavorite(key) {
  const keys = navFavorites().map(m => m.key);
  const idx = keys.indexOf(key);
  if (idx >= 0) keys.splice(idx, 1);
  else {
    if (keys.length >= 8) return toast('最多收藏 8 条菜单');
    keys.push(key);
  }
  saveNavFavorites(keys);
  renderLayout();
}

function isGroupCollapsed(key) {
  try {
    const data = JSON.parse(localStorage.getItem(navStorageKey('collapsed')) || '{}');
    return !!data[key];
  } catch {
    return false;
  }
}

function toggleGroupCollapsed(key) {
  let data = {};
  try { data = JSON.parse(localStorage.getItem(navStorageKey('collapsed')) || '{}'); } catch {}
  data[key] = !data[key];
  localStorage.setItem(navStorageKey('collapsed'), JSON.stringify(data));
  renderLayout();
}

function renderNavItem(m, inFav = false) {
  const fav = isNavFavorite(m.key);
  return `<div class="nav-item ${m.key === __module ? 'active' : ''} ${inFav ? 'pinned' : ''}" data-k="${m.key}">
    <span class="nav-title">${m.name}</span>
    <button type="button" class="nav-fav ${fav ? 'on' : ''}" data-fav="${m.key}" title="${fav ? '取消收藏' : '收藏菜单'}">${fav ? '★' : '☆'}</button>
  </div>`;
}

function renderLayout() {
  const groups = getVisibleGroups();
  const visibleItems = groups.flatMap(g => g.items);
  if (!visibleItems.some(m => m.key === __module)) __module = visibleItems[0]?.key || 'dashboard';
  const favs = navFavorites();
  root.innerHTML = `
    <div class="admin-layout">
      <aside class="admin-side">
        <div class="brand">
          <div>🐟 闲鱼社 <span>后台</span></div>
          <small>主机电玩一体化 B 端</small>
        </div>
        <div class="nav-scroll">
          ${favs.length ? `
            <div class="nav-group nav-pinned">
              <div class="nav-group-h static">我的收藏 <em>${favs.length}/8</em></div>
              ${favs.map(m => renderNavItem(m, true)).join('')}
            </div>` : ''}
          ${groups.map(g => {
            const collapsed = isGroupCollapsed(g.key);
            return `<div class="nav-group ${collapsed ? 'collapsed' : ''}">
              <div class="nav-group-h" data-g="${g.key}">
                <span>${g.name}</span><b>${collapsed ? '+' : '−'}</b>
              </div>
              <div class="nav-group-body">${collapsed ? '' : g.items.map(m => renderNavItem(m)).join('')}</div>
            </div>`;
          }).join('')}
        </div>
        <div class="foot">
          ${__admin.name || __admin.phone} · ${__admin.role === 'super' ? '超级管理员' : '普通管理员'}<br/>
          <a href="#" id="ad_pw">修改密码</a> · <a href="#" id="ad_out">退出</a> · <a href="/api/admin/backup" target="_blank">备份</a>
        </div>
      </aside>
      <main class="admin-main" id="main"></main>
      <button class="admin-chat-fab" id="admin_chat_fab" title="客服接待">客服</button>
      <div class="admin-chat-panel" id="admin_chat_panel">
        <div class="admin-chat-head"><b>客服接待工作台</b><button id="admin_chat_close">×</button></div>
        <div class="admin-chat-body">
          <div class="admin-chat-col">
            <h4>快捷入口</h4>
            <button class="btn block" id="admin_chat_support">客服消息</button>
            <button class="btn block gray" id="admin_chat_groups">聊天社群</button>
          </div>
          <div class="admin-chat-main">
            <h4>千牛式接待面板</h4>
            <p>可在任意后台页面唤起。后续接入 WebSocket 后，可在此展示会话列表、聊天窗口、用户资料、订单与预约记录。</p>
          </div>
        </div>
      </div>
    </div>`;
  $$('.nav-item').forEach(el => el.onclick = () => { __module = el.dataset.k; renderLayout(); });
  $$('.nav-fav').forEach(btn => btn.onclick = (e) => { e.stopPropagation(); toggleNavFavorite(btn.dataset.fav); });
  $$('.nav-group-h[data-g]').forEach(el => el.onclick = () => toggleGroupCollapsed(el.dataset.g));
  $('#ad_out').onclick = async (e) => { e.preventDefault(); await api('/api/auth/logout', { method: 'POST' }); location.reload(); };
  $('#ad_pw').onclick = (e) => { e.preventDefault(); adminChangePw(); };
  $('#admin_chat_fab').onclick = () => $('#admin_chat_panel').classList.add('on');
  $('#admin_chat_close').onclick = () => $('#admin_chat_panel').classList.remove('on');
  $('#admin_chat_support').onclick = () => { $('#admin_chat_panel').classList.remove('on'); __module = 'support'; renderLayout(); };
  $('#admin_chat_groups').onclick = () => { $('#admin_chat_panel').classList.remove('on'); __module = 'chat'; renderLayout(); };
  if (MODS[__module]) MODS[__module]();
  else renderModulePlanning(__module);
}

function adminChangePw() {
  openSheet('修改我的密码', `
    <div class="form-row"><label>原密码</label><input id="ap_old" type="password"/></div>
    <div class="form-row"><label>新密码</label><input id="ap_new" type="password"/></div>
    <button class="btn block wave" id="ap_ok">保存</button>`, {
    onOpen: () => $('#ap_ok').onclick = async () => {
      const r = await api('/api/auth/admin/change-password', { method: 'POST', body: { oldPassword: $('#ap_old').value, newPassword: $('#ap_new').value } });
      toast(r.ok ? '修改成功' : r.msg);
      if (r.ok) closeSheet();
    }
  });
}

const MODS = {};
const M = () => document.getElementById('main');

function currentMenuName(key) {
  return MODULE_GROUPS.flatMap(g => g.items).find(m => m.key === key)?.name || '业务模块';
}

function renderModulePlanning(key) {
  const planning = {
    seat_monitor: ['集中展示大厅、双人包间、四人包间占用状态。', '线上预约与线下开单需要同源锁定，冲突进入预警列表。'],
    reports: ['展示当班营收、操作员业绩、线上线下合并营收与简易利润。', '列表统一支持时间筛选与 Excel 导出。'],
    logs: ['系统配置、管理员变更、高危操作永久留痕。', '资金明细与库存明细在对应业务模块独立查询。'],
    finance: ['仅记录经营成本与非订单类零散收支。', '订单营收禁止手动录入，避免重复核算。'],
    station_management: ['维护机位、包间、场地区域与可用状态。', '线下占用后同步锁定 App 预约时段。'],
    reservations: ['玩家线上预约进入待确认，运营确认后锁定机位。', '到店核销后一键生成正式消费订单。'],
    notification_config: ['统一管理新预约、客服消息、待审核内容、机位冲突提醒。', '同类预警 5 分钟内不重复弹窗。'],
    audit_config: ['统一控制帖子、评价、回复等内容是否进入人工审核。', '审核记录写入不可删除操作日志。'],
  };
  const rows = planning[key] || ['该模块已纳入新后台信息架构。', '后续可在不拆分线上线下数据源的前提下接入对应接口。'];
  M().innerHTML = `<div class="page-head">
      <div>
        <h2>${currentMenuName(key)}</h2>
        <p>结构化菜单已预留该业务边界，避免与现有模块混放。</p>
      </div>
    </div>
    <div class="card2 module-plan">
      <h3>模块落地边界</h3>
      <ul>${rows.map(x => `<li>${x}</li>`).join('')}</ul>
      <p class="muted">当前改造不新增后端接口，不拆分现有数据源，不影响既有保存与渲染逻辑。</p>
    </div>`;
}

// ===== 数据看板 =====
MODS.dashboard = async () => {
  const r = await api('/api/admin/dashboard');
  const s = r.stats;
  M().innerHTML = `
    <h2>📊 数据看板</h2>
    <div class="grid-cols">
      <div class="stat-box"><div class="n">${s.users}</div><div class="lb">注册用户</div></div>
      <div class="stat-box"><div class="n">${s.orders}</div><div class="lb">总订单数</div></div>
      <div class="stat-box"><div class="n">${s.pending_orders}</div><div class="lb">进行中订单</div></div>
      <div class="stat-box"><div class="n">${s.posts}</div><div class="lb">组队帖数</div></div>
      <div class="stat-box"><div class="n">${s.tournaments}</div><div class="lb">赛事数</div></div>
      <div class="stat-box"><div class="n">${s.coupons}</div><div class="lb">未使用优惠券</div></div>
      <div class="stat-box"><div class="n">¥${(s.balance_total / 100).toFixed(2)}</div><div class="lb">用户总余额</div></div>
      <div class="stat-box"><div class="n">${s.unread_support}</div><div class="lb">未读客服消息</div></div>
    </div>
    <div class="card2" style="margin-top:16px;">
      <h3 style="margin:0 0 10px;">🕒 最近操作日志</h3>
      <table class="tbl"><thead><tr><th>时间</th><th>管理员</th><th>操作</th><th>对象</th><th>详情</th></tr></thead>
      <tbody>${(r.recent_logs || []).map(l => `
        <tr><td>${new Date(l.created_at).toLocaleString()}</td><td>${l.admin_phone}</td><td>${l.action}</td><td>${l.target}</td><td style="max-width:280px;word-break:break-all;">${l.detail}</td></tr>`).join('')}</tbody></table>
    </div>`;
};

// ===== 全局设置（分类可视化） =====
const SETTINGS_CATEGORIES = [
  { key: 'brand_visual', name: '品牌视觉配置', desc: '统一管理站点识别、图片资产与主题观感。', fields: [
    ['site_title', '站点标题', 'text'],
    ['slogan', '主标语（GAME ON！）', 'text'],
    ['logo_url', '站点 Logo 图片', 'image'],
    ['mascot_url', '吉祥物图片（闲小鱼）', 'image'],
    ['favicon_url', '浏览器小图标', 'image'],
    ['banner_bg', '首页 Banner 背景图', 'image'],
    ['wechat_qr', '微信二维码（URL 或文字）', 'text'],
    ['theme_primary', '主色 #6397D8', 'color'],
    ['theme_bg', '背景色', 'color'],
    ['theme_gold', '会员金色', 'color'],
    ['radius_block', '区块圆角 px', 'number'],
    ['radius_button', '按钮圆角 px', 'number'],
    ['animation_enabled', '开启全站动画', 'switch'],
  ]},
  { key: 'business_params', name: '门店业务参数', desc: '门店资料、预约规则、机位数量与场地价格集中维护。', fields: [
    ['address', '门店地址', 'text'],
    ['service_phone', '客服电话', 'text'],
    ['business_hours', '营业时间', 'text'],
    ['level_rule', '等级统计规则 (consume/all)', 'text'],
    ['cancel_limit_per_month', '每月取消次数上限', 'number'],
    ['max_advance_days', '可预约提前天数', 'number'],
    ['overtime_release_minutes', '超时释放分钟', 'number'],
    ['seats_double_count', '双人包间数量', 'number'],
    ['seats_quad_count', '四人包间数量', 'number'],
    ['upload_max_kb', '单个上传文件大小上限 KB', 'number'],
    ['level_bronze', '升青铜', 'number'],
    ['level_silver', '升白银', 'number'],
    ['level_gold', '升黄金', 'number'],
    ['level_platinum', '升铂金', 'number'],
    ['level_diamond', '升钻石', 'number'],
    ['price_hall_normal', '大厅散客 元/时', 'number'],
    ['price_hall_member', '大厅会员 元/时', 'number'],
    ['price_hall_day_normal', '大厅日卡散客', 'number'],
    ['price_hall_day_member', '大厅日卡会员', 'number'],
    ['price_hall_night_normal', '大厅夜卡散客', 'number'],
    ['price_hall_night_member', '大厅夜卡会员', 'number'],
    ['price_double_normal', '双人包间散客', 'number'],
    ['price_double_member', '双人包间会员', 'number'],
    ['price_double_day_normal', '双人日卡散客', 'number'],
    ['price_double_day_member', '双人日卡会员', 'number'],
    ['price_double_night_normal', '双人夜卡散客', 'number'],
    ['price_double_night_member', '双人夜卡会员', 'number'],
    ['price_quad_normal', '四人包间散客', 'number'],
    ['price_quad_member', '四人包间会员', 'number'],
    ['price_quad_day_normal', '四人日卡散客', 'number'],
    ['price_quad_day_member', '四人日卡会员', 'number'],
    ['price_quad_night_normal', '四人夜卡散客', 'number'],
    ['price_quad_night_member', '四人夜卡会员', 'number'],
    ['price_boardgame_normal', '桌游散客', 'number'],
    ['price_boardgame_member', '桌游会员', 'number'],
    ['price_match_normal', '参赛散客', 'number'],
    ['price_match_member', '参赛会员', 'number'],
  ]},
  { key: 'copy_config', name: '文案配置', desc: '前台 App 首页、社区、游戏库、消息中心与底部导航文案。', fields: [
    ['icp', '备案信息', 'text'],
    ['footer_slogan', '底部副标语', 'text'],
    ['footer_qr_desc', '底部二维码描述', 'text'],
    ['home_banner_title', 'Banner 主标题', 'text'],
    ['home_banner_desc', 'Banner 副标题', 'text'],
    ['home_banner_btn', 'Banner 按钮文案', 'text'],
    ['section_home_store_title', '「关于门店」板块标题', 'text'],
    ['section_home_prices_title', '「场地价目」标题', 'text'],
    ['section_home_prices_note', '价目板块右上角说明', 'text'],
    ['section_home_prices_footnote', '价目板块底部脚注', 'text'],
    ['section_home_hotgames_title', '「热门游戏」标题', 'text'],
    ['section_home_tours_title', '「赛事活动」标题', 'text'],
    ['section_home_reviews_title', '「顾客评价」标题', 'text'],
    ['section_home_gallery_title', '「门店实拍」标题', 'text'],
    ['section_community_posts_title', '「组队帖子」Tab 标题', 'text'],
    ['section_community_match_title', '「智能匹配」Tab 标题', 'text'],
    ['section_community_match_desc', '智能匹配页说明文字', 'textarea'],
    ['section_games_title', '游戏库页面标题', 'text'],
    ['section_games_categories', '分类列表（逗号分隔）', 'text'],
    ['section_me_chat_title', '消息中心标题', 'text'],
    ['recharge_footer_text', '充值中心底部文案', 'textarea'],
    ['chat_notice', '首次进入消息中心提示', 'textarea'],
    ['user_chat_notice', '玩家私聊合规提示', 'textarea'],
    ['tab_home', '首页 Tab 文字', 'text'],
    ['tab_community', '社区 Tab 文字', 'text'],
    ['tab_games', '游戏库 Tab 文字', 'text'],
    ['tab_me', '「我」 Tab 文字', 'text'],
    ['fab_post_text', '发帖悬浮按钮图标', 'text'],
    ['fab_support_text', '客服悬浮按钮图标', 'text'],
  ]},
  { key: 'feature_switches', name: '功能开关', desc: '预约、匹配、内容与首页板块开关集中管理。', fields: [
    ['maintenance', '维护模式（关闭全站）', 'switch'],
    ['booking_enabled', '预约总开关', 'switch'],
    ['match_enabled', '智能匹配开关', 'switch'],
    ['birthday_coupon_enabled', '生日券自动发放', 'switch'],
    ['section_home_store_enabled', '显示「关于门店」板块', 'switch'],
    ['section_home_prices_enabled', '显示「场地价目」板块', 'switch'],
    ['section_home_hotgames_enabled', '显示「热门游戏」板块', 'switch'],
    ['section_home_tours_enabled', '显示「赛事活动」板块', 'switch'],
    ['section_home_reviews_enabled', '显示「顾客评价」板块', 'switch'],
    ['section_home_gallery_enabled', '显示「门店实拍」板块', 'switch'],
    ['section_community_reply_enabled', '开启帖子评论回复功能', 'switch'],
    ['section_community_user_chat_enabled', '开启玩家之间私聊', 'switch'],
  ]},
];

function settingLabel(k, label) {
  // 结构化改造：页面只展示中文名，英文配置键通过悬浮提示查看
  return `<label class="setting-label"><span>${label}</span><em>${k}</em></label>`;
}

function renderSettingField(k, label, type, val) {
  val = (val ?? '').toString();
  const attr = `data-k="${k}"`;
  if (type === 'switch') {
    const on = val === '1';
    return `<div class="form-row">${settingLabel(k, label)}
      <label class="sw-toggle"><input type="checkbox" ${attr} ${on ? 'checked' : ''}/> <span>${on ? '已启用' : '已关闭'}</span></label></div>`;
  }
  if (type === 'color') {
    return `<div class="form-row">${settingLabel(k, label)}
      <div style="display:flex;gap:6px;"><input type="color" ${attr} value="${val || '#6397D8'}" style="width:52px;padding:2px;"/>
      <input class="s-mirror" data-mirror="${k}" value="${val}" placeholder="或输入颜色代码"/></div></div>`;
  }
  if (type === 'image') {
    return `<div class="form-row">${settingLabel(k, label)}
      <div class="s-imgrow">
        <div class="s-imgprev">${val ? `<img src="${val}" onerror="this.style.opacity=.2"/>` : '<span>无</span>'}</div>
        <div style="flex:1;">
          <input ${attr} value="${val.replace(/"/g, '&quot;')}" placeholder="图片URL / 上传后自动填入"/>
          <div style="display:flex;gap:6px;margin-top:4px;">
            <button type="button" class="btn mini" onclick="pickUploadFor('${k}','${k.split('_')[0]}')">🖼 素材库</button>
            <button type="button" class="btn mini gray" onclick="triggerUpload('${k}','${k.split('_')[0]}')">📤 上传新图</button>
          </div>
        </div>
      </div></div>`;
  }
  if (type === 'textarea') {
    return `<div class="form-row">${settingLabel(k, label)}
      <textarea ${attr}>${val}</textarea></div>`;
  }
  if (type === 'number') {
    return `<div class="form-row">${settingLabel(k, label)}
      <input type="number" ${attr} value="${val}"/></div>`;
  }
  return `<div class="form-row">${settingLabel(k, label)}
    <input ${attr} value="${val.replace(/"/g, '&quot;')}"/></div>`;
}

MODS.settings = async () => {
  const r = await api('/api/admin/settings');
  const s = r.settings;
  let curCat = window.__lastSettingCat || SETTINGS_CATEGORIES[0].key;
  const drawTabs = () => `<div class="setting-side-menu">${SETTINGS_CATEGORIES.map(c => `
    <div class="cat-t ${c.key === curCat ? 'active' : ''}" data-c="${c.key}">
      <b>${c.name}</b>
      <span>${c.fields.length} 项配置</span>
    </div>`).join('')}</div>`;
  const drawFields = () => {
    const cat = SETTINGS_CATEGORIES.find(c => c.key === curCat);
    return `<div class="setting-card-head">
        <div>
          <h3>${cat.name}</h3>
          <p>${cat.desc || '保持线上 App 与后台配置同源同步。'}</p>
        </div>
        <span>${cat.fields.length} 项</span>
      </div>
      <div class="settings-grid">${cat.fields.map(([k, l, t]) => renderSettingField(k, l, t, s[k])).join('')}</div>`;
  };
  M().innerHTML = `<div class="page-head">
      <div>
        <h2>⚙️ 全局设置</h2>
        <p>左侧分类定位配置项，右侧表单维护品牌、业务参数、文案与功能开关。</p>
      </div>
    </div>
    <div class="settings-layout">
      ${drawTabs()}
      <div class="card2 settings-panel" id="sv_body">${drawFields()}</div>
    </div>
    <div class="settings-savebar">
      <button class="btn wave" id="sv_save">💾 保存当前分类</button>
      <button class="btn gray" id="sv_save_all">全部保存</button>
    </div>`;
  $$('.cat-t').forEach(el => el.onclick = () => {
    curCat = window.__lastSettingCat = el.dataset.c;
    $$('.cat-t').forEach(x => x.classList.toggle('active', x.dataset.c === curCat));
    $('#sv_body').innerHTML = drawFields();
    bindColorMirrors();
  });
  const collect = () => {
    const body = {};
    $$('#sv_body [data-k]').forEach(i => {
      if (i.type === 'checkbox') body[i.dataset.k] = i.checked ? '1' : '0';
      else body[i.dataset.k] = i.value;
    });
    return body;
  };
  $('#sv_save').onclick = async () => {
    const r = await api('/api/admin/settings', { method: 'POST', body: collect() });
    toast(r.ok ? '本类设置已保存' : '失败');
    if (r.ok) fetchSettings();
  };
  $('#sv_save_all').onclick = async () => {
    // 收集所有分类中当前显示的字段（只能拿当前分类，因为其他分类未渲染），要 fetch 一遍全部
    // 简化：全部字段一遍循环所有分类做 patch
    const patch = {};
    SETTINGS_CATEGORIES.forEach(c => c.fields.forEach(([k]) => {
      // 若当前分类有值，取当前；否则跳过（避免覆盖）
      const el = document.querySelector('[data-k="' + k + '"]');
      if (el) {
        if (el.type === 'checkbox') patch[k] = el.checked ? '1' : '0';
        else patch[k] = el.value;
      }
    }));
    const r2 = await api('/api/admin/settings', { method: 'POST', body: patch });
    toast(r2.ok ? '已保存' : '失败');
    if (r2.ok) fetchSettings();
  };
  bindColorMirrors();
};

function bindColorMirrors() {
  $$('input[type=color][data-k]').forEach(inp => {
    inp.oninput = () => {
      const m = document.querySelector('[data-mirror="' + inp.dataset.k + '"]');
      if (m) m.value = inp.value;
    };
  });
  $$('input.s-mirror').forEach(inp => {
    inp.oninput = () => {
      const c = document.querySelector('input[type=color][data-k="' + inp.dataset.mirror + '"]');
      if (c && /^#[0-9a-fA-F]{6}$/.test(inp.value)) c.value = inp.value;
    };
  });
  $$('.sw-toggle input[type=checkbox]').forEach(cb => {
    cb.onchange = () => { const t = cb.parentElement.querySelector('span'); if (t) t.textContent = cb.checked ? '已启用' : '已关闭'; };
  });
}

// 通用上传/图片选择器
window.triggerUpload = (targetKey, purpose = 'general') => {
  const f = document.createElement('input');
  f.type = 'file'; f.accept = 'image/*';
  f.onchange = async () => {
    if (!f.files[0]) return;
    const fd = new FormData();
    fd.append('file', f.files[0]);
    fd.append('purpose', purpose);
    toast('上传中...');
    const r = await fetch('/api/uploads', { method: 'POST', body: fd, credentials: 'same-origin' });
    const j = await r.json();
    if (!j.ok) return toast(j.msg || '上传失败');
    const t = document.querySelector('[data-k="' + targetKey + '"]');
    if (t) { t.value = j.url; t.dispatchEvent(new Event('input')); }
    toast('已上传，请点保存');
    // 更新预览
    const row = t?.closest('.form-row'); const pv = row?.querySelector('.s-imgprev');
    if (pv) pv.innerHTML = `<img src="${j.url}"/>`;
  };
  f.click();
};

window.pickUploadFor = async (targetKey, purpose = '') => {
  const r = await api('/api/admin/uploads' + (purpose ? '?purpose=' + purpose : ''));
  const list = r.list || [];
  const html = `
    <p style="color:var(--text-dim);font-size:12px;">共 ${list.length} 张，点击选择</p>
    <div class="upload-grid">
      ${list.map(u => `<div class="up-cell" onclick="chooseUpload('${targetKey}','${u.url}')">
        <img src="${u.url}"/><div class="p">${u.purpose}</div>
      </div>`).join('') || '<p style="color:var(--text-dim);">暂无素材，先上传吧</p>'}
    </div>
    <button class="btn block" onclick="triggerUpload('${targetKey}','${purpose}');closeSheet()">📤 上传新图</button>`;
  openSheet('选择图片素材', html);
};
window.chooseUpload = (key, url) => {
  const t = document.querySelector('[data-k="' + key + '"]');
  if (t) t.value = url;
  const row = t?.closest('.form-row'); const pv = row?.querySelector('.s-imgprev');
  if (pv) pv.innerHTML = `<img src="${url}"/>`;
  closeSheet(); toast('已选择，请点保存');
};

// ===== 图片素材库 =====
MODS.uploads = async () => {
  const cats = ['', 'avatar', 'mascot', 'logo', 'banner', 'favicon', 'game', 'gallery', 'general'];
  const cur = window.__uploadCat || '';
  const list = (await api('/api/admin/uploads' + (cur ? '?purpose=' + cur : ''))).list || [];
  M().innerHTML = `<h2>🖼 图片素材库</h2>
    <p style="color:var(--text-dim);">本地上传，永久保存于 <code>/public/uploads/</code>；后台可复用到吉祥物、游戏封面、图集、Banner 等。</p>
    <div class="filter-bar">
      <label>分类：</label>
      <select id="up_cat">${cats.map(c => `<option value="${c}" ${c === cur ? 'selected' : ''}>${c || '全部'}</option>`).join('')}</select>
      <button class="btn mini" onclick="uploadNew()">📤 上传新图</button>
    </div>
    <div class="upload-grid" style="margin-top:10px;">
      ${list.map(u => `<div class="up-cell">
        <img src="${u.url}"/>
        <div class="p">${u.purpose} · ${(u.size/1024).toFixed(0)}KB</div>
        <div class="acts">
          <button class="btn mini gray" onclick="navigator.clipboard.writeText('${u.url}');toast('已复制URL')">复制</button>
          <button class="btn mini danger" onclick="delUpload(${u.id})">删</button>
        </div>
      </div>`).join('') || '<p style="color:var(--text-dim);">暂无</p>'}
    </div>`;
  $('#up_cat').onchange = e => { window.__uploadCat = e.target.value; MODS.uploads(); };
};
window.uploadNew = () => {
  const cat = window.__uploadCat || 'general';
  const f = document.createElement('input');
  f.type = 'file'; f.accept = 'image/*';
  f.onchange = async () => {
    if (!f.files[0]) return;
    const fd = new FormData();
    fd.append('file', f.files[0]);
    fd.append('purpose', cat === '' ? 'general' : cat);
    const r = await fetch('/api/uploads', { method: 'POST', body: fd, credentials: 'same-origin' });
    const j = await r.json();
    toast(j.ok ? '已上传' : j.msg);
    if (j.ok) MODS.uploads();
  };
  f.click();
};
window.delUpload = async (id) => {
  if (!confirm('删除该图片及物理文件？')) return;
  const r = await api('/api/uploads/' + id, { method: 'DELETE' });
  toast(r.ok ? '已删除' : r.msg);
  MODS.uploads();
};

// ===== 栏目配置 =====
MODS.sections = async () => {
  const page = window.__secPage || '';
  const kind = window.__secKind || '';
  const q = new URLSearchParams({ page, kind });
  const r = await api('/api/admin/sections?' + q);
  const list = r.list || [];
  M().innerHTML = `<h2>🧩 栏目配置 <span style="font-size:12px;color:var(--text-dim);font-weight:400;">文字、图片、顺序、启用/隐藏均可维护</span></h2>
    <div class="filter-bar">
      <select id="sec_page">
        ${['','home','games','community','snacks','tournaments'].map(x => `<option value="${x}" ${x===page?'selected':''}>${x || '全部页面'}</option>`).join('')}
      </select>
      <select id="sec_kind">
        ${['','nav','carousel','section','shortcut'].map(x => `<option value="${x}" ${x===kind?'selected':''}>${x || '全部类型'}</option>`).join('')}
      </select>
      <button class="btn mini" onclick="editSection()">+ 新增栏目</button>
    </div>
    <div class="card2"><table class="tbl"><thead><tr><th>ID</th><th>页面</th><th>类型</th><th>Key</th><th>图片</th><th>标题</th><th>副文案</th><th>跳转</th><th>排序</th><th>启用</th><th>操作</th></tr></thead>
      <tbody>${list.map(s => `<tr>
        <td>${s.id}</td><td>${s.page}</td><td>${s.kind}</td><td>${s.section_key || ''}</td>
        <td style="font-size:22px;">${((s.image || '').startsWith('/') || /^https?:/i.test(s.image || '')) ? `<img src="${s.image}" style="width:42px;height:32px;object-fit:cover;border-radius:8px;"/>` : (s.image || '')}</td>
        <td>${s.title}</td><td>${s.subtitle || ''}</td><td>${s.href || ''}</td><td>${s.order_no}</td><td>${s.enabled ? '✅' : '❌'}</td>
        <td class="actions">
          <button class="btn mini gray" onclick='editSection(${JSON.stringify(s).replace(/'/g,"&#39;")})'>编辑</button>
          <button class="btn mini danger" onclick="delSection(${s.id})">删除</button>
        </td></tr>`).join('')}</tbody></table></div>`;
  $('#sec_page').onchange = e => { window.__secPage = e.target.value; MODS.sections(); };
  $('#sec_kind').onchange = e => { window.__secKind = e.target.value; MODS.sections(); };
};
window.editSection = (s = {}) => {
  openSheet(s.id ? '编辑栏目' : '新增栏目', `
    <div class="form-row"><label>页面</label><input id="sc_page" value="${s.page || 'games'}" placeholder="home/games/community/snacks/tournaments"/></div>
    <div class="form-row"><label>类型</label><select id="sc_kind">
      ${['nav','carousel','section','shortcut'].map(k => `<option value="${k}" ${s.kind===k?'selected':''}>${k}</option>`).join('')}
    </select></div>
    <div class="form-row"><label>栏目 Key</label><input id="sc_key" value="${s.section_key || ''}" placeholder="rank/tournaments/guides..."/></div>
    <div class="form-row"><label>标题文字</label><input id="sc_title" value="${s.title || ''}"/></div>
    <div class="form-row"><label>副文案</label><input id="sc_sub" value="${s.subtitle || ''}"/></div>
    <div class="form-row"><label>栏目图片（emoji 或 URL）</label>
      <input id="sc_img" data-k="sc_img" value="${s.image || ''}"/>
      <div style="display:flex;gap:6px;margin-top:4px;">
        <button type="button" class="btn mini" onclick="triggerUpload('sc_img','banner')">上传图片</button>
        <button type="button" class="btn mini gray" onclick="pickUploadFor('sc_img','banner')">素材库</button>
      </div>
    </div>
    <div class="form-row"><label>跳转/动作</label><input id="sc_href" value="${s.href || ''}" placeholder="#rank / #tournaments / /games"/></div>
    <div class="form-row"><label>排序（越小越靠前）</label><input id="sc_order" type="number" value="${s.order_no || 0}"/></div>
    <div class="form-row"><label><input type="checkbox" id="sc_en" ${s.enabled !== 0 ? 'checked' : ''}/> 启用</label></div>
    <button class="btn block wave" id="sc_ok">保存栏目</button>`, {
    onOpen: () => $('#sc_ok').onclick = async () => {
      const r = await api('/api/admin/sections', { method: 'POST', body: {
        id: s.id, page: $('#sc_page').value, kind: $('#sc_kind').value, section_key: $('#sc_key').value,
        title: $('#sc_title').value, subtitle: $('#sc_sub').value, image: $('#sc_img').value,
        href: $('#sc_href').value, order_no: +$('#sc_order').value, enabled: $('#sc_en').checked ? 1 : 0
      } });
      toast(r.ok ? '已保存' : r.msg); if (r.ok) { closeSheet(); MODS.sections(); }
    }
  });
};
window.delSection = async (id) => {
  if (!confirm('删除该栏目？')) return;
  const r = await api('/api/admin/sections/' + id, { method: 'DELETE' });
  toast(r.ok ? '已删除' : r.msg);
  MODS.sections();
};

// ===== 帖子回复管理 =====
MODS.replies = async () => {
  const rep = await api('/api/admin/community/replies');
  const app = await api('/api/admin/community/applies');
  M().innerHTML = `<h2>📝 帖子回复 & 应征管理</h2>
    <div class="card2"><h3>💬 帖子评论 (${rep.list.length})</h3>
      <table class="tbl"><thead><tr><th>时间</th><th>发帖游戏</th><th>用户</th><th>内容</th><th>操作</th></tr></thead>
      <tbody>${rep.list.map(r => `<tr>
        <td>${new Date(r.created_at).toLocaleString()}</td>
        <td>${r.post_game || ''}</td>
        <td>${r.phone} ${r.nickname || ''}</td>
        <td style="max-width:400px;">${r.deleted ? '<span style="color:#c33;">[已删除]</span>' : r.content}</td>
        <td>${r.deleted ? '' : `<button class="btn mini danger" onclick="delReplyAdmin(${r.id})">删除</button>`}</td>
      </tr>`).join('')}</tbody></table></div>
    <div class="card2"><h3>🎯 应征记录 (${app.list.length})</h3>
      <table class="tbl"><thead><tr><th>时间</th><th>发帖人</th><th>应征人</th><th>游戏</th><th>留言</th><th>状态</th><th>操作</th></tr></thead>
      <tbody>${app.list.map(a => `<tr>
        <td>${new Date(a.created_at).toLocaleString()}</td>
        <td>${a.poster_phone || ''} ${a.poster_nick || ''}</td>
        <td>${a.phone} ${a.nickname || ''}</td>
        <td>${a.game_name || ''}</td>
        <td style="max-width:280px;">${a.message || ''}</td>
        <td>${a.status || 'pending'}${a.read_by_owner ? '' : ' 🔴'}</td>
        <td><button class="btn mini danger" onclick="delApplyAdmin(${a.id})">删除</button></td>
      </tr>`).join('')}</tbody></table></div>`;
};
window.delReplyAdmin = async (id) => {
  await api('/api/admin/community/replies/' + id + '/delete', { method: 'POST' });
  MODS.replies();
};
window.delApplyAdmin = async (id) => {
  if (!confirm('删除应征记录？')) return;
  await api('/api/admin/community/applies/' + id, { method: 'DELETE' });
  MODS.replies();
};

// ===== 公告弹窗 =====
MODS.announcements = async () => {
  const r = await api('/api/admin/announcements');
  M().innerHTML = `<h2>📢 公告弹窗</h2>
    <button class="btn wave" onclick="editAnn()">+ 新增公告</button>
    <div class="card2" style="margin-top:12px;">
      <table class="tbl"><thead><tr><th>类型</th><th>内容</th><th>页面</th><th>频率</th><th>启用</th><th>操作</th></tr></thead>
      <tbody>${(r.list || []).map(a => `
        <tr><td>${a.kind === 'scroll' ? '滚动' : '弹窗'}</td>
        <td style="max-width:300px;">${a.content}</td>
        <td>${a.pages}</td><td>${a.frequency}</td><td>${a.enabled ? '✅' : '❌'}</td>
        <td class="actions">
          <button class="btn mini gray" onclick='editAnn(${JSON.stringify(a).replace(/'/g,"&#39;")})'>编辑</button>
          <button class="btn mini danger" onclick="delAnn(${a.id})">删除</button>
        </td></tr>`).join('')}</tbody></table>
    </div>`;
};
window.editAnn = (a = {}) => {
  openSheet(a.id ? '编辑公告' : '新增公告', `
    <div class="form-row"><label>类型</label>
      <select id="an_kind"><option value="scroll" ${a.kind==='scroll'?'selected':''}>顶部滚动公告</option>
      <option value="popup" ${a.kind==='popup'?'selected':''}>弹窗公告</option></select></div>
    <div class="form-row"><label>内容</label><textarea id="an_content">${a.content || ''}</textarea></div>
    <div class="form-row"><label>生效页面 (all 或 home,community,games,me)</label>
      <input id="an_pages" value="${a.pages || 'all'}"/></div>
    <div class="form-row" style="display:flex;gap:8px;">
      <div style="flex:1;"><label>宽(px)</label><input id="an_w" type="number" value="${a.width || 340}"/></div>
      <div style="flex:1;"><label>高(px)</label><input id="an_h" type="number" value="${a.height || 200}"/></div>
    </div>
    <div class="form-row" style="display:flex;gap:8px;">
      <div style="flex:1;"><label>开始时间戳(0=永久)</label><input id="an_s" type="number" value="${a.start_at || 0}"/></div>
      <div style="flex:1;"><label>结束时间戳(0=永久)</label><input id="an_e" type="number" value="${a.end_at || 0}"/></div>
    </div>
    <div class="form-row"><label>弹出频率</label>
      <select id="an_freq"><option value="once" ${a.frequency==='once'?'selected':''}>本次会话一次</option>
      <option value="daily" ${a.frequency==='daily'?'selected':''}>每日一次</option>
      <option value="always" ${a.frequency==='always'?'selected':''}>每次进入</option></select></div>
    <div class="form-row"><label><input type="checkbox" id="an_cls" ${a.closable !== 0 ? 'checked' : ''}/> 可关闭</label></div>
    <div class="form-row"><label><input type="checkbox" id="an_en" ${a.enabled !== 0 ? 'checked' : ''}/> 启用</label></div>
    <button class="btn block wave" id="an_ok">保存</button>`, {
    onOpen: () => $('#an_ok').onclick = async () => {
      const body = { id: a.id, kind: $('#an_kind').value, content: $('#an_content').value, pages: $('#an_pages').value,
        width: +$('#an_w').value, height: +$('#an_h').value, start_at: +$('#an_s').value, end_at: +$('#an_e').value,
        frequency: $('#an_freq').value, closable: $('#an_cls').checked ? 1 : 0, enabled: $('#an_en').checked ? 1 : 0 };
      const r = await api('/api/admin/announcements', { method: 'POST', body });
      toast(r.ok ? '已保存' : '失败'); if (r.ok) { closeSheet(); MODS.announcements(); }
    }
  });
};
window.delAnn = async (id) => {
  if (!confirm('确认删除？')) return;
  await api('/api/admin/announcements/' + id, { method: 'DELETE' });
  MODS.announcements();
};

// ===== 用户管理 =====
MODS.users = async () => {
  M().innerHTML = `<h2>👥 用户管理</h2>
    <div class="filter-bar">
      <input id="uf_kw" placeholder="搜索手机号/昵称"/>
      <select id="uf_lv"><option value="">全部等级</option>
        ${['normal', 'member', 'bronze', 'silver', 'gold', 'platinum', 'diamond'].map(l => `<option value="${l}">${levelText(l)}</option>`).join('')}</select>
      <label><input type="checkbox" id="uf_bl"/> 仅黑名单</label>
      <button class="btn mini" onclick="loadUsers()">筛选</button>
      <a class="btn mini gray" href="/api/admin/users/export/all" target="_blank">导出Excel</a>
    </div>
    <div class="card2"><table class="tbl" id="utb"></table></div>`;
  loadUsers();
};
window.loadUsers = async () => {
  const q = new URLSearchParams({ keyword: $('#uf_kw').value, level: $('#uf_lv').value, blacklist: $('#uf_bl').checked ? '1' : '' });
  const r = await api('/api/admin/users?' + q);
  $('#utb').innerHTML = `<thead><tr><th>ID</th><th>手机</th><th>昵称</th><th>等级</th><th>余额</th><th>累计消费</th><th>黑名单</th><th>操作</th></tr></thead>
    <tbody>${(r.list || []).map(u => `<tr>
      <td>${u.id}</td><td>${u.phone}</td><td>${u.nickname || ''}</td>
      <td>${levelText(u.level)}</td>
      <td>¥${(u.balance / 100).toFixed(2)}</td>
      <td>¥${(u.consume_total / 100).toFixed(2)}</td>
      <td>${u.is_blacklist ? '🚫' : ''}</td>
      <td class="actions">
        <button class="btn mini" onclick="viewUser(${u.id})">详情</button>
        <button class="btn mini gray" onclick="adjBal(${u.id})">调余额</button>
        <button class="btn mini gray" onclick="rechargeUser(${u.id})">充值</button>
        <button class="btn mini gray" onclick="resetPw(${u.id})">重置密码</button>
        <button class="btn mini ${u.is_blacklist ? '' : 'danger'}" onclick="tglBl(${u.id},${u.is_blacklist})">${u.is_blacklist ? '解封' : '拉黑'}</button>
      </td></tr>`).join('')}</tbody>`;
};
window.viewUser = async (id) => {
  const r = await api('/api/admin/users/' + id);
  if (!r.ok) return toast(r.msg);
  const u = r.user;
  const html = `
    <div class="card2"><b>${u.nickname || u.phone}</b> · ${u.phone} · ${levelText(u.level)} · 余额 ¥${(u.balance / 100).toFixed(2)} · 累计消费 ¥${(u.consume_total / 100).toFixed(2)}</div>
    <div class="card2"><h3>🎫 优惠券 (${r.coupons.length})</h3><table class="tbl"><tr><th>名称</th><th>状态</th><th>过期</th><th></th></tr>
    ${r.coupons.map(c => `<tr><td>${c.name}</td><td>${c.status}</td><td>${new Date(c.expire_at).toLocaleDateString()}</td>
    <td>${c.status === 'unused' ? `<button class="btn mini danger" onclick="voidCoupon(${c.id},${u.id})">作废</button>` : ''}</td></tr>`).join('')}</table></div>
    <div class="card2"><h3>📋 订单 (${r.orders.length})</h3><div style="max-height:200px;overflow:auto;">${r.orders.map(o =>
      `<div style="font-size:13px;padding:4px 0;border-bottom:1px dashed var(--line);">#${o.id} ${o.seat_type} ${o.status} ¥${(o.total_fee / 100).toFixed(2)} · ${new Date(o.start_time).toLocaleString()}</div>`).join('') || '暂无'}</div></div>
    <div class="card2"><h3>🏆 参赛记录 (${r.tournaments.length})</h3><div>${r.tournaments.map(t => `<div style="font-size:13px;padding:4px 0;">#${t.id} 赛事${t.tournament_id} ${t.status} 战绩:${t.score || '-'}</div>`).join('') || '暂无'}</div></div>
    <div class="card2"><h3>💬 组队帖 (${r.posts.length})</h3><div>${r.posts.map(p => `<div style="font-size:13px;padding:4px 0;">#${p.id} ${p.game_name} ${p.status}</div>`).join('') || '暂无'}</div></div>
    <div class="card2"><h3>🤝 匹配记录 (${r.matches.length})</h3><div>${r.matches.map(m => `<div style="font-size:13px;padding:4px 0;">#${m.id} ${m.game_name} ${m.status}</div>`).join('') || '暂无'}</div></div>
    <div class="card2"><h3>⭐ 游戏收藏 (${r.favorites.length})</h3><div>${r.favorites.map(g => g.name).join('、') || '暂无'}</div></div>
    <div class="card2"><h3>💰 收支流水 (${r.balance_logs.length})</h3><div style="max-height:260px;overflow:auto;"><table class="tbl">
      <tr><th>时间</th><th>金额</th><th>类型</th><th>操作人</th><th>备注</th></tr>
      ${r.balance_logs.map(b => `<tr><td>${new Date(b.created_at).toLocaleString()}</td>
      <td style="color:${b.amount > 0 ? '#3aa96b' : '#c33'};">${(b.amount / 100).toFixed(2)}</td>
      <td>${b.type}</td><td>${b.operator}</td><td>${b.remark}</td></tr>`).join('')}</table></div></div>`;
  openSheet('用户详情 · ' + u.phone, html);
};
window.adjBal = async (id) => {
  openSheet('调整余额（记录不可删除）', `
    <div class="form-row"><label>金额（元，正=增加，负=扣减）</label><input id="ab_amt" type="number" step="0.01"/></div>
    <div class="form-row"><label>操作备注（必填）</label><textarea id="ab_r" placeholder="例：门店线下现金充值 / 客诉补偿..."></textarea></div>
    <button class="btn block wave" id="ab_ok">确认调整</button>`, {
    onOpen: () => $('#ab_ok').onclick = async () => {
      const r = await api('/api/admin/users/' + id + '/adjust-balance', { method: 'POST', body: { amount: +$('#ab_amt').value, remark: $('#ab_r').value } });
      toast(r.ok ? '完成，当前余额 ¥' + (r.balance / 100).toFixed(2) : r.msg);
      if (r.ok) { closeSheet(); loadUsers(); }
    }
  });
};
window.rechargeUser = async (id) => {
  openSheet('线下充值 · 门店记账', `
    <div class="form-row"><label>充值金额（元）</label><input id="rc_amt" type="number" step="1"/></div>
    <div class="form-row"><label>赠送金额（元，可选）</label><input id="rc_bn" type="number" step="1" value="0"/></div>
    <div class="form-row"><label>备注</label><input id="rc_r" placeholder="例：现金/微信/支付宝线下"/></div>
    <button class="btn block wave" id="rc_ok">确认充值</button>`, {
    onOpen: () => $('#rc_ok').onclick = async () => {
      const r = await api('/api/admin/users/' + id + '/recharge', { method: 'POST', body: { amount: +$('#rc_amt').value, bonus: +$('#rc_bn').value, remark: $('#rc_r').value } });
      toast(r.ok ? '充值成功' : r.msg);
      if (r.ok) { closeSheet(); loadUsers(); }
    }
  });
};
window.resetPw = async (id) => {
  const np = prompt('输入新密码（≥6位，默认123456）', '123456');
  if (!np) return;
  const r = await api('/api/admin/users/' + id + '/reset-password', { method: 'POST', body: { newPassword: np } });
  toast(r.ok ? '密码已重置为：' + r.newPassword : r.msg);
};
window.tglBl = async (id, cur) => {
  const r = await api('/api/admin/users/' + id + '/blacklist', { method: 'POST', body: { flag: !cur } });
  toast(r.ok ? '已更新' : '失败'); loadUsers();
};
window.voidCoupon = async (id) => {
  if (!confirm('作废该券？')) return;
  const r = await api('/api/admin/coupons/void/' + id, { method: 'POST' });
  toast(r.ok ? '已作废' : '失败');
};

// ===== 管理员账号 =====
MODS.admins = async () => {
  const r = await api('/api/admin/admins');
  M().innerHTML = `<h2>🛡 管理员账号管理</h2>
    ${__admin.role === 'super' ? `<button class="btn wave" onclick="addAdmin()">+ 新增管理员</button>` : '<p style="color:var(--text-dim);">仅超级管理员可新增/删除</p>'}
    <div class="card2" style="margin-top:10px;"><table class="tbl"><thead><tr><th>ID</th><th>手机</th><th>姓名</th><th>角色</th><th>创建时间</th><th>操作</th></tr></thead>
      <tbody>${r.list.map(a => `<tr>
        <td>${a.id}</td><td>${a.phone}</td><td>${a.name || ''}</td><td>${a.role === 'super' ? '👑超级' : '普通'}</td>
        <td>${new Date(a.created_at).toLocaleString()}</td>
        <td class="actions">
          <button class="btn mini gray" onclick="resetAdminPw(${a.id})">改密码</button>
          ${__admin.role === 'super' && a.id !== __admin.id ? `<button class="btn mini danger" onclick="delAdmin(${a.id})">删除</button>` : ''}
        </td></tr>`).join('')}</tbody></table></div>`;
};
window.addAdmin = () => {
  openSheet('新增管理员', `
    <div class="form-row"><label>手机号</label><input id="na_p"/></div>
    <div class="form-row"><label>初始密码</label><input id="na_pw" type="password"/></div>
    <div class="form-row"><label>姓名</label><input id="na_n"/></div>
    <button class="btn block wave" id="na_ok">创建</button>`, {
    onOpen: () => $('#na_ok').onclick = async () => {
      const r = await api('/api/admin/admins', { method: 'POST', body: { phone: $('#na_p').value, password: $('#na_pw').value, name: $('#na_n').value } });
      toast(r.ok ? '已创建' : r.msg); if (r.ok) { closeSheet(); MODS.admins(); }
    }
  });
};
window.resetAdminPw = async (id) => {
  const np = prompt('输入新密码（≥6位）');
  if (!np) return;
  const r = await api('/api/admin/admins/' + id + '/password', { method: 'POST', body: { newPassword: np } });
  toast(r.ok ? '密码已更新' : r.msg);
};
window.delAdmin = async (id) => {
  if (!confirm('确认删除该管理员？')) return;
  const r = await api('/api/admin/admins/' + id, { method: 'DELETE' });
  toast(r.ok ? '已删除' : r.msg); MODS.admins();
};

// ===== 游戏库 =====
MODS.games = async () => {
  const r = await api('/api/admin/games');
  M().innerHTML = `<h2>🎮 游戏库管理</h2>
    <div class="filter-bar"><button class="btn wave" onclick="editGame()">+ 新增游戏</button><button class="btn gray" onclick="openExcelImportGuide('游戏库')">Excel批量导入</button></div>
    <div class="card2" style="margin-top:10px;"><table class="tbl"><thead><tr><th>ID</th><th>封面</th><th>名称</th><th>分类</th><th>点赞</th><th>倒赞</th><th>操作</th></tr></thead>
      <tbody>${r.list.map(g => `<tr>
        <td>${g.id}</td><td style="font-size:22px;">${g.cover || '🎮'}</td><td>${g.name}</td><td>${g.category}</td>
        <td>${g.likes}</td><td>${g.dislikes}</td>
        <td class="actions">
          <button class="btn mini gray" onclick='editGame(${JSON.stringify(g).replace(/'/g,"&#39;")})'>编辑</button>
          <button class="btn mini danger" onclick="delGame(${g.id})">删除</button>
        </td></tr>`).join('')}</tbody></table></div>`;
};
window.editGame = (g = {}) => {
  openSheet(g.id ? '编辑游戏' : '新增游戏', `
    <div class="form-row"><label>名称</label><input id="gm_n" value="${g.name || ''}"/></div>
    <div class="form-row"><label>分类</label>
      <select id="gm_c">${['格斗对战', '竞速赛车', '休闲聚会', '体感运动', '剧情冒险', '双人游戏'].map(c => `<option ${g.category === c ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
    <div class="form-row"><label>封面 (emoji 或 URL)</label><input id="gm_v" data-k="gm_v" value="${g.cover || '🎮'}"/>
      <div style="display:flex;gap:6px;margin-top:4px;">
        <button type="button" class="btn mini" onclick="triggerUpload('gm_v','game')">上传图片</button>
        <button type="button" class="btn mini gray" onclick="pickUploadFor('gm_v','game')">素材库</button>
      </div></div>
    <div class="form-row"><label>简介</label><textarea id="gm_d">${g.description || ''}</textarea></div>
    <button class="btn block wave" id="gm_ok">保存</button>`, {
    onOpen: () => $('#gm_ok').onclick = async () => {
      const r = await api('/api/admin/games', { method: 'POST', body: { id: g.id, name: $('#gm_n').value, category: $('#gm_c').value, cover: $('#gm_v').value, description: $('#gm_d').value } });
      toast(r.ok ? '已保存' : '失败'); if (r.ok) { closeSheet(); MODS.games(); }
    }
  });
};
window.delGame = async (id) => {
  if (!confirm('删除游戏及所有交互记录？')) return;
  await api('/api/admin/games/' + id, { method: 'DELETE' });
  MODS.games();
};

// ===== 游戏数据统计 =====
MODS.stats = async () => {
  const r = await api('/api/admin/stats/games');
  M().innerHTML = `<h2>📈 游戏数据统计</h2>
    <button class="btn mini gray" onclick="exportCSV('game-stats', ${JSON.stringify(r.list).replace(/"/g, '&quot;')})">导出CSV</button>
    <div class="card2" style="margin-top:10px;"><table class="tbl"><thead><tr><th>游戏</th><th>分类</th><th>👍点赞</th><th>👎倒赞</th><th>⭐收藏</th><th>🤝匹配</th></tr></thead>
      <tbody>${r.list.map(g => `<tr><td>${g.name}</td><td>${g.category}</td>
      <td>${g.likes}</td><td>${g.dislikes}</td><td>${g.favorites}</td><td>${g.matches}</td></tr>`).join('')}</tbody></table></div>`;
};

// ===== 社区&匹配 =====
MODS.community = async () => {
  const p = await api('/api/admin/community/posts');
  const m = await api('/api/admin/community/matches');
  M().innerHTML = `<h2>💬 社区 & 匹配</h2>
    <div class="card2"><h3>组队帖 (${p.list.length})</h3><table class="tbl"><thead><tr><th>ID</th><th>发帖人</th><th>游戏</th><th>时间</th><th>状态</th><th>操作</th></tr></thead>
      <tbody>${p.list.map(x => `<tr><td>${x.id}</td><td>${x.phone} ${x.nickname}</td><td>${x.game_name}</td>
        <td>${new Date(x.created_at).toLocaleString()}</td><td>${x.status}</td>
        <td class="actions">
          <button class="btn mini gray" onclick="hidePost(${x.id})">隐藏</button>
          <button class="btn mini danger" onclick="delPost(${x.id})">删除</button>
        </td></tr>`).join('')}</tbody></table></div>
    <div class="card2"><h3>匹配记录 (${m.list.length})</h3><div style="max-height:400px;overflow:auto;"><table class="tbl"><thead><tr><th>ID</th><th>用户</th><th>游戏</th><th>状态</th><th>时间</th></tr></thead>
      <tbody>${m.list.map(x => `<tr><td>${x.id}</td><td>${x.phone}</td><td>${x.game_name}</td><td>${x.status}</td>
        <td>${new Date(x.created_at).toLocaleString()}</td></tr>`).join('')}</tbody></table></div></div>`;
};
window.hidePost = async (id) => { await api('/api/admin/community/posts/' + id + '/hide', { method: 'POST' }); MODS.community(); };
window.delPost = async (id) => { if (!confirm('删除帖子？')) return; await api('/api/admin/community/posts/' + id, { method: 'DELETE' }); MODS.community(); };

// ===== 聊天社群 =====
MODS.chat = async () => {
  const cur = window.__chatFilter || '';
  const r = await api('/api/admin/chat/conversations' + (cur ? '?type=' + cur : ''));
  const typeText = t => ({ group: '👥 群聊', private: '💁 客服私聊', user_private: '👤 玩家私聊' })[t] || t;
  M().innerHTML = `<h2>💌 聊天社群管理 <span style="font-size:12px;color:var(--text-dim);font-weight:400;">玩家之间私聊也在此完整备查</span></h2>
    <div class="filter-bar">
      <label>类型：</label>
      <select id="cf_t">
        <option value="" ${cur===''?'selected':''}>全部</option>
        <option value="group" ${cur==='group'?'selected':''}>群聊</option>
        <option value="private" ${cur==='private'?'selected':''}>客服私聊</option>
        <option value="user_private" ${cur==='user_private'?'selected':''}>玩家私聊</option>
      </select>
      <button class="btn wave" onclick="newConv()">+ 新建群聊</button>
      <button class="btn wave gray" onclick="newPrivate()">+ 主动私聊用户</button>
    </div>
    <div class="card2" style="margin-top:10px;"><table class="tbl"><thead><tr><th>ID</th><th>类型</th><th>名称/双方</th><th>成员</th><th>消息数</th><th>操作</th></tr></thead>
      <tbody>${r.list.map(c => `<tr><td>${c.id}</td><td>${typeText(c.type)}</td>
        <td>${(c.display || c.name || '').replace(/</g,'&lt;')}</td>
        <td>${c.member_count}</td><td>${c.msg_count || 0}</td>
        <td class="actions">
          <button class="btn mini" onclick="openConv(${c.id},'${(c.display || c.name || '').replace(/'/g,"\\'")}')">${c.type==='user_private'?'查看':'进入'}</button>
          ${c.type!=='user_private' ? `<button class="btn mini gray" onclick="convMembers(${c.id})">成员</button>` : ''}
          <button class="btn mini danger" onclick="delConv(${c.id})">解散</button>
        </td></tr>`).join('')}</tbody></table></div>`;
  $('#cf_t').onchange = e => { window.__chatFilter = e.target.value; MODS.chat(); };
};
window.newConv = () => {
  openSheet('新建群聊', `
    <div class="form-row"><label>群名</label><input id="cv_n"/></div>
    <div class="form-row"><label>添加用户ID（用逗号分隔）</label><input id="cv_u" placeholder="例如 1,2,3"/></div>
    <button class="btn block wave" id="cv_ok">创建</button>`, {
    onOpen: () => $('#cv_ok').onclick = async () => {
      const ids = $('#cv_u').value.split(',').map(x => +x.trim()).filter(Boolean);
      const r = await api('/api/admin/chat/conversations', { method: 'POST', body: { type: 'group', name: $('#cv_n').value, user_ids: ids } });
      toast(r.ok ? '已创建' : '失败'); if (r.ok) { closeSheet(); MODS.chat(); }
    }
  });
};
window.newPrivate = () => {
  const uid = prompt('输入要私聊的用户ID');
  if (!uid) return;
  api('/api/admin/chat/private', { method: 'POST', body: { user_id: +uid } }).then(r => { toast(r.ok ? '已建立' : r.msg); MODS.chat(); });
};
window.convMembers = async (id) => {
  openSheet('成员管理', `
    <div class="form-row"><label>用户ID（逗号分隔）</label><input id="mb_u"/></div>
    <div style="display:flex;gap:6px;flex-wrap:wrap;">
      <button class="btn sm" onclick="doMember(${id},'add')">加入</button>
      <button class="btn sm danger" onclick="doMember(${id},'remove')">移出</button>
      <button class="btn sm gray" onclick="doMember(${id},'mute')">禁言</button>
      <button class="btn sm gray" onclick="doMember(${id},'unmute')">解禁</button>
    </div>`);
};
window.doMember = async (id, action) => {
  const ids = $('#mb_u').value.split(',').map(x => +x.trim()).filter(Boolean);
  const r = await api('/api/admin/chat/conversations/' + id + '/members', { method: 'POST', body: { user_ids: ids, action } });
  toast(r.ok ? '完成' : '失败');
};
window.delConv = async (id) => { if (!confirm('解散会话？消息将一并删除')) return; await api('/api/admin/chat/conversations/' + id, { method: 'DELETE' }); MODS.chat(); };
window.openConv = async (id, name) => {
  const r = await api('/api/admin/chat/conversations/' + id + '/messages');
  const html = `<div style="max-height:50vh;overflow-y:auto;padding:6px 0;" id="cbox">
    ${r.list.map(m => `<div style="padding:6px 0;border-bottom:1px dashed var(--line);">
      <b>${m.admin_name ? '👨‍💼' + m.admin_name : m.user_nick || m.user_phone}</b>
      <span style="color:var(--text-dim);font-size:11px;">${new Date(m.created_at).toLocaleString()}</span><br/>
      ${m.deleted ? '<span style="color:#c33;">[已删除]</span>' : m.content}
      ${!m.deleted ? ` <button class="btn mini danger" onclick="delMsg(${m.id},${id},'${name.replace(/'/g,"\\'")}')">删</button>` : ''}
    </div>`).join('')}</div>
    <div style="display:flex;gap:6px;margin-top:10px;">
      <input id="cs_in" style="flex:1;padding:8px;border-radius:10px;border:1px solid var(--line);" placeholder="以管理员身份发送..."/>
      ${emojiButton('cs_in','')}
      <button class="btn" id="cs_send">发送</button>
      <a class="btn gray sm" href="javascript:exportMsgs(${id})">导出</a>
    </div>`;
  openSheet(name, html, {
    onOpen: () => {
      bindEmojiPickers();
      $('#cs_send').onclick = async () => {
        const t = $('#cs_in').value.trim(); if (!t) return;
        const r = await api('/api/admin/chat/conversations/' + id + '/send', { method: 'POST', body: { content: t } });
        if (r.ok) { $('#cs_in').value = ''; openConv(id, name); }
      };
    }
  });
};
window.delMsg = async (mid, cid, name) => { await api('/api/admin/chat/messages/' + mid, { method: 'DELETE' }); openConv(cid, name); };
window.exportMsgs = async (id) => {
  const r = await api('/api/admin/chat/conversations/' + id + '/messages');
  exportCSV('chat-' + id, r.list);
};

// ===== 优惠券 =====
MODS.coupons = async () => {
  const t = await api('/api/admin/coupons/templates');
  const rec = await api('/api/admin/coupons/records');
  M().innerHTML = `<h2>🎫 优惠券管理</h2>
    <div class="card2"><h3>模板</h3><button class="btn mini" onclick="editTpl()">+ 新增模板</button>
      <table class="tbl" style="margin-top:8px;"><thead><tr><th>ID</th><th>名称</th><th>类型</th><th>值</th><th>有效天数</th><th>操作</th></tr></thead>
      <tbody>${t.list.map(x => `<tr><td>${x.id}</td><td>${x.name}</td><td>${x.type}</td><td>${x.value}</td><td>${x.days}</td>
        <td class="actions">
          <button class="btn mini gray" onclick='editTpl(${JSON.stringify(x).replace(/'/g,"&#39;")})'>编辑</button>
          <button class="btn mini" onclick="issueCoupon(${x.id})">发放</button>
        </td></tr>`).join('')}</tbody></table></div>
    <div class="card2"><h3>扫码 / 手动核销</h3>
      <p style="color:var(--text-dim);font-size:12px;">支持扫码枪自动录入；或手动粘贴用户出示的券码。核销后券状态置为「已使用」（保留不删除）。</p>
      <div style="display:flex;gap:8px;"><input id="cp_code" placeholder="扫码或粘贴券码" style="flex:1;padding:8px;border:1px solid var(--line);border-radius:10px;"/>
      <button class="btn" onclick="verifyCoupon()">核销</button></div></div>
    <div class="card2"><h3>过期清理</h3>
      <p style="color:var(--text-dim);font-size:12px;">系统会自动保留过期券 7 天以便查询；点此立即清理过期超过 7 天的券。</p>
      <button class="btn" onclick="cpCleanup()">🧹 立即清理</button></div>
    <div class="card2"><h3>发放记录 (${rec.list.length})</h3>
      <button class="btn mini gray" onclick='exportCSV("coupons", ${JSON.stringify(rec.list).replace(/"/g,'&quot;')})'>导出CSV</button>
      <div style="max-height:400px;overflow:auto;"><table class="tbl">
      <thead><tr><th>ID</th><th>用户</th><th>名称</th><th>状态</th><th>码 / 二维码</th><th>过期</th></tr></thead>
      <tbody>${rec.list.slice(0,200).map(c => `<tr><td>${c.id}</td><td>${c.phone}</td><td>${c.name}</td><td>${c.status}</td>
        <td style="font-family:monospace;">${c.code}
          <button class="btn mini" style="margin-left:6px;" onclick="showCouponQR('${esc(c.code)}')">二维码</button></td>
        <td>${new Date(c.expire_at).toLocaleDateString()}</td></tr>`).join('')}</tbody></table></div></div>`;
};
window.editTpl = (t = {}) => {
  openSheet(t.id ? '编辑模板' : '新增模板', `
    <div class="form-row"><label>名称</label><input id="tp_n" value="${t.name || ''}"/></div>
    <div class="form-row"><label>类型</label><select id="tp_t">
      <option value="freeTime" ${t.type==='freeTime'?'selected':''}>免费时长(分钟)</option>
      <option value="amount" ${t.type==='amount'?'selected':''}>金额抵扣(元)</option>
      <option value="discount" ${t.type==='discount'?'selected':''}>折扣(百分比)</option></select></div>
    <div class="form-row"><label>值</label><input id="tp_v" type="number" value="${t.value || 0}"/></div>
    <div class="form-row"><label>有效天数</label><input id="tp_d" type="number" value="${t.days || 30}"/></div>
    <div class="form-row"><label>说明</label><textarea id="tp_ds">${t.description || ''}</textarea></div>
    <button class="btn block wave" id="tp_ok">保存</button>`, {
    onOpen: () => $('#tp_ok').onclick = async () => {
      const r = await api('/api/admin/coupons/templates', { method: 'POST', body: { id: t.id, name: $('#tp_n').value, type: $('#tp_t').value, value: +$('#tp_v').value, days: +$('#tp_d').value, description: $('#tp_ds').value } });
      toast(r.ok ? '已保存' : r.msg); if (r.ok) { closeSheet(); MODS.coupons(); }
    }
  });
};
window.issueCoupon = async (tid) => {
  const s = prompt('发放给：留空=全部用户；或输入用户ID逗号分隔');
  const user_ids = s ? s.split(',').map(x => +x.trim()).filter(Boolean) : [];
  const r = await api('/api/admin/coupons/issue', { method: 'POST', body: { template_id: tid, user_ids } });
  toast(r.ok ? `已发放 ${r.count} 张` : r.msg);
};
window.verifyCoupon = async () => {
  const code = $('#cp_code').value.trim();
  if (!code) return;
  const r = await api('/api/admin/coupons/verify', { method: 'POST', body: { code } });
  toast(r.ok ? '✅ 核销成功' : r.msg);
  if (r.ok) { $('#cp_code').value = ''; MODS.coupons(); }
};
window.cpCleanup = async () => {
  if (!confirm('立即清理过期超过 7 天的优惠券？')) return;
  const r = await api('/api/admin/coupons/cleanup', { method: 'POST' });
  toast(r.ok ? `已清理 ${r.count} 张` : (r.msg || '失败'));
  MODS.coupons();
};
window.showCouponQR = (code) => {
  // 使用公共二维码接口生成 PNG（服务端渲染更好，此处兼容前端 svg fallback）
  const qrUrl = '/api/coupons/qr/' + encodeURIComponent(code);
  openSheet('优惠券二维码', `
    <div style="text-align:center;">
      <img src="${qrUrl}" alt="QR" style="width:220px;height:220px;background:#fff;padding:8px;border-radius:8px;" onerror="this.style.display='none';this.nextSibling.style.display='block'"/>
      <div style="display:none;color:var(--text-dim);">二维码接口未启用，请手动展示券码</div>
      <p style="font-family:monospace;font-size:18px;margin-top:10px;">${esc(code)}</p>
      <p style="color:var(--text-dim);font-size:12px;">用户凭此码到店核销</p>
    </div>`);
};

// ===== 零食商城 =====
MODS.snacks = async () => {
  const r = await api('/api/admin/snacks');
  M().innerHTML = `<h2>🍿 零食商城</h2>
    <div class="filter-bar"><button class="btn wave" onclick="editSnack()">+ 新增商品</button><button class="btn gray" onclick="openExcelImportGuide('零食商城')">Excel批量导入</button></div>
    <div class="card2" style="margin-top:10px;"><table class="tbl"><thead><tr><th>ID</th><th>图</th><th>名称</th><th>价格</th><th>库存</th><th>启用</th><th>操作</th></tr></thead>
      <tbody>${r.list.map(s => `<tr><td>${s.id}</td><td style="font-size:22px;">${s.cover}</td><td>${s.name}</td>
        <td>¥${(s.price / 100).toFixed(2)}</td><td>${s.stock}</td><td>${s.enabled ? '✅' : '❌'}</td>
        <td class="actions">
          <button class="btn mini gray" onclick='editSnack(${JSON.stringify(s).replace(/'/g,"&#39;")})'>编辑</button>
          <button class="btn mini danger" onclick="delSnack(${s.id})">删除</button>
        </td></tr>`).join('')}</tbody></table></div>`;
};
window.editSnack = (s = {}) => {
  openSheet(s.id ? '编辑零食' : '新增零食', `
    <div class="form-row"><label>名称</label><input id="sk_n" value="${s.name || ''}"/></div>
    <div class="form-row"><label>价格(分)</label><input id="sk_p" type="number" value="${s.price || 0}"/></div>
    <div class="form-row"><label>封面(emoji/URL)</label><input id="sk_c" data-k="sk_c" value="${s.cover || '🍿'}"/>
      <div style="display:flex;gap:6px;margin-top:4px;">
        <button type="button" class="btn mini" onclick="triggerUpload('sk_c','banner')">上传图片</button>
        <button type="button" class="btn mini gray" onclick="pickUploadFor('sk_c','banner')">素材库</button>
      </div></div>
    <div class="form-row"><label>库存</label><input id="sk_s" type="number" value="${s.stock ?? 999}"/></div>
    <div class="form-row"><label><input type="checkbox" id="sk_e" ${s.enabled !== 0 ? 'checked' : ''}/> 启用</label></div>
    <button class="btn block wave" id="sk_ok">保存</button>`, {
    onOpen: () => $('#sk_ok').onclick = async () => {
      const r = await api('/api/admin/snacks', { method: 'POST', body: { id: s.id, name: $('#sk_n').value, price: +$('#sk_p').value, cover: $('#sk_c').value, stock: +$('#sk_s').value, enabled: $('#sk_e').checked ? 1 : 0 } });
      toast(r.ok ? '已保存' : '失败'); if (r.ok) { closeSheet(); MODS.snacks(); }
    }
  });
};
window.delSnack = async (id) => { if (!confirm('删除商品？')) return; await api('/api/admin/snacks/' + id, { method: 'DELETE' }); MODS.snacks(); };

// ===== 充值活动 =====
MODS.recharge = async () => {
  const r = await api('/api/admin/recharge/plans');
  M().innerHTML = `<h2>💳 充值活动 & 会员规则</h2>
    <p style="color:var(--text-dim);">档位仅展示，实际充值到店记账。会员升级门槛在【全局设置】中配置。</p>
    <button class="btn wave" onclick="editPlan()">+ 新增档位</button>
    <div class="card2" style="margin-top:10px;"><table class="tbl"><thead><tr><th>ID</th><th>金额</th><th>赠送</th><th>说明</th><th>排序</th><th>启用</th><th>操作</th></tr></thead>
      <tbody>${r.list.map(p => `<tr><td>${p.id}</td><td>¥${p.amount}</td><td>¥${p.bonus}</td><td>${p.gift}</td>
        <td>${p.order_no}</td><td>${p.enabled ? '✅' : '❌'}</td>
        <td class="actions">
          <button class="btn mini gray" onclick='editPlan(${JSON.stringify(p).replace(/'/g,"&#39;")})'>编辑</button>
          <button class="btn mini danger" onclick="delPlan(${p.id})">删除</button>
        </td></tr>`).join('')}</tbody></table></div>`;
};
window.editPlan = (p = {}) => {
  openSheet(p.id ? '编辑档位' : '新增档位', `
    <div class="form-row"><label>金额(元)</label><input id="pl_a" type="number" value="${p.amount || 100}"/></div>
    <div class="form-row"><label>赠送(元)</label><input id="pl_b" type="number" value="${p.bonus || 0}"/></div>
    <div class="form-row"><label>福利说明</label><input id="pl_g" value="${p.gift || ''}"/></div>
    <div class="form-row"><label>排序</label><input id="pl_o" type="number" value="${p.order_no || 0}"/></div>
    <div class="form-row"><label><input type="checkbox" id="pl_e" ${p.enabled !== 0 ? 'checked' : ''}/> 启用</label></div>
    <button class="btn block wave" id="pl_ok">保存</button>`, {
    onOpen: () => $('#pl_ok').onclick = async () => {
      const r = await api('/api/admin/recharge/plans', { method: 'POST', body: { id: p.id, amount: +$('#pl_a').value, bonus: +$('#pl_b').value, gift: $('#pl_g').value, order_no: +$('#pl_o').value, enabled: $('#pl_e').checked ? 1 : 0 } });
      toast(r.ok ? '已保存' : '失败'); if (r.ok) { closeSheet(); MODS.recharge(); }
    }
  });
};
window.delPlan = async (id) => { if (!confirm('删除档位？')) return; await api('/api/admin/recharge/plans/' + id, { method: 'DELETE' }); MODS.recharge(); };

// ===== 客服消息 =====
MODS.support = async () => {
  const r = await api('/api/admin/support');
  M().innerHTML = `<h2>📞 客服消息</h2>
    <button class="btn mini gray" onclick='exportCSV("support", ${JSON.stringify(r.list).replace(/"/g,'&quot;')})'>导出CSV</button>
    <div class="card2" style="margin-top:10px;"><table class="tbl"><thead><tr><th>时间</th><th>用户</th><th>分类</th><th>内容</th><th>回复</th><th>操作</th></tr></thead>
      <tbody>${r.list.map(m => `<tr>
        <td>${new Date(m.created_at).toLocaleString()}${m.read ? '' : ' <span style="color:#c33;">●</span>'}</td>
        <td>${m.phone || m.guest_name || '匿名'}</td><td>${m.category}</td>
        <td style="max-width:300px;">${m.content}</td>
        <td style="max-width:300px;color:${m.reply ? '#3aa96b' : '#aaa'};">${m.reply || '未回复'}</td>
        <td><button class="btn mini" onclick="replySupport(${m.id})">回复</button></td>
      </tr>`).join('')}</tbody></table></div>`;
};
window.replySupport = (id) => {
  openSheet('回复客服消息', `<div class="form-row"><label>回复内容</label><textarea id="rp_c"></textarea></div>
    <button class="btn block wave" id="rp_ok">保存回复</button>`, {
    onOpen: () => $('#rp_ok').onclick = async () => {
      const r = await api('/api/admin/support/' + id + '/reply', { method: 'POST', body: { reply: $('#rp_c').value } });
      toast(r.ok ? '已回复' : '失败'); if (r.ok) { closeSheet(); MODS.support(); }
    }
  });
};

// ===== 订单管理 =====
MODS.orders = async () => {
  M().innerHTML = `<h2>📋 订单管理</h2>
    <div class="filter-bar">
      <select id="of_s"><option value="">全部状态</option>
        ${['pending', 'active', 'done', 'cancelled', 'expired'].map(s => `<option value="${s}">${s}</option>`).join('')}</select>
      <input id="of_k" placeholder="搜索用户"/>
      <button class="btn mini" onclick="loadOrders()">筛选</button>
    </div>
    <div id="obx"></div>`;
  loadOrders();
};
window.loadOrders = async () => {
  const q = new URLSearchParams({ status: $('#of_s').value, keyword: $('#of_k').value });
  const r = await api('/api/admin/orders?' + q);
  $('#obx').innerHTML = `<button class="btn mini gray" onclick='exportCSV("orders", ${JSON.stringify(r.list).replace(/"/g,'&quot;')})'>导出CSV</button>
    <div class="card2" style="margin-top:8px;"><table class="tbl"><thead><tr><th>ID</th><th>用户</th><th>场地</th><th>时段</th><th>场地费</th><th>零食费</th><th>合计</th><th>状态</th><th>操作</th></tr></thead>
      <tbody>${r.list.map(o => `<tr>
        <td>${o.id}</td><td>${o.phone}</td>
        <td>${o.seat_type}${o.seat_no ? ' · ' + o.seat_no : ''}</td>
        <td>${new Date(o.start_time).toLocaleString()}~${new Date(o.end_time).toLocaleString()}</td>
        <td>¥${(o.seat_fee / 100).toFixed(2)}</td>
        <td>¥${(o.snack_fee / 100).toFixed(2)}${o.snacks?.length ? '<br/><span style="font-size:11px;color:var(--text-dim);">' + o.snacks.map(s => s.name + '×' + s.qty).join(',') + '</span>' : ''}</td>
        <td>¥${(o.total_fee / 100).toFixed(2)}</td>
        <td>${o.status}</td>
        <td class="actions">
          <select onchange="changeOrder(${o.id},this.value)">
            <option value="">改状态</option>
            <option value="active">进行中</option><option value="done">已完成</option>
            <option value="cancelled">取消</option><option value="expired">超时</option>
          </select>
        </td></tr>`).join('')}</tbody></table></div>`;
};
window.changeOrder = async (id, s) => {
  if (!s) return;
  const remark = prompt('备注（可选）') || '';
  const r = await api('/api/admin/orders/' + id + '/status', { method: 'POST', body: { status: s, remark } });
  toast(r.ok ? '已更新' : '失败'); loadOrders();
};

// ===== 赛事管理 =====
MODS.tournaments = async () => {
  const r = await api('/api/admin/tournaments');
  M().innerHTML = `<h2>🏆 赛事管理</h2>
    <button class="btn wave" onclick="editTour()">+ 新建赛事</button>
    <div class="card2" style="margin-top:10px;"><table class="tbl"><thead><tr><th>ID</th><th>标题</th><th>游戏</th><th>费用</th><th>时间</th><th>状态</th><th>操作</th></tr></thead>
      <tbody>${r.list.map(t => `<tr><td>${t.id}</td><td>${t.title}</td><td>${t.game_name}</td>
        <td>¥${(t.fee / 100).toFixed(2)}</td><td>${t.start_time ? new Date(t.start_time).toLocaleString() : '-'}</td>
        <td>${t.status}</td>
        <td class="actions">
          <button class="btn mini gray" onclick='editTour(${JSON.stringify(t).replace(/'/g,"&#39;")})'>编辑</button>
          <button class="btn mini" onclick="tourSignups(${t.id})">报名列表</button>
          <button class="btn mini danger" onclick="delTour(${t.id})">删除</button>
        </td></tr>`).join('')}</tbody></table></div>`;
};
window.editTour = (t = {}) => {
  openSheet(t.id ? '编辑赛事' : '新建赛事', `
    <div class="form-row"><label>标题</label><input id="tv_t" value="${t.title || ''}"/></div>
    <div class="form-row"><label>游戏</label><input id="tv_g" value="${t.game_name || ''}"/></div>
    <div class="form-row"><label>赛事封面（emoji 或 URL）</label><input id="tv_cover" data-k="tv_cover" value="${t.cover || ''}"/>
      <div style="display:flex;gap:6px;margin-top:4px;">
        <button type="button" class="btn mini" onclick="triggerUpload('tv_cover','banner')">上传图片</button>
        <button type="button" class="btn mini gray" onclick="pickUploadFor('tv_cover','banner')">素材库</button>
      </div></div>
    <div class="form-row"><label>参赛费(分)</label><input id="tv_f" type="number" value="${t.fee || 1000}"/></div>
    <div class="form-row"><label>开始时间</label><input id="tv_s" type="datetime-local" value="${t.start_time ? new Date(t.start_time).toISOString().slice(0, 16) : ''}"/></div>
    <div class="form-row"><label>地点</label><input id="tv_l" value="${t.location || ''}"/></div>
    <div class="form-row"><label>描述</label><textarea id="tv_d">${t.description || ''}</textarea></div>
    <div class="form-row"><label>状态</label><select id="tv_st">
      <option value="open" ${t.status==='open'?'selected':''}>开放报名</option>
      <option value="closed" ${t.status==='closed'?'selected':''}>已关闭</option></select></div>
    <button class="btn block wave" id="tv_ok">保存</button>`, {
    onOpen: () => $('#tv_ok').onclick = async () => {
      const st = $('#tv_s').value ? new Date($('#tv_s').value).getTime() : 0;
      const r = await api('/api/admin/tournaments', { method: 'POST', body: { id: t.id, title: $('#tv_t').value, game_name: $('#tv_g').value, cover: $('#tv_cover').value, fee: +$('#tv_f').value, start_time: st, location: $('#tv_l').value, description: $('#tv_d').value, status: $('#tv_st').value } });
      toast(r.ok ? '已保存' : '失败'); if (r.ok) { closeSheet(); MODS.tournaments(); }
    }
  });
};
window.delTour = async (id) => { if (!confirm('删除赛事？')) return; await api('/api/admin/tournaments/' + id, { method: 'DELETE' }); MODS.tournaments(); };
window.tourSignups = async (id) => {
  const r = await api('/api/admin/tournaments/' + id + '/signups');
  const html = `<button class="btn mini gray" onclick='exportCSV("signups-${id}", ${JSON.stringify(r.list).replace(/"/g,'&quot;')})'>导出CSV</button>
    <table class="tbl" style="margin-top:10px;"><thead><tr><th>用户</th><th>姓名</th><th>联系</th><th>战绩</th><th>状态</th><th>操作</th></tr></thead>
    <tbody>${r.list.map(s => `<tr><td>${s.phone}</td><td>${s.real_name}</td><td>${s.contact}</td>
      <td><input value="${s.score || ''}" id="sc_${s.id}" style="width:100px;"/></td>
      <td><select id="ss_${s.id}"><option value="signed" ${s.status==='signed'?'selected':''}>已报名</option>
      <option value="paid" ${s.status==='paid'?'selected':''}>已缴费</option>
      <option value="cancel" ${s.status==='cancel'?'selected':''}>已取消</option></select></td>
      <td><button class="btn mini" onclick="saveScore(${s.id})">保存</button></td></tr>`).join('')}</tbody></table>`;
  openSheet('报名列表', html);
};
window.saveScore = async (id) => {
  await api('/api/admin/tournaments/signups/' + id + '/score', { method: 'POST', body: { score: $('#sc_' + id).value, status: $('#ss_' + id).value } });
  toast('已保存');
};

// ===== 充值流水 =====
MODS.balance = async () => {
  M().innerHTML = `<h2>💰 充值流水账目（永久保存）</h2>
    <div class="filter-bar">
      <select id="bf_t"><option value="">全部类型</option>
        ${['recharge', 'consume', 'admin_adjust', 'refund'].map(t => `<option value="${t}">${t}</option>`).join('')}</select>
      <input id="bf_k" placeholder="搜索用户"/>
      <button class="btn mini" onclick="loadBalance()">筛选</button>
    </div>
    <div id="bbx"></div>`;
  loadBalance();
};
window.loadBalance = async () => {
  const q = new URLSearchParams({ type: $('#bf_t').value, keyword: $('#bf_k').value });
  const r = await api('/api/admin/balance-logs?' + q);
  $('#bbx').innerHTML = `<button class="btn mini gray" onclick='exportCSV("balance", ${JSON.stringify(r.list).replace(/"/g,'&quot;')})'>导出CSV</button>
    <div class="card2" style="margin-top:8px;"><table class="tbl"><thead><tr><th>时间</th><th>用户</th><th>金额</th><th>类型</th><th>操作人</th><th>备注</th><th>余额</th></tr></thead>
    <tbody>${r.list.map(b => `<tr>
      <td>${new Date(b.created_at).toLocaleString()}</td>
      <td>${b.phone}</td>
      <td style="color:${b.amount > 0 ? '#3aa96b' : '#c33'};">${(b.amount / 100).toFixed(2)}</td>
      <td>${b.type}</td><td>${b.operator}</td><td>${b.remark}</td>
      <td>¥${(b.balance_after / 100).toFixed(2)}</td></tr>`).join('')}</tbody></table></div>`;
};

// ===== 消费流水 =====
MODS.consume_logs = async () => {
  M().innerHTML = `<h2>🧾 消费流水</h2>
    <p style="color:var(--text-dim);">展示用户完整消费明细；当前版本复用余额流水中的消费记录，后续可扩展独立消费流水表。</p>
    <div class="filter-bar">
      <input id="cf_k" placeholder="搜索手机号 / 昵称"/>
      <button class="btn mini" onclick="loadConsumeLogs()">筛选</button>
    </div>
    <div id="consume_box"></div>`;
  loadConsumeLogs();
};
window.loadConsumeLogs = async () => {
  const q = new URLSearchParams({ type: 'consume', keyword: $('#cf_k').value });
  const r = await api('/api/admin/balance-logs?' + q);
  $('#consume_box').innerHTML = `<button class="btn mini gray" onclick='exportCSV("consume_logs", ${JSON.stringify(r.list).replace(/"/g,'&quot;')})'>导出CSV</button>
    <div class="card2" style="margin-top:8px;"><table class="tbl"><thead><tr><th>时间</th><th>用户</th><th>消费金额</th><th>关联说明</th><th>操作人</th><th>余额</th></tr></thead>
    <tbody>${r.list.map(b => `<tr>
      <td>${new Date(b.created_at).toLocaleString()}</td><td>${b.phone} ${b.nickname || ''}</td>
      <td style="color:#c33;">¥${Math.abs(b.amount / 100).toFixed(2)}</td><td>${b.remark || '-'}</td><td>${b.operator || '-'}</td>
      <td>¥${(b.balance_after / 100).toFixed(2)}</td></tr>`).join('') || '<tr><td colspan="6" style="color:var(--text-dim);">暂无消费流水</td></tr>'}</tbody></table></div>`;
};

// ===== 会员数据统计 =====
MODS.member_stats = async () => {
  const d = await api('/api/admin/dashboard');
  const bl = await api('/api/admin/balance-logs');
  const logs = bl.list || [];
  const recharge = logs.filter(x => x.type === 'recharge').reduce((a, x) => a + Math.max(0, x.amount), 0);
  const consume = logs.filter(x => x.type === 'consume').reduce((a, x) => a + Math.abs(Math.min(0, x.amount)), 0);
  M().innerHTML = `<h2>📊 会员数据统计</h2>
    <div class="grid-cols">
      <div class="stat-box"><div class="n">${d.stats.users}</div><div class="lb">会员总数</div></div>
      <div class="stat-box"><div class="n">¥${(d.stats.balance_total / 100).toFixed(2)}</div><div class="lb">会员余额总额</div></div>
      <div class="stat-box"><div class="n">¥${(recharge / 100).toFixed(2)}</div><div class="lb">近1000条充值金额</div></div>
      <div class="stat-box"><div class="n">¥${(consume / 100).toFixed(2)}</div><div class="lb">近1000条消费金额</div></div>
    </div>
    <div class="card2" style="margin-top:14px;">
      <h3 style="margin:0 0 8px;">后续统计口径</h3>
      <p style="color:var(--text-dim);font-size:13px;">可继续接入新增会员趋势、充值会员数、消费会员数、复购率、沉睡会员、高价值会员与会员等级分布。</p>
    </div>`;
};

// ===== 评价&图集 =====
MODS.reviews = async () => {
  const rv = await api('/api/admin/reviews');
  const gl = await api('/api/admin/gallery');
  M().innerHTML = `<h2>⭐ 评价 & 图集</h2>
    <div class="card2"><h3>顾客评价</h3><button class="btn mini" onclick="editReview()">+ 新增</button>
      <table class="tbl" style="margin-top:8px;"><thead><tr><th>头像</th><th>昵称</th><th>星</th><th>评价</th><th>操作</th></tr></thead>
      <tbody>${rv.list.map(r => `<tr><td>${r.avatar}</td><td>${r.nickname}</td><td>${'★'.repeat(r.stars)}</td><td>${r.content}</td>
      <td class="actions">
        <button class="btn mini gray" onclick='editReview(${JSON.stringify(r).replace(/'/g,"&#39;")})'>编辑</button>
        <button class="btn mini danger" onclick="delReview(${r.id})">删除</button>
      </td></tr>`).join('')}</tbody></table></div>
    <div class="card2"><h3>门店实拍图集</h3><button class="btn mini" onclick="editGallery()">+ 新增</button>
      <table class="tbl" style="margin-top:8px;"><thead><tr><th>URL</th><th>说明</th><th>排序</th><th>操作</th></tr></thead>
      <tbody>${gl.list.map(g => `<tr><td style="max-width:400px;word-break:break-all;">${g.url}</td>
      <td>${g.caption}</td><td>${g.order_no}</td>
      <td class="actions">
        <button class="btn mini gray" onclick='editGallery(${JSON.stringify(g).replace(/'/g,"&#39;")})'>编辑</button>
        <button class="btn mini danger" onclick="delGallery(${g.id})">删除</button>
      </td></tr>`).join('')}</tbody></table></div>`;
};
window.editReview = (r = {}) => {
  openSheet(r.id ? '编辑评价' : '新增评价', `
    <div class="form-row"><label>昵称</label><input id="rv_n" value="${r.nickname || ''}"/></div>
    <div class="form-row"><label>头像(emoji)</label><input id="rv_a" value="${r.avatar || '🧑'}"/></div>
    <div class="form-row"><label>星级(1-5)</label><input id="rv_s" type="number" min="1" max="5" value="${r.stars || 5}"/></div>
    <div class="form-row"><label>评价</label><textarea id="rv_c">${r.content || ''}</textarea></div>
    <button class="btn block wave" id="rv_ok">保存</button>`, {
    onOpen: () => $('#rv_ok').onclick = async () => {
      const r2 = await api('/api/admin/reviews', { method: 'POST', body: { id: r.id, nickname: $('#rv_n').value, avatar: $('#rv_a').value, stars: +$('#rv_s').value, content: $('#rv_c').value } });
      toast(r2.ok ? '已保存' : '失败'); if (r2.ok) { closeSheet(); MODS.reviews(); }
    }
  });
};
window.delReview = async (id) => { if (!confirm('删除？')) return; await api('/api/admin/reviews/' + id, { method: 'DELETE' }); MODS.reviews(); };
window.editGallery = (g = {}) => {
  openSheet(g.id ? '编辑图片' : '新增图片', `
    <div class="form-row"><label>图片URL</label><input id="gl_u" value="${g.url || ''}"/></div>
    <div class="form-row"><label>说明</label><input id="gl_c" value="${g.caption || ''}"/></div>
    <div class="form-row"><label>排序</label><input id="gl_o" type="number" value="${g.order_no || 0}"/></div>
    <button class="btn block wave" id="gl_ok">保存</button>`, {
    onOpen: () => $('#gl_ok').onclick = async () => {
      const r = await api('/api/admin/gallery', { method: 'POST', body: { id: g.id, url: $('#gl_u').value, caption: $('#gl_c').value, order_no: +$('#gl_o').value } });
      toast(r.ok ? '已保存' : '失败'); if (r.ok) { closeSheet(); MODS.reviews(); }
    }
  });
};
window.delGallery = async (id) => { if (!confirm('删除？')) return; await api('/api/admin/gallery/' + id, { method: 'DELETE' }); MODS.reviews(); };

// ===== 预约总开关 =====
MODS.switches = async () => {
  const s = await api('/api/admin/settings');
  const set = s.settings;
  M().innerHTML = `<h2>🔘 预约 & 匹配 总开关</h2>
    <div class="card2">
      <p><b>预约总开关</b>：满房或临时停业时关闭，前端将禁止下单。</p>
      <p>当前状态：<b style="color:${set.booking_enabled === '1' ? '#3aa96b' : '#c33'};">${set.booking_enabled === '1' ? '✅ 开放中' : '⛔ 已关闭'}</b></p>
      <button class="btn wave" onclick="tglBooking(${set.booking_enabled === '1' ? 0 : 1})">切换预约</button>
    </div>
    <div class="card2">
      <p><b>智能匹配开关</b>：关闭后前端匹配功能不可用。</p>
      <p>当前状态：<b style="color:${set.match_enabled === '1' ? '#3aa96b' : '#c33'};">${set.match_enabled === '1' ? '✅ 开启' : '⛔ 关闭'}</b></p>
      <button class="btn wave" onclick="tglMatch(${set.match_enabled === '1' ? 0 : 1})">切换匹配</button>
    </div>
    <div class="card2">
      <p><b>预约参数</b>：可预约天数=${set.max_advance_days}，本月取消上限=${set.cancel_limit_per_month}，超时释放=${set.overtime_release_minutes}分钟。</p>
      <p style="color:var(--text-dim);">参数在【全局设置】中修改</p>
    </div>`;
};
window.tglBooking = async (v) => { await api('/api/admin/booking/switch', { method: 'POST', body: { enabled: !!v } }); MODS.switches(); };
window.tglMatch = async (v) => { await api('/api/admin/match/switch', { method: 'POST', body: { enabled: !!v } }); MODS.switches(); };

// ===== 📣 广告总开关 =====
MODS.ads = async () => {
  const r = await api('/api/admin/settings');
  const s = r.settings;
  const on = s.ads_enabled === '1';
  M().innerHTML = `<h2>📣 广告位总开关</h2>
    <p style="color:var(--text-dim);">全站广告一键开关；位置支持顶部、底部、两处同时。</p>
    <div class="card2">
      <p>当前状态：<b style="color:${on ? '#3aa96b' : '#c33'};">${on ? '✅ 已开启' : '⛔ 已关闭'}</b></p>
      <button class="btn wave" id="ad_tgl">${on ? '一键关闭全站广告' : '一键开启全站广告'}</button>
    </div>
    <div class="card2">
      <h3 style="margin:0 0 8px;">广告位配置</h3>
      <div class="form-row"><label>展示位置</label>
        <select id="ad_pos"><option value="top" ${s.ads_position==='top'?'selected':''}>仅顶部</option>
          <option value="bottom" ${s.ads_position==='bottom'?'selected':''}>仅底部</option>
          <option value="both" ${s.ads_position==='both'?'selected':''}>顶部 + 底部</option></select>
      </div>
      <div class="form-row"><label>广告 HTML/文本</label>
        <textarea id="ad_html" rows="6" placeholder="支持 HTML，可放图片链接、跳转 a 标签">${esc(s.ads_html || '')}</textarea></div>
      <div class="form-row"><label>广告图片</label>
        <input id="ad_img" data-k="ad_img" value="${esc(s.ads_image_url || '')}" placeholder="图片URL / 上传后自动填入"/>
        <div style="display:flex;gap:6px;margin-top:4px;">
          <button type="button" class="btn mini" onclick="triggerUpload('ad_img','ads')">上传图片</button>
          <button type="button" class="btn mini gray" onclick="pickUploadFor('ad_img','ads')">素材库</button>
        </div>
      </div>
      <div class="form-row"><label>广告跳转链接</label><input id="ad_link" value="${esc(s.ads_link_url || '')}" placeholder="/games 或 https://..."/></div>
      <button class="btn wave" id="ad_save">保存广告内容</button>
    </div>`;
  $('#ad_tgl').onclick = async () => {
    const r2 = await api('/api/admin/ads/toggle', { method: 'POST', body: { enabled: !on } });
    toast(r2.ok ? '已切换' : (r2.msg || '失败'));
    MODS.ads();
    fetchSettings();
  };
  $('#ad_save').onclick = async () => {
    const r2 = await api('/api/admin/settings', { method: 'POST', body: { ads_position: $('#ad_pos').value, ads_html: $('#ad_html').value, ads_image_url: $('#ad_img').value, ads_link_url: $('#ad_link').value } });
    toast(r2.ok ? '已保存' : '失败'); fetchSettings();
  };
};

// ===== 🎨 主题编辑器 =====
MODS.theme_editor = async () => {
  const r = await api('/api/admin/settings');
  const s = r.settings;
  M().innerHTML = `<h2>🎨 主题编辑器</h2>
    <p style="color:var(--text-dim);">配色 / 圆角 / 字体 / 按钮 / 背景图 / 动画 —— 所有前端外观均可实时变更，无需改代码。</p>
    <div class="card2">
      <h3 style="margin:0 0 10px;">🌈 配色</h3>
      <div class="grid-cols">
        ${renderSettingField('theme_primary', '主色', 'color', s.theme_primary)}
        ${renderSettingField('theme_bg', '背景色', 'color', s.theme_bg)}
        ${renderSettingField('theme_gold', '会员金色', 'color', s.theme_gold)}
        ${renderSettingField('theme_text_color', '正文字色', 'color', s.theme_text_color)}
      </div>
    </div>
    <div class="card2">
      <h3 style="margin:0 0 10px;">🔤 字体</h3>
      <div class="grid-cols">
        <div class="form-row"><label>字体家族 theme_font_family</label>
          <input data-k="theme_font_family" value="${esc(s.theme_font_family || '')}" placeholder="例如 &quot;PingFang SC&quot;, sans-serif"/></div>
        ${renderSettingField('theme_font_size', '正文字号 px', 'number', s.theme_font_size)}
      </div>
    </div>
    <div class="card2">
      <h3 style="margin:0 0 10px;">🟦 圆角 & 按钮</h3>
      <div class="grid-cols">
        ${renderSettingField('radius_block', '区块圆角 px', 'number', s.radius_block)}
        ${renderSettingField('radius_button', '按钮圆角 px', 'number', s.radius_button)}
        <div class="form-row"><label>按钮风格 theme_button_style</label>
          <select data-k="theme_button_style">
            <option value="solid" ${s.theme_button_style==='solid'?'selected':''}>实心（默认）</option>
            <option value="outline" ${s.theme_button_style==='outline'?'selected':''}>描边</option>
            <option value="pill" ${s.theme_button_style==='pill'?'selected':''}>胶囊</option>
          </select></div>
      </div>
    </div>
    <div class="card2">
      <h3 style="margin:0 0 10px;">🖼 全站背景图</h3>
      ${renderSettingField('theme_bg_image', '背景图 URL（空=无）', 'image', s.theme_bg_image)}
    </div>
    <div class="card2">
      <h3 style="margin:0 0 10px;">✨ 动画</h3>
      ${renderSettingField('animation_enabled', '开启全站动画', 'switch', s.animation_enabled)}
    </div>
    <div style="position:sticky;bottom:0;background:#F0F3F8;padding:10px 0;">
      <button class="btn wave" id="th_save">💾 保存主题</button>
      <button class="btn gray" id="th_preview">🔍 预览（当前 Tab）</button>
    </div>`;
  bindColorMirrors();
  const collect = () => {
    const body = {};
    $$('[data-k]').forEach(i => {
      if (i.type === 'checkbox') body[i.dataset.k] = i.checked ? '1' : '0';
      else body[i.dataset.k] = i.value;
    });
    return body;
  };
  $('#th_save').onclick = async () => {
    const r2 = await api('/api/admin/settings', { method: 'POST', body: collect() });
    toast(r2.ok ? '主题已保存，全站生效' : '失败');
    if (r2.ok) fetchSettings();
  };
  $('#th_preview').onclick = () => { applyTheme({ ...__settings, ...collect() }); toast('已预览，未保存'); };
};

// ===== 😀 表情包库 =====
MODS.emoji_packs = async () => {
  const r = await api('/api/admin/emoji-packs');
  const list = r.list || [];
  M().innerHTML = `<h2>😀 表情包库 <span style="font-size:12px;color:var(--text-dim);font-weight:400;">聊天与社区共用</span></h2>
    <div class="filter-bar">
      <button class="btn wave" id="ep_new">➕ 新建表情包</button>
    </div>
    ${list.map(p => `
      <div class="card2">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <b>${esc(p.name)}</b>
          <span style="color:var(--text-dim);">${p.enabled?'已启用':'已停用'} · ${p.emoji_count||0} 个</span>
          <span style="flex:1;"></span>
          <button class="btn mini" onclick="epRename(${p.id})">改名</button>
          <button class="btn mini gray" onclick="epToggle(${p.id}, ${p.enabled?0:1})">${p.enabled?'停用':'启用'}</button>
          <button class="btn mini" onclick="epAddEmoji(${p.id})">+ 上传表情</button>
          <button class="btn mini danger" onclick="epDel(${p.id})">删除</button>
        </div>
        <div class="upload-grid" style="margin-top:10px;">
          ${(p.emojis||[]).map(e => `
            <div class="up-cell">
              ${e.image_url ? `<img src="${e.image_url}"/>` : `<div style="font-size:38px;text-align:center;padding:10px;">${esc(e.char||'')}</div>`}
              <div class="acts"><button class="btn mini danger" onclick="epDelEmoji(${e.id})">删</button></div>
            </div>`).join('')}
        </div>
      </div>`).join('') || '<p style="color:var(--text-dim);">还没有表情包</p>'}`;
  $('#ep_new').onclick = () => {
    openSheet('新建表情包', `
      <div class="form-row"><label>名称</label><input id="ep_name" placeholder="例如：搞怪表情"/></div>
      <div class="form-row"><label>是否公开</label>
        <select id="ep_pub"><option value="1">公开可用</option><option value="0">仅后台可用</option></select></div>
      <button class="btn block wave" id="ep_ok">创建</button>`, {
      onOpen: () => $('#ep_ok').onclick = async () => {
        const r = await api('/api/admin/emoji-packs', { method: 'POST', body: { name: $('#ep_name').value, is_public: +$('#ep_pub').value, enabled: 1 } });
        toast(r.ok ? '已创建' : (r.msg || '失败'));
        if (r.ok) { closeSheet(); MODS.emoji_packs(); }
      }
    });
  };
};
window.epRename = async (id) => {
  const name = prompt('新名称'); if (!name) return;
  const r = await api('/api/admin/emoji-packs/' + id, { method: 'PATCH', body: { name } });
  toast(r.ok ? '已改名' : (r.msg || '失败')); MODS.emoji_packs();
};
window.epToggle = async (id, en) => {
  const r = await api('/api/admin/emoji-packs/' + id, { method: 'PATCH', body: { enabled: en } });
  toast(r.ok ? '已切换' : '失败'); MODS.emoji_packs();
};
window.epDel = async (id) => {
  if (!confirm('删除该表情包及其全部表情？')) return;
  const r = await api('/api/admin/emoji-packs/' + id, { method: 'DELETE' });
  toast(r.ok ? '已删除' : '失败'); MODS.emoji_packs();
};
window.epAddEmoji = async (id) => {
  openSheet('上传表情', `
    <p style="color:var(--text-dim);">可选：上传图片作为动图/图片表情，或直接输入 emoji 字符</p>
    <div class="form-row"><label>图片文件（可多选）</label>
      <input id="ep_files" type="file" multiple accept="image/*"/></div>
    <div class="form-row"><label>或输入 emoji 字符（逗号分隔）</label>
      <input id="ep_chars" placeholder="😀,😁,😍"/></div>
    <button class="btn block wave" id="ep_ok2">添加</button>`, {
    onOpen: () => $('#ep_ok2').onclick = async () => {
      const items = [];
      const files = Array.from($('#ep_files').files || []);
      for (const f of files) {
        const fd = new FormData(); fd.append('file', f); fd.append('purpose', 'emoji');
        const rr = await fetch('/api/uploads', { method: 'POST', credentials: 'same-origin', body: fd });
        const j = await rr.json();
        if (j.ok) items.push({ url: j.url, name: f.name });
      }
      const chars = ($('#ep_chars').value || '').split(',').map(s => s.trim()).filter(Boolean);
      chars.forEach(c => items.push({ url: c, name: c }));
      if (!items.length) return toast('请上传图片或输入字符');
      const r = await api('/api/admin/emoji-packs/' + id + '/items', { method: 'POST', body: { items } });
      toast(r.ok ? '已添加' : '失败');
      if (r.ok) { closeSheet(); MODS.emoji_packs(); }
    }
  });
};
window.epDelEmoji = async (id) => {
  if (!confirm('删除该表情？')) return;
  const r = await api('/api/admin/emojis/' + id, { method: 'DELETE' });
  toast(r.ok ? '已删除' : '失败'); MODS.emoji_packs();
};

// ===== 🖼 顶部轮播（游戏页） =====
MODS.game_carousels = async () => {
  const r = await api('/api/admin/game-carousels');
  const list = r.list || [];
  M().innerHTML = `<h2>🖼 游戏页顶部轮播</h2>
    <div class="filter-bar"><button class="btn wave" id="gc_new">➕ 新建轮播项</button></div>
    <table class="tbl"><thead><tr><th>ID</th><th>图</th><th>标题</th><th>跳转</th><th>排序</th><th>启用</th><th>操作</th></tr></thead>
    <tbody>${list.map(c => `
      <tr><td>${c.id}</td>
        <td>${c.image_url?`<img src="${c.image_url}" style="width:80px;height:40px;object-fit:cover;border-radius:6px;"/>`:'-'}</td>
        <td>${esc(c.title)}</td><td>${esc(c.link_url||'')}</td><td>${c.order_no}</td>
        <td>${c.enabled?'✅':'⛔'}</td>
        <td class="actions">
          <button class="btn mini" onclick='gcEdit(${JSON.stringify(c).replace(/'/g,"&apos;")})'>编辑</button>
          <button class="btn mini danger" onclick="gcDel(${c.id})">删</button>
        </td></tr>`).join('')}</tbody></table>`;
  $('#gc_new').onclick = () => gcEdit({});
};
window.gcEdit = (c) => {
  c = c || {};
  openSheet(c.id ? '编辑轮播' : '新建轮播', `
    <div class="form-row"><label>标题</label><input id="gc_t" value="${esc(c.title||'')}"/></div>
    <div class="form-row"><label>图片</label>
      <input id="gc_img" value="${esc(c.image_url||'')}" placeholder="图片URL"/>
      <button type="button" class="btn mini" style="margin-top:4px;" onclick="triggerUpload('gc_img','banner')">📤 上传</button></div>
    <div class="form-row"><label>跳转链接（可空）</label><input id="gc_link" value="${esc(c.link_url||'')}"/></div>
    <div class="form-row"><label>排序</label><input id="gc_o" type="number" value="${c.order_no||0}"/></div>
    <div class="form-row"><label>启用</label>
      <label class="sw-toggle"><input type="checkbox" id="gc_en" ${c.enabled!==0?'checked':''}/> <span>启用</span></label></div>
    <button class="btn block wave" id="gc_ok">保存</button>`, {
    onOpen: () => $('#gc_ok').onclick = async () => {
      const body = { title: $('#gc_t').value, image_url: $('#gc_img').value, link_url: $('#gc_link').value, order_no: +$('#gc_o').value, enabled: $('#gc_en').checked ? 1 : 0 };
      const r = c.id
        ? await api('/api/admin/game-carousels/' + c.id, { method: 'PATCH', body })
        : await api('/api/admin/game-carousels', { method: 'POST', body });
      toast(r.ok ? '已保存' : '失败');
      if (r.ok) { closeSheet(); MODS.game_carousels(); }
    }
  });
};
window.gcDel = async (id) => {
  if (!confirm('删除该轮播项？')) return;
  const r = await api('/api/admin/game-carousels/' + id, { method: 'DELETE' });
  toast(r.ok ? '已删除' : '失败'); MODS.game_carousels();
};

// ===== 📖 游戏攻略 =====
MODS.game_guides = async () => {
  const r = await api('/api/admin/game-guides');
  const list = r.list || [];
  M().innerHTML = `<h2>📖 游戏攻略</h2>
    <div class="filter-bar"><button class="btn wave" id="gg_new">➕ 新建攻略</button><button class="btn gray" onclick="openExcelImportGuide('游戏攻略')">Excel批量导入</button></div>
    <table class="tbl"><thead><tr><th>ID</th><th>封面</th><th>标题</th><th>关联游戏</th><th>排序</th><th>启用</th><th>操作</th></tr></thead>
    <tbody>${list.map(c => `
      <tr><td>${c.id}</td>
        <td>${c.cover_url?`<img src="${c.cover_url}" style="width:60px;height:40px;object-fit:cover;border-radius:6px;"/>`:'-'}</td>
        <td>${esc(c.title)}</td><td>${esc(c.game_name||'')}</td><td>${c.order_no}</td>
        <td>${c.enabled?'✅':'⛔'}</td>
        <td class="actions">
          <button class="btn mini" onclick='ggEdit(${JSON.stringify(c).replace(/'/g,"&apos;")})'>编辑</button>
          <button class="btn mini danger" onclick="ggDel(${c.id})">删</button>
        </td></tr>`).join('')}</tbody></table>`;
  $('#gg_new').onclick = () => ggEdit({});
};
window.ggEdit = (c) => {
  c = c || {};
  openSheet(c.id ? '编辑攻略' : '新建攻略', `
    <div class="form-row"><label>标题</label><input id="gg_t" value="${esc(c.title||'')}"/></div>
    <div class="form-row"><label>关联游戏名（可空）</label><input id="gg_gn" value="${esc(c.game_name||'')}"/></div>
    <div class="form-row"><label>封面</label>
      <input id="gg_cover" value="${esc(c.cover_url||'')}"/>
      <button type="button" class="btn mini" style="margin-top:4px;" onclick="triggerUpload('gg_cover','guide')">📤 上传</button></div>
    <div class="form-row"><label>正文（支持 HTML）</label><textarea id="gg_ct" rows="8">${esc(c.content||'')}</textarea></div>
    <div class="form-row"><label>排序</label><input id="gg_o" type="number" value="${c.order_no||0}"/></div>
    <div class="form-row"><label>启用</label>
      <label class="sw-toggle"><input type="checkbox" id="gg_en" ${c.enabled!==0?'checked':''}/> <span>启用</span></label></div>
    <button class="btn block wave" id="gg_ok">保存</button>`, {
    onOpen: () => $('#gg_ok').onclick = async () => {
      const body = { title: $('#gg_t').value, game_name: $('#gg_gn').value, cover_url: $('#gg_cover').value, content: $('#gg_ct').value, order_no: +$('#gg_o').value, enabled: $('#gg_en').checked ? 1 : 0 };
      const r = c.id
        ? await api('/api/admin/game-guides/' + c.id, { method: 'PATCH', body })
        : await api('/api/admin/game-guides', { method: 'POST', body });
      toast(r.ok ? '已保存' : '失败');
      if (r.ok) { closeSheet(); MODS.game_guides(); }
    }
  });
};
window.ggDel = async (id) => {
  if (!confirm('删除该攻略？')) return;
  const r = await api('/api/admin/game-guides/' + id, { method: 'DELETE' });
  toast(r.ok ? '已删除' : '失败'); MODS.game_guides();
};

// ===== 👥 好友/黑名单查看 =====
MODS.friends_admin = async () => {
  const r = await api('/api/admin/friends');
  const friends = r.friends || [], blocks = r.blocks || [];
  M().innerHTML = `<h2>👥 好友 / 黑名单查看</h2>
    <div class="card2">
      <h3 style="margin:0 0 10px;">好友关系 (${friends.length})</h3>
      <table class="tbl"><thead><tr><th>ID</th><th>用户 A</th><th>用户 B</th><th>建立时间</th><th>操作</th></tr></thead>
      <tbody>${friends.map(f => `
        <tr><td>${f.id}</td><td>${esc(f.user_a_name||f.user_a_id)}</td>
          <td>${esc(f.user_b_name||f.user_b_id)}</td>
          <td>${new Date(f.created_at).toLocaleString()}</td>
          <td><button class="btn mini danger" onclick="frDel(${f.id})">解除</button></td></tr>`).join('') || '<tr><td colspan="5" style="color:var(--text-dim);">暂无</td></tr>'}</tbody></table>
    </div>
    <div class="card2">
      <h3 style="margin:0 0 10px;">黑名单 (${blocks.length})</h3>
      <table class="tbl"><thead><tr><th>ID</th><th>用户</th><th>拉黑对象</th><th>时间</th><th>操作</th></tr></thead>
      <tbody>${blocks.map(b => `
        <tr><td>${b.id}</td><td>${esc(b.user_name||b.user_id)}</td>
          <td>${esc(b.target_name||b.target_id)}</td>
          <td>${new Date(b.created_at).toLocaleString()}</td>
          <td><button class="btn mini danger" onclick="blDel(${b.id})">解除</button></td></tr>`).join('') || '<tr><td colspan="5" style="color:var(--text-dim);">暂无</td></tr>'}</tbody></table>
    </div>`;
};
window.frDel = async (id) => {
  if (!confirm('管理员强制解除该好友关系？')) return;
  const r = await api('/api/admin/friends/' + id, { method: 'DELETE' });
  toast(r.ok ? '已解除' : '失败'); MODS.friends_admin();
};
window.blDel = async (id) => {
  if (!confirm('管理员解除该拉黑关系？')) return;
  const r = await api('/api/admin/blocks/' + id, { method: 'DELETE' });
  toast(r.ok ? '已解除' : '失败'); MODS.friends_admin();
};

// 结构化改造：新导航中的聚合入口复用既有页面与接口，不新增业务逻辑
MODS.home_ops = async () => {
  M().innerHTML = `<div class="page-head">
      <div>
        <h2>🏠 首页运营与顶部轮播</h2>
        <p>首页文案、栏目展示与轮播内容集中入口，继续复用原有配置接口。</p>
      </div>
    </div>
    <div class="grid-cols">
      <div class="card2 module-plan">
        <h3>首页文案与板块开关</h3>
        <p class="muted">维护 Banner、关于门店、场地价目、热门游戏、赛事活动、顾客评价等首页配置。</p>
        <button class="btn mini" onclick="window.__lastSettingCat='copy_config';__module='settings';renderLayout()">进入文案配置</button>
      </div>
      <div class="card2 module-plan">
        <h3>首页栏目配置</h3>
        <p class="muted">维护栏目文字、图片、排序与启用状态。</p>
        <button class="btn mini" onclick="window.__secPage='home';__module='sections';renderLayout()">进入栏目配置</button>
      </div>
      <div class="card2 module-plan">
        <h3>顶部轮播</h3>
        <p class="muted">维护游戏中心/顶部轮播素材，保留原有轮播管理功能。</p>
        <button class="btn mini" onclick="MODS.game_carousels()">进入轮播配置</button>
      </div>
    </div>`;
};
MODS.business_params = async () => {
  window.__lastSettingCat = 'business_params';
  await MODS.settings();
};
MODS.notification_config = async () => renderModulePlanning('notification_config');
MODS.audit_config = async () => renderModulePlanning('audit_config');

window.openExcelImportGuide = (moduleName) => {
  const fields = {
    '零食商城': '商品名称、商品分类、售价、库存、库存预警值、商品图片、是否启用',
    '游戏库': '游戏名称、游戏分类、游戏封面、游戏简介、支持人数、热门标签、是否启用',
    '游戏攻略': '攻略标题、关联游戏名称、攻略分类、封面图、攻略正文、作者、是否启用'
  };
  openSheet(moduleName + ' · Excel批量导入', `
    <div class="card2" style="box-shadow:none;background:#F9FAFC;">
      <b>导入字段</b>
      <p style="color:var(--text-dim);font-size:13px;">${fields[moduleName] || '请按模板字段导入'}</p>
    </div>
    <div class="form-row"><label>选择Excel文件</label><input type="file" accept=".xlsx,.xls,.csv"/></div>
    <p style="color:var(--text-dim);font-size:12px;">当前版本已预留导入入口。完整落地需后端增加解析、预览、错误行校验、确认入库与操作日志接口。</p>
    <button class="btn block gray" onclick="toast('导入接口待接入，需求已写入 docs/PRODUCT_REQUIREMENTS.md')">识别并预览</button>`);
};

window.exportCSV = (name, list) => {
  if (typeof list === 'string') { try { list = JSON.parse(list); } catch { return toast('解析失败'); } }
  if (!list?.length) return toast('无数据');
  const keys = Object.keys(list[0]);
  const csv = keys.join(',') + '\n' + list.map(r => keys.map(k => `"${(r[k] ?? '').toString().replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name + '.csv'; a.click();
};
