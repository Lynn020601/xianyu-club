// 游戏库
let CATS = ['全部', '格斗对战', '竞速赛车', '休闲聚会', '体感运动', '剧情冒险', '双人游戏'];
let __cat = '全部', __kw = '';

(async () => {
  await bootstrap({ page: 'games', tab: 'games', fab: 'support' });
  if (__settings.section_games_title) $('#gamesTitle').textContent = __settings.section_games_title;
  if (__settings.section_games_categories) CATS = ['全部'].concat(__settings.section_games_categories.split(',').map(x => x.trim()).filter(Boolean));
  await loadGameTop();
  $('#cats').innerHTML = CATS.map(c => `<span class="c ${c === '全部' ? 'active' : ''}">${c}</span>`).join('');
  $$('#cats .c').forEach(el => el.onclick = () => {
    $$('#cats .c').forEach(x => x.classList.remove('active')); el.classList.add('active');
    __cat = el.textContent; loadGames();
  });
  let t; $('#kw').oninput = e => { clearTimeout(t); t = setTimeout(() => { __kw = e.target.value; loadGames(); }, 300); };
  loadGames();
  if (location.hash) setTimeout(() => openGamePortal(location.hash.replace('#', '')), 250);
  // 直达详情
  const qId = new URLSearchParams(location.search).get('id');
  if (qId) setTimeout(() => showGame(+qId), 300);
})();

async function loadGameTop() {
  const [car, nav] = await Promise.all([
    api('/api/settings/sections?page=games&kind=carousel'),
    api('/api/settings/sections?page=games&kind=nav')
  ]);
  renderCarousel(car.list || []);
  renderGameNav(nav.list || []);
}

