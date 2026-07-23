// 社区：帖子（含评论 & 应征消息）+ 智能匹配 + 用户私聊入口
(async () => {
  await bootstrap({ page: 'community', tab: 'community', fab: 'post' });
  // 应用文案设置
  const s = __settings;
  const tabs = $$('.top-tabs .t');
  if (tabs[0]) tabs[0].textContent = s.section_community_posts_title || '组队帖子';
  if (tabs[1]) tabs[1].textContent = s.section_community_match_title || '智能匹配';
  const desc = $('#mg_desc'); if (desc) desc.textContent = s.section_community_match_desc || desc.textContent;
  let searchTimer;
  $('#post_kw').oninput = e => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => loadPosts(e.target.value.trim()), 250);
  };
  loadPosts();
  $$('.top-tabs .t').forEach(el => el.onclick = () => {
    $$('.top-tabs .t').forEach(x => x.classList.remove('active')); el.classList.add('active');
    $('#tab-posts').style.display = el.dataset.tab === 'posts' ? '' : 'none';
    $('#tab-match').style.display = el.dataset.tab === 'match' ? '' : 'none';
    if (el.dataset.tab === 'match') loadMatch();
  });
})();

function renderAvatar(av, size = 34) {
  if (!av) return '🧑';
  if (/^https?:\/\//i.test(av) || av.startsWith('/')) {
    return `<img src="${av}" style="width:${size}px;height:${size}px;border-radius:50%;object-fit:cover;"/>`;
  }
  return av;
}

function renderAttachments(list = []) {
  if (!list.length) return '';
  return `<div class="post-attachments">${list.map(a => {
    const url = esc(a.url || '');
    const name = esc(a.name || '附件');
    const mime = a.mime || '';
    if (mime.startsWith('image/')) return `<a class="att" href="${url}" target="_blank"><img src="${url}" alt="${name}"/></a>`;
    if (mime.startsWith('video/')) return `<video class="att" src="${url}" controls muted playsinline></video>`;
    return `<a class="att" href="${url}" target="_blank">📎<br/>${name}</a>`;
  }).join('')}</div>`;
}

async function loadPosts(keyword = $('#post_kw')?.value?.trim() || '') {
  const r = await api('/api/community/posts?keyword=' + encodeURIComponent(keyword));
  const list = r.list || [];
  if (!list.length) {
    $('#posts').innerHTML = `<div class="empty"><img class="mascot" src="${__settings.mascot_url || '/img/mascot.svg'}"/><p>还没有组队帖 · 快来发布第一条！</p></div>`;
    return;
  }
  const meId = __currentUser?.id;
  $('#posts').innerHTML = list.map(p => `
    <div class="post-card" data-pid="${p.id}">
      <div class="head" onclick="openPostDetail(${p.id})" style="cursor:pointer;">
        <div class="av">${renderAvatar(p.avatar)}</div>
        <div><div class="nm">${esc(p.nickname || '玩家')}${isMemberLevel(p.level) ? '<span class="level">' + levelText(p.level) + '</span>' : ''}</div>
        <div style="color:var(--text-dim);font-size:12px;">${new Date(p.created_at).toLocaleString()}</div></div>
        ${meId === p.user_id ? '<span class="mine-tag">我发布</span>' : ''}
      </div>
      <div class="body" onclick="openPostDetail(${p.id})" style="cursor:pointer;">${esc(p.content || '')}</div>
      ${renderAttachments(p.attachments || [])}
      <div class="tags">
        <span class="tag">🎮 ${esc(p.game_name)}</span>
        <span class="tag">🕒 ${esc(p.time_desc || '不限')}</span>
        <span class="tag">👥 招 ${p.need_count} 人</span>
      </div>
      <div class="foot">
        <span>💬 ${p.reply_count || 0} · 已有 ${p.apply_count} 位玩家应征</span>
        <div style="display:flex;gap:6px;">
          <button class="btn ghost sm wave" onclick="openPostDetail(${p.id})">查看/评论</button>
          ${meId === p.user_id
            ? `<button class="btn sm wave" onclick="viewApplies(${p.id})">应征消息${p.apply_count?' ('+p.apply_count+')':''}</button>`
            : `<button class="btn sm wave" onclick="applyPost(${p.id})">我要应征</button>`}
        </div>
      </div>
    </div>`).join('');
}

