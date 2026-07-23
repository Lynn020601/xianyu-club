// 首页
(async () => {
  await bootstrap({ page: 'home', tab: 'home', fab: 'support' });
  const s = __settings;

  // 品牌 / banner
  $('#slogan').textContent = s.home_banner_title || s.slogan || 'GAME ON！';
  $('#tagline').textContent = s.home_banner_desc || ((s.site_title || '闲鱼社') + '·电玩馆 · ' + (s.business_hours || ''));
  const bookBtn = $('#book_btn'); if (bookBtn && s.home_banner_btn) bookBtn.textContent = s.home_banner_btn;
  const mascotImg = $('.banner .mascot'); if (mascotImg && s.mascot_url) mascotImg.src = s.mascot_url;
  if (s.banner_bg) { const bn = $('.banner'); if (bn) bn.style.background = s.banner_bg; }

  // 门店信息
  $('#addr').textContent = s.address;
  $('#hours').textContent = s.business_hours;
  $('#phone').innerHTML = `<a href="tel:${s.service_phone}">${s.service_phone}</a>`;
  $('#footerAddr').textContent = s.address;
  $('#footerPhone').textContent = s.service_phone;
  $('#footerHours').textContent = s.business_hours;
  $('#footerIcp').textContent = s.icp || '';
  const fs = $('#footerSlogan'); if (fs) fs.textContent = s.footer_slogan || '';

  // 板块显隐 + 标题
  applySection('sec_prices', 'section_home_prices_enabled', 'section_home_prices_title');
  applySection('sec_hotgames', 'section_home_hotgames_enabled', 'section_home_hotgames_title');
  applySection('sec_tours', 'section_home_tours_enabled', 'section_home_tours_title');
  applySection('sec_reviews', 'section_home_reviews_enabled', 'section_home_reviews_title');
  applySection('sec_gallery', 'section_home_gallery_enabled', 'section_home_gallery_title');
  applySection('sec_store', 'section_home_store_enabled', 'section_home_store_title');

  renderPrices(s);
  loadHotGames();
  loadTours();
  loadReviews();
  loadGallery();
})();

function applySection(cardId, enableKey, titleKey) {
  const el = document.getElementById(cardId);
  if (!el) return;
  if (__settings[enableKey] === '0') { el.style.display = 'none'; return; }
  const t = __settings[titleKey];
  if (t) { const h = el.querySelector('.card-title h3'); if (h) h.textContent = t; }
}

function renderPrices(s) {
  const box = $('#prices');
  const rows = [
    ['大厅散座', 'price_hall_normal', 'price_hall_member', '元/时'],
    ['大厅日卡', 'price_hall_day_normal', 'price_hall_day_member', '元'],
    ['大厅夜卡', 'price_hall_night_normal', 'price_hall_night_member', '元'],
    ['双人包间', 'price_double_normal', 'price_double_member', '元/时'],
    ['四人包间', 'price_quad_normal', 'price_quad_member', '元/时'],
    ['桌游区', 'price_boardgame_normal', 'price_boardgame_member', '元'],
  ];
  box.innerHTML = rows.map(([n, kN, kM, u]) => {
    const nv = s[kN], mv = s[kM];
    return `<div class="price-item"><div class="n">${n}</div>
      <div class="v">散客 ¥${nv}${u} · 会员 <span class="gold-text">¥${mv || 0}${mv > 0 ? u : ''}</span></div></div>`;
  }).join('');
}

async function loadHotGames() {
  const r = await api('/api/games');
  const list = (r.list || []).slice(0, 10);
  $('#hot-games').innerHTML = list.map(g => `
    <div class="game-mini" onclick="location.href='/games?id=${g.id}'">
      <div class="cov">${g.cover || '🎮'}</div>
      <div class="nm">${g.name}</div>
      <div class="cat">${g.category}</div>
    </div>`).join('');
}
async function loadTours() {
  const r = await api('/api/tournaments');
  const list = r.list || [];
  if (!list.length) return $('#tours').innerHTML = '<p style="color:var(--text-dim);font-size:13px;">暂无赛事</p>';
  $('#tours').innerHTML = list.map(t => `
    <div class="tour-card">
      <div class="t">${t.title}</div>
      <div class="meta">🎮 ${t.game_name || '不限'} · 📍 ${t.location || '门店'}${t.start_time ? ' · 🕒 ' + new Date(t.start_time).toLocaleString() : ''}</div>
      <div class="meta" style="margin-top:4px;">参赛费：¥${(t.fee / 100).toFixed(2)}（会员免费到店缴费）</div>
      <button class="btn sm wave" onclick="signupTour(${t.id})">立即报名</button>
    </div>`).join('');
}
async function signupTour(id) {
  if (needLogin('报名赛事')) return;
  const html = `<div class="form-row"><label>真实姓名</label><input id="tr_name"/></div>
    <div class="form-row"><label>联系方式（默认使用注册手机号）</label><input id="tr_contact"/></div>
    <p style="color:var(--text-dim);font-size:12px;">📌 报名费到店缴纳，本网站不涉及线上支付</p>
    <button class="btn block wave" id="tr_ok">确认报名</button>`;
  openSheet('赛事报名', html, {
    onOpen: () => {
      $('#tr_ok').onclick = async () => {
        const r = await api('/api/tournaments/' + id + '/signup', { method: 'POST', body: { real_name: $('#tr_name').value, contact: $('#tr_contact').value } });
        if (r.ok) { closeSheet(); toast('报名成功！到店缴费即可参赛'); confetti(); }
        else toast(r.msg || '失败');
      };
    }
  });
}
async function loadReviews() {
  const r = await api('/api/settings/');
  const rv = (r.reviews || []).slice(0, 5);
  $('#reviews').innerHTML = rv.length ? rv.map(v => `
    <div class="review-item">
      <div class="av">${v.avatar || '🧑'}</div>
      <div class="body"><div class="nm">${v.nickname} <span class="stars">${'★'.repeat(v.stars || 5)}</span></div>
        <div class="co">${v.content}</div></div>
    </div>`).join('') : '<p style="color:var(--text-dim);font-size:13px;">暂无评价</p>';
}
async function loadGallery() {
  const r = await api('/api/settings/');
  const gs = r.gallery || [];
  if (!gs.length) {
    $('#gallery').innerHTML = ['📺', '🎮', '🕹️', '🎯', '🀄', '🛋️'].map(e => `<div class="g">${e}</div>`).join('');
    return;
  }
  $('#gallery').innerHTML = gs.map(g => `<div class="g"><img src="${g.url}" alt="${g.caption}"/></div>`).join('');
}