function mediaHTML(v, cls = '') {
  if (!v) return '';
  if (/^https?:\/\//i.test(v) || v.startsWith('/')) return `<img class="${cls}" src="${v}" alt=""/>`;
  return `<span class="${cls}">${esc(v)}</span>`;
}

function renderCarousel(list) {
  if (!list.length) list = [{ title: '本周店内主推', subtitle: '游戏榜单、赛事活动、攻略入口已上线', image: '🎮' }];
  $('#gamesHero').innerHTML = list.map((x, i) => `
    <div class="slide ${i === 0 ? 'active' : ''}">
      <h3>${esc(x.title)}</h3>
      <p>${esc(x.subtitle || '')}</p>
      ${mediaHTML(x.image || '🎮', 'hero-img')}
    </div>`).join('');
  let idx = 0;
  if (list.length > 1) setInterval(() => {
    const slides = $$('#gamesHero .slide');
    slides.forEach(s => s.classList.remove('active'));
    idx = (idx + 1) % slides.length;
    slides[idx].classList.add('active');
  }, 4200);
}

function renderGameNav(list) {
  if (!list.length) list = [
    { section_key: 'rank', title: '游戏榜单', subtitle: '同步玩家点赞投票', image: '🏆', href: '#rank' },
    { section_key: 'tournaments', title: '赛事中心', subtitle: '报名与赛程查询', image: '⚔️', href: '#tournaments' },
    { section_key: 'guides', title: '游戏攻略', subtitle: '新手上手建议', image: '📚', href: '#guides' }
  ];
  $('#gameNav').innerHTML = list.map(x => `
    <div class="nav-card" onclick="openGamePortal('${esc((x.href || x.section_key || '').replace(/^#/, ''))}')">
      <div class="pic">${mediaHTML(x.image || '🎮')}</div>
      <b>${esc(x.title)}</b>
      <span>${esc(x.subtitle || '')}</span>
    </div>`).join('');
}

async function openGamePortal(key) {
  if (key === 'rank' || key === '') {
    const r = await api('/api/games');
    const list = (r.list || []).slice(0, 10);
    return openSheet('游戏榜单', list.map((g, i) => `
      <div class="card tight" style="display:flex;align-items:center;gap:10px;background:#F9FAFC;">
        <b style="width:28px;color:${i < 3 ? '#C9A100' : 'var(--text-dim)'};">#${i + 1}</b>
        <div style="font-size:24px;">${mediaHTML(g.cover || '🎮')}</div>
        <div style="flex:1;"><b>${esc(g.name)}</b><div style="font-size:12px;color:var(--text-dim);">${esc(g.category)}</div></div>
        <span>👍 ${g.likes}</span>
      </div>`).join('') || '<p style="color:var(--text-dim);">暂无榜单</p>');
  }
  if (key === 'tournaments') {
    const r = await api('/api/tournaments');
    const list = r.list || [];
    return openSheet('赛事中心', list.map(t => `
      <div class="tour-card">
        <div class="t">${esc(t.title)}</div>
        <div class="meta">🎮 ${esc(t.game_name || '')} · 📅 ${t.start_time ? new Date(t.start_time).toLocaleString() : '待定'} · ¥${(t.fee / 100).toFixed(2)}</div>
        <p>${esc(t.description || '')}</p>
        <button class="btn sm" onclick="signupTour(${t.id})">我要报名</button>
      </div>`).join('') || '<p style="color:var(--text-dim);text-align:center;">暂无开放赛事</p>');
  }
  if (key === 'guides') {
    const r = await api('/api/games');
    const list = (r.list || []).slice(0, 6);
    return openSheet('游戏攻略', list.map(g => `
      <div class="card tight" style="background:#F9FAFC;">
        <b>${mediaHTML(g.cover || '🎮')} ${esc(g.name)}</b>
        <p style="margin:6px 0 0;color:var(--text-dim);font-size:13px;">${esc(g.description || '到店咨询店员可获得上手建议与推荐组队玩法。')}</p>
      </div>`).join(''));
  }
  if (key.startsWith('/')) location.href = key;
}

async function loadGames() {
  const r = await api('/api/games?category=' + encodeURIComponent(__cat) + '&keyword=' + encodeURIComponent(__kw));
  const list = r.list || [];
  if (!list.length) {
    $('#grid').innerHTML = `<div class="empty" style="grid-column:1/-1;"><img class="mascot" src="/img/mascot.svg"/><p>没有找到相关游戏</p></div>`;
    return;
  }
  $('#grid').innerHTML = list.map(g => `
    <div class="game-card">
      <div class="cover" onclick="showGame(${g.id})">${mediaHTML(g.cover || '🎮')}</div>
      <div class="name" onclick="showGame(${g.id})">${esc(g.name)}</div>
      <div class="cat">${esc(g.category)}</div>
      <div class="actions">
        <span class="act ${g.liked ? 'active' : ''}" onclick="act(${g.id},'like',this)">👍 ${g.likes}</span>
        <span class="act ${g.disliked ? 'active' : ''}" onclick="act(${g.id},'dislike',this)">👎</span>
        <span class="act ${g.favored ? 'active' : ''}" onclick="act(${g.id},'favorite',this)">⭐</span>
        <span class="teamup" onclick="teamup('${g.name}',${g.id})">组队</span>
      </div>
    </div>`).join('');
}
async function act(id, type, el) {
  if (needLogin('操作')) return;
  const r = await api(`/api/games/${id}/${type}`, { method: 'POST' });
  if (r.ok) loadGames();
  else toast(r.msg || '失败');
}
async function showGame(id) {
  const r = await api('/api/games/' + id);
  if (!r.ok) return toast(r.msg);
  const g = r.game;
  openSheet(g.name, `
    <div style="text-align:center;font-size:80px;margin:10px 0;">${mediaHTML(g.cover || '🎮')}</div>
    <div style="text-align:center;color:var(--text-dim);margin-bottom:12px;">${esc(g.category)}</div>
    <p>${esc(g.description || '')}</p>
    <div style="display:flex;gap:8px;justify-content:space-around;padding:12px 0;">
      <div>👍 ${g.likes}</div>
      <div>👎 ${g.dislikes}</div>
    </div>
    <button class="btn block wave" onclick="teamup('${g.name}',${g.id})">一键组队</button>`);
}
async function signupTour(id) {
  if (needLogin('报名')) return;
  openSheet('赛事报名', `
    <div class="form-row"><label>姓名/称呼</label><input id="tr_name" value="${esc(__currentUser?.nickname || '')}"/></div>
    <div class="form-row"><label>联系方式</label><input id="tr_contact" value="${esc(__currentUser?.phone || '')}"/></div>
    <button class="btn block" id="tr_ok">提交报名</button>`, {
    onOpen: () => $('#tr_ok').onclick = async () => {
      const r = await api('/api/tournaments/' + id + '/signup', { method: 'POST', body: { real_name: $('#tr_name').value, contact: $('#tr_contact').value } });
      toast(r.ok ? (r.msg || '报名成功') : r.msg);
      if (r.ok) closeSheet();
    }
  });
}
function teamup(name, id) {
  if (needLogin('组队')) return;
  location.href = '/community?game=' + id + '&name=' + encodeURIComponent(name);
}