// 打开帖子详情：显示评论列表 + 评论表单，作者可看应征列表
async function openPostDetail(id) {
  const r = await api('/api/community/posts/' + id);
  if (!r.ok) return toast(r.msg || '加载失败');
  const p = r.post, replies = r.replies || [], applies = r.applies || [], isOwner = r.isOwner;
  const meId = __currentUser?.id;
  const canReply = __settings.section_community_reply_enabled !== '0';
  const canPM = __settings.section_community_user_chat_enabled !== '0';
  const html = `
    <div class="post-card" style="box-shadow:none;padding:0;">
      <div class="head">
        <div class="av">${renderAvatar(p.avatar)}</div>
        <div><div class="nm">${esc(p.nickname || '玩家')}${isMemberLevel(p.level) ? '<span class="level">' + levelText(p.level) + '</span>' : ''}</div>
        <div style="color:var(--text-dim);font-size:12px;">${new Date(p.created_at).toLocaleString()}</div></div>
      </div>
      <div class="body">${esc(p.content || '')}</div>
      ${renderAttachments(p.attachments || [])}
      <div class="tags">
        <span class="tag">🎮 ${esc(p.game_name)}</span>
        <span class="tag">🕒 ${esc(p.time_desc || '不限')}</span>
        <span class="tag">👥 招 ${p.need_count} 人</span>
      </div>
    </div>
    <div style="display:flex;gap:6px;margin:10px 0;">
      ${meId && meId !== p.user_id ? `<button class="btn sm wave" onclick="applyPost(${p.id})">我要应征</button>` : ''}
      ${meId && meId !== p.user_id && canPM ? `<button class="btn ghost sm wave" onclick="openUserPM(${p.user_id},'${(p.nickname||'').replace(/'/g,"\\'")}')">💬 私聊 TA</button>` : ''}
      ${isOwner ? `<button class="btn ghost sm" onclick="viewApplies(${p.id})">应征列表 (${applies.length})</button>` : ''}
    </div>

    ${isOwner && applies.length ? `
      <div class="card tight" style="background:#FFF8E0;">
        <b>🎯 收到的应征 (${applies.length})</b>
        ${applies.slice(0, 3).map(a => `
          <div style="padding:6px 0;border-top:1px dashed rgba(0,0,0,.06);">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <b>${renderAvatar(a.avatar, 22)} ${a.nickname || '玩家'}</b>
              <span style="font-size:12px;color:var(--text-dim);">${new Date(a.created_at).toLocaleString()}</span>
            </div>
            ${a.message ? `<div style="font-size:13px;">${a.message}</div>` : ''}
            <div style="display:flex;gap:6px;margin-top:4px;">
              <a class="btn ghost sm" href="tel:${a.phone}">📞 ${a.phone}</a>
              ${canPM ? `<button class="btn ghost sm" onclick="openUserPM(${a.user_id},'${(a.nickname||'').replace(/'/g,"\\'")}')">💬 私聊</button>` : ''}
            </div>
          </div>`).join('')}
        ${applies.length > 3 ? `<button class="btn block ghost sm" style="margin-top:6px;" onclick="viewApplies(${p.id})">查看全部 (${applies.length})</button>` : ''}
      </div>` : ''}

    <div class="card tight" style="background:#F9FAFC;">
      <b>💬 帖子评论 (${replies.length})</b>
      ${!canReply ? '<p style="color:var(--text-dim);font-size:12px;">评论功能已关闭</p>' : ''}
      <div id="pd_replies" style="max-height:40vh;overflow:auto;margin-top:6px;">
        ${replies.length ? replies.map(rp => `
          <div class="reply-row">
            <div class="av">${renderAvatar(rp.avatar, 28)}</div>
            <div style="flex:1;">
              <div style="display:flex;gap:6px;align-items:baseline;">
                <b>${rp.nickname || '玩家'}</b>
                <span style="color:var(--text-dim);font-size:11px;">${new Date(rp.created_at).toLocaleString()}</span>
                ${rp.user_id === p.user_id ? '<span class="lz">楼主</span>' : ''}
              </div>
              <div style="font-size:14px;">${esc(rp.content)}</div>
              ${meId && rp.user_id === meId ? `<a href="javascript:delReply(${rp.id},${p.id})" style="font-size:11px;color:#c33;">删除</a>` : ''}
            </div>
          </div>`).join('') : '<p style="color:var(--text-dim);font-size:13px;padding:10px 0;text-align:center;">暂无评论，快来抢沙发～</p>'}
      </div>
      ${canReply && meId ? `
        <div style="display:flex;gap:6px;margin-top:8px;">
          <input id="pd_rply_in" placeholder="回复点什么..." style="flex:1;padding:8px 10px;border:1px solid var(--line);border-radius:10px;background:#fff;"/>
          ${emojiButton('pd_rply_in','')}
          <button class="btn sm" onclick="sendReply(${p.id})">发送</button>
        </div>` : (canReply && !meId ? '<p style="text-align:center;color:var(--text-dim);font-size:12px;">登录后可以评论</p>' : '')}
    </div>`;
  openSheet('帖子详情', html, { onOpen: () => bindEmojiPickers() });
}

async function sendReply(pid) {
  const inp = $('#pd_rply_in'); const c = inp.value.trim();
  if (!c) return toast('内容不能为空');
  const r = await api(`/api/community/posts/${pid}/reply`, { method: 'POST', body: { content: c } });
  if (!r.ok) return toast(r.msg);
  inp.value = ''; toast('已发布');
  openPostDetail(pid);
}
async function delReply(id, pid) {
  if (!confirm('删除这条评论？')) return;
  const r = await api('/api/community/replies/' + id, { method: 'DELETE' });
  toast(r.ok ? '已删除' : r.msg);
  openPostDetail(pid);
}

// 楼主查看完整应征列表
async function viewApplies(pid) {
  const r = await api('/api/community/posts/' + pid + '/applies');
  if (!r.ok) return toast(r.msg || '无权限');
  const canPM = __settings.section_community_user_chat_enabled !== '0';
  const list = r.list || [];
  const html = list.length ? list.map(a => `
    <div class="card tight" style="background:#F9FAFC;">
      <div style="display:flex;align-items:center;gap:8px;">
        <div style="width:32px;height:32px;background:#EEF2F8;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:16px;">${renderAvatar(a.avatar, 32)}</div>
        <div style="flex:1;"><b>${a.nickname || '玩家'}</b>
          <div style="font-size:12px;color:var(--text-dim);">${new Date(a.created_at).toLocaleString()} · 状态：${({pending:'待处理',accepted:'已接受',rejected:'已拒绝'})[a.status]||a.status}</div>
        </div>
      </div>
      ${a.message ? `<div style="margin:6px 0;">${a.message}</div>` : ''}
      <div style="display:flex;gap:6px;flex-wrap:wrap;">
        <a class="btn ghost sm" href="tel:${a.phone}">📞 ${a.phone}</a>
        ${canPM ? `<button class="btn ghost sm" onclick="openUserPM(${a.user_id},'${(a.nickname||'').replace(/'/g,"\\'")}')">💬 私聊</button>` : ''}
        <button class="btn sm" onclick="setApplyStatus(${a.id},'accepted',${pid})">通过</button>
        <button class="btn ghost sm" onclick="setApplyStatus(${a.id},'rejected',${pid})">拒绝</button>
      </div>
    </div>`).join('') : `<div class="empty"><img class="mascot" src="${__settings.mascot_url || '/img/mascot.svg'}"/><p>暂无应征</p></div>`;
  openSheet('应征消息 · 帖子 #' + pid, html);
}

async function setApplyStatus(id, status, pid) {
  const r = await api('/api/community/applies/' + id + '/status', { method: 'POST', body: { status } });
  toast(r.ok ? '已更新' : r.msg);
  if (r.ok) viewApplies(pid);
}

async function applyPost(id) {
  if (needLogin('应征')) return;
  const html = `<div class="form-row"><label>留言（可选）</label><textarea id="ap_msg" placeholder="打个招呼吧"></textarea></div>
    <div class="composer-tools">${emojiButton('ap_msg')}</div>
    <button class="btn block wave" id="ap_ok">提交应征</button>`;
  openSheet('应征组队帖', html, {
    onOpen: () => {
      bindEmojiPickers();
      $('#ap_ok').onclick = async () => {
        const r = await api(`/api/community/posts/${id}/apply`, { method: 'POST', body: { message: $('#ap_msg').value } });
        if (r.ok) { toast('应征成功，等待发起人联系'); closeSheet(); }
        else toast(r.msg);
      };
    }
  });
}

// 打开与目标用户的私聊
async function openUserPM(target_user_id, nickname) {
  if (needLogin('私聊')) return;
  if (__settings.section_community_user_chat_enabled === '0') return toast('玩家私聊已关闭');
  const r = await api('/api/chat/private/open', { method: 'POST', body: { target_user_id } });
  if (!r.ok) return toast(r.msg);
  // 首次使用提示合规
  if (!localStorage.getItem('user_chat_notice_shown')) {
    localStorage.setItem('user_chat_notice_shown', '1');
    toast(__settings.user_chat_notice || '玩家私聊全程平台留存，请文明交流');
  }
  location.href = '/messages?chat=' + r.id;
}

async function loadMatch() {
  const g = await api('/api/games');
  $('#mg_game').innerHTML = (g.list || []).map(x => `<option value="${x.id}" data-name="${x.name}">${x.name}</option>`).join('');
  const st = await api('/api/community/match/status');
  renderMatchStatus(st);
  const h = await api('/api/community/match/mine');
  $('#mg_history').innerHTML = (h.list || []).slice(0, 10).map(m => `
    <div style="padding:8px 0;border-bottom:1px dashed var(--line);font-size:13px;">
      <b>${m.game_name || '(未指定游戏)'}</b> · ${m.status} · ${new Date(m.created_at).toLocaleString()}
    </div>`).join('') || '<p style="color:var(--text-dim);font-size:13px;">暂无记录</p>';

  $('#mg_start').onclick = async () => {
    if (needLogin('匹配')) return;
    if (__settings.match_enabled === '0') return toast('匹配功能已关闭');
    const sel = $('#mg_game');
    const r = await api('/api/community/match/join', { method: 'POST', body: { game_id: sel.value, game_name: sel.options[sel.selectedIndex].dataset.name } });
    if (!r.ok) return toast(r.msg);
    if (r.matched) {
      confetti();
      openSheet('🎉 匹配成功', `<div style="text-align:center;padding:20px 0;">
        <div style="font-size:60px;">🤝</div>
        <p>已为您匹配到玩家：<b>${r.opponent.nickname}</b></p>
        <p style="color:var(--text-dim);">联系方式：${r.opponent.phone}</p>
        <button class="btn block" onclick="closeSheet()">开始游戏！</button></div>`);
    } else {
      toast('已加入队列，等待匹配');
    }
    setTimeout(loadMatch, 500);
  };
  $('#mg_cancel').onclick = async () => {
    await api('/api/community/match/cancel', { method: 'POST' });
    toast('已取消匹配'); loadMatch();
  };
}
function renderMatchStatus(r) {
  const box = $('#mg_status');
  if (r.status === 'waiting') box.innerHTML = '<span style="color:var(--primary);">⏳ 等待匹配中...</span>';
  else if (r.status === 'matched') box.innerHTML = `✅ 已匹配到 <b>${r.opponent.nickname}</b>（${r.opponent.phone}）`;
  else box.innerHTML = '';
}