// 预约弹窗（四步）
async function openBookingSheet() {
  if (needLogin('预约')) return;
  if (__settings.booking_enabled === '0') return toast('当前预约通道已关闭');
  window.__book = { step: 1, seat_type: '', seat_no: '', billing: '', date: '', start: '10:00', end_date: '', end: '12:00', snacks: {}, pay_way: 'offline' };
  const html = `
    <div class="steps">
      <div class="s" data-s="1">1.选场地</div>
      <div class="s" data-s="2">2.选时间</div>
      <div class="s" data-s="3">3.选计费</div>
      <div class="s" data-s="4">4.确认下单</div>
    </div>
    <div id="book-body"></div>`;
  openSheet('在线预约', html, { onOpen: () => renderBookStep(1) });
}
function renderBookStep(n) {
  const b = window.__book; b.step = n;
  $$('.steps .s').forEach(el => el.classList.toggle('active', +el.dataset.s <= n));
  const box = $('#book-body');
  if (n === 1) {
    box.innerHTML = `
      <div class="form-row"><label>选择场地类型</label>
        <select id="bk_type">
          <option value="hall">大厅散座</option>
          <option value="double">双人包间</option>
          <option value="quad">四人包间</option>
          <option value="boardgame">桌游区</option>
        </select></div>
      <div id="bk_seat_no_wrap" style="display:none;" class="form-row"><label>包间编号（防重复预定）</label>
        <select id="bk_seat_no"></select></div>
      <button class="btn block wave" onclick="bookNext(2)">下一步 →</button>`;
    $('#bk_type').onchange = e => {
      const v = e.target.value;
      const need = v === 'double' || v === 'quad';
      $('#bk_seat_no_wrap').style.display = need ? '' : 'none';
      const cnt = +__settings[v === 'double' ? 'seats_double_count' : 'seats_quad_count'] || 4;
      $('#bk_seat_no').innerHTML = Array.from({ length: cnt }).map((_, i) => `<option value="${v}-${i + 1}">${v === 'double' ? '双人' : '四人'} 包间 ${i + 1}</option>`).join('');
    };
    $('#bk_type').dispatchEvent(new Event('change'));
    return;
  }
  if (n === 2) {
    const today = new Date().toISOString().slice(0, 10);
    box.innerHTML = `
      <div class="form-row"><label>日期</label><input id="bk_date" type="date" value="${today}"/></div>
      <div class="form-row"><label>结束日期（跨天时选择次日）</label><input id="bk_end_date" type="date" value="${b.end_date || today}"/></div>
      <div class="form-row" style="display:flex;gap:10px;">
        <div style="flex:1;"><label>开始时间（24小时）</label><input id="bk_start" type="time" value="${b.start || '10:00'}"/></div>
        <div style="flex:1;"><label>结束时间（24小时）</label><input id="bk_end" type="time" value="${b.end || '12:00'}"/></div>
      </div>
      <p style="color:var(--text-dim);font-size:12px;">门店 24 小时营业，可自由选择时间段；如跨天请把结束日期选为次日。</p>
      <div style="display:flex;gap:8px;">
        <button class="btn ghost" onclick="renderBookStep(1)">← 上一步</button>
        <button class="btn wave" style="flex:1;" onclick="bookNext(3)">下一步 →</button>
      </div>`;
    return;
  }
  if (n === 3) {
    box.innerHTML = `
      <div class="form-row"><label>计费方式</label>
        <select id="bk_bill">
          <option value="hour">按时计费</option>
          <option value="dayCard">日卡 (8:00–18:00)</option>
          <option value="nightCard">夜卡 (22:00–次日8:00)</option>
        </select></div>
      <div class="snack-entry"><label><input type="checkbox" id="bk_snack_toggle"/> <b>加购零食饮品</b><span>预约时一起选，到店更省心</span></label></div>
      <div id="bk_snacks" style="display:none;"></div>
      <div style="display:flex;gap:8px;">
        <button class="btn ghost" onclick="renderBookStep(2)">← 上一步</button>
        <button class="btn wave" style="flex:1;" onclick="bookNext(4)">下一步 →</button>
      </div>`;
    $('#bk_snack_toggle').onchange = async e => {
      const wrap = $('#bk_snacks'); wrap.style.display = e.target.checked ? '' : 'none';
      if (e.target.checked && !wrap.innerHTML) {
        const r = await api('/api/snacks');
        wrap.innerHTML = r.list.map(s => `
          <div class="snack-pick-card">
            <span class="snack-cover">${s.cover || '🍪'}</span>
            <div style="flex:1;"><div class="snack-name">${s.name}</div><div class="snack-meta">¥${(s.price / 100).toFixed(2)} · 库存 ${s.stock}</div></div>
            <input type="number" min="0" value="0" data-sid="${s.id}" data-price="${s.price}" data-name="${s.name}" class="snack-qty"/>
          </div>`).join('');
      }
    };
    return;
  }
  if (n === 4) {
    const b = window.__book;
    // 汇总零食
    const snacks = [];
    let snackFee = 0;
    $$('#bk_snacks input[data-sid]').forEach(i => {
      const q = +i.value || 0;
      if (q > 0) { snacks.push({ id: +i.dataset.sid, qty: q, name: i.dataset.name, price: +i.dataset.price }); snackFee += q * +i.dataset.price; }
    });
    b.snacks_list = snacks; b.snack_fee = snackFee;
    b.bill_view = $('#bk_bill') ? $('#bk_bill').value : b.billing;
    b.billing = b.bill_view;
    const summary = `
      <div class="card tight" style="background:#F9FAFC;">
        <div>📍 场地：${{hall:'大厅散座',double:'双人包间',quad:'四人包间',boardgame:'桌游区'}[b.seat_type]}${b.seat_no ? ' · ' + b.seat_no : ''}</div>
        <div>📅 ${formatBookTime(b.start_ts)} - ${formatBookTime(b.end_ts)}</div>
        <div>💰 计费：${{hour:'按时',dayCard:'日卡',nightCard:'夜卡'}[b.billing]}</div>
        ${snacks.length ? '<div>🥤 零食：' + snacks.map(s => `${s.name}×${s.qty}`).join('，') + `（¥${(snackFee / 100).toFixed(2)}）</div>` : ''}
      </div>
      <div class="form-row" style="margin-top:12px;"><label>结算方式（无线上支付）</label>
        <select id="bk_pay"><option value="offline">到店结算</option><option value="balance">余额抵扣</option></select></div>
      <div style="display:flex;gap:8px;">
        <button class="btn ghost" onclick="renderBookStep(3)">← 上一步</button>
        <button class="btn wave" style="flex:1;" id="bk_submit">确认下单</button>
      </div>`;
    box.innerHTML = summary;
    $('#bk_submit').onclick = submitBooking;
    return;
  }
}
function parseBookDateTime(date, time) {
  if (!date || !time) return 0;
  const [h, m] = time.split(':').map(Number);
  const d = new Date(date + 'T00:00:00');
  d.setHours(h || 0, m || 0, 0, 0);
  return d.getTime();
}
function formatBookTime(ts) {
  return new Date(ts).toLocaleString([], { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
}
function bookNext(n) {
  const b = window.__book;
  if (b.step === 1) {
    b.seat_type = $('#bk_type').value;
    b.seat_no = $('#bk_seat_no_wrap').style.display === '' ? $('#bk_seat_no').value : '';
  }
  if (b.step === 2) {
    b.date = $('#bk_date').value; b.end_date = $('#bk_end_date').value || b.date; b.start = $('#bk_start').value; b.end = $('#bk_end').value;
    const startTs = parseBookDateTime(b.date, b.start);
    const endTs = parseBookDateTime(b.end_date, b.end);
    if (!startTs || !endTs) return toast('请选择完整预约时间');
    if (endTs <= startTs) return toast('结束时间需晚于开始时间');
    b.start_ts = startTs; b.end_ts = endTs;
  }
  if (b.step === 3) b.billing = $('#bk_bill').value;
  renderBookStep(n);
}
async function submitBooking() {
  const b = window.__book;
  const payload = {
    seat_type: b.seat_type, seat_no: b.seat_no, billing: b.billing,
    start_time: b.start_ts, end_time: b.end_ts,
    snacks: (b.snacks_list || []).map(s => ({ id: s.id, qty: s.qty })),
    pay_way: $('#bk_pay').value
  };
  const r = await api('/api/orders/', { method: 'POST', body: payload });
  if (r.ok) { closeSheet(); toast('预约成功！'); confetti(); }
  else toast(r.msg || '预约失败');
}
