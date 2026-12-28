/* ============================================================================
 * 智游用户端 · 玩家进房签协议 → 订阅消息弹窗 → 3D推门 → 房间内9招小人玩游戏 → 场次结束锁房
 * 独立可集成模块（0 Base64，数据来自 window.ZY_ROOM_DATA / room-data.json）
 * ============================================================================ */
(function () {
  "use strict";

  const DATA = window.ZY_ROOM_DATA || {};
  const ASSET_BASE = (typeof window.ZY_ROOM_ASSET_BASE === "string") ? window.ZY_ROOM_ASSET_BASE : "room_module/";
  function normAsset(u) {
    if (!u || typeof u !== "string") return u;
    if (/^(https?:|data:|blob:|\/)/.test(u)) return u;
    if (ASSET_BASE && u.startsWith(ASSET_BASE)) return u;
    return ASSET_BASE + u.replace(/^\.\//, "");
  }
  if (!DATA.__zyAssetsNormalized) {
    (DATA.themes || []).forEach(th => {
      if (th && th.assets) {
        Object.keys(th.assets).forEach(k => { const v = th.assets[k]; th.assets[k] = Array.isArray(v) ? v.map(normAsset) : normAsset(v); });
      }
    });
    if (DATA.chibiSprites) {
      Object.keys(DATA.chibiSprites).forEach(pk => {
        const grp = DATA.chibiSprites[pk] || {};
        Object.keys(grp).forEach(ps => {
          if (grp[ps] && grp[ps].src) grp[ps].src = normAsset(grp[ps].src);
        });
      });
    }
    if (DATA.demoPeers) {
      Object.keys(DATA.demoPeers).forEach(k => { DATA.demoPeers[k] = normAsset(DATA.demoPeers[k]); });
    }
    DATA.__zyAssetsNormalized = true;
  }
  const TH = DATA.themes || [];
  const STORES = DATA.stores || [];
  const ST_MAP = {};
  STORES.forEach(s => { ST_MAP[s.id] = s; });
  const CHECKIN_SESSIONS = DATA.sessions || [];
  const LV = DATA.levels || [];
  const TIER_META = DATA.tiers || {};
  const V20_UNIFIED_TIERS = {
    new0: { badge: "新客", title: "首次体验 · 智游新客" },
    lv1:  { badge: "LV.1", title: "LV.1 智游新友" },
    lv2:  { badge: "LV.2", title: "LV.2 智游常客" },
    lv3:  { badge: "LV.3", title: "LV.3 智游挚友" },
    lv4:  { badge: "LV.4", title: "LV.4 智游黑卡" },
    lv5:  { badge: "LV.5", title: "LV.5 智游黑金" }
  };
  Object.keys(V20_UNIFIED_TIERS).forEach(k => {
    if (TIER_META[k]) {
      TIER_META[k].badge = V20_UNIFIED_TIERS[k].badge;
      TIER_META[k].title = V20_UNIFIED_TIERS[k].title;
    }
  });
  const CHIBI_SPRITES = DATA.chibiSprites || {};
  const CHIBI_SPRITE_IMGS = {};
  const DEMO_PEERS = DATA.demoPeers || {};

  // 供小月主 Demo 集成时的外部路由回调挂点（可直接覆盖 window.ZY_ROOM_HOOKS）
  window.ZY_ROOM_HOOKS = Object.assign({
    onBackHome: null,              // 点击「← 返回首页」时触发: (ctx) => void
    onSessionEndedGoPhoto: null,   // 场次结束后点击「去领本场 AI 合照 / 看故事复盘」时触发: (ctx) => void
    onAvatarClick: null,           // 点击房间内小人头像时触发（可用于防剧透/游玩历程开关）: (peer, ctx) => void
    onSubscribeAllow: null,        // 订阅消息弹窗点「允许」时触发: (ctx) => void
    onSessionEndedGoJourney: null, // 场次结束后点击「查看我的旅程档案」时触发: (ctx) => void
    onOpenProfile: null,           // 房内点击小人晒主页气泡/名片按钮时触发: (peer, action, ctx) => void
    onStateChange: null            // 主题/阶段/开关变化时通知主 Demo 同步状态条: (ctx) => void
  }, window.ZY_ROOM_HOOKS || {});

  function T(name) {
    return TH.find(t => t.name === name || t.n === name) || TH[0];
  }
  function getStore(storeNameOrId) {
    return ST_MAP[storeNameOrId] || STORES.find(s => s.name === storeNameOrId || s.short === storeNameOrId) || {
      id: "store_default",
      name: storeNameOrId || "郑州·大卫城店",
      short: (storeNameOrId || "郑州·大卫城店").replace(/^郑州·/, ""),
      city: "郑州"
    };
  }
  const XMAS_ROOM_IMGS = {};
  (function preloadXmasRoomAssets() {
    const map = {
      hat: "assets/deco_ny_chibi_hat_240.png",
      sparkler: "assets/prop_ny_hand_sparkler.png",
      scarf: "assets/deco_ny_chibi_hat_240.png",
      apple: "assets/prop_ny_hand_sparkler.png",
      sleigh: "",
      stocking: ""
    };
    Object.keys(map).forEach(k => {
      const im = new Image();
      im.src = map[k];
      XMAS_ROOM_IMGS[k] = im;
    });
  })();

  function drawXmasSnowflakeShape(ctx, x, y, r, rot, alpha, col) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.strokeStyle = col || "#FFFFFF";
    ctx.lineWidth = Math.max(1.0, r * 0.23); ctx.lineCap = "round";
    for (let k = 0; k < 3; k++) {
      ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(r, 0); ctx.stroke();
      if (r >= 4.5) {
        const b = r * 0.56, t = r * 0.25;
        ctx.beginPath();
        ctx.moveTo(b, 0); ctx.lineTo(b + t, -t); ctx.moveTo(b, 0); ctx.lineTo(b + t, t);
        ctx.moveTo(-b, 0); ctx.lineTo(-b - t, -t); ctx.moveTo(-b, 0); ctx.lineTo(-b - t, t);
        ctx.stroke();
      }
      ctx.rotate(Math.PI / 3);
    }
    ctx.restore();
  }

  function getChibiSprite(pack, pose) {
    const p = CHIBI_SPRITES[pack] || CHIBI_SPRITES.chaiqian || {};
    const spec = p[pose] || p.idle;
    if (!spec) return null;
    const key = (CHIBI_SPRITES[pack] ? pack : "chaiqian") + ":" + (p[pose] ? pose : "idle");
    let im = CHIBI_SPRITE_IMGS[key];
    if (!im) {
      im = new Image();
      im.src = spec.src;
      CHIBI_SPRITE_IMGS[key] = im;
    }
    return { img: im, spec };
  }
  Object.keys(CHIBI_SPRITES).forEach(pk => Object.keys(CHIBI_SPRITES[pk]).forEach(ps => getChibiSprite(pk, ps)));

  function themeAssets(t) {
    return (t && t.assets) || {};
  }
  function getRoomNpcPack(themeName) {
    const t = T(themeName);
    return (t && t.npc) || {
      npcName: "现场带场官",
      isMech: false,
      oneLine: "进房后跟紧节奏，安全第一。",
      sigLine: "欢迎入场。",
      survivalHint: "服从场内引导。",
      lv1Quote: "欢迎新探员！",
      lv4Quote: "资深探员欢迎归队！"
    };
  }
  function getCinemaThemePack(themeName) {
    const t = T(themeName);
    const a = themeAssets(t);
    const c = (t && t.doorColors) || { isEmerald: true, p1: "#00E05E", p2: "#F5C451", p3: "#E8FFB8" };
    return {
      isEmerald: Boolean(c.isEmerald),
      tintCls: "",
      doorImg: a.door3D || a.room25D || a.poster || "",
      roomImg: a.room25D || a.poster || "",
      flybyImg: a.flyby || "",
      actionTxt: (t && t.doorActionTxt) || `推开重门 · 踏入《${(t && t.name) || themeName}》实景现场`,
      p1: c.p1, p2: c.p2, p3: c.p3
    };
  }

  const ROOM_PLAYER_AVATARS = DEMO_PEERS;
  const peerAvaUrl = nk => ROOM_PLAYER_AVATARS[nk] || ROOM_PLAYER_AVATARS["小周"] || Object.values(ROOM_PLAYER_AVATARS)[0] || "";
  const peerAvaMarkup = nk => {
    const src = peerAvaUrl(nk);
    return `<img src="${src}" alt="${nk}" style="width:100%;height:100%;object-fit:cover;border-radius:50%;display:block">`;
  };
  const PEER_IMG_CACHE = {};
  function getPeerSvgImg(nk) {
    const src = peerAvaUrl(nk);
    const key = src || "default";
    if (!PEER_IMG_CACHE[key]) {
      const im = new Image();
      if (src) im.src = src;
      PEER_IMG_CACHE[key] = im;
    }
    return PEER_IMG_CACHE[key];
  }

  let state = {
    themeName: (TH.find(t => t.name === "九龙肉铺") || TH.find(t => t.name === "拆迁") || TH[0] || {}).name || "九龙肉铺",
    storeName: "郑州·大卫城店",
    sessionTime: "19:30",
    sessionDur: "100 分钟",
    isRolling: false,
    who: "vet",
    entryTier: "lv4",
    signed: false,
    signedAt: "19:22",
    sigDataUrl: "",
    subPromptEnabled: true,
    doorPhotoIntroEnabled: false,
    subAllowed: false,
    screen: "notice",       // "notice" | "today"
    roomStage: "waiting",   // "waiting" | "ended"
    customNick: "",
    rankVis: "anon",
    roomFeed: [],
    extraPeers: [],
    _dropMePending: false
  };

  function curSession() {
    const t = T(state.themeName);
    const preset = CHECKIN_SESSIONS.find(s => s.theme === (t && t.name));
    if (preset) {
      return {
        theme: t.name,
        store: (t.stores && t.stores[0]) || preset.store,
        time: preset.time,
        dur: t.duration || preset.dur,
        isRolling: Boolean(preset.isRolling)
      };
    }
    return {
      theme: t ? t.name : state.themeName,
      store: (t && t.stores && t.stores[0]) || state.storeName || "郑州·大卫城店",
      time: state.sessionTime || "19:30",
      dur: (t && t.duration) || state.sessionDur || "80 分钟",
      isRolling: false
    };
  }

  function curEntryTier(stObj = state) {
    const tk = stObj && stObj.entryTier;
    if (tk && TIER_META[tk]) return TIER_META[tk];
    if (stObj && stObj.who === "none") return TIER_META.new0;
    if (stObj && stObj.who === "first") return TIER_META.lv1;
    return TIER_META.lv4;
  }

  const playerNo = () => {
    const tm = curEntryTier(state);
    return tm.playerNo || "912,486";
  };

  const sbar = () => `<div class="sbar"><span>19:22</span><span class="r"><svg width="16" height="11" viewBox="0 0 16 11" fill="currentColor"><rect x="0" y="6" width="3" height="5" rx="1"/><rect x="4.5" y="4" width="3" height="7" rx="1"/><rect x="9" y="2" width="3" height="9" rx="1"/><rect x="13" y="0" width="3" height="11" rx="1"/></svg> 5G</span></div>`;
  const cap = () => `<div class="cap"><span class="tap" data-toast="转发给同场队友">${ic("dots",17)}</span><span class="tap" data-act="gohome">${ic("target",17)}</span></div>`;
  const nav = (title, opt={}) => {
    const leftHtml = opt.left ? opt.left : (opt.back ? `<span class="tap" data-act="backnotice" style="display:inline-flex;align-items:center;gap:2px;font-size:13px;font-weight:700">${ic("back",16,2.2)}返回</span>` : `<span></span>`);
    return `<div class="nav ${opt.clear?'clear':''}">${leftHtml}<span class="t">${title}</span>${cap()}</div>`;
  };
  TH.forEach(t => { if (!t.n) t.n = t.name; if (!t.cat) t.cat = t.category; });
const I = {
  back:'<path d="M15 5l-7 7 7 7"/>',
  right:'<path d="M9 6l6 6-6 6"/>',
  dots:'<circle cx="6" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="18" cy="12" r="1.6" fill="currentColor" stroke="none"/>',
  ring:'<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2.8" fill="currentColor" stroke="none"/>',
  compass:'<circle cx="12" cy="12" r="9"/><polygon points="15.5,8.5 13.5,13.5 8.5,15.5 10.5,10.5"/>',
  spark:'<path d="M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2z"/>',
  user:'<circle cx="12" cy="8.5" r="3.6"/><path d="M5 20c.8-3.8 3.6-6 7-6s6.2 2.2 7 6"/>',
  trophy:'<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3M12 14v4M8 20h8"/>',
  fire:'<path d="M12 3c2 3 5 5.2 5 9.2A5 5 0 0 1 7 12c0-2 1-3.6 2-4.6.3 1.4 1.2 2.2 2 2.2-.4-2 .2-4.4 1-6.6z"/>',
  pin:'<path d="M12 21s-6-5.2-6-10a6 6 0 1 1 12 0c0 4.8-6 10-6 10z"/><circle cx="12" cy="11" r="2.2"/>',
  clock:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  users:'<circle cx="9.5" cy="9" r="3"/><path d="M4 19c.6-3 2.7-4.6 5.5-4.6s4.9 1.6 5.5 4.6"/><circle cx="16.5" cy="9.5" r="2.3"/><path d="M15.5 14.6c2.1.2 3.8 1.5 4.3 4"/>',
  check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  lock:'<rect x="5.5" y="11" width="13" height="9" rx="2"/><path d="M8.5 11V8a3.5 3.5 0 0 1 7 0v3"/>',
  starF:'<polygon points="12,3.2 14.7,8.7 20.8,9.6 16.4,13.9 17.4,20 12,17.1 6.6,20 7.6,13.9 3.2,9.6 9.3,8.7" fill="currentColor" stroke="none"/>',
  key:'<circle cx="7.5" cy="12" r="4"/><circle cx="7.5" cy="12" r="1.4" fill="currentColor" stroke="none"/><path d="M11.5 12H21M17.5 12v3M20 12v2.2"/>',
  keyF:'<path d="M7.5 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm0 5.5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z" fill="currentColor" stroke="none"/><path d="M11 11h10v2h-1.5v2.5h-2V13H16v1.8h-2V13h-3z" fill="currentColor" stroke="none"/>',
  camera:'<path d="M4 8h3l1.6-2h6.8L17 8h3a1.5 1.5 0 0 1 1.5 1.5v8.5A1.5 1.5 0 0 1 20 19.5H4A1.5 1.5 0 0 1 2.5 18V9.5A1.5 1.5 0 0 1 4 8z"/><circle cx="12" cy="13.5" r="3.3"/>',
  share:'<path d="M12 4v11M8 8l4-4 4 4"/><path d="M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/>',
  trash:'<path d="M5 7h14M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M7 7l.8 12a1.5 1.5 0 0 0 1.5 1.4h5.4a1.5 1.5 0 0 0 1.5-1.4L17 7"/>',
  doc:'<rect x="6" y="3.5" width="12" height="17" rx="2"/><path d="M9 8.5h6M9 12.5h6M9 16.5h4"/>',
  shield:'<path d="M12 3l7 3v6c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6z"/><path d="M9 12l2 2 4-4"/>',
  wechat:'<circle cx="9.5" cy="10.5" r="6"/><circle cx="15.5" cy="13.5" r="5" fill="var(--bg)"/><circle cx="15.5" cy="13.5" r="5"/><path d="M7.5 9.8h.01M11.2 9.8h.01M14 13h.01M17 13h.01" stroke-width="2.2"/>',
  bell:'<path d="M6.5 16.5h11l-1.3-2V10a4.2 4.2 0 0 0-8.4 0v4.5z"/><path d="M10.3 18.8a1.9 1.9 0 0 0 3.4 0"/>',
  crown:'<path d="M4 17L5.5 8l4.5 4 2-5 2 5 4.5-4L20 17z" fill="currentColor" stroke="none"/>',
  ticket:'<path d="M4 7a1.5 1.5 0 0 1 1.5-1.5h13A1.5 1.5 0 0 1 20 7v2.6a2.4 2.4 0 0 0 0 4.8V17a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17v-2.6a2.4 2.4 0 0 0 0-4.8z"/><path d="M10 8v8" stroke-dasharray="2 2"/>',
  bag:'<path d="M6 8h12l-1 11.5a1.5 1.5 0 0 1-1.5 1.4h-7A1.5 1.5 0 0 1 7 19.5z"/><path d="M9 8V6.8a3 3 0 0 1 6 0V8"/>',
  copy:'<rect x="8.5" y="8.5" width="10" height="11" rx="1.8"/><path d="M5.5 15V6.2A1.7 1.7 0 0 1 7.2 4.5H15"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  minus:'<path d="M5 12h14"/>',
  gift:'<rect x="4" y="9" width="16" height="3.5" rx="1"/><path d="M5.5 12.5h13v7a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1zM12 9v11.5"/><path d="M12 9c-1.8 0-3.5-1.1-3.5-2.5S9.6 4.2 11 5.4L12 9zm0 0c1.8 0 3.5-1.1 3.5-2.5s-1.1-2.3-2.5-1.1L12 9z"/>',
  video:'<polygon points="9.5,7.5 17,12 9.5,16.5" fill="currentColor" stroke="none"/><rect x="3.5" y="5" width="17" height="14" rx="2.5"/>',
  chat:'<path d="M4.5 6.5A2 2 0 0 1 6.5 4.5h11a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H10l-4 3v-3H6.5a2 2 0 0 1-2-2z"/><path d="M8.5 9.5h7M8.5 12.5h4.5"/>',
  archive:'<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><rect x="6" y="7" width="12" height="7" rx="1"/><path d="M8 16.8h8"/>',
  grid:'<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
  search:'<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
  filter:'<path d="M3 6h18M6 12h12M10 18h4"/>',
  play:'<polygon points="6,4 20,12 6,20" fill="currentColor" stroke="none"/>',
  nav:'<polygon points="3,11 21,3 13,21 11,13"/>',
  phone:'<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A15 15 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
  film:'<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><polygon points="10,9 15.5,12 10,15" fill="currentColor" stroke="none"/>',
  info:'<circle cx="12" cy="12" r="8.6"/><path d="M12 11.2v4.6M12 8h.01" stroke-width="2.2"/>',
  gear:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
};
const ic = (k, s=20, w=1.8, c="currentColor") =>
  `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${I[k]||I.spark}</svg>`;


const STAR12 = "20,1.5 23.8,6 29.2,4 29.9,9.8 35.8,10.9 33.4,16.3 38.2,20 33.4,23.7 35.8,29.1 29.9,30.2 29.2,36 23.8,34 20,38.5 16.2,34 10.8,36 10.1,30.2 4.2,29.1 6.6,23.7 1.8,20 6.6,16.3 4.2,10.9 10.1,9.8 10.8,4 16.2,6";
function star(size=32, text="", kind="gold"){
  const pal = {
    gold: ["#DDF59A","#8FD65A","#2F7A22"],
    red:  ["#E12D39","#9E1226","#FFFFFF"],
    silv: ["#E6E9E7","#78827C","#020703"],
    brz:  ["#EDF9C8","#B5E08A","#2F7A22"],
    dim:  ["#E6E6E6","#9B9898","#56635B"]
  }[kind] || ["#DDF59A","#8FD65A","#2F7A22"];
  return `<svg width="${size}" height="${size}" viewBox="0 0 40 40" style="flex:none;filter:drop-shadow(0 2px 4px rgba(2,7,3,.18))">
    <polygon points="${STAR12}" fill="${pal[0]}" stroke="${pal[1]}" stroke-width="1.8"/>
    <circle cx="20" cy="20" r="12" fill="none" stroke="${pal[2]}" stroke-opacity=".28" stroke-width="1" stroke-dasharray="2 1.5"/>
    ${text?`<text x="20" y="24.5" text-anchor="middle" font-size="13.5" font-weight="900" fill="${pal[2]}" font-family="-apple-system,sans-serif">${text}</text>`:""}
  </svg>`;
}

/* ---------- 公共头尾组件 ---------- */

function shortBubbleText(raw){
  const s = String(raw || "").replace(/[“”"]/g, "").trim();
  if (!s) return "";
  const map = {
    "我走第一个！暗房里大家抓紧我～": "我走第一！暗房抓紧我～",
    "稳！我在后面帮你盯着机关和后路。": "稳！后路和机关交给我",
    "这波入场特效排面拉满！今晚必拿S级": "特效拉满！今晚冲S级",
    "全员特效太炸了，阿诚哥在里面都看呆了哈哈": "全员排面炸裂哈哈哈",
    "立个 Flag：谁先叫出声散场请大家喝奶茶！": "谁先尖叫散场请奶茶！",
    "先说好被NPC突然贴脸不算犯规哦喂！": "NPC贴脸不算犯规哦！",
    "有没有大佬伸只手，进门稍微有点方…": "求大佬牵手！有点方…",
    "来站我左手边，闭眼跟紧大佬走！": "站我左边，跟紧我走！",
    "放心，高阶视野带你们直接拿下！": "高阶视野带你们稳过！",
    "收到～别吓我，我紧跟你们走哈哈！": "收到～我紧跟大部队！",
    "走着，我在前排开路看光源！": "走！前排开路交给我",
    "好嘞，等下我在队尾护住小棠和小白！": "好嘞，队尾我来护住！",
    "刚到！准备好了随时进场！": "刚到！准备就位啦～",
    "跟紧我，暗房走位包稳的。": "跟紧我，走位包稳！",
    "哈哈收到！等门一开就出发！": "收到！门一开就冲～",
    "已就位，准备推门冲这局！": "已就位！准备冲这局",
    "刚到！殿堂传奇先替大家探探路～": "殿堂传奇先替大家探路！",
    "踩点赶上啦！听说《1408》双结局超刺激？": "踩点到！听说双结局很炸",
    "哈喽大家好，我第一次刷这个本求带！": "首次打卡求大佬带飞！",
    "大佬就位！走隐藏线的跟上哈～": "走隐藏线的跟紧我！",
    "星阵已就位，谁缺手电管我要～": "谁缺手电找我拿～",
    "哇这进房特效好帅，各位大佬带带我！": "特效太帅啦，求带！"
  };
  if (map[s]) return map[s];
  return s.length > 12 ? (s.slice(0, 11) + "…") : s;
}

function getRoomNpcCards(np, t, sess){
  if (sess && sess.isRolling){
    return [{
      name: `《${t.n}》滚场通道`,
      roleTag: "极速单码 · 滚场",
      oneLine: "怕黑可到入口领免追手电，散场高清合照按批次企微直发，无需凑人随时进。",
      imgKey: t.img,
      isRolling: true,
      isMech: true,
      sigLine: "随到随进、不卡场次，手机存柜前扫码加本批次领照群。",
      tips: ["怕黑可在入口向店员领免追手电", "散场高清合照与抓拍按批次直发领照群"]
    }];
  }
  if (Array.isArray(np.castList) && np.castList.length){
    return np.castList.slice(0, 3);
  }
  return [{
    name: np.npcName,
    roleTag: np.isMech ? "纯机械·无追逐" : "真人NPC",
    oneLine: np.oneLine,
    imgKey: np.npcKey,
    isRolling: false,
    isMech: np.isMech,
    bioTitle: np.bioTitle,
    bio: np.bio,
    sigLine: np.sigLine,
    tips: np.survivalHint ? [np.survivalHint] : []
  }];
}

function buildRoomPeers(stObj){
  const tm = curEntryTier(stObj);
  const meNick = (stObj && stObj.customNick && stObj.customNick.trim()) ? stObj.customNick.trim() : tm.playerName;
  const isAnon = stObj.rankVis === "off";
  const staticRoster = [
    {nick:"阿泽", lvNum:4, badge:"Lv.4", plays:"15场"},
    {nick:"K哥",  lvNum:3, badge:"Lv.3", plays:"8场"},
    {nick:"小棠", lvNum:1, badge:"Lv.1", plays:"2场"},
    {nick:"林深", lvNum:2, badge:"Lv.2", plays:"4场"},
    {nick:"小白", lvNum:0, badge:"新客", plays:"首玩"}
  ].filter(pr => pr.nick !== meNick).slice(0, 4);

  const peerMap = new Map();
  peerMap.set(meNick, {nick:meNick, disp:isAnon ? `第${tm.playerNo}位` : meNick, lvNum:tm.lvNum, badge:tm.badge, plays:tm.lvNum>=5?"28场":tm.lvNum===4?"13场":tm.lvNum===3?"7场":tm.lvNum===2?"3场":tm.lvNum===1?"2场":"首玩", me:true});
  staticRoster.forEach(pr => peerMap.set(pr.nick, {nick:pr.nick, disp:pr.nick, lvNum:pr.lvNum, badge:pr.badge, plays:pr.plays, me:false}));
  (stObj.extraPeers || []).forEach(pr => {
    if (pr.nick !== meNick) peerMap.set(pr.nick, {nick:pr.nick, disp:pr.nick, lvNum:pr.lvNum, badge:pr.badge, plays:pr.plays||"4场", me:false});
  });
  return [...peerMap.values()].sort((a,b)=>(b.lvNum - a.lvNum) || (b.me?1:0) - (a.me?1:0));
}



  function cleanupRoomBallStages(rootEl){
    if (!rootEl) return;
    const targets = rootEl.matches && rootEl.matches(".screen") ? [rootEl] : [...rootEl.querySelectorAll(".screen")];
    targets.forEach(scr => {
      if (scr._ballCtrl && typeof scr._ballCtrl.destroy === "function"){
        scr._ballCtrl.destroy();
        scr._ballCtrl = null;
      }
    });
  }

/* ==================== V4.6 升级：2.5D 主题微缩房间 × 游戏小人破门变身与萌系互殴引擎 ==================== */
let _roomSfxCtx = null;
function playRoomSfx(kind) {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!_roomSfxCtx) _roomSfxCtx = new AC();
    if (_roomSfxCtx.state === "suspended") _roomSfxCtx.resume().catch(()=>{});
    const ctx = _roomSfxCtx, now = ctx.currentTime;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.connect(gain); gain.connect(ctx.destination);
    if (kind === "jingle") {
      if (window.__zyXmasJingleUntil && now < window.__zyXmasJingleUntil) return;
      const runJingle = () => {
        const tBase = ctx.currentTime + 0.02;
        const beat = 0.195;
        // 完整 32 拍《Jingle Bells 铃儿响叮当》双段连奏（约 6.4 秒，精准匹配圣诞老人 2 趟弧形穿屏！）
        const melody = [
          // 第1句：Jingle bells, jingle bells, jingle all the way!
          [659.25, 0.0, 0.9], [659.25, 1.0, 0.9], [659.25, 2.0, 1.8],
          [659.25, 4.0, 0.9], [659.25, 5.0, 0.9], [659.25, 6.0, 1.8],
          [659.25, 8.0, 0.9], [783.99, 9.0, 0.9], [523.25, 10.0, 1.35], [587.33, 11.4, 0.55], [659.25, 12.0, 3.2],
          // 第2句：Oh what fun it is to ride in a one-horse open sleigh!
          [698.46, 16.0, 0.9], [698.46, 17.0, 0.9], [698.46, 18.0, 1.25], [698.46, 19.3, 0.65],
          [698.46, 20.0, 0.9], [659.25, 21.0, 0.9], [659.25, 22.0, 0.9], [659.25, 23.0, 0.45], [659.25, 23.5, 0.45],
          [783.99, 24.0, 0.9], [783.99, 25.0, 0.9], [698.46, 26.0, 0.9], [587.33, 27.0, 0.9], [523.25, 28.0, 3.2]
        ];
        const chords = [
          [[261.63, 329.63], 0.0, 3.6],
          [[261.63, 329.63], 4.0, 3.6],
          [[261.63, 392.00], 8.0, 3.6],
          [[261.63, 329.63], 12.0, 3.6],
          [[349.23, 440.00], 16.0, 3.6],
          [[261.63, 329.63], 20.0, 3.6],
          [[293.66, 369.99], 24.0, 3.6],
          [[261.63, 392.00], 28.0, 3.8]
        ];
        const master = ctx.createGain();
        master.gain.setValueAtTime(0.92, tBase);
        master.connect(ctx.destination);

        melody.forEach(([freq, bStart, bDur]) => {
          const t0 = tBase + bStart * beat, dur = Math.max(0.15, bDur * beat);
          const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain();
          o1.type = "sine"; o1.frequency.setValueAtTime(freq, t0);
          o2.type = "triangle"; o2.frequency.setValueAtTime(freq * 2, t0);
          const g2 = ctx.createGain(); g2.gain.setValueAtTime(0.24, t0);
          o1.connect(g); o2.connect(g2); g2.connect(g); g.connect(master);
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.linearRampToValueAtTime(0.078, t0 + 0.01);
          g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur + 0.15);
          o1.start(t0); o2.start(t0);
          o1.stop(t0 + dur + 0.17); o2.stop(t0 + dur + 0.17);
        });

        chords.forEach(([freqs, bStart, bDur]) => {
          const t0 = tBase + bStart * beat, dur = bDur * beat;
          freqs.forEach(freq => {
            const oc = ctx.createOscillator(), gc = ctx.createGain();
            oc.type = "triangle"; oc.frequency.setValueAtTime(freq, t0);
            oc.connect(gc); gc.connect(master);
            gc.gain.setValueAtTime(0.0001, t0);
            gc.gain.linearRampToValueAtTime(0.022, t0 + 0.035);
            gc.gain.exponentialRampToValueAtTime(0.0006, t0 + dur);
            oc.start(t0); oc.stop(t0 + dur + 0.03);
          });
        });

        try {
          const sr = ctx.sampleRate, len = Math.floor(sr * 0.06);
          const buf = ctx.createBuffer(1, len, sr), ch = buf.getChannelData(0);
          for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.34));
          for (let b = 0; b < 48; b += 2) {
            const t0 = tBase + b * beat;
            const src = ctx.createBufferSource(); src.buffer = buf;
            const flt = ctx.createBiquadFilter(); flt.type = "bandpass"; flt.frequency.setValueAtTime(7000, t0); flt.Q.setValueAtTime(4.5, t0);
            const gs = ctx.createGain(); gs.gain.setValueAtTime(b % 4 === 0 ? 0.042 : 0.024, t0);
            src.connect(flt); flt.connect(gs); gs.connect(master);
            src.start(t0);
          }
        } catch(e) {}
        window.__zyXmasJingleUntil = tBase + 49.0 * beat;
      };
      if (ctx.state === "suspended") {
        ctx.resume().then(runJingle).catch(()=>{});
      } else {
        runJingle();
      }
      return;
    }
    if (kind === "snowpop") {
      [880, 1318.5, 1760, 2093].forEach((freq, idx) => {
        const o2 = ctx.createOscillator(), g2 = ctx.createGain();
        o2.connect(g2); g2.connect(ctx.destination);
        o2.type = "triangle"; o2.frequency.setValueAtTime(freq, now + idx * 0.03);
        g2.gain.setValueAtTime(0.04, now + idx * 0.03);
        g2.gain.exponentialRampToValueAtTime(0.0008, now + idx * 0.03 + 0.28);
        o2.start(now + idx * 0.03); o2.stop(now + idx * 0.03 + 0.30);
      });
      return;
    }
    if (kind === "door") {
      osc.type = "triangle"; osc.frequency.setValueAtTime(150, now); osc.frequency.exponentialRampToValueAtTime(92, now + 0.20);
      gain.gain.setValueAtTime(0.06, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.start(now); osc.stop(now + 0.23);
    } else if (kind === "morph") {
      osc.type = "sine"; osc.frequency.setValueAtTime(360, now); osc.frequency.exponentialRampToValueAtTime(760, now + 0.17);
      gain.gain.setValueAtTime(0.07, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.20);
      osc.start(now); osc.stop(now + 0.21);
    } else if (kind === "bonk") {
      osc.type = "sine"; osc.frequency.setValueAtTime(190, now); osc.frequency.exponentialRampToValueAtTime(470, now + 0.08); osc.frequency.exponentialRampToValueAtTime(130, now + 0.21);
      gain.gain.setValueAtTime(0.09, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
      osc.start(now); osc.stop(now + 0.24);
    } else if (kind === "punch") {
      osc.type = "square"; osc.frequency.setValueAtTime(210, now); osc.frequency.exponentialRampToValueAtTime(68, now + 0.10);
      gain.gain.setValueAtTime(0.07, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.start(now); osc.stop(now + 0.12);
    } else if (kind === "kick") {
      osc.type = "sawtooth"; osc.frequency.setValueAtTime(310, now); osc.frequency.exponentialRampToValueAtTime(85, now + 0.15);
      gain.gain.setValueAtTime(0.06, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      osc.start(now); osc.stop(now + 0.18);
    } else {
      osc.type = "sine"; osc.frequency.setValueAtTime(520, now); osc.frequency.exponentialRampToValueAtTime(680, now + 0.08);
      gain.gain.setValueAtTime(0.05, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.10);
      osc.start(now); osc.stop(now + 0.11);
    }
  } catch (_) {}
}

function rRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function mapThemeSceneSpec(themeName) {
  const map = {
    "拆迁":     { id:"chaiqian",  plate:"602",  propHint:"别乱敲602室门！里面手电刚亮了一下！" },
    "九龙肉铺": { id:"jiulong",   plate:"冷库", propHint:"冷库门缝在冒白雾…谁走第一个去掀帘子？" },
    "1408":     { id:"hotel1408", plate:"1408", propHint:"叮！前台铜铃响了一声，1408门牌在闪！" },
    "隔离医院": { id:"geli",      plate:"8F",   propHint:"纯机械本无真人追！心电仪波形刚跳了一下！" },
    "安和医院": { id:"geli",      plate:"3F",   propHint:"三楼冷雾药房门禁已亮起，准备出发！" },
    "川奈病院": { id:"geli",      plate:"病区", propHint:"走廊推车声停了，抓紧队友衣角！" },
    "夜嫁":     { id:"yejia",     plate:"喜堂", propHint:"喜堂红灯笼晃得好美！留心脚下机关格～" },
    "阴宅":     { id:"yejia",     plate:"祠堂", propHint:"供桌后面暗墙有动静，全员纯机械别慌！" },
    "末日鬼城": { id:"mori",      plate:"冥街", propHint:"入口有免追小手电，怕黑随时比X降恐！" },
    "青川鬼校 2.0": { id:"mori",  plate:"3F",   propHint:"3F全息走廊已亮灯，系紧鞋带准备冲！" }
  };
  return map[themeName] || { id:"chaiqian", plate:"暗门", propHint:"门后机关已就绪，大家跟紧大部队！" };
}

function drawDioramaRoom(ctx, W, H, spec, nowSec, doorOpen) {
  const wallY = Math.round(H * 0.39);
  const sideW = Math.max(16, Math.round(W * 0.062));
  const id = spec.id;
  ctx.save();

  const palettes = {
    chaiqian:  { wallTop:"#2A332D", wallBot:"#39453D", wainscot:"#496B56", floorTop:"#545E57", floorBot:"#38403B", sideL:"#232B26", sideR:"#1F2722", gridCol:"rgba(18,24,20,0.36)", skirting:"#1E2621" },
    jiulong:   { wallTop:"#11221D", wallBot:"#1B362E", wainscot:"#162C25", floorTop:"#29423A", floorBot:"#172621", sideL:"#0E1D18", sideR:"#0C1915", gridCol:"rgba(0,224,94,0.16)",  skirting:"#091410" },
    hotel1408: { wallTop:"#38181C", wallBot:"#4F2328", wainscot:"#5E2F1E", floorTop:"#472723", floorBot:"#2B1614", sideL:"#2E1316", sideR:"#281013", gridCol:"rgba(245,196,81,0.14)", skirting:"#381A12" },
    geli:      { wallTop:"#20363A", wallBot:"#2E4B50", wainscot:"#3A6066", floorTop:"#3F595E", floorBot:"#283B3F", sideL:"#1B2E32", sideR:"#18292C", gridCol:"rgba(107,237,155,0.16)",skirting:"#142326" },
    yejia:     { wallTop:"#36151B", wallBot:"#4D1F27", wainscot:"#5C252C", floorTop:"#46393C", floorBot:"#2B2225", sideL:"#2B1015", sideR:"#250E12", gridCol:"rgba(245,196,81,0.12)", skirting:"#331318" },
    mori:      { wallTop:"#1B2030", wallBot:"#283048", wainscot:"#2F3854", floorTop:"#394156", floorBot:"#232836", sideL:"#161B29", sideR:"#131724", gridCol:"rgba(159,225,18,0.12)", skirting:"#101420" }
  };
  const pal = palettes[id] || palettes.chaiqian;

  const wg = ctx.createLinearGradient(0, 0, 0, wallY);
  wg.addColorStop(0, pal.wallTop); wg.addColorStop(1, pal.wallBot);
  ctx.fillStyle = wg; ctx.fillRect(0, 0, W, wallY);

  ctx.fillStyle = pal.wainscot; ctx.fillRect(sideW, wallY - 32, W - sideW * 2, 32);
  ctx.fillStyle = "rgba(255,255,255,0.14)"; ctx.fillRect(sideW, wallY - 33, W - sideW * 2, 1.5);
  ctx.fillStyle = pal.skirting; ctx.fillRect(sideW, wallY - 5, W - sideW * 2, 6);

  const fg = ctx.createLinearGradient(0, wallY, 0, H);
  fg.addColorStop(0, pal.floorTop); fg.addColorStop(1, pal.floorBot);
  ctx.fillStyle = fg; ctx.fillRect(0, wallY, W, H - wallY);

  ctx.strokeStyle = pal.gridCol; ctx.lineWidth = 1;
  for (let i = 1; i <= 5; i++) {
    const py = wallY + Math.pow(i / 6, 1.15) * (H - wallY);
    ctx.beginPath(); ctx.moveTo(0, py); ctx.lineTo(W, py); ctx.stroke();
  }
  for (let j = -3; j <= 3; j++) {
    ctx.beginPath(); ctx.moveTo(W / 2 + j * (W * 0.12), wallY); ctx.lineTo(W / 2 + j * (W * 0.22), H); ctx.stroke();
  }

  ctx.fillStyle = pal.sideL;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(sideW, 0); ctx.lineTo(sideW, wallY); ctx.lineTo(0, H * 0.92); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.08)";
  ctx.beginPath(); ctx.moveTo(sideW, 0); ctx.lineTo(sideW, wallY); ctx.lineTo(0, H * 0.92); ctx.stroke();

  ctx.fillStyle = pal.sideR;
  ctx.beginPath(); ctx.moveTo(W, 0); ctx.lineTo(W - sideW, 0); ctx.lineTo(W - sideW, wallY); ctx.lineTo(W, H * 0.92); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(W - sideW, 0); ctx.lineTo(W - sideW, wallY); ctx.lineTo(W, H * 0.92); ctx.stroke();

  // 左侧进房门（纯净无多余说明标牌）
  const dx = sideW + 10, dy = wallY - 66, dw = 42, dh = 66;
  ctx.fillStyle = doorOpen > 0.02 ? "#0D381E" : "#111A15";
  rRectPath(ctx, dx, dy, dw, dh, 4); ctx.fill();
  if (doorOpen > 0.02) {
    const beamGrad = ctx.createLinearGradient(dx + dw / 2, wallY, dx + 130, wallY + 92);
    beamGrad.addColorStop(0, `rgba(190,234,88,${0.44 * doorOpen})`);
    beamGrad.addColorStop(0.5, `rgba(0,224,94,${0.18 * doorOpen})`);
    beamGrad.addColorStop(1, "rgba(0,224,94,0)");
    ctx.fillStyle = beamGrad;
    ctx.beginPath(); ctx.moveTo(dx + 2, wallY); ctx.lineTo(dx + dw + 6, wallY); ctx.lineTo(dx + 144, wallY + 94); ctx.lineTo(dx - 8, wallY + 82); ctx.closePath(); ctx.fill();
    const innerGlow = ctx.createLinearGradient(dx, dy, dx + dw, dy + dh);
    innerGlow.addColorStop(0, `rgba(207,240,122,${0.9 * doorOpen})`);
    innerGlow.addColorStop(1, `rgba(0,224,94,${0.5 * doorOpen})`);
    ctx.fillStyle = innerGlow; ctx.fillRect(dx + 2, dy + 2, dw - 4, dh - 2);
  }
  const leafW = Math.max(6, dw * (1 - doorOpen * 0.78));
  ctx.fillStyle = id === "hotel1408" ? "#9E6832" : (id === "geli" ? "#5B858C" : (id === "yejia" ? "#822A31" : "#395C49"));
  ctx.fillRect(dx, dy, leafW, dh);
  ctx.strokeStyle = "rgba(255,255,255,0.26)"; ctx.lineWidth = 1.3; ctx.strokeRect(dx, dy, dw, dh);
  if (id === "chaiqian" || id === "geli") {
    ctx.strokeStyle = "rgba(12,20,16,0.55)";
    for (let gx = dx + 8; gx < dx + leafW - 4; gx += 8) {
      ctx.beginPath(); ctx.moveTo(gx, dy + 6); ctx.lineTo(gx, dy + dh - 4); ctx.stroke();
    }
  }

  // 右侧暗房关卡门（仿真微缩门牌）
  const rx = W - sideW - 52, ry = wallY - 66, rw = 42, rh = 66;
  ctx.fillStyle = id === "hotel1408" ? "#471C17" : (id === "yejia" ? "#59181F" : "#1A241F");
  rRectPath(ctx, rx, ry, rw, rh, 4); ctx.fill();
  ctx.strokeStyle = id === "hotel1408" ? "rgba(245,196,81,0.52)" : "rgba(255,255,255,0.20)";
  ctx.lineWidth = 1.3; ctx.strokeRect(rx, ry, rw, rh);
  ctx.fillStyle = "#F5C451"; ctx.beginPath(); ctx.arc(rx + 8, ry + rh * 0.55, 2.3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.12)"; rRectPath(ctx, rx + 9, ry + 10, rw - 18, 11, 2.5); ctx.fill();
  ctx.fillStyle = id === "hotel1408" ? "#FFE49E" : "rgba(255,255,255,0.72)";
  ctx.font = "800 7.5px -apple-system, sans-serif"; ctx.textAlign = "center";
  ctx.fillText(spec.plate, rx + rw / 2, ry + 18);

  const cx = W * 0.50;
  if (id === "chaiqian") {
    ctx.fillStyle = "rgba(255,255,255,0.06)"; ctx.beginPath(); ctx.arc(cx - 52, wallY - 46, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#293830"; ctx.fillRect(cx - 72, wallY - 54, 17, 21);
    ctx.strokeStyle = "rgba(255,255,255,0.2)"; ctx.strokeRect(cx - 72, wallY - 54, 17, 21);

    ctx.save(); ctx.translate(cx + 6, wallY - 41); ctx.rotate(-0.06);
    ctx.strokeStyle = "rgba(238,58,58,0.90)"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 21, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "rgba(245,68,68,0.92)"; ctx.font = "900 22px 'Songti SC', serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("拆", 0, 1);
    ctx.restore();

    const sway = Math.sin(nowSec * 1.9) * 7.5, flick = Math.sin(nowSec * 17) > 0.93 ? 0.5 : 1.0;
    ctx.strokeStyle = "#111"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(cx, 0); ctx.lineTo(cx + sway, 30); ctx.stroke();
    ctx.fillStyle = `rgba(255,222,128,${0.98 * flick})`;
    ctx.beginPath(); ctx.arc(cx + sway, 33, 4.5, 0, Math.PI * 2); ctx.fill();
    const cone = ctx.createRadialGradient(cx + sway * 2, wallY + 62, 8, cx + sway * 2, wallY + 62, 124);
    cone.addColorStop(0, `rgba(255,216,120,${0.25 * flick})`); cone.addColorStop(1, "rgba(255,216,120,0)");
    ctx.fillStyle = cone; ctx.fillRect(0, 28, W, H - 28);

    ctx.fillStyle = "#8C6D4B"; ctx.fillRect(dx + dw + 8, wallY - 17, 23, 21);
    ctx.strokeStyle = "#4D3924"; ctx.strokeRect(dx + dw + 8, wallY - 17, 23, 21);
    ctx.fillStyle = "#D9383A"; rRectPath(ctx, dx + dw + 35, wallY - 12, 7.5, 16, 3); ctx.fill();
  } else if (id === "jiulong") {
    const buzz = Math.sin(nowSec * 23) > 0.94 ? 0.58 : 1;
    ctx.save(); ctx.shadowColor = "#FF3B5C"; ctx.shadowBlur = 13 * buzz;
    ctx.strokeStyle = `rgba(255,82,110,${0.95 * buzz})`; ctx.lineWidth = 2;
    rRectPath(ctx, cx - 64, 34, 68, 26, 5); ctx.stroke();
    ctx.fillStyle = `rgba(255,205,214,${0.98 * buzz})`; ctx.font = "900 12px 'PingFang SC', sans-serif";
    ctx.textAlign = "center"; ctx.fillText("九龍肉檔", cx - 30, 51); ctx.restore();

    ctx.save(); ctx.shadowColor = "#00E05E"; ctx.shadowBlur = 12;
    ctx.strokeStyle = "#00E05E"; ctx.lineWidth = 1.8;
    rRectPath(ctx, cx + 10, 37, 54, 22, 4); ctx.stroke();
    ctx.fillStyle = "#C6FFAF"; ctx.font = "800 10px 'PingFang SC', sans-serif";
    ctx.textAlign = "center"; ctx.fillText("冷庫重地", cx + 37, 52); ctx.restore();

    for (let m = 0; m < 4; m++) {
      const mx = ((nowSec * 24 + m * 88) % (W + 80)) - 40, my = wallY + 24 + (m % 2) * 34;
      const mg = ctx.createRadialGradient(mx, my, 4, mx, my, 44);
      mg.addColorStop(0, "rgba(225,250,238,0.22)"); mg.addColorStop(1, "rgba(225,250,238,0)");
      ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(mx, my, 44, 0, Math.PI * 2); ctx.fill();
    }
  } else if (id === "hotel1408") {
    ctx.fillStyle = "#7D1722";
    ctx.beginPath(); ctx.moveTo(cx - 52, wallY + 3); ctx.lineTo(cx + 52, wallY + 3); ctx.lineTo(cx + 92, H); ctx.lineTo(cx - 92, H); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(245,196,81,0.68)"; ctx.lineWidth = 2; ctx.stroke();

    ctx.fillStyle = "#3B1814"; rRectPath(ctx, cx - 46, 36, 92, 28, 6); ctx.fill();
    ctx.strokeStyle = "#E5B24C"; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = "#FFE8A6"; ctx.font = "900 11.5px 'Songti SC', serif"; ctx.textAlign = "center";
    ctx.fillText("真情酒店 · 14F", cx, 54);
  } else if (id === "geli") {
    ctx.fillStyle = "#09181C"; rRectPath(ctx, cx - 54, 32, 108, 38, 6); ctx.fill();
    ctx.strokeStyle = "rgba(0,224,94,0.58)"; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.save(); ctx.beginPath(); ctx.rect(cx - 50, 34, 100, 34); ctx.clip();
    ctx.strokeStyle = "#00E05E"; ctx.lineWidth = 1.9; ctx.beginPath();
    for (let px = -50; px <= 50; px += 3) {
      const ph = (px + nowSec * 65) % 44;
      const py = (ph > 16 && ph < 20) ? 39 : ((ph >= 20 && ph < 24) ? 62 : ((ph >= 24 && ph < 28) ? 47 : 53));
      if (px === -50) ctx.moveTo(cx + px, py); else ctx.lineTo(cx + px, py);
    }
    ctx.stroke(); ctx.restore();
    ctx.fillStyle = "#9FE112"; ctx.font = "800 8px monospace"; ctx.textAlign = "right";
    ctx.fillText("78 BPM", cx + 48, 43);
    ctx.fillStyle = "rgba(245,196,81,0.30)"; ctx.fillRect(sideW, wallY, W - sideW * 2, 5);
  } else if (id === "yejia") {
    for (let k = -2; k <= 2; k++) {
      const lx = cx + k * 38 + Math.sin(nowSec * 1.6 + k) * 2.4, ly = 34 + Math.abs(k) * 3;
      ctx.fillStyle = "#E62E3B"; ctx.beginPath(); ctx.ellipse(lx, ly + 8, 8.5, 10.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#F5C451"; ctx.lineWidth = 1; ctx.strokeRect(lx - 3.5, ly - 3, 7, 2.2);
    }
    ctx.save(); ctx.translate(cx, wallY + (H - wallY) * 0.52); ctx.scale(1, 0.56);
    ctx.strokeStyle = "rgba(245,196,81,0.45)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 52, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "rgba(225,42,54,0.26)"; ctx.fill(); ctx.restore();
    ctx.fillStyle = "rgba(255,214,102,0.52)"; ctx.font = "900 20px 'Songti SC', serif"; ctx.textAlign = "center";
    ctx.fillText("囍", cx, wallY + (H - wallY) * 0.55);
  } else if (id === "mori") {
    ctx.fillStyle = "#153325"; rRectPath(ctx, cx - 50, 34, 100, 32, 7); ctx.fill();
    ctx.strokeStyle = "#00E05E"; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = "#BEEA58"; ctx.font = "900 10px 'PingFang SC', sans-serif"; ctx.textAlign = "center";
    ctx.fillText("免追手电补给站", cx, 49);
    ctx.fillStyle = "#B8FFCE"; ctx.font = "700 8px 'PingFang SC', sans-serif";
    ctx.fillText("怕黑领灯 · 比 X 降恐", cx, 60);
  }

  ctx.restore();
  return { wallY, doorX: dx + dw * 0.65, doorY: wallY + 10, innerX: rx + 10, innerY: wallY + 18 };
}

function bindRoomBallStage(scrEl, stObj, isStatic=false){
  if (!scrEl) return;
  cleanupRoomBallStages(scrEl);
  const stage = scrEl.querySelector(".room-ball-stage");
  const cv = stage ? stage.querySelector(".ball-canvas") : null;
  if (!stage || !cv) return;
  const dockScroll = scrEl.querySelector(".dock-rail-scroll");
  const dockThumb = scrEl.querySelector(".dock-rail-thumb");
  const dockNext = scrEl.querySelector(".dock-rail-next");
  if (dockScroll && !dockScroll.dataset.boundOpt3) {
    dockScroll.dataset.boundOpt3 = "1";
    const syncDockRail = () => {
      const maxS = Math.max(1, dockScroll.scrollWidth - dockScroll.clientWidth);
      const ratio = Math.min(1, Math.max(0, dockScroll.scrollLeft / maxS));
      if (dockThumb) dockThumb.style.transform = `translateX(${(ratio * 38).toFixed(1)}px)`;
      if (dockNext) dockNext.textContent = ratio >= 0.92 ? "‹" : "›";
    };
    dockScroll.addEventListener("scroll", syncDockRail, { passive: true });
    if (dockNext) {
      dockNext.addEventListener("click", (ev) => {
        ev.stopPropagation();
        const maxS = Math.max(1, dockScroll.scrollWidth - dockScroll.clientWidth);
        if (dockScroll.scrollLeft >= maxS - 12) {
          dockScroll.scrollTo({ left: 0, behavior: "smooth" });
        } else {
          dockScroll.scrollBy({ left: 210, behavior: "smooth" });
        }
      });
    }
    syncDockRail();
    if (!isStatic && !window._zyDockNudged) {
      window._zyDockNudged = true;
      setTimeout(() => {
        if (dockScroll && dockScroll.scrollLeft === 0) {
          dockScroll.scrollTo({ left: 42, behavior: "smooth" });
          setTimeout(() => { if (dockScroll) dockScroll.scrollTo({ left: 0, behavior: "smooth" }); }, 420);
        }
      }, 720);
    }
  }

  stage.querySelectorAll(".ball-rings, .ball-layer, .ball-bub-layer").forEach(n => n.remove());

  const useState = stObj || state;
  const sess = CHECKIN_SESSIONS[useState.sessionIdx || 0] || CHECKIN_SESSIONS[0];
  const sceneSpec = mapThemeSceneSpec(sess.theme);
  const peers = buildRoomPeers(useState);
  const tm = curEntryTier(useState);
  const meNick = tm.playerName;

  let dpr = Math.min(3, Math.max(2, window.devicePixelRatio || 2));
  let W = stage.clientWidth || 351;
  let H = Math.max(220, stage.clientHeight || 286);
  const fitCanvas = () => {
    dpr = Math.min(3, Math.max(2, window.devicePixelRatio || 2));
    const rw = stage.clientWidth || W;
    const rh = Math.max(220, stage.clientHeight || H);
    if (rw > 40 && rh > 80){ W = rw; H = rh; }
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
  };
  fitCanvas();
  const ctx = cv.getContext("2d");

  const themeSpritePackOf = (themeName) => {
    const n = String(themeName || "");
    if (n.includes("鬼习班") || n.includes("校园") || n.includes("鬼校") || n.includes("中学") || n.includes("女校") || n.includes("少年")) return "campus";
    if (n.includes("夜嫁") || n.includes("邻怨") || n.includes("阴宅") || n.includes("白事") || n.includes("长明烛") || n.includes("阿姐鼓") || n.includes("往生") || n.includes("剃头")) return "folk";
    if (n.includes("1408") || n.includes("窒息") || n.includes("消失")) return "hotel";
    if (n.includes("医院") || n.includes("病院") || n.includes("疗养")) return "hospital";
    if (n.includes("魔女") || n.includes("魔法") || n.includes("星际")) return "magic";
    if (n.includes("蓬莱")) return "xianxia";
    if (n.includes("回家") || n.includes("廉租公寓") || n.includes("凶宅") || n.includes("诡来电")) return "home";
    return "chaiqian";
  };
  const roomSpritePack = themeSpritePackOf(sess.theme);
  const outfitOf = (lv, isMe) => {
    const base = lv >= 5 ? { suit:"#141D17", trim:"#F5C451", cape:"#D99B16", crown:true, sprout:false }
      : lv === 4 ? { suit:isMe?"#0D4F22":"#1E3A2A", trim:isMe?"#9FE112":"#F5C451", cape:isMe?"#00C853":"#E0A014", crown:false, sprout:false }
      : lv === 3 ? { suit:"#176B2C", trim:"#9FE112", cape:null, crown:false, sprout:false }
      : lv === 2 ? { suit:"#2E7D5B", trim:"#CFF07A", cape:null, crown:false, sprout:false }
      : lv === 1 ? { suit:"#4E9A6F", trim:"#FFFFFF", cape:null, crown:false, sprout:false }
      : { suit:"#7E9A89", trim:"#DDF59A", cape:null, crown:false, sprout:true };
    return Object.assign(base, { spritePack: roomSpritePack });
  };

  let actors = [], particles = [], popups = [], timers = [], livePhotoBoothPose = null;
  window.__ZY_GET_SNAP_FOCUS = () => {
    const nowSec = performance.now() / 1000;
    if (!actors || !actors.length) return null;
    const isHot = a => (
      a.state === "hammer" || a.state === "dropkick" || a.state === "punch" ||
      a.state === "chase_hit" || a.state === "apple" || a.dizzyUntil > nowSec || a.talismanUntil > nowSec ||
      a.scaredUntil > nowSec || (a.state === "hit" && a.stateUntil > nowSec)
    );
    const active = actors.filter(isHot);
    const src = active.length >= 2 ? active : actors;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    src.forEach(a => {
      const ay = a.y - (a.z || 0);
      minX = Math.min(minX, a.x - 46);
      maxX = Math.max(maxX, a.x + 46);
      minY = Math.min(minY, ay - 96);
      maxY = Math.max(maxY, ay + 28);
    });
    return {
      W, H, minX, maxX, minY, maxY,
      fx: (minX + maxX) / 2,
      fy: (minY + maxY) / 2,
      isAction: active.length >= 2,
      count: src.length
    };
  };
  let projectiles = [], paperRain = [], soulGhosts = [], skidDust = [];
    let xmasSnowBursts = [];
    let xmasRoomSnow = [];
    for (let si = 0; si < 44; si++) {
      const depth = Math.random();
      const isCrystal = depth > 0.60;
      xmasRoomSnow.push({
        isCrystal,
        x: Math.random() * 400, y: Math.random() * 760,
        r: isCrystal ? (3.0 + Math.random() * 2.8) : (1.3 + depth * 2.5),
        vy: 15 + depth * 28,
        vx: -5 + Math.random() * 10,
        phase: Math.random() * Math.PI * 2,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 1.2,
        alpha: 0.42 + depth * 0.48
      });
    }
    
  // V26.38: Big realistic multi-layered golden weeping-willow & chrysanthemum fireworks
  const nySkyShells = [];
  const nySkySparks = [];
  const nySkyFlashes = [];
  let nySkyNextAt = 0.18;
  let nySkyBootBurstDone = false;
  const NY_FW_PALETTES = [
    ["#FFE794", "#FFAE2B", "#FFFBF0", "#FF7B29"],
    ["#FF6B6B", "#FFD36E", "#FFF5EB", "#FF3B4E"],
    ["#FFD97D", "#FF9A3C", "#FFF9E6", "#FFB84D"],
    ["#FFE699", "#7CFFB2", "#FFFDF2", "#FFB830"]
  ];
  function launchNySkyFirework(forcedX, forcedY, sizeScale) {
    const sc = sizeScale != null ? sizeScale : (1.05 + Math.random() * 0.35);
    const startX = forcedX != null ? forcedX : (W * (0.18 + Math.random() * 0.64));
    const targetY = forcedY != null ? forcedY : (H * (0.24 + Math.random() * 0.14));
    const pal = NY_FW_PALETTES[Math.floor(Math.random() * NY_FW_PALETTES.length)];
    nySkyShells.push({
      x: startX, y: H * 0.58,
      vx: (Math.random() - 0.5) * 18,
      vy: -(H * 0.58 - targetY) / 0.52,
      targetY, pal, sc, trail: []
    });
  }
  function burstNySkyShell(sh) {
    const sc = sh.sc || 1.15;
    const outerCnt = Math.round((112 + Math.floor(Math.random() * 24)) * Math.min(1.25, sc));
    const coreCnt = 42 + Math.floor(Math.random() * 14);
    nySkyFlashes.push({ x: sh.x, y: sh.y, col: sh.pal[0], glow: sh.pal[1], sc, age: 0, life: 0.68 });
    // Delicate photographic weeping-willow filaments (hair-thin luminous trails, wide majestic canopy!)
    for (let i = 0; i < outerCnt; i++) {
      const ang = (i / outerCnt) * Math.PI * 2 + (Math.random() - 0.5) * 0.14;
      const radialJit = 0.62 + Math.random() * 0.52;
      const spd = (120 + Math.random() * 115) * sc * radialJit;
      nySkySparks.push({
        x: sh.x, y: sh.y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 18,
        col: sh.pal[i % sh.pal.length],
        life: 2.15 + Math.random() * 1.05,
        age: 0,
        r: 0.95 + Math.random() * 0.85,
        drag: 0.24 + Math.random() * 0.08,
        grav: 48 + Math.random() * 22,
        twinkle: Math.random() * 14,
        trail: [{ x: sh.x, y: sh.y }],
        maxTrail: 12,
        glitter: Math.random() < 0.58
      });
    }
    // Inner hot champagne-gold pistil core
    for (let i = 0; i < coreCnt; i++) {
      const ang = (i / coreCnt) * Math.PI * 2 + (Math.random() - 0.5) * 0.24;
      const spd = (38 + Math.random() * 62) * sc;
      nySkySparks.push({
        x: sh.x, y: sh.y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 10,
        col: sh.pal[2] || "#FFFBF0",
        life: 1.35 + Math.random() * 0.55,
        age: 0,
        r: 0.85 + Math.random() * 0.65,
        drag: 0.30,
        grav: 32,
        twinkle: Math.random() * 10,
        trail: [{ x: sh.x, y: sh.y }],
        maxTrail: 7,
        glitter: true
      });
    }
  }

  const xmasSleigh = {
      active: false, leg: 0, legT: 0, pauseT: 0, dir: -1, tilt: 0, scale: 0.84,
      x: 520, y: 240, nextAt: 1.4, trail: []
    };
    // 小月定稿两段式 U 形弧度穿屏（不再跑第 3 趟！）：
    // 第1趟：左上进 → 右上优雅飞出；第2趟：右中折返 → 左中弧形飞出
    const XMAS_SLEIGH_LEGS = [
      { dir:  1, y0: 0.35, y1: 0.37, scale: 0.88, dur: 3.05 },
      { dir: -1, y0: 0.50, y1: 0.53, scale: 0.98, dur: 3.05 }
    ];
    function getSleighSockPos(nowSecVal) {
      const sc = xmasSleigh.scale || 0.96;
      const t = typeof nowSecVal === "number" ? nowSecVal : (performance.now() / 1000);
      return {
        x: xmasSleigh.x - xmasSleigh.dir * (122 * sc),
        y: xmasSleigh.y + 8 * sc + Math.sin(t * 6.4 - 0.85) * 6.0,
        sc
      };
    }
    function startSleighLeg(idx) {
      const lg = XMAS_SLEIGH_LEGS[idx];
      xmasSleigh.leg = idx;
      xmasSleigh.legT = 0;
      xmasSleigh.pauseT = 0;
      xmasSleigh.dir = lg.dir;
      xmasSleigh.scale = lg.scale;
      const pad = 195 * lg.scale;
      xmasSleigh.x = lg.dir === -1 ? (W + pad) : -pad;
      xmasSleigh.y = lg.y0 * H;
      xmasSleigh.tilt = (lg.y1 - lg.y0) * 0.45;
    }
    const XMAS_APPLE_QUOTES = [
      "2027 暴富来财啦！🎆",
      "哇！平安果炸出满屏雪花好浪漫！",
      "谢谢送平安果，这局我走第一个！",
      "平安夜吃苹果，鬼怪退退退❄️"
    ];
    function spawnAppleSnowExplosion(cx, cy, count) {
      const n = count || 36;
      for (let i = 0; i < n; i++) {
        const ang = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.25;
        const spd = 42 + Math.random() * 135;
        xmasSnowBursts.push({
          x: cx, y: cy, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 36,
          r: 4.5 + Math.random() * 6.8, rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 6.5, born: performance.now() / 1000,
          life: 1.05 + Math.random() * 0.65,
          col: i % 5 === 0 ? "#FFE8A3" : (i % 3 === 0 ? "#CBEFFF" : "#FFFFFF")
        });
      }
    }
    let nySparklerPartyUntil = 0;
    let nyRoomPhotoShotOnce = false;
    window.__zyTriggerXmasSleighNow = function() { return; /* V22.10 跨年不跑东西 */ };
    const __unusedSleighTrigger = function(legIdx, legFrac) {
      xmasSleigh.active = false;
      xmasSleigh.trail = [];
      const li = typeof legIdx === "number" ? Math.max(0, Math.min(XMAS_SLEIGH_LEGS.length - 1, Math.floor(legIdx))) : 0;
      startSleighLeg(li);
      if (typeof legFrac === "number") {
        const lg = XMAS_SLEIGH_LEGS[li];
        const f = Math.max(0, Math.min(0.95, legFrac));
        xmasSleigh.legT = f * lg.dur;
        const pad = 195 * lg.scale;
        const sx = lg.dir === -1 ? (W + pad) : -pad;
        const ex = lg.dir === -1 ? -pad : (W + pad);
        xmasSleigh.x = sx + (ex - sx) * f;
        xmasSleigh.y = (lg.y0 + (lg.y1 - lg.y0) * f) * H;
      }
      playRoomSfx("jingle");
    };
  let doorOpenProg = 0, smokeCloud = null, tetherLink = null, hugThighLink = null, shieldLink = null, peaceMode = false;
  let flagIdx = 0;
  const FLAG_QUOTES = [
    "一点都不吓人！稳如老狗",
    "等会儿我追着NPC跑信不信",
    "谁先尖叫散场请全队喝奶茶",
    "单线任务全交给我，别抢！",
    "我胆子比六楼还大！",
    "这破门我自己一脚踹开",
    "NPC见了我都得绕道走",
    "要是被吓到我当场倒立洗头"
  ];
  const _isImm = stage.classList.contains("immersive");
  let roomGeom = _isImm ? { wallY: Math.round(H * 0.58), doorX: W * 0.5, doorY: Math.round(H * 0.60), innerX: W * 0.5, innerY: Math.round(H * 0.60) } : { wallY: Math.round(H * 0.39), doorX: 54, doorY: Math.round(H * 0.39) + 10, innerX: W - 66, innerY: Math.round(H * 0.39) + 18 };
  let dragActor = null, dragStartX = 0, dragStartY = 0, lastPtrX = 0, lastPtrY = 0, ptrVx = 0, ptrVy = 0;
  let lastTapT = 0, lastTapActor = null, rafId = 0, destroyed = false;
  let lastT = performance.now(), nextAutoAt = (performance.now() / 1000) + 3.4;

  const later = (fn, ms) => { const id = setTimeout(() => { if (!destroyed) fn(); }, ms); timers.push(id); return id; };
  let lastShakeMs = 0;
  const shakeStage = (heavy=false) => {
    const nowMs = performance.now();
    if (nowMs - lastShakeMs < 320) return;
    lastShakeMs = nowMs;
    const immWrap = stage.closest(".today-imm-stage");
    if (!immWrap) return;
    immWrap.classList.remove("zy-shake-soft", "zy-shake-heavy");
    void immWrap.offsetWidth;
    immWrap.classList.add(heavy ? "zy-shake-heavy" : "zy-shake-soft");
  };
  const dropPending = Boolean(useState._dropMePending && !isStatic);
  if (useState._dropMePending && !isStatic) useState._dropMePending = false;
  let meHeld = dropPending;

  const mkActor = (pr, x, y, opts={}) => {
    const of = outfitOf(pr.lvNum || 0, Boolean(pr.me));
    const pNum = parseInt(String(pr.plays || "0").replace(/\D/g, ""), 10) || (pr.lvNum || 0) * 3;
    return {
      nick: pr.nick, disp: pr.disp || pr.nick, lv: pr.lvNum || 0, badge: pr.badge || (pr.lvNum ? `Lv.${pr.lvNum}` : "新客"), plays: pr.plays || "首玩", playsNum: pNum, me: Boolean(pr.me),
      suit: of.suit, trim: of.trim, cape: of.cape, crown: of.crown, sprout: of.sprout, spritePack: of.spritePack,
      x, y, z: opts.z || 0, vx: 0, vy: 0, vz: 0,
      facing: x < W * 0.5 ? 1 : -1, walkPhase: Math.random() * 6.28, walkBlend: 0, lastStepSign: 1, walkStuck: 0, lastWalkDist: 9999, seed: Math.random() * 10,
      squashX: 1, squashY: 1, tilt: 0,
      state: opts.morph ? "morph_orb" : "idle",
      stateT0: performance.now() / 1000,
      stateUntil: (performance.now() / 1000) + (opts.morph ? 0.34 : 0),
      targetActor: null, attackKind: "punch", walkTo: null, grabbed: false,
      dizzyUntil: 0, angryUntil: 0, scaredUntil: 0, talismanUntil: 0, flagAuraUntil: 0, trailUntil: 0,
      counterTarget: null, counterAt: 0,
      chatText: "", chatUntil: 0
    };
  };

  const spots = _isImm ? [
    [W * 0.22, H * 0.65],
    [W * 0.78, H * 0.65],
    [W * 0.24, H * 0.83],
    [W * 0.76, H * 0.83],
    [W * 0.50, H * 0.74]
  ] : [
    [W * 0.74, H * 0.57],
    [W * 0.25, H * 0.65],
    [W * 0.76, H * 0.84],
    [W * 0.28, H * 0.86],
    [W * 0.52, H * 0.74]
  ];
  const initList = meHeld ? peers.filter(p => !p.me) : peers;
  let peerIdx = 0;
  initList.forEach(pr => {
    if (pr.me && !isStatic) {
      const m = mkActor(pr, roomGeom.doorX + 4, roomGeom.doorY + 6, { morph: true, z: 15 });
      m.facing = 1;
      actors.push(m);
      doorOpenProg = 1.0;
    } else {
      const sp = pr.me ? [W * 0.48, H * 0.68] : (spots[peerIdx++ % spots.length]);
      actors.push(mkActor(pr, sp[0], sp[1]));
    }
  });

  const setSpeech = (ac, txt, dur=3.2, keepFull=false) => {
    if (!ac || !txt) return;
    const cleaned = String(txt).replace(/[“”"]/g, "").trim();
    ac.chatText = keepFull ? cleaned.slice(0, 20) : (shortBubbleText(cleaned) || cleaned.slice(0, 16));
    const nowS = performance.now() / 1000;
    ac.chatBorn = nowS;
    ac.chatUntil = nowS + dur;
  };
  const addPop = (x, y, text, col="#BEEA58") => popups.push({ x, y, text, col, born: performance.now() / 1000, life: 0.92 });
  const addBurst = (x, y, col="#00E05E", cnt=10) => {
    const t0 = performance.now() / 1000;
    for (let i = 0; i < cnt; i++) {
      const a = (Math.PI * 2 * i) / cnt + Math.random() * 0.4, sp = 40 + Math.random() * 72;
      particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 16, r: 2.2 + Math.random() * 2.2, col: i % 2 === 0 ? col : "#FFF3B0", born: t0, life: 0.44 });
    }
  };

  const updateTicker = (whoNick, text, tone="em", hidePrefix=false) => {
    const pill = stage.querySelector(".ball-ticker-pill");
    const avaEl = stage.querySelector(".ball-ticker-ava");
    const txtEl = stage.querySelector(".ball-ticker-txt");
    if (!pill || !txtEl) return;
    pill.className = "ball-ticker-pill " + (tone || "");
    if (avaEl) avaEl.innerHTML = peerAvaMarkup(whoNick.replace("(我)",""));
    const cleanTxt = String(text || "").replace(/[“”"]/g, "");
    txtEl.innerHTML = hidePrefix ? cleanTxt : `<b>${whoNick}</b> ${cleanTxt}`;
  };
  const updateCountBadge = () => {
    const el = scrEl.querySelector(".ball-cnt-badge");
    if (el) el.textContent = `${actors.length}人`;
  };
  updateCountBadge();

  const latestFeed = Array.isArray(useState.roomFeed) && useState.roomFeed.length ? useState.roomFeed[useState.roomFeed.length - 1] : null;
  if (latestFeed) {
    const spNick = (latestFeed.who || "").replace("(我)","");
    const tb = latestFeed.kind === "me" ? actors.find(a => a.me) : actors.find(a => a.nick === spNick);
    if (tb && latestFeed.text) setSpeech(tb, latestFeed.text, 4.2);
  } else if (isStatic) {
    const az = actors.find(a => a.nick === "阿泽") || actors[0];
    if (az && !az.me) setSpeech(az, "上场《青川》氛围绝了", 999, true);
  }
  if (!isStatic) {
    // V20.67 Fun Escape-Room Overhead Danmaku Pool (crisp 8-14 chars, zero awkward truncation)
    const V67_FUN_DANMAKU = [
      "跨年夜谁先喊妈谁请奶茶！",
      "一脚踹飞 2026 霉运，今晚不睡了！",
      "2027 我们要来财！！",
      "2026 社会摇，2027 全员暴富！",
      "跨年夜通关必须拍 4 款 2027 大片",
      "谁先尖叫谁负责请元旦奶茶",
      "别甩仙女棒烧我刘海!!",
      "待会去剪 2026→2027 抽象年度视频！",
      "解谜归你们，放烟花跨年归我",
      "跨年夜组队不许丢下任何人",
      "抽中上上签：2027 全年顺顺顺！",
      "2027元旦合照我要站正中C位",
      "谁先喊妈散场请奶茶！",
      "我负责尖叫和垫后！",
      "今晚谁走第一谁是哥",
      "别把我一个人锁单间😭",
      "牵好我衣角，不许撒手",
      "我带了胆子但没带多少",
      "坦度满级，脆皮跟我走",
      "门后有动静！你先上",
      "听说九叔今天不手软",
      "单线任务？我先装晕",
      "已开启省电模式：闭眼走",
      "刚刷完《1408》有点猛",
      "密码锁归我，鬼归你们",
      "老油条带飞，稳拿S级",
      "这题闭眼解，别追我就行",
      "无限城6刷老玩家报道",
      "趁妆没花快先合张影！",
      "开场前留张体面照哈哈",
      "散场必须修张立体公仔",
      "谁抢我C位等下踹飞他",
      "一会儿叠罗汉我当顶！",
      "点我小人看通关战绩›",
      "不许偷笑，认真入戏！",
      "全员颜值在线，稳出片",
      "等下贴脸别踢到NPC！",
      "听说隐藏结局超炸裂",
      "机关脑已开机，别催我",
      "准备就绪！随时冲门～"
    ];
    let v67Deck = [];
    const nextFunDanmaku = () => {
      if (!v67Deck.length) {
        v67Deck = V67_FUN_DANMAKU.slice();
        for (let i = v67Deck.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          const tmp = v67Deck[i]; v67Deck[i] = v67Deck[j]; v67Deck[j] = tmp;
        }
      }
      return v67Deck.pop();
    };
    let v67ActorCursor = 0;
    const triggerFunDanmakuWave = (count = 1) => {
      if (destroyed || scrEl.classList.contains("v61-pb-mode")) return;
      const nowS = performance.now() / 1000;
      const isCalm = a => a && !a.grabbed && a.state !== "morph_orb" && a.state !== "hit" && a.state !== "dizzy" && a.state !== "dropkick" && a.state !== "hammer";
      const activeCount = actors.filter(a => a.chatText && a.chatUntil > nowS + 0.3).length;
      if (count === 1 && activeCount >= 3) return;
      const calm = actors.filter(isCalm);
      if (!calm.length) return;
      for (let k = 0; k < count; k++) {
        const quietOnes = calm.filter(a => a.chatUntil <= nowS + 0.45);
        const pool = quietOnes.length ? quietOnes : calm;
        const pick = pool[v67ActorCursor % pool.length];
        v67ActorCursor += 1;
        setSpeech(pick, nextFunDanmaku(), 4.6 + (k * 0.45), true);
      }
    };
    later(() => triggerFunDanmakuWave(2), 360);
    later(() => triggerFunDanmakuWave(1), 1250);
    const v28BubInterval = setInterval(() => triggerFunDanmakuWave(1), 2050);
    timers.push(v28BubInterval);
  }

  const launchAttack = (attacker, target, kind="punch", isCounter=false) => {
    if (!attacker || !target || attacker === target) return;
    const nowSec = performance.now() / 1000;
    attacker.grabbed = false; attacker.walkTo = null;
    attacker.state = "chase_hit"; attacker.stateT0 = nowSec; attacker.stateUntil = nowSec + 1.8;
    attacker.targetActor = target; attacker.attackKind = peaceMode ? "peace" : kind;
    attacker.counterTarget = null;
    if (isCounter) setSpeech(attacker, "敢偷袭我？还你一拳！", 2.2);
  };

  const executeImpact = (attacker, target) => {
    const nowSec = performance.now() / 1000;
    const dx = target.x - attacker.x, dy = target.y - attacker.y, d = Math.hypot(dx, dy) || 1;
    const nx = dx / d, ny = dy / d;
    attacker.facing = dx >= 0 ? 1 : -1;
    if (peaceMode || attacker.attackKind === "peace") {
      attacker.state = "idle";
      playRoomSfx("cheer");
      addBurst((attacker.x + target.x) * 0.5, (attacker.y + target.y) * 0.5 - 18, "#00E05E", 10);
      addPop(target.x, target.y - 44, "击掌结盟!", "#9FE112");
      setSpeech(target, "收到！进暗房互相照应～", 2.8, true);
      updateTicker(attacker.disp, `与 ${target.disp} 击掌打气`, "em");
      return;
    }
    if (attacker.attackKind === "talisman") {
      attacker.state = "punch"; attacker.stateT0 = nowSec; attacker.stateUntil = nowSec + 0.35;
      target.talismanUntil = nowSec + 4.8;
      target.walkTo = null; target.vz = 120; target.z = 3;
      playRoomSfx("bonk"); shakeStage(false);
      addBurst(target.x, target.y - 34, "#F5C451", 14);
      addPop(target.x, target.y - 78, "🟨 急急如律令！定！", "#FFE066");
      actors.forEach(a => { if (a !== target) a.chatUntil = 0; });
      setSpeech(target, "动不了了！谁把我脑门黄符揭下来！", 3.4, true);
      updateTicker(attacker.disp, `给 ${target.disp} 脑门啪地贴了一张镇魂黄符！`, "gl");
      return;
    }
    if (attacker.attackKind === "kick") {
      attacker.state = "dropkick"; attacker.stateT0 = nowSec; attacker.stateUntil = nowSec + 0.58;
      attacker.vx = nx * 92; attacker.vy = ny * 42; attacker.vz = 118; attacker.z = 6;
      attacker.squashX = 1.18; attacker.squashY = 0.86;
      playRoomSfx("kick"); shakeStage(true);
      target.vx = nx * 560; target.vy = ny * 380;
      target.vz = 175; target.z = 5;
      target.dizzyUntil = nowSec + 1.8; target.trailUntil = nowSec + 0.75;
      target.tilt = nx >= 0 ? 0.85 : -0.85; target.walkTo = null;
      addBurst(target.x, target.y - 16, "#00E05E", 18);
      addPop(target.x, target.y - 80, "🦶 超级无敌踹飞!", "#9FE112");
      actors.forEach(a => { if (a !== target) a.chatUntil = 0; });
      setSpeech(target, "嗷呜——我撞墙弹回来啦！！", 3.0, true);
      updateTicker(attacker.disp, `飞踢了 ${target.disp} 踹飞撞墙！`, "em");
      return;
    }
    const isHammer = attacker.attackKind === "hammer";
    attacker.state = isHammer ? "hammer" : "punch";
    attacker.stateT0 = nowSec; attacker.stateUntil = nowSec + 0.62;
    playRoomSfx(isHammer ? "bonk" : "punch");
    shakeStage(isHammer);
    const pushSpd = isHammer ? 240 : 195;
    target.vx = nx * pushSpd; target.vy = ny * pushSpd * 0.72;
    target.vz = isHammer ? 95 : 135; target.z = Math.max(target.z, 2);
    target.facing = -attacker.facing; target.dizzyUntil = nowSec + 1.25; target.walkTo = null;
    if (isHammer) {
      target.squashX = 1.52; target.squashY = 0.44;
      addPop(target.x, target.y - 78, "哐当! 暴击扁饼", "#FFE066");
    } else {
      target.tilt = nx >= 0 ? 0.55 : -0.55;
      addPop(target.x, target.y - 74, ["砰! -1", "咚! 暴击", "嗷呜!", "连环拳!"][Math.floor(Math.random()*4)], "#FF6B81");
    }
    addBurst(target.x, target.y - 18, isHammer ? "#F5C451" : "#FF4757", 12);
    actors.forEach(a => { if (a !== target) a.chatUntil = 0; });
    setSpeech(target, ["别打脸！我走第一还不行吗", "救命！这队里全是损友", "可恶！敢拿充气锤砸我", "好痛！等下进暗房我走你后面"][Math.floor(Math.random()*4)], 2.8, true);
    updateTicker(attacker.disp, `${isHammer ? "抡起充气大锤砸扁了" : "一套小拳拳偷袭了"} ${target.disp}！`, attacker.lv >= 4 ? "gl" : "em");
    if (!attacker._wasCounter && Math.random() < 0.72) {
      target.counterTarget = attacker; target.counterAt = nowSec + 1.2;
      attacker._wasCounter = true;
      later(() => { attacker._wasCounter = false; }, 2500);
    } else {
      attacker._wasCounter = false;
    }
  };

  const releaseMeDrop = () => {
    const mePeer = peers.find(p => p.me);
    if (!mePeer) return;
    meHeld = false;
    actors = actors.filter(a => !a.me);
    const m = mkActor(mePeer, roomGeom.doorX + 4, roomGeom.doorY + 6, { morph: true, z: 16 });
    m.facing = 1;
    actors.push(m);
    doorOpenProg = 1.0;
    playRoomSfx("door");
    updateTicker(mePeer.disp, "推门变身小人进房！", tm.lvNum >= 4 ? "gl" : "em");
    updateCountBadge();
  };

  const dropPeerBall = pk => {
    if (!pk) return;
    actors = actors.filter(a => a.nick !== pk.nick);
    const pr = { nick: pk.nick, disp: pk.nick, lvNum: pk.lvNum || 1, plays: pk.plays || "4场", me: false };
    const b = mkActor(pr, roomGeom.doorX + 4, roomGeom.doorY + 8, { morph: true, z: 16 });
    b.facing = 1;
    b._arriveSay = pk.say || "刚扫进房，大家一起稳住！";
    actors.push(b);
    doorOpenProg = 1.0;
    playRoomSfx("door");
    updateTicker(pk.nick, "扫码推门变身小人入房！", pk.lvNum >= 4 ? "gl" : "em");
    updateCountBadge();
  };

  const sayQuickCheer = (whoNick, msg, replyNick, replyMsg) => {
    if (meHeld) releaseMeDrop();
    const myAc = actors.find(a => a.me) || actors[0];
    if (myAc) {
      myAc.vz = 130; myAc.z = 2;
      setSpeech(myAc, msg, 3.6);
      playRoomSfx("cheer");
    }
    updateTicker(`${whoNick}(我)`, msg, "em");
    if (replyNick && replyMsg) {
      later(() => {
        const rb = actors.find(a => a.nick === replyNick) || actors.find(a => !a.me);
        if (rb) { rb.vz = 105; rb.z = 2; setSpeech(rb, replyMsg, 3.6); updateTicker(rb.disp, replyMsg, rb.lv >= 4 ? "gl" : "em"); }
      }, 360);
    }
  };

  const pokeTarget = targetNick => {
    if (meHeld) releaseMeDrop();
    const me = actors.find(a => a.me) || actors[0];
    const tb = actors.find(a => a.nick === targetNick);
    if (me && tb) launchAttack(me, tb, "punch", false);
  };

  const doBrawlCmd = cmd => {
    if (meHeld) releaseMeDrop();
    const nowSec = performance.now() / 1000;
    const me = actors.find(a => a.me) || actors[0];
    if (!me) return;
    const minX = 28, maxX = W - 28, minY = roomGeom.wallY + 14, maxY = stage.classList.contains("immersive") ? (H - 28) : (H - 22);
    const others = actors.filter(a => a !== me);
    const nearest = others.slice().sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y))[0];
    const topBoss = others.slice().sort((a, b) => (b.playsNum - a.playsNum) || (b.lv - a.lv))[0];

    if (cmd === "punch" || cmd === "hammer" || cmd === "kick" || cmd === "talisman") {
      hugThighLink = null; shieldLink = null;
      if (nearest) launchAttack(me, nearest, cmd, false);
    } else if (cmd === "apple") {
      nySparklerPartyUntil = nowSec + 4.4;
      const scrNow = getScreenEl();
      if (scrNow) {
        let warmEl = scrNow.querySelector(".ny-room-sparkler-warmth");
        if (!warmEl) {
          warmEl = document.createElement("div");
          warmEl.className = "ny-room-sparkler-warmth";
          scrNow.appendChild(warmEl);
        }
        warmEl.classList.add("active");
        if (scrNow._nySparkTimer) clearTimeout(scrNow._nySparkTimer);
        scrNow._nySparkTimer = setTimeout(() => warmEl.classList.remove("active"), 4400);
      }

      const watchQuotes = [
        "别烧我刘海!!",
        "一脚踹飞 2026!!",
        "2027 我们要来财!!"
      ];
      nySparklerPartyUntil = nowSec + 6.2;
      const nonMe = actors.filter(a => !a.me);
      const midSlot = Math.floor(nonMe.length / 2);
      const ordered = nonMe.slice(0, midSlot).concat(actors.filter(a => a.me), nonMe.slice(midSlot));
      const nAct = Math.max(1, ordered.length);
      const centerY = Math.min(maxY - 34, Math.max(minY + 58, H * 0.67));
      // Clear noisy idle bubbles so full blooming fireworks shine unobstructed above everyone!
      actors.forEach(a => { a.chatUntil = 0; a.chatText = ""; });
      ordered.forEach((a, idx) => {
        const ratio = nAct === 1 ? 0.5 : idx / (nAct - 1);
        const slotX = W * (0.15 + 0.70 * ratio);
        const slotY = centerY + (idx === Math.floor(nAct / 2) ? 4 : (idx % 2 === 0 ? -4 : 0));
        a.walkTo = { x: slotX, y: slotY };
        // Left-side actors angle sparklers outward-left, right-side outward-right, center slight right (zero overlap!)
        a.facing = idx < Math.floor(nAct / 2) ? -1 : 1;
        a.vz = 86 + (idx % 3) * 12;
        a.z = 4;
        a.squashX = 0.92;
        a.squashY = 1.12;
        if (idx === Math.floor(nAct / 2)) {
          later(() => { setSpeech(a, "2027 一起发大财!!", 2.4, false); }, 180);
        }
      });

      launchNySkyFirework(W * 0.26, H * 0.33, 1.25);
      later(() => launchNySkyFirework(W * 0.74, H * 0.31, 1.22), 240);
      later(() => launchNySkyFirework(W * 0.50, H * 0.29, 1.32), 520);
      later(() => launchNySkyFirework(W * 0.42, H * 0.36, 1.18), 960);
      if (window.__zyPlayNYChime) window.__zyPlayNYChime();
      else playRoomSfx("morph");
      updateTicker(me.disp, "点亮了 2027 手拿烟花，全员挥舞仙女棒迎新年！", "gl");

      // Requirement #5: Shoot ONCE only! Subsequent clicks enjoy room sparklers without nagging popups!
      if (!nyRoomPhotoShotOnce) {
        nyRoomPhotoShotOnce = true;
        later(() => {
          if (typeof window.__zyTriggerNYFireworkPhoto === "function") {
            window.__zyTriggerNYFireworkPhoto();
          }
        }, 1850);
      } else {
        toast("🎇 全员再点亮一次仙女棒！（本场 2027 实景合照已拍过啦）");
      }
    } else if (cmd === "slipper") {
      if (!others.length) return;
      const target = others[Math.floor(Math.random() * others.length)];
      const isBrick = Math.random() < 0.35;
      me.facing = target.x >= me.x ? 1 : -1;
      me.squashX = 1.18; me.squashY = 0.88;
      projectiles.push({
        kind: isBrick ? "brick" : "slipper",
        fromX: me.x, fromY: me.y - 26,
        target, attacker: me,
        born: nowSec, dur: 0.44
      });
      playRoomSfx("kick");
      updateTicker(me.disp, `朝 ${target.disp} 甩出了一只${isBrick ? "泡沫大板砖" : "43码绿拖鞋"}！`, "em");
    } else if (cmd === "scare") {
      if (!nearest) return;
      hugThighLink = null; shieldLink = null;
      const behindX = Math.max(minX + 12, Math.min(maxX - 12, nearest.x - (nearest.facing || 1) * 36));
      addBurst(me.x, me.y - 14, "#B388FF", 10);
      me.x = behindX; me.y = Math.max(minY, nearest.y - 4);
      me.facing = nearest.x >= me.x ? 1 : -1;
      me.vz = 110; me.z = 2; me.walkTo = null; me.state = "idle";
      nearest.vz = 210; nearest.z = 4; nearest.scaredUntil = nowSec + 2.8; nearest.walkTo = null;
      nearest.squashX = 0.78; nearest.squashY = 1.32;
      soulGhosts.push({ actor: nearest, x: nearest.x, y: nearest.y - 42, born: nowSec, life: 1.55 });
      actors.forEach(a => { a.chatUntil = 0; });
      setSpeech(me, "哇！！回头看！！", 2.0, true);
      later(() => setSpeech(nearest, "啊啊啊我魂都给你吓飞了！！", 2.8, true), 160);
      addPop(nearest.x, nearest.y - 78, "👻 灵魂出窍!", "#C4B5FD");
      addBurst(nearest.x, nearest.y - 24, "#A78BFA", 14);
      playRoomSfx("bonk"); shakeStage(true);
      updateTicker(me.disp, `瞬移到 ${nearest.disp} 背后大喊一声，直接吓出灵魂！`, "gl");
    } else if (cmd === "hugthigh") {
      if (!topBoss) return;
      shieldLink = null; tetherLink = null;
      const targetX = topBoss.x < W * 0.5 ? Math.min(maxX - 32, topBoss.x + 115) : Math.max(minX + 32, topBoss.x - 115);
      const targetY = Math.max(minY + 26, Math.min(maxY - 18, topBoss.y + (Math.random() - 0.5) * 36));
      topBoss.walkTo = { x: targetX, y: targetY };
      topBoss.scaredUntil = nowSec + 4.6;
      hugThighLink = { me, boss: topBoss, born: nowSec, until: nowSec + 4.8 };
      me.state = "idle"; me.walkTo = null;
      me.x = topBoss.x - (targetX >= topBoss.x ? 18 : -18);
      me.y = Math.min(maxY, topBoss.y + 4);
      actors.forEach(a => { a.chatUntil = 0; });
      setSpeech(me, `大佬${topBoss.plays}！腿借我抱一下！`, 3.4, true);
      later(() => {
        setSpeech(topBoss, "喂松手啊！腿上挂个人走不动道啦！", 3.2, true);
        addBurst(topBoss.x, topBoss.y - 8, "#FF6B9D", 16);
        addPop(topBoss.x, topBoss.y - 74, "🦵 死抱大腿拖行中!", "#FF85B3");
      }, 280);
      playRoomSfx("morph"); shakeStage(false);
      updateTicker(me.disp, `飞扑趴地死死抱住了 ${topBoss.disp}（${topBoss.plays}）的小腿！`, "gl");
    } else if (cmd === "shield") {
      if (!nearest) return;
      hugThighLink = null; tetherLink = null;
      const tx = Math.max(minX + 24, Math.min(maxX - 24, me.x + (me.facing || 1) * 32));
      const ty = Math.max(minY + 12, me.y - 16);
      nearest.x = tx; nearest.y = ty; nearest.z = 16; nearest.vz = 90;
      nearest.walkTo = null; nearest.scaredUntil = nowSec + 3.0;
      me.walkTo = null; me.state = "idle";
      shieldLink = { me, shield: nearest, until: nowSec + 4.4 };
      actors.forEach(a => { a.chatUntil = 0; });
      setSpeech(me, "你先上！我在后面给你喊加油", 3.0, true);
      later(() => setSpeech(nearest, "你礼貌吗？！别拿我当肉盾！", 2.8, true), 260);
      addPop(nearest.x, nearest.y - 76, "🛡️ 强制人肉盾牌", "#FFE066");
      addBurst(nearest.x, nearest.y - 16, "#F5C451", 12);
      playRoomSfx("punch"); shakeStage(false);
      updateTicker(me.disp, `一把拽过 ${nearest.disp} 挡在身前当肉盾！`, "gl");
    } else if (cmd === "money") {
      for (let i = 0; i < 48; i++) {
        const r = i % 3;
        paperRain.push({
          x: 16 + Math.random() * (W - 32),
          y: 120 + Math.random() * 120,
          vx: (Math.random() - 0.5) * 52,
          vy: 66 + Math.random() * 78,
          rot: Math.random() * 6.28,
          vrot: (Math.random() - 0.5) * 9,
          w: r === 0 ? 18 : 13,
          h: r === 0 ? 10 : 13,
          kind: r === 0 ? "bill" : (r === 1 ? "coin" : "ingot"),
          born: nowSec, life: 2.6 + Math.random() * 1.3
        });
      }
      me.vz = 150; me.z = 3; me.flagAuraUntil = nowSec + 2.4;
      actors.forEach(a => { a.chatUntil = 0; });
      const richLines = ["撒钱啦！祝大家暴富发大财！", "财神驾到！祝全队一路发！", "今晚通关又暴富，接财神！"];
      const cheerLines = ["接财神！谢谢老板祝暴富！", "暴富暴富！借你吉言发大财！", "老板大气！今晚必拿MVP！"];
      setSpeech(me, richLines[Math.floor(Math.random() * richLines.length)], 3.4, true);
      others.forEach((o, idx) => {
        later(() => {
          o.vz = 115 + Math.random() * 45; o.z = 2;
          if (idx === 0) setSpeech(o, cheerLines[Math.floor(Math.random() * cheerLines.length)], 3.0, true);
        }, 180 + idx * 90);
      });
      addBurst(me.x, me.y - 24, "#FFE066", 18);
      addPop(W * 0.5, minY + 26, "💰 祝大家暴富！发大财！", "#FFE066");
      playRoomSfx("cheer"); shakeStage(false);
      updateTicker(me.disp, "豪气撒钱祝大家暴富！全员接财神啦！", "gl");
    } else if (cmd === "chaos") {
      peaceMode = false; hugThighLink = null; shieldLink = null;
      const cx = W * 0.52, cy = roomGeom.wallY + (H - roomGeom.wallY) * 0.54;
      actors.forEach((a, i) => {
        const ang = (Math.PI * 2 * i) / Math.max(1, actors.length);
        a.x = cx + Math.cos(ang) * 18; a.y = cy + Math.sin(ang) * 12;
        a.state = "punch"; a.stateT0 = nowSec; a.stateUntil = nowSec + 1.1;
      });
      smokeCloud = { x: cx, y: cy - 12, until: nowSec + 1.1, dispersed: false };
      playRoomSfx("bonk"); shakeStage(true);
      updateTicker(me.disp, "触发全员互殴混战烟雾团！", "gl");
    } else if (cmd === "lead") {
      hugThighLink = null; shieldLink = null;
      const quote = flagIdx === 0 ? "我走第一个！暗房抓紧我衣角" : FLAG_QUOTES[(flagIdx - 1) % FLAG_QUOTES.length];
      flagIdx++;
      me.walkTo = { x: roomGeom.doorX, y: minY + 12, onArrive: "lead" };
      me.flagAuraUntil = nowSec + 2.4;
      actors.forEach(a => { a.chatUntil = 0; });
      setSpeech(me, quote, 3.6, true);
      addBurst(me.x, me.y - 20, "#FFE066", 12);
      addPop(me.x, me.y - 76, "🔦 勇士开路 +1", "#FFE066");
      playRoomSfx("cheer");
      updateTicker(me.disp, `举强光手电顶门开路：「${quote}」`, "gl");
      const peer = actors.find(a => !a.me);
      if (peer) later(() => setSpeech(peer, flagIdx <= 2 ? "瑞思拜！勇士开路我殿后！" : "截屏了！进门可别哭着喊妈", 2.8, true), 420);
    } else if (cmd === "hug") {
      if (!topBoss) return;
      me.walkTo = { x: Math.max(34, topBoss.x - 28), y: Math.min(maxY, topBoss.y + 6) };
      me.scaredUntil = nowSec + 2.4;
      tetherLink = { a: me, b: topBoss, until: nowSec + 4.4 };
      setSpeech(me, "求大佬牵手！有点方…", 3.2, true);
      later(() => { playRoomSfx("morph"); setSpeech(topBoss, "站我左边，跟紧我走！", 3.2, true); addPop(topBoss.x, topBoss.y - 46, "护体光索已连结", "#9FE112"); }, 360);
      updateTicker(me.disp, `抱住高阶玩家 ${topBoss.disp} 开启护体光索`, "em");
    } else if (cmd === "bet") {
      sayQuickCheer(meNick, "谁先尖叫散场请奶茶！", "小棠", "NPC贴脸不算犯规哦！");
      addPop(W * 0.5, roomGeom.wallY + 26, "Flag：尖叫买奶茶!", "#FFE066");
    } else if (cmd === "peace") {
      peaceMode = !peaceMode;
      toast(peaceMode ? "已切至拼场礼貌击掌模式" : "已切回熟人自由互殴模式", true);
    }
  };

  const drawStar4 = (x, y, r, col) => {
    ctx.fillStyle = col; ctx.beginPath();
    ctx.moveTo(x, y - r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.quadraticCurveTo(x, y, x, y + r);
    ctx.quadraticCurveTo(x, y, x - r, y); ctx.quadraticCurveTo(x, y, x, y - r); ctx.closePath(); ctx.fill();
  };
  const drawGlove = (x, y, dir, col, sc = 1, impact = 0) => {
    ctx.save(); ctx.translate(x, y); ctx.scale(dir * sc, sc);
    if (impact > 0.35) {
      ctx.strokeStyle = "rgba(255,255,255,0.88)"; ctx.lineWidth = 1.6; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(10, -5); ctx.lineTo(15 + impact * 4, -8); ctx.moveTo(11, 0); ctx.lineTo(17 + impact * 5, 0); ctx.moveTo(10, 5); ctx.lineTo(15 + impact * 4, 8); ctx.stroke();
    }
    ctx.fillStyle = col; ctx.strokeStyle = "#020703"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(2.5, 0, 7.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // 拇指凸起与高光，更有拳套立体感
    ctx.beginPath(); ctx.arc(-0.8, -5.2, 3.0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.42)";
    ctx.beginPath(); ctx.ellipse(4.2, -2.5, 2.4, 1.4, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#FFFFFF"; ctx.strokeStyle = "#020703"; ctx.lineWidth = 1.1;
    ctx.fillRect(-6.2, -3.6, 4.2, 7.2); ctx.strokeRect(-6.2, -3.6, 4.2, 7.2);
    ctx.restore();
  };
  const drawBigFoot = (x, y, dir, prog) => {
    // 超有喜感的漫画放大版大脚丫子 + 冲击气浪弧线（踹飞瞬间 Duang 放大弹出！）
    const pop = prog < 0.25 ? (0.45 + (prog / 0.25) * 0.92) : (1.37 - ((prog - 0.25) / 0.75) * 0.32);
    const alpha = prog > 0.78 ? Math.max(0, 1 - (prog - 0.78) / 0.22) : 1;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.scale(dir * pop, pop);
    ctx.rotate(-0.18);
    // 冲击气浪弧线
    ctx.strokeStyle = "#BEEA58"; ctx.lineWidth = 2.6; ctx.lineCap = "round";
    ctx.beginPath(); ctx.arc(10, 0, 17, -0.78, 0.78); ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.88)"; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(14, 0, 21, -0.55, 0.55); ctx.stroke();
    // 大脚丫主体（圆润卡通肉色脚掌 + 五根 Q 萌小脚趾）
    ctx.fillStyle = "#FFD6B8"; ctx.strokeStyle = "#2A160B"; ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(2, 1.5, 11.5, 8.2, -0.1, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    // 脚心肉垫高光
    ctx.fillStyle = "#FFB59A";
    ctx.beginPath(); ctx.ellipse(4, 1.5, 5.2, 3.6, -0.1, 0, Math.PI * 2); ctx.fill();
    // 五根圆滚滚大脚趾（最上方是大拇趾，往下依次排开）
    const toes = [[11.5, -6.2, 3.5], [14.0, -2.2, 2.7], [14.2, 1.6, 2.4], [13.2, 4.9, 2.1], [11.2, 7.6, 1.8]];
    toes.forEach(([tx, ty, tr]) => {
      ctx.fillStyle = "#FFD6B8"; ctx.strokeStyle = "#2A160B"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(tx, ty, tr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    });
    ctx.restore();
  };
  const drawAngerMark = (x, y) => {
    ctx.save(); ctx.translate(x, y);
    ctx.strokeStyle = "#FF3B4E"; ctx.lineWidth = 1.9; ctx.lineCap = "round";
    [0, Math.PI / 2, Math.PI, Math.PI * 1.5].forEach(a => {
      ctx.save(); ctx.rotate(a);
      ctx.beginPath(); ctx.moveTo(2, -5.5); ctx.quadraticCurveTo(2, -2, 5.5, -2); ctx.stroke();
      ctx.restore();
    });
    ctx.restore();
  };
  const drawHammer = (x, y, dir, ang) => {
    ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1); ctx.rotate(ang);
    ctx.strokeStyle = "#F5C451"; ctx.lineWidth = 3.8; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(19, -20); ctx.stroke();
    ctx.translate(21, -21); ctx.rotate(0.75);
    ctx.fillStyle = "#00E05E"; ctx.strokeStyle = "#020703"; ctx.lineWidth = 1.9;
    rRectPath(ctx, -14, -9, 28, 18, 5.5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#DDF59A"; ctx.fillRect(-9.5, -9, 4.8, 18); ctx.fillRect(4.8, -9, 4.8, 18);
    ctx.restore();
  };

  const drawActor = (p, nowSec) => {
    ctx.save();
    const shScale = Math.max(0.42, 1 - p.z / 75);
    ctx.fillStyle = "rgba(0,0,0,0.42)";
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 3.5, 17.5 * shScale, 6.8 * shScale, 0, 0, Math.PI * 2); ctx.fill();

    if (p.lv >= 4 || p.me) {
      ctx.save(); ctx.translate(p.x, p.y + 2); ctx.scale(1, 0.44); ctx.rotate(nowSec * (p.lv >= 5 ? 1.8 : 1.2));
      ctx.strokeStyle = p.lv >= 5 ? "rgba(245,196,81,0.85)" : (p.me ? "rgba(0,224,94,0.85)" : "rgba(190,234,88,0.72)");
      ctx.lineWidth = 2.1; ctx.setLineDash([6, 4]); ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }

    const avaImg = getPeerSvgImg(p.nick);
    if (p.state === "morph_orb") {
      const oy = p.y - 24 - p.z;
      const rg = ctx.createRadialGradient(p.x, oy, 4, p.x, oy, 25);
      rg.addColorStop(0, "rgba(190,234,88,0.95)"); rg.addColorStop(0.55, "rgba(0,224,94,0.46)"); rg.addColorStop(1, "rgba(0,224,94,0)");
      ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(p.x, oy, 25, 0, Math.PI * 2); ctx.fill();
      ctx.save(); ctx.beginPath(); ctx.arc(p.x, oy, 13.5, 0, Math.PI * 2); ctx.clip();
      if (avaImg && avaImg.complete && avaImg.naturalWidth > 0) ctx.drawImage(avaImg, p.x - 13.5, oy - 13.5, 27, 27);
      ctx.restore();
      ctx.strokeStyle = "#BEEA58"; ctx.lineWidth = 2.3; ctx.beginPath(); ctx.arc(p.x, oy, 13.5, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
      return;
    }

    const spd = Math.hypot(p.vx, p.vy);
    const amp = isStatic ? 0 : (p.walkBlend || 0);
    const sprint = isStatic ? 0 : Math.min(1, Math.max(0, (spd - 135) / 145)) * amp;
    const sWalk = Math.sin(p.walkPhase), cWalk = Math.cos(p.walkPhase);
    const idleBob = isStatic ? 0 : Math.sin(nowSec * 3.0 + p.seed) * 1.05;
    const walkBob = p.z < 2 ? Math.abs(sWalk) * (3.6 + sprint * 1.8) : 0;
    const bob = idleBob * (1 - amp) + walkBob * amp;
    ctx.translate(p.x, p.y - p.z - bob);
    ctx.rotate(p.tilt || 0);
    const isHuggingThigh = !!(hugThighLink && hugThighLink.until > nowSec && p === hugThighLink.me);
    if (isHuggingThigh) {
      const wiggle = Math.sin(nowSec * 22) * 0.08;
      ctx.translate(0, 10);
      ctx.rotate((p.facing || 1) * 0.92 + wiggle);
      ctx.scale(1.06, 0.94);
    } else {
      ctx.scale(p.squashX || 1, p.squashY || 1);
    }

    const dir = p.facing || 1;
    // 保留 8 套精致 3D 换装精灵：走/跑统一活腿交替步态；出拳/挥锤切举拳前扑 3D 动作帧（拳套与锤柄严丝合缝戴在抬起的手上）；飞踢切高抬腿 3D 动作帧
    let pose = "idle";
    if (p.state === "dropkick") {
      pose = "kick";
    } else if (p.state === "punch" || p.state === "hammer") {
      pose = "run";
    } else if (p.grabbed || p.scaredUntil > nowSec || p.dizzyUntil > nowSec || p.talismanUntil > nowSec || p.z > 16) {
      pose = "react";
    }
    const spObj = p.spritePack ? getChibiSprite(p.spritePack, pose) : null;
    const useSprite = Boolean(spObj && spObj.img && spObj.img.complete && spObj.img.naturalWidth > 0);
    const rHead = useSprite ? (p.me ? 15.2 : 13.8) : (p.me ? 14 : 12.8);
    let hx = 0, hy = -26.5 - rHead + 2;
    let handX = 14 * dir, handY = -22, footX = 18 * dir, footY = -20, punchLunge = 0;

    if (useSprite) {
      const { img, spec } = spObj;
      const targetH = p.me ? (pose === "kick" ? 44 : 42) : (pose === "kick" ? 40 : 38);
      const drawH = targetH;
      const drawW = drawH * (spec.w / spec.h);
      const flip = (pose === "run" || pose === "kick") ? dir : 1;

      if (pose === "idle") {
        // 3D 潮玩活骨骼步态（走/跑一体化）：y=0.565 精准在拳头下缘切分双腿（零拳头残影、零大腿缺口、肩膀双臂100%完整！）
        const natW = img.naturalWidth, natH = img.naturalHeight;
        const hipRatio = 0.565;
        const torsoRatio = 0.585;
        const hipSrcY = Math.round(natH * hipRatio);
        const torsoSrcH = Math.round(natH * torsoRatio);
        const legSrcH = natH - hipSrcY;
        const halfNatW = Math.round(natW * 0.5);
        const topY = 4 - drawH;
        const hipDrawY = topY + drawH * hipRatio;
        const legDrawH = drawH * (1 - hipRatio);
        const torsoDrawH = drawH * torsoRatio;
        const halfDrawW = drawW * 0.5;

        const stride = amp;
        const idleRock = isStatic ? 0 : Math.sin(nowSec * 2.8 + p.seed) * 0.025;
        // 上身随步频活泼左右摇摆 + 沿行进方向自然前倾（跑起来前倾与步幅无缝增强，动作完全一致不突兀换皮）
        const bodyTilt = idleRock * (1 - stride) + (cWalk * (0.115 + sprint * 0.045) + dir * (0.065 + sprint * 0.125)) * stride;
        const breathe = (!p.grabbed && !isStatic) ? (1 + Math.sin(nowSec * 3.0 + p.seed) * 0.022 * (1 - stride)) : 1;
        // 落地微压扁、迈步微拉长的 Q 弹 Squash & Stretch
        const stepSqX = 1 + (0.065 + sprint * 0.035) * (1 - Math.abs(sWalk)) * stride;
        const stepSqY = 1 / stepSqX;

        const drawLeg = (isRight) => {
          const ph = isRight ? -sWalk : sWalk;
          const hipPivotX = isRight ? drawW * 0.18 : -drawW * 0.18;
          const legAng = -ph * (0.28 + sprint * 0.08) * stride * dir;
          const legLift = Math.max(0, ph) * (4.6 + sprint * 2.2) * stride;
          const legShiftX = ph * (2.0 + sprint * 1.1) * stride * dir;
          const legDepth = 1 + ph * (0.07 + sprint * 0.04) * stride;
          const legScaleY = 1 - Math.max(0, ph) * (0.10 + sprint * 0.04) * stride;
          ctx.save();
          ctx.translate(hipPivotX + legShiftX, hipDrawY - legLift);
          ctx.rotate(legAng);
          ctx.scale(legDepth, legScaleY);
          if (isRight) {
            ctx.drawImage(img, halfNatW, hipSrcY, natW - halfNatW, legSrcH, -hipPivotX, 0, halfDrawW, legDrawH);
          } else {
            ctx.drawImage(img, 0, hipSrcY, halfNatW, legSrcH, -halfDrawW - hipPivotX, 0, halfDrawW, legDrawH);
          }
          ctx.restore();
        };

        // 先画后蹬腿，再画前迈腿，最后盖上完整 3D 上半身（零露缝、零重影！）
        const rightInFront = (-sWalk * dir) >= (sWalk * dir);
        if (rightInFront) { drawLeg(false); drawLeg(true); } else { drawLeg(true); drawLeg(false); }

        ctx.save();
        ctx.translate(0, hipDrawY);
        ctx.rotate(bodyTilt);
        ctx.scale(stepSqX / breathe, stepSqY * breathe);
        ctx.drawImage(img, 0, 0, natW, torsoSrcH, -drawW / 2, -drawH * hipRatio, drawW, torsoDrawH);
        ctx.restore();

        // 头身一体精确随动：圆形头像跟着 3D 上半身绕腰部转轴同步俏皮摇摆
        const neckRelX = (spec.nx - 0.5) * drawW;
        const neckRelY = (spec.ny * drawH - drawH * hipRatio) * stepSqY * breathe;
        const cosT = Math.cos(bodyTilt), sinT = Math.sin(bodyTilt);
        hx = neckRelX * cosT - neckRelY * sinT;
        hy = hipDrawY + (neckRelX * sinT + neckRelY * cosT) - rHead + 5.2;
      } else {
        // 举拳出击 punch/hammer、高抬腿飞踢 kick、受惊举手 react 专属 3D 动作帧 + 蓄力前扑弹性
        let atkShiftX = 0, atkShiftY = 0, animRock = 0, dynSqX = 1;
        if (p.state === "punch") {
          const pProg = Math.min(1, Math.max(0, (nowSec - (p.stateT0 || nowSec)) / 0.62));
          const jabWave = Math.sin(pProg * Math.PI * 4);
          punchLunge = Math.max(0, jabWave);
          const wind = Math.min(0, jabWave);
          atkShiftX = (punchLunge * 7.5 + wind * 3.0) * dir;
          atkShiftY = -punchLunge * 2.0;
          animRock = (punchLunge * 0.16 + wind * 0.10) * dir;
          dynSqX = 1 + punchLunge * 0.13 + wind * 0.05;
        } else if (p.state === "hammer") {
          const hProg = Math.min(1, Math.max(0, (nowSec - (p.stateT0 || nowSec)) / 0.55));
          const smash = hProg < 0.25 ? -(hProg / 0.25) : Math.sin(((hProg - 0.25) / 0.75) * Math.PI);
          atkShiftX = smash * 5.2 * dir;
          animRock = smash * 0.18 * dir;
          dynSqX = 1 + Math.max(0, smash) * 0.10;
        } else if (p.state === "dropkick") {
          const kProg = Math.min(1, Math.max(0, (nowSec - (p.stateT0 || nowSec)) / 0.58));
          const kPeak = Math.sin(kProg * Math.PI);
          atkShiftX = kPeak * 4.5 * dir;
          animRock = -dir * kPeak * 0.14;
          dynSqX = 1 + kPeak * 0.08;
        } else if (p.grabbed) {
          animRock = Math.sin(nowSec * 24) * 0.18;
        } else if (pose === "react") {
          animRock = Math.sin(nowSec * 20) * 0.10;
        }
        const dynSqY = 1 / dynSqX;

        ctx.save();
        ctx.translate(atkShiftX, atkShiftY);
        ctx.rotate(animRock);
        ctx.scale(flip * dynSqX, dynSqY);
        ctx.drawImage(img, -drawW / 2, 4 - drawH, drawW, drawH);
        ctx.restore();

        const cosT = Math.cos(animRock), sinT = Math.sin(animRock);
        const mapPt = (nx, ny) => {
          const lx = (nx - 0.5) * drawW * flip * dynSqX;
          const ly = ((4 - drawH) + ny * drawH) * dynSqY;
          return [atkShiftX + (lx * cosT - ly * sinT), atkShiftY + (lx * sinT + ly * cosT)];
        };
        const [nX, nY] = mapPt(spec.nx, spec.ny);
        hx = nX;
        hy = nY - rHead + 5.2;
        if (pose === "run") {
          [handX, handY] = mapPt(0.88, 0.21);
        } else if (pose === "kick") {
          [footX, footY] = mapPt(0.94, 0.22);
        }
      }

      // 叠加互动道具特效（强光手电；拳击手套/大脚丫/大锤均精准锚定在 3D 抬起的手脚上并置前景）
      if (p.state === "lead") {
        ctx.fillStyle = "#F5C451"; ctx.fillRect(hx + 10 * dir, hy + rHead + 5, 8 * dir, 4.2);
        const fg = ctx.createLinearGradient(hx + 16 * dir, hy + rHead + 7, hx + 82 * dir, hy + rHead + 7);
        fg.addColorStop(0, "rgba(255,234,145,0.62)"); fg.addColorStop(1, "rgba(255,234,145,0)");
        ctx.fillStyle = fg; ctx.beginPath(); ctx.moveTo(hx + 16 * dir, hy + rHead + 7); ctx.lineTo(hx + 82 * dir, hy + rHead - 12); ctx.lineTo(hx + 82 * dir, hy + rHead + 26); ctx.closePath(); ctx.fill();
      }
    } else {
      const legSw = p.grabbed ? Math.sin(nowSec * 30) * 6.2 : (sWalk * 5.8 * amp);
      const lx = -5.2 - legSw * 0.52, ly = 1 - Math.max(0, legSw * 0.42);
      const rx = 5.2 + legSw * 0.52,  ry = 1 - Math.max(0, -legSw * 0.42);
      ctx.strokeStyle = "#22382C"; ctx.lineWidth = 4.8; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(-4.6, -10); ctx.lineTo(lx, ly); ctx.moveTo(4.6, -10); ctx.lineTo(rx, ry); ctx.stroke();
      ctx.fillStyle = p.me ? "#BEEA58" : "#FFFFFF"; ctx.strokeStyle = "#020703"; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.ellipse(lx + dir, ly + 1, 4.2, 2.6, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(rx + dir, ry + 1, 4.2, 2.6, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = p.suit; ctx.strokeStyle = "#020703"; ctx.lineWidth = 1.5;
      rRectPath(ctx, -10.2, -26.5, 20.4, 17.5, 7.2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = p.trim; rRectPath(ctx, -4.8, -21.5, 9.6, 3.8, 2); ctx.fill();
    }

    ctx.save(); ctx.beginPath(); ctx.arc(hx, hy, rHead, 0, Math.PI * 2); ctx.fillStyle = "#FFFFFF"; ctx.fill(); ctx.clip();
    if (avaImg && avaImg.complete && avaImg.naturalWidth > 0) ctx.drawImage(avaImg, hx - rHead, hy - rHead, rHead * 2, rHead * 2);
    ctx.restore();
    ctx.strokeStyle = p.me ? "#00E05E" : (p.lv >= 4 ? "#F5C451" : "#FFFFFF");
    ctx.lineWidth = p.me ? 2.4 : 1.9;
    ctx.beginPath(); ctx.arc(hx, hy, rHead, 0, Math.PI * 2); ctx.stroke();

    const hatIm = XMAS_ROOM_IMGS.hat;
    if (hatIm && hatIm.complete && hatIm.naturalWidth > 0) {
      const hw = rHead * 2.42, hh = hw * (hatIm.naturalHeight / hatIm.naturalWidth);
      ctx.save(); ctx.translate(hx + 1.2, hy - rHead + 2.8);
      ctx.rotate(0.08 + Math.sin(nowSec * 2.6 + p.seed) * 0.03);
      ctx.drawImage(hatIm, -hw * 0.46, -hh * 0.88, hw, hh);
      ctx.restore();
    }

    if (p.crown) {
      ctx.fillStyle = "#F5C451"; ctx.strokeStyle = "#5C3D00"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(hx - 6, hy - rHead + 1); ctx.lineTo(hx - 8, hy - rHead - 6); ctx.lineTo(hx - 2.8, hy - rHead - 2.6);
      ctx.lineTo(hx, hy - rHead - 8); ctx.lineTo(hx + 2.8, hy - rHead - 2.6); ctx.lineTo(hx + 8, hy - rHead - 6); ctx.lineTo(hx + 6, hy - rHead + 1);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (p.sprout) {
      ctx.strokeStyle = "#38DA7C"; ctx.lineWidth = 1.7;
      ctx.beginPath(); ctx.moveTo(hx, hy - rHead); ctx.lineTo(hx, hy - rHead - 5.5); ctx.stroke();
      ctx.fillStyle = "#9FE112";
      ctx.beginPath(); ctx.ellipse(hx - 3.2, hy - rHead - 5.5, 3.2, 1.9, -0.4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(hx + 3.2, hy - rHead - 5.5, 3.2, 1.9, 0.4, 0, Math.PI * 2); ctx.fill();
    }

    if (p.me) {
      ctx.fillStyle = "#020703"; rRectPath(ctx, hx - rHead - 4, hy - rHead - 2, 14, 10.5, 5); ctx.fill();
      ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = "#BEEA58"; ctx.font = "900 7px -apple-system, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("我", hx - rHead + 3, hy - rHead + 3.3);
    }
    const lvTag = p.lv > 0 ? `LV.${p.lv}` : "新客";
    const bw = lvTag.length >= 4 ? 26 : 22;
    let bgFill = "#1C2320", bdStroke = "rgba(255,255,255,0.68)", txtFill = "#E8F5EE";
    if (p.lv === 0) {
      bgFill = "rgba(247,249,248,0.95)"; bdStroke = "rgba(16,22,19,0.22)"; txtFill = "#2D3B33";
    } else if (p.lv === 1 || p.lv === 2) {
      bgFill = "#0E291D"; bdStroke = "rgba(0,224,94,0.72)"; txtFill = "#86FFB5";
    } else if (p.lv === 3) {
      bgFill = "#171C19"; bdStroke = "rgba(218,228,223,0.75)"; txtFill = "#F1F5F3";
    } else if (p.lv === 4) {
      bgFill = "#1A1610"; bdStroke = "#E3C27A"; txtFill = "#F5DDA0";
    } else if (p.lv >= 5) {
      bgFill = "#141009"; bdStroke = "#FFD873"; txtFill = "#FFE7A3";
    }
    ctx.fillStyle = bgFill;
    rRectPath(ctx, hx + rHead - bw + 6, hy - rHead - 2, bw, 11, 5.5); ctx.fill();
    ctx.strokeStyle = bdStroke; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = txtFill;
    ctx.font = "800 6.8px -apple-system, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(lvTag, hx + rHead - bw / 2 + 6, hy - rHead + 3.5);

    if (p.dizzyUntil > nowSec) {
      for (let s = 0; s < 3; s++) {
        const a = nowSec * 5.5 + (s * Math.PI * 2) / 3;
        drawStar4(hx + Math.cos(a) * 13, hy - rHead - 6.5 + Math.sin(a) * 3.8, 4, "#FFE066");
      }
    }
    if (p.state === "punch" && p.attackKind !== "talisman") {
      drawGlove(handX + (2 + punchLunge * 2.5) * dir, handY, dir, p.me ? "#00E05E" : "#FF4757", 0.94 + punchLunge * 0.28, punchLunge);
    }
    if (p.state === "dropkick") {
      const kProg = Math.min(1, Math.max(0, (nowSec - (p.stateT0 || nowSec)) / 0.58));
      drawBigFoot(footX + 3 * dir, footY, dir, kProg);
    }
    if (p.state === "hammer") {
      const prog = Math.min(1, Math.max(0, (nowSec - (p.stateT0 || nowSec)) / 0.55));
      const swing = prog < 0.25 ? (-0.35 + prog * 1.2) : (-0.05 + Math.sin((prog - 0.25) * Math.PI) * 1.15);
      drawHammer(handX, handY + 2, dir, swing);
    }
    if (nySparklerPartyUntil > nowSec || livePhotoBoothPose === "snowfight") {
      // V26.40: Every character cleanly holds an outward-angled golden sparkler (ZERO face overlap!)
      const holdDir = (typeof dir === "number" && dir !== 0) ? dir : ((p.facing || 1) >= 0 ? 1 : -1);
      const wave = Math.sin(nowSec * 11.5 + (p.x || 0) * 0.09) * 0.14;
      const baseX = handX + holdDir * 2;
      const baseY = handY + 2;
      ctx.save();
      ctx.translate(baseX, baseY);
      ctx.rotate(holdDir * (0.56 + wave));

      // Crisp metallic sparkler wand stick
      ctx.strokeStyle = "#C8CCD4";
      ctx.lineWidth = 2.0;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(0, 2);
      ctx.lineTo(0, -34);
      ctx.stroke();

      // Glowing hot tip + delicate golden star-burst sparks (never blocks faces!)
      const tipX = 0, tipY = -35;
      const fl = 0.84 + 0.28 * Math.sin(nowSec * 36 + (p.x || 0));
      ctx.globalCompositeOperation = "lighter";

      const halo = ctx.createRadialGradient(tipX, tipY, 0, tipX, tipY, 17 * fl);
      halo.addColorStop(0, "rgba(255, 253, 236, 0.96)");
      halo.addColorStop(0.35, "rgba(255, 212, 92, 0.62)");
      halo.addColorStop(1, "rgba(255, 130, 32, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(tipX, tipY, 17 * fl, 0, Math.PI * 2); ctx.fill();

      // 14 razor-fine sparkling golden rays radiating from the sparkler tip
      const rayCnt = 14;
      for (let ri = 0; ri < rayCnt; ri++) {
        const ra = (ri / rayCnt) * Math.PI * 2 + nowSec * 2.2;
        const rl = (ri % 2 === 0 ? 14.5 : 8.5) * fl * (0.8 + 0.35 * Math.sin(nowSec * 29 + ri * 1.9));
        ctx.strokeStyle = ri % 3 === 0 ? "#FFFDF2" : "#FFD466";
        ctx.lineWidth = ri % 2 === 0 ? 1.2 : 0.85;
        ctx.beginPath();
        ctx.moveTo(tipX, tipY);
        ctx.lineTo(tipX + Math.cos(ra) * rl, tipY + Math.sin(ra) * rl);
        ctx.stroke();
      }
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath(); ctx.arc(tipX, tipY, 2.5 * fl, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    if (p.talismanUntil > nowSec) {
      ctx.save();
      ctx.translate(hx, hy - 2);
      ctx.rotate(Math.sin(nowSec * 14) * 0.08);
      ctx.fillStyle = "#FFD93D"; ctx.strokeStyle = "#8C5A00"; ctx.lineWidth = 1.2;
      ctx.fillRect(-5.2, -8.5, 10.4, 21); ctx.strokeRect(-5.2, -8.5, 10.4, 21);
      ctx.strokeStyle = "#D61F26"; ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-2.3, -4.8); ctx.lineTo(2.3, -4.8);
      ctx.moveTo(0, -5.8); ctx.lineTo(0, 6.8);
      ctx.moveTo(-2.8, 0); ctx.lineTo(2.8, 2);
      ctx.moveTo(-2.3, 5.8); ctx.lineTo(2.3, 8.6);
      ctx.stroke();
      ctx.restore();
    }
    if (p.flagAuraUntil > nowSec) {
      ctx.save();
      ctx.strokeStyle = "rgba(255, 224, 102, 0.85)";
      ctx.lineWidth = 1.9;
      for (let r = 0; r < 6; r++) {
        const a = nowSec * 4 + (r * Math.PI * 2) / 6;
        ctx.beginPath();
        ctx.moveTo(hx + Math.cos(a) * 19, hy + Math.sin(a) * 19);
        ctx.lineTo(hx + Math.cos(a) * 27, hy + Math.sin(a) * 27);
        ctx.stroke();
      }
      ctx.restore();
    }
    if (p.angryUntil > nowSec) drawAngerMark(hx - rHead + 3, hy - rHead + 5);
    if (p.grabbed || p.scaredUntil > nowSec) {
      ctx.fillStyle = "#7CE7FF"; ctx.beginPath();
      const sy = hy - 3 + Math.sin(nowSec * 15) * 2;
      ctx.moveTo(hx + rHead + 4, sy - 4.5); ctx.quadraticCurveTo(hx + rHead + 7.5, sy + 1, hx + rHead + 4, sy + 4); ctx.quadraticCurveTo(hx + rHead + 0.5, sy + 1, hx + rHead + 4, sy - 4.5); ctx.fill();
    }
    ctx.restore();

    const shortNm = p.disp.length > 5 ? p.disp.slice(0, 4) + "…" : p.disp;
    ctx.save();
    ctx.font = p.me ? "900 10px -apple-system, sans-serif" : "800 9.5px -apple-system, sans-serif";
    ctx.textAlign = "center"; ctx.lineWidth = 3; ctx.strokeStyle = "rgba(5,14,9,0.88)";
    ctx.strokeText(shortNm, p.x, p.y + 15);
    ctx.fillStyle = p.me ? "#BEEA58" : "#F4FAF6";
    ctx.fillText(shortNm, p.x, p.y + 15);
    ctx.restore();
  };

  const stepSim = (dt, nowSec) => {
    doorOpenProg = Math.max(0, doorOpenProg - dt * 0.85);
    const isImm = stage.classList.contains("immersive");
    const minX = 28, maxX = W - 28, minY = roomGeom.wallY + 14, maxY = isImm ? (H - 28) : (H - 22);

    if (hugThighLink && nowSec < hugThighLink.until) {
      const { me, boss } = hugThighLink;
      const dir = boss.facing || 1;
      boss.vx *= 0.65; boss.vy *= 0.65;
      const tx = Math.max(minX + 10, Math.min(maxX - 10, boss.x - dir * 18));
      const ty = Math.min(maxY, boss.y + 5);
      me.x += (tx - me.x) * Math.min(1, dt * 18);
      me.y += (ty - me.y) * Math.min(1, dt * 18);
      me.vx = 0; me.vy = 0; me.z = 0;
      me.facing = dir;
      if (Math.random() < dt * 6) {
        skidDust.push({ x: me.x - dir * 14, y: me.y + 2, r: 4 + Math.random() * 4, col: "#FF85B3", heart: true, born: nowSec, life: 0.75 });
      }
    } else if (hugThighLink && nowSec >= hugThighLink.until) {
      hugThighLink = null;
    }

    if (shieldLink && nowSec < shieldLink.until) {
      const { me, shield } = shieldLink;
      const tx = Math.max(minX + 18, Math.min(maxX - 18, me.x + (me.facing || 1) * 28));
      const ty = Math.max(minY + 10, me.y - 12);
      shield.x += (tx - shield.x) * Math.min(1, dt * 7);
      shield.y += (ty - shield.y) * Math.min(1, dt * 7);
    } else if (shieldLink && nowSec >= shieldLink.until) {
      shieldLink = null;
    }

    skidDust = skidDust.filter(d => (nowSec - d.born) < d.life);

    projectiles = projectiles.filter(pr => {
      const u = Math.min(1, (nowSec - pr.born) / pr.dur);
      if ((pr.kind === "apple" || pr.kind === "snowball") && u < 1 && Math.random() < 0.6) {
        const tx = pr.target.x, ty = pr.target.y - 34;
        const ax = pr.fromX + (tx - pr.fromX) * u;
        const ay = pr.fromY + (ty - pr.fromY) * u - Math.sin(u * Math.PI) * (pr.kind === "snowball" ? 72 : 98);
        xmasSnowBursts.push({
          x: ax + (Math.random() - 0.5) * 6, y: ay + (Math.random() - 0.5) * 6,
          vx: (Math.random() - 0.5) * 18, vy: 8 + Math.random() * 14,
          r: 2.4 + Math.random() * 2.2, rot: Math.random() * 6, vrot: 3,
          born: nowSec, life: 0.38, col: pr.kind === "snowball" ? "#E8F7FF" : (Math.random() < 0.5 ? "#FFE6A0" : "#FFFFFF")
        });
      }
      if (u >= 1) {
        const t = pr.target;
        if (t) {
          if (pr.kind === "snowball") {
            t.squashX = 1.14; t.squashY = 0.88;
            for (let k = 0; k < 5; k++) {
              const ang = (Math.PI * 2 * k) / 5 + Math.random() * 0.4;
              const spd = 28 + Math.random() * 44;
              xmasSnowBursts.push({
                x: t.x, y: t.y - 44, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 20,
                r: 2.2 + Math.random() * 2.0, rot: Math.random() * 6, vrot: 4,
                born: nowSec, life: 0.48, col: k % 2 === 0 ? "#FFFFFF" : "#D6F1FF"
              });
            }
            addBurst(t.x, t.y - 44, "#FFFFFF", 5);
          } else if (pr.kind === "apple") {
            t.vz = 112; t.z = 4; t.squashX = 1.24; t.squashY = 0.80;
            spawnAppleSnowExplosion(t.x, t.y - 36, 36);
            addBurst(t.x, t.y - 36, "#FFFFFF", 18);
            addPop(t.x, t.y - 84, "🍎 嘣！平安果炸雪花啦❄️", "#FFF4C2");
            const q = XMAS_APPLE_QUOTES[Math.floor(Math.random() * XMAS_APPLE_QUOTES.length)];
            setSpeech(t, q, 3.0, true);
            updateTicker(pr.attacker ? pr.attacker.disp : "我", `送给 ${t.disp} 的平安果嘣地炸出满天雪花！❄️`, "gl");
            playRoomSfx("snowpop");
          } else {
            t.vz = 125; t.z = 3; t.dizzyUntil = nowSec + 1.25;
            t.squashX = 1.32; t.squashY = 0.68;
            t.tilt = (Math.random() < 0.5 ? 1 : -1) * 0.55;
            addBurst(t.x, t.y - 24, pr.kind === "brick" ? "#FF6B81" : "#9FE112", 14);
            addPop(t.x, t.y - 76, pr.kind === "brick" ? "🧱 哐当正中脑门!" : "🩴 啪叽！拖鞋暴击!", "#FFE066");
            setSpeech(t, pr.kind === "brick" ? "谁拿板砖砸我脑门！" : "谁的43码拖鞋飞我脸上了！", 2.4, true);
            playRoomSfx("bonk"); shakeStage(false);
          }
        }
        return false;
      }
      return true;
    });

    xmasSnowBursts = xmasSnowBursts.filter(sf => {
      const age = nowSec - sf.born;
      if (age >= sf.life) return false;
      sf.x += sf.vx * dt; sf.y += sf.vy * dt;
      sf.vx *= (1 - 1.9 * dt); sf.vy = sf.vy * (1 - 1.4 * dt) + 52 * dt;
      sf.rot += sf.vrot * dt;
      return true;
    });

    xmasRoomSnow.forEach(f => {
      f.y += f.vy * dt;
      f.x += (f.vx + Math.sin(nowSec * 1.25 + f.phase) * 12) * dt;
      f.rot += f.vrot * dt;
      if (f.y > H + 18) { f.y = -14; f.x = Math.random() * W; }
      if (f.x < -16) f.x = W + 14;
      if (f.x > W + 16) f.x = -14;
    });

    
    nySkyNextAt -= dt;
    if (nySkyNextAt <= 0) {
      if (!nySkyBootBurstDone) {
        nySkyBootBurstDone = true;
        launchNySkyFirework(W * 0.34, H * 0.28, 1.25);
        later(() => launchNySkyFirework(W * 0.68, H * 0.26, 1.18), 380);
        nySkyNextAt = 1.9;
      } else {
        launchNySkyFirework();
        nySkyNextAt = 1.55 + Math.random() * 1.05;
      }
    }
    for (let i = nySkyShells.length - 1; i >= 0; i--) {
      const sh = nySkyShells[i];
      sh.trail.push({ x: sh.x, y: sh.y });
      if (sh.trail.length > 10) sh.trail.shift();
      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;
      sh.vy *= (1 - 0.40 * dt);
      if (sh.y <= sh.targetY || sh.vy > -18) {
        burstNySkyShell(sh);
        nySkyShells.splice(i, 1);
      }
    }
    for (let i = nySkyFlashes.length - 1; i >= 0; i--) {
      nySkyFlashes[i].age += dt;
      if (nySkyFlashes[i].age >= nySkyFlashes[i].life) nySkyFlashes.splice(i, 1);
    }
    for (let i = nySkySparks.length - 1; i >= 0; i--) {
      const sp = nySkySparks[i];
      sp.age += dt;
      if (sp.age >= sp.life) { nySkySparks.splice(i, 1); continue; }
      sp.px = sp.x; sp.py = sp.y;
      if (sp.trail) {
        sp.trail.push({ x: sp.x, y: sp.y });
        if (sp.trail.length > (sp.maxTrail || 7)) sp.trail.shift();
      }
      const dg = sp.drag || 0.24;
      sp.vx *= Math.pow(dg, dt);
      sp.vy = sp.vy * Math.pow(dg + 0.04, dt) + (sp.grav || 54) * dt;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
    }

    if (false && !xmasSleigh.active) {
      xmasSleigh.nextAt -= dt;
      if (xmasSleigh.nextAt <= 0 && !livePhotoBoothPose) {
        xmasSleigh.active = true;
        xmasSleigh.trail = [];
        startSleighLeg(0);
        playRoomSfx("jingle");
      }
    } else {
      if (xmasSleigh.pauseT > 0) {
        // 屏幕外静默掉头并切入下一层高度，完全不在屏幕内露转弯
        xmasSleigh.pauseT -= dt;
        if (xmasSleigh.pauseT <= 0) {
          startSleighLeg(xmasSleigh.leg + 1);
        }
      } else {
        const lg = XMAS_SLEIGH_LEGS[xmasSleigh.leg];
        xmasSleigh.legT += dt;
        const u = Math.min(1, xmasSleigh.legT / lg.dur);
        const pad = 195 * lg.scale;
        const sx = lg.dir === -1 ? (W + pad) : -pad;
        const ex = lg.dir === -1 ? -pad : (W + pad);
        xmasSleigh.x = sx + (ex - sx) * u;
        xmasSleigh.y = (lg.y0 + (lg.y1 - lg.y0) * u) * H + Math.sin(nowSec * 5.2) * 5.5;
        const sockPt = getSleighSockPos(nowSec);
        if (sockPt.x > -50 && sockPt.x < W + 50 && Math.random() < 0.82) {
          xmasSleigh.trail.push({
            x: sockPt.x - lg.dir * (18 * lg.scale) + (Math.random() - 0.5) * 14,
            y: sockPt.y + 6 + (Math.random() - 0.5) * 12,
            r: 2.2 + Math.random() * 3.8, rot: Math.random() * 6,
            born: nowSec, life: 1.15, col: Math.random() < 0.55 ? "#FFE599" : "#FFFFFF"
          });
        }
        if (u >= 1) {
          if (xmasSleigh.leg < XMAS_SLEIGH_LEGS.length - 1) {
            xmasSleigh.pauseT = 0.22;
          } else {
            xmasSleigh.active = false;
            xmasSleigh.nextAt = 6.5 + Math.random() * 2.5;
            if (!window.__zyXmasAutoDropNotified && !window.__zyXmas66Opened) {
              window.__zyXmasAutoDropNotified = true;
              if (typeof toast === "function") toast("🎆 2027 跨年 6.6 折锦鲤券已放进你的卡券包啦");
            }
          }
        }
      }
      xmasSleigh.trail = xmasSleigh.trail.filter(tr => (nowSec - tr.born) < tr.life);
    }

    paperRain = paperRain.filter(p => {
      if ((nowSec - p.born) >= p.life) return false;
      p.x += (p.vx + Math.sin(nowSec * 4 + p.rot) * 26) * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;
      return p.y < H + 20;
    });

    soulGhosts = soulGhosts.filter(g => (nowSec - g.born) < g.life);

    if (smokeCloud && nowSec >= smokeCloud.until && !smokeCloud.dispersed) {
      smokeCloud.dispersed = true;
      actors.forEach((a, idx) => {
        const ang = (Math.PI * 2 * idx) / Math.max(1, actors.length) + 0.3;
        a.vx = Math.cos(ang) * 200; a.vy = Math.sin(ang) * 135; a.vz = 128; a.z = 3;
        a.dizzyUntil = nowSec + 1.05; a.state = "idle";
      });
      addBurst(smokeCloud.x, smokeCloud.y, "#BEEA58", 14);
      addPop(smokeCloud.x, smokeCloud.y - 24, "全员弹飞!", "#BEEA58");
      smokeCloud = null;
    }

    if (nowSec > nextAutoAt && !dragActor && !smokeCloud) {
      nextAutoAt = nowSec + 1.8 + Math.random() * 1.4;
      const idle = actors.filter(a => a.state === "idle" && !a.walkTo && !a.grabbed && a.dizzyUntil < nowSec);
      if (idle.length) {
        const pick = idle[Math.floor(Math.random() * idle.length)];
        let bestX = pick.x, bestY = pick.y, bestClear = -1;
        for (let tries = 0; tries < 8; tries++) {
          const cx = minX + 20 + Math.random() * Math.max(20, maxX - minX - 40);
          const cy = minY + 14 + Math.random() * Math.max(20, maxY - minY - 28);
          if (Math.hypot(cx - pick.x, cy - pick.y) < 42) continue;
          let minD = 999;
          actors.forEach(o => { if (o !== pick) minD = Math.min(minD, Math.hypot(cx - o.x, cy - o.y)); });
          if (minD > bestClear) { bestClear = minD; bestX = cx; bestY = cy; }
        }
        pick.walkTo = { x: bestX, y: bestY };
        pick.walkStuck = 0;
        pick.lastWalkDist = Math.hypot(bestX - pick.x, bestY - pick.y);
      }
    }

    actors.forEach(p => {
      p.squashX += (1 - p.squashX) * Math.min(1, dt * 10);
      p.squashY += (1 - p.squashY) * Math.min(1, dt * 10);
      p.tilt += (0 - p.tilt) * Math.min(1, dt * 9);
      if (p.grabbed) return;
      if (p.talismanUntil > nowSec && p.z <= 0.1) {
        p.vz = 128; p.z = 1; p.vx = (p.facing || 1) * 26;
      }

      if (p.state === "morph_orb") {
        if (nowSec >= p.stateUntil) {
          p.state = "idle"; p.vx = 135 + Math.random() * 40; p.vy = 40 + Math.random() * 45; p.vz = 152;
          p.squashX = 0.78; p.squashY = 1.26;
          playRoomSfx("morph");
          addBurst(p.x, p.y - 16, "#9FE112", 12);
          setSpeech(p, p._arriveSay || (p.me ? "刚进房，等开场中…" : "已就位，准备开局"), 3.6, true);
        }
        return;
      }

      if (p.counterTarget && nowSec >= p.counterAt) {
        const ct = p.counterTarget; p.counterTarget = null; p.angryUntil = nowSec + 0.9;
        launchAttack(p, ct, "punch", true);
      }

      if (p.state === "chase_hit" && p.targetActor) {
        const t = p.targetActor, dx = t.x - p.x, dy = t.y - p.y, d = Math.hypot(dx, dy);
        p.facing = dx >= 0 ? 1 : -1;
        if (d <= 42) { p.vx *= 0.15; p.vy *= 0.15; executeImpact(p, t); }
        else if (nowSec > p.stateUntil) p.state = "idle";
        else {
          const cBlend = Math.min(1, dt * 14);
          p.vx += ((dx / d) * 310 - p.vx) * cBlend;
          p.vy += ((dy / d) * 310 - p.vy) * cBlend;
        }
      } else if ((p.state === "punch" || p.state === "hammer") && nowSec > p.stateUntil) {
        p.state = "idle";
      } else if (p.walkTo) {
        const dx = p.walkTo.x - p.x, dy = p.walkTo.y - p.y, d = Math.hypot(dx, dy);
        // 防队友挡路卡死：连续 0.7s 未明显接近则温和收步停稳
        if (d < (p.lastWalkDist || 9999) - 2.5) { p.lastWalkDist = d; p.walkStuck = 0; }
        else { p.walkStuck = (p.walkStuck || 0) + dt; }
        if (d < 7 || (p.walkStuck > 0.75 && !p.walkTo.onArrive)) {
          const md = p.walkTo.onArrive;
          p.walkTo = null; p.walkStuck = 0;
          if (md === "lead") { p.state = "lead"; p.facing = 1; }
        } else {
          // 转向滞回防抖：仅有明确横向位移才换向，上下走绝不左右闪翻
          if (Math.abs(dx) > 10) p.facing = dx >= 0 ? 1 : -1;
          const cruise = 124;
          const desiredSpd = d < 36 ? Math.max(18, cruise * (d / 36)) : cruise;
          const tvx = (dx / d) * desiredSpd, tvy = (dy / d) * desiredSpd;
          const blend = Math.min(1, dt * 8.5);
          p.vx += (tvx - p.vx) * blend;
          p.vy += (tvy - p.vy) * blend;
        }
      }

      if (p.state === "dropkick") {
        actors.forEach(o => {
          if (o === p || o.grabbed || o.dizzyUntil >= nowSec) return;
          if (Math.hypot(o.x - p.x, o.y - p.y) < 28) {
            o.vx = p.vx * 0.85; o.vy = p.vy * 0.85; o.vz = 132; o.z = 3; o.dizzyUntil = nowSec + 1.1; o.tilt = p.vx >= 0 ? 0.55 : -0.55;
            playRoomSfx("punch"); addBurst(o.x, o.y - 16, "#BEEA58", 10); addPop(o.x, o.y - 44, "飞踢撞飞!", "#9FE112");
            setSpeech(o, "谁把我当保龄球撞飞了！", 2.6);
          }
        });
        if (nowSec >= p.stateUntil && p.z <= 1) p.state = "idle";
      }

      p.x += p.vx * dt; p.y += p.vy * dt;
      if (!p.walkTo && p.state !== "chase_hit") {
        const dg = p.z > 1 ? 0.96 : 0.86;
        p.vx *= Math.pow(dg, dt * 60); p.vy *= Math.pow(dg, dt * 60);
      }
      if (p.z > 0 || p.vz !== 0) {
        p.z += p.vz * dt; p.vz -= 540 * dt;
        if (p.z <= 0) { p.z = 0; if (Math.abs(p.vz) > 90) { p.squashX = 1.2; p.squashY = 0.82; p.vz = -p.vz * 0.24; } else p.vz = 0; }
      }
      const sp = Math.hypot(p.vx, p.vy);
      const targetBlend = (p.z < 2 && !p.grabbed) ? Math.min(1, Math.max(0, (sp - 5) / 72)) : 0;
      p.walkBlend = (p.walkBlend || 0) + (targetBlend - (p.walkBlend || 0)) * Math.min(1, dt * 11);
      if (p.walkBlend > 0.03) {
        const prevSign = Math.sin(p.walkPhase) >= 0 ? 1 : -1;
        p.walkPhase += dt * (7.8 + sp * 0.068);
        const curSign = Math.sin(p.walkPhase) >= 0 ? 1 : -1;
        // 每迈实一步轻落一颗极柔和脚底尘烟，冲刺跑步时更利落
        if (curSign !== prevSign && p.walkBlend > 0.55 && p.z < 1 && skidDust.length < 36) {
          const isFast = sp > 180;
          skidDust.push({ x: p.x - (p.facing || 1) * (isFast ? 7 : 4), y: p.y + 3, r: isFast ? 3.2 : 2.3, col: isFast ? "rgba(225,245,232,0.52)" : "rgba(225,245,232,0.34)", born: nowSec, life: isFast ? 0.38 : 0.34 });
        }
      }

      if (p.x < minX) { p.x = minX; p.vx = Math.abs(p.vx) * 0.65; p.facing = 1; }
      if (p.x > maxX) { p.x = maxX; p.vx = -Math.abs(p.vx) * 0.65; p.facing = -1; }
      if (p.y < minY) { p.y = minY; p.vy = Math.abs(p.vy) * 0.65; }
      if (p.y > maxY) { p.y = maxY; p.vy = -Math.abs(p.vy) * 0.65; }
    });

    for (let i = 0; i < actors.length; i++) {
      for (let j = i + 1; j < actors.length; j++) {
        const a = actors[i], b = actors[j];
        if (a.grabbed || b.grabbed || a.state === "morph_orb" || b.state === "morph_orb") continue;
        if (hugThighLink && ((a === hugThighLink.me && b === hugThighLink.boss) || (b === hugThighLink.me && a === hugThighLink.boss))) continue;
        if (shieldLink && ((a === shieldLink.me && b === shieldLink.shield) || (b === shieldLink.me && a === shieldLink.shield))) continue;
        const dx = b.x - a.x, dy = (b.y - a.y) * 1.25, d = Math.hypot(dx, dy) || 0.1;
        if (d < 50) {
          const push = (50 - d) * 0.22, nx = dx / d, ny = dy / d;
          a.x -= nx * push; a.y -= ny * push * 0.8; b.x += nx * push; b.y += ny * push * 0.8;
        }
      }
    }

    // V20.68 Helper: ALWAYS place 'me' (夜猫子) dead-center (idx=2 for 5 actors) so user is ALWAYS C位 in every group photo pose!
    const orderMeCenter = (arr) => {
      const src = (arr || []).slice(0, 5);
      const meIdx = src.findIndex(a => a && a.me);
      if (meIdx < 0 || src.length <= 1) return src;
      const meObj = src[meIdx];
      const others = src.filter((_, i) => i !== meIdx);
      const mid = Math.floor(src.length / 2);
      const out = others.slice();
      out.splice(mid, 0, meObj);
      return out;
    };

    // V20.58 + V20.68 Continuous Chibi-Native Group Choreography Loop (我永远站 C 位!)
    if (livePhotoBoothPose && actors.length) {
      const list = orderMeCenter(actors), n = list.length;
      const baseY = Math.min(H - 64, Math.max(roomGeom.wallY + 74, H * 0.74));
      list.forEach((p, idx) => {
        const ratio = n === 1 ? 0.5 : idx / (n - 1);
        let tx = W * (0.15 + 0.70 * ratio);
        let ty = baseY;
        let targetZ = 0;
        let targetTilt = 0;
        p.vx = 0; p.vy = 0; p.walkTo = null; p.state = "idle";
        p.facing = ratio < 0.5 ? 1 : -1;

        if (livePhotoBoothPose === "snowfight") {
          // 圣诞限定打雪仗：左右分队对攻，中间「我」C位跃起抛大雪球！
          const xs = [0.14, 0.31, 0.50, 0.69, 0.86];
          tx = W * (xs[idx] || 0.5);
          ty = baseY + (idx === 2 ? -6 : (idx % 2 === 0 ? 4 : -4));
          p.facing = idx < 2 ? 1 : (idx > 2 ? -1 : (Math.sin(nowSec * 2.2) >= 0 ? 1 : -1));
          targetTilt = (idx < 2 ? 0.16 : (idx > 2 ? -0.16 : Math.sin(nowSec * 6) * 0.14)) + Math.sin(nowSec * 7 + idx * 1.3) * 0.08;
          if (p.z <= 0.5 && nowSec - (p._pbFxTs || 0) > (1.25 + (idx % 3) * 0.42)) {
            p._pbFxTs = nowSec;
            p.vz = idx === 2 ? 122 : (68 + (idx % 2) * 28);
            const foes = list.filter((_, j) => idx < 2 ? j >= 2 : (idx > 2 ? j <= 2 : j !== 2));
            if (foes.length) {
              const target = foes[Math.floor(Math.random() * foes.length)];
              projectiles.push({
                kind: "snowball", fromX: p.x + p.facing * 12, fromY: p.y - 38,
                target, attacker: p, born: nowSec, dur: 0.48
              });
            }
          }
        } else if (livePhotoBoothPose === "pyramid") {
          // 4 teammates form symmetric base while '我' (idx === 2) crowns dead-center C位 on top!
          const xs = [0.20, 0.38, 0.50, 0.62, 0.80];
          tx = W * (xs[idx] || 0.5);
          ty = idx === 2 ? baseY + 2 : baseY + 7;
          targetZ = idx === 2 ? (48 + Math.sin(nowSec * 5) * 2.5) : 0;
          targetTilt = idx === 2 ? (Math.sin(nowSec * 4.5) * 0.05) : ((idx < 2 ? -0.05 : 0.05) + Math.sin(nowSec * 5 + idx) * 0.03);
          p.z += (targetZ - p.z) * Math.min(1, dt * 10); p.vz = 0;
          if (idx === 2 && nowSec - (p._pbFxTs || 0) > 0.75) { p._pbFxTs = nowSec; addBurst(p.x, p.y - p.z - 24, "#F5C451", 4); }
        } else if (livePhotoBoothPose === "lift_vip") {
          // 4 teammates hoist '我' (idx === 2) high overhead in dead-center C位!
          const xs = [0.22, 0.39, 0.50, 0.61, 0.78];
          tx = W * (xs[idx] || 0.5);
          ty = idx === 2 ? baseY + 2 : baseY + 6;
          targetZ = idx === 2 ? (54 + Math.sin(nowSec * 4.5) * 4) : (Math.abs(Math.sin(nowSec * 5 + idx)) * 4);
          targetTilt = idx === 2 ? Math.sin(nowSec * 4) * 0.08 : (idx < 2 ? 0.14 : -0.14);
          p.z += (targetZ - p.z) * Math.min(1, dt * 10); p.vz = 0;
          if (idx === 2 && nowSec - (p._pbFxTs || 0) > 0.55) { p._pbFxTs = nowSec; addBurst(p.x, p.y - p.z - 28, "#F5C451", 4); }
        } else if (livePhotoBoothPose === "cheek_lean") {
          // Tight adorable shoulder-to-shoulder huddle with '我' (idx === 2) at center C位!
          tx = W * (0.24 + 0.52 * ratio);
          ty = baseY + Math.abs(ratio - 0.5) * 10;
          targetTilt = (0.5 - ratio) * 0.30 + Math.sin(nowSec * 3.8 + idx) * 0.05;
          if (nowSec - (p._pbFxTs || 0) > 0.65) {
            p._pbFxTs = nowSec;
            skidDust.push({ x: p.x, y: p.y - 44, r: 4, col: idx === 2 ? "#00E05E" : (idx % 2 === 0 ? "#FF7A9E" : "#6CFFAA"), born: nowSec, life: 1.0, heart: true });
          }
        } else if (livePhotoBoothPose === "silly_face") {
          // 5 wildly different goofy comedy poses with '我' (idx === 2) dead-center C位!
          const xs = [0.16, 0.33, 0.50, 0.67, 0.84];
          const tilts = [-0.36, 0.22, -0.12, 0.38, -0.26];
          tx = W * (xs[idx] || 0.5);
          ty = baseY + (idx === 2 ? -8 : (idx % 2 === 0 ? -2 : 10));
          targetTilt = (tilts[idx] || 0) + Math.sin(nowSec * 8 + idx * 1.4) * 0.12;
          if (p.z <= 0.5 && nowSec - (p._pbFxTs || 0) > (0.65 + (idx % 3) * 0.25)) {
            p._pbFxTs = nowSec;
            p.vz = 115 + (idx === 2 ? 42 : (idx % 3) * 25);
            addBurst(p.x, p.y - 20, idx === 2 ? "#00E05E" : (idx % 2 === 0 ? "#FFE066" : "#67E8F9"), 3);
          }
        } else {
          // 通关比耶: staggered cheerful victory jump with '我' (idx === 2) jumping highest in C位!
          tx = W * (0.15 + 0.70 * ratio);
          ty = baseY + Math.abs(ratio - 0.5) * 14;
          targetTilt = Math.sin(nowSec * 7 + idx * 0.8) * 0.12;
          if (p.z <= 0.5 && nowSec - (p._pbFxTs || 0) > 0.85) {
            p._pbFxTs = nowSec;
            p.vz = 155 + (idx === 2 ? 32 : (idx % 2) * 16);
            skidDust.push({ x: p.x, y: p.y - 48, r: 4, col: "#F5C451", born: nowSec, life: 1.0, heart: true });
          }
        }
        p.x += (tx - p.x) * Math.min(1, dt * 8.5);
        p.y += (ty - p.y) * Math.min(1, dt * 8.5);
        p.tilt = targetTilt;
      });
    }

    particles = particles.filter(pt => { const age = nowSec - pt.born; if (age >= pt.life) return false; pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 150 * dt; return true; });
    popups = popups.filter(pp => (nowSec - pp.born) < pp.life);
  };

  let lastPlacedBubbles = [];
  const renderFrame = nowMs => {
    const nowSec = nowMs / 1000;
    ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    roomGeom = stage.classList.contains("immersive") ? { wallY: Math.round(H * 0.58), doorX: W * 0.5, doorY: Math.round(H * 0.60), innerX: W * 0.5, innerY: Math.round(H * 0.60) } : drawDioramaRoom(ctx, W, H, sceneSpec, nowSec, doorOpenProg);

    skidDust.forEach(d => {
      const prog = (nowSec - d.born) / d.life;
      ctx.save(); ctx.globalAlpha = Math.max(0, 1 - prog);
      if (d.heart) {
        ctx.fillStyle = d.col; ctx.font = "900 13px -apple-system, sans-serif"; ctx.textAlign = "center";
        ctx.fillText("♥", d.x + Math.sin(prog * 8) * 5, d.y - prog * 34);
      } else {
        ctx.fillStyle = d.col; ctx.beginPath(); ctx.arc(d.x, d.y - prog * 10, d.r * (1 + prog * 0.9), 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    });

    const sorted = [...actors].sort((a, b) => a.y - b.y);
    sorted.forEach(p => drawActor(p, nowSec));

    if (tetherLink && tetherLink.until > nowSec) {
      const mx = (tetherLink.a.x + tetherLink.b.x) * 0.5, my = Math.min(tetherLink.a.y, tetherLink.b.y) - 38;
      ctx.save();
      ctx.strokeStyle = "rgba(0, 224, 94, 0.42)"; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(tetherLink.a.x, tetherLink.a.y - 18); ctx.quadraticCurveTo(mx, my, tetherLink.b.x, tetherLink.b.y - 18); ctx.stroke();
      ctx.strokeStyle = "#BEEA58"; ctx.lineWidth = 2.2; ctx.setLineDash([7, 5]); ctx.lineDashOffset = -nowSec * 28;
      ctx.beginPath(); ctx.moveTo(tetherLink.a.x, tetherLink.a.y - 18); ctx.quadraticCurveTo(mx, my, tetherLink.b.x, tetherLink.b.y - 18); ctx.stroke();
      ctx.restore();
    }

    if (shieldLink && shieldLink.until > nowSec) {
      ctx.save();
      ctx.strokeStyle = "#FFE066"; ctx.lineWidth = 2.2; ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.moveTo(shieldLink.me.x, shieldLink.me.y - 18); ctx.lineTo(shieldLink.shield.x, shieldLink.shield.y - 18); ctx.stroke();
      ctx.restore();
    }

    if (smokeCloud && smokeCloud.until > nowSec) {
      const cx = smokeCloud.x, cy = smokeCloud.y;
      for (let k = 0; k < 7; k++) {
        const ang = nowSec * 7 + (k * Math.PI * 2) / 7;
        ctx.fillStyle = k % 2 === 0 ? "rgba(244,248,245,0.92)" : "rgba(207,240,122,0.88)";
        ctx.beginPath(); ctx.arc(cx + Math.cos(ang) * 19, cy + Math.sin(ang * 1.3) * 12, 14 + (k % 3) * 4, 0, Math.PI * 2); ctx.fill();
      }
      drawGlove(cx + Math.cos(nowSec * 16) * 26, cy - 10, 1, "#FF4757");
      drawGlove(cx - Math.cos(nowSec * 14) * 24, cy + 8, -1, "#00E05E");
    }

    soulGhosts.forEach(g => {
      const prog = (nowSec - g.born) / g.life;
      const lift = prog < 0.65 ? (prog / 0.65) * 60 : (1 - (prog - 0.65) / 0.35) * 60;
      const gx = g.actor.x + Math.sin(nowSec * 12) * 5;
      const gy = g.actor.y - 42 - lift;
      ctx.save();
      ctx.globalAlpha = Math.max(0, (1 - prog * 0.85) * 0.84);
      ctx.fillStyle = "#E0F2FE"; ctx.strokeStyle = "#7DD3FC"; ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(gx, gy, 12.5, Math.PI, 0);
      ctx.lineTo(gx + 12.5, gy + 15);
      ctx.quadraticCurveTo(gx + 6, gy + 10.5, gx, gy + 15);
      ctx.quadraticCurveTo(gx - 6, gy + 10.5, gx - 12.5, gy + 15);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#0F172A";
      ctx.beginPath(); ctx.arc(gx - 3.8, gy - 1, 1.9, 0, Math.PI * 2); ctx.arc(gx + 3.8, gy - 1, 1.9, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(gx, gy + 4.8, 2.4, 3.4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });

    projectiles.forEach(pr => {
      const u = Math.min(1, (nowSec - pr.born) / pr.dur);
      const tx = pr.target.x, ty = pr.target.y - (pr.kind === "apple" || pr.kind === "snowball" ? 34 : 28);
      const x = pr.fromX + (tx - pr.fromX) * u;
      const y = pr.fromY + (ty - pr.fromY) * u - Math.sin(u * Math.PI) * (pr.kind === "apple" ? 98 : (pr.kind === "snowball" ? 72 : 76));
      ctx.save(); ctx.translate(x, y);
      if (pr.kind === "snowball") {
        const sc = 0.88 + Math.sin(u * Math.PI) * 0.35;
        ctx.scale(sc, sc);
        const grad = ctx.createRadialGradient(-3, -3, 1.5, 0, 0, 9.5);
        grad.addColorStop(0, "#FFFFFF"); grad.addColorStop(0.65, "#EDF8FF"); grad.addColorStop(1, "#B8DCF2");
        ctx.shadowColor = "rgba(180, 230, 255, 0.85)"; ctx.shadowBlur = 8;
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.arc(0, 0, 9.2, 0, Math.PI * 2); ctx.fill();
      } else if (pr.kind === "apple") {
        ctx.rotate(u * Math.PI * 3.5);
        const sc = 0.85 + Math.sin(u * Math.PI) * 0.42;
        ctx.scale(sc, sc);
        const apIm = XMAS_ROOM_IMGS.apple;
        if (apIm && apIm.complete && apIm.naturalWidth > 0) {
          ctx.shadowColor = "rgba(255, 224, 140, 0.85)"; ctx.shadowBlur = 10;
          ctx.drawImage(apIm, -16, -16, 32, 32);
        } else {
          ctx.fillStyle = "#E62E3D"; ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill();
        }
      } else if (pr.kind === "brick") {
        ctx.rotate(u * Math.PI * 6);
        ctx.fillStyle = "#D94E3B"; ctx.strokeStyle = "#2A0D08"; ctx.lineWidth = 1.6;
        rRectPath(ctx, -10, -6, 20, 12, 2); ctx.fill(); ctx.stroke();
      } else {
        ctx.fillStyle = "#00E05E"; ctx.strokeStyle = "#021208"; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.ellipse(0, 0, 11, 5.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = "#FFE066"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-4, -3); ctx.lineTo(4, 0); ctx.lineTo(-4, 3); ctx.stroke();
      }
      ctx.restore();
    });

    paperRain.forEach(p => {
      const age = nowSec - p.born;
      const alpha = Math.max(0, 1 - Math.max(0, age - p.life * 0.65) / (p.life * 0.35));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      if (p.kind === "bill") {
        ctx.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(nowSec * 6 + p.rot)));
        ctx.fillStyle = "#FF6B8B"; ctx.strokeStyle = "#A81C3E"; ctx.lineWidth = 1.1;
        rRectPath(ctx, -p.w / 2, -p.h / 2, p.w, p.h, 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#FFE4EC";
        ctx.fillRect(-p.w / 2 + 2.5, -p.h / 2 + 2, p.w - 5, p.h - 4);
        ctx.fillStyle = "#C81E4A";
        ctx.font = "900 7px -apple-system, sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("¥", 0, 0.5);
      } else if (p.kind === "coin") {
        ctx.fillStyle = "#FFD93D"; ctx.strokeStyle = "#B37400"; ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.arc(0, 0, 6.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#9A5B00";
        ctx.font = "900 8px -apple-system, sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("¥", 0, 0.5);
      } else {
        ctx.fillStyle = "#F5C451"; ctx.strokeStyle = "#9A5B00"; ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-8, 1); ctx.quadraticCurveTo(0, 8, 8, 1);
        ctx.lineTo(6, -3); ctx.quadraticCurveTo(0, 1, -6, -3);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#FFF0A6";
        ctx.beginPath(); ctx.ellipse(0, -2.5, 4.5, 2.8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    });

    particles.forEach(pt => { ctx.globalAlpha = Math.max(0, 1 - (nowSec - pt.born) / pt.life); drawStar4(pt.x, pt.y, pt.r * 1.4, pt.col); });
    ctx.globalAlpha = 1;

    const placedBubbles = [];
    const minBubY = stage.classList.contains("immersive") ? 174 : 36;
    sorted.forEach(p => {
      if (!p.chatText || p.chatUntil <= nowSec || p.state === "morph_orb" || scrEl.classList.contains("v61-pb-mode")) return;
      const age = Math.max(0, nowSec - (p.chatBorn || (p.chatUntil - 3.6)));
      const rem = Math.max(0, p.chatUntil - nowSec);
      const popAlpha = Math.min(1, age / 0.16) * Math.min(1, rem / 0.24);
      const popLift = (1 - Math.min(1, age / 0.18)) * 5;
      ctx.font = "700 9.6px -apple-system, 'PingFang SC', sans-serif";
      const bw = Math.min(W - 20, ctx.measureText(p.chatText).width + 18), bh = 22;
      const bx = Math.max(8, Math.min(W - bw - 8, p.x - bw / 2));
      let by = p.y - p.z - 104 + popLift;
      for (let step = 0; step < 5; step++) {
        const hitHead = sorted.some(o => o !== p && o.state !== "morph_orb" &&
          bx < o.x + 17 && bx + bw > o.x - 17 && by < o.y - o.z - 14 && by + bh > o.y - o.z - 60);
        const hitBub = placedBubbles.some(b =>
          bx < b.x + b.w + 4 && bx + bw + 4 > b.x && by < b.y + b.h + 4 && by + bh + 4 > b.y);
        if (!hitHead && !hitBub) break;
        by -= 25;
      }
      by = Math.max(minBubY, by);
      placedBubbles.push({ x: bx, y: by, w: bw, h: bh, actor: p });
      const isProfileGuideBub = p.chatText.includes("›") || p.chatText.includes("主页");
      ctx.save();
      ctx.globalAlpha = popAlpha;
      if (isProfileGuideBub && p._profileHighlightUntil && p._profileHighlightUntil > nowSec) {
        const pulse = (nowSec * 1.45) % 1;
        ctx.save();
        ctx.strokeStyle = `rgba(0, 230, 118, ${(1 - pulse) * 0.72})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y + 3, 18 + pulse * 15, 7 + pulse * 6, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      ctx.shadowColor = isProfileGuideBub ? "rgba(0, 224, 94, 0.34)" : "rgba(0,0,0,0.34)";
      ctx.shadowBlur = isProfileGuideBub ? 12 : 8;
      ctx.shadowOffsetY = 3;
      ctx.fillStyle = isProfileGuideBub
        ? "rgba(255, 255, 255, 0.96)"
        : (p.me ? "rgba(10, 22, 16, 0.88)" : (p.lv >= 4 ? "rgba(22, 17, 10, 0.88)" : "rgba(14, 19, 17, 0.84)"));
      ctx.strokeStyle = isProfileGuideBub
        ? "#00D85E"
        : (p.me ? "rgba(0, 224, 94, 0.72)" : (p.lv >= 4 ? "rgba(232, 196, 118, 0.68)" : "rgba(255, 255, 255, 0.24)"));
      ctx.lineWidth = isProfileGuideBub ? 1.4 : 1;
      rRectPath(ctx, bx, by, bw, bh, 11);
      ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.stroke();
      // Subtle speech tail pointing toward actor head
      const tailX = Math.max(bx + 12, Math.min(bx + bw - 12, p.x));
      ctx.beginPath();
      ctx.moveTo(tailX - 4, by + bh - 0.5);
      ctx.lineTo(tailX, by + bh + 4);
      ctx.lineTo(tailX + 4, by + bh - 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = isProfileGuideBub ? "#0C2115" : (p.me ? "#DCFFE8" : (p.lv >= 4 ? "#FCE9BC" : "#F2F6F4"));
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(p.chatText, bx + bw / 2, by + bh / 2 + 0.5);
      ctx.restore();
    });
    lastPlacedBubbles = placedBubbles;

    popups.forEach(pp => {
      const prog = (nowSec - pp.born) / pp.life;
      ctx.save(); ctx.globalAlpha = Math.max(0, 1 - prog * 0.9);
      ctx.font = "900 11.5px -apple-system, 'PingFang SC', sans-serif"; ctx.textAlign = "center";
      ctx.lineWidth = 2.8; ctx.strokeStyle = "#020703";
      const py = pp.y - prog * 22;
      ctx.strokeText(pp.text, pp.x, py); ctx.fillStyle = pp.col; ctx.fillText(pp.text, pp.x, py);
      ctx.restore();
    });

    
    if (nySkyShells.length || nySkySparks.length || nySkyFlashes.length) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      nySkyFlashes.forEach(fl => {
        const p = fl.age / fl.life;
        const sc = fl.sc || 1.1;
        const rad = (52 + p * 145) * sc;
        const g = ctx.createRadialGradient(fl.x, fl.y, 2, fl.x, fl.y, rad);
        g.addColorStop(0, "rgba(255,252,226," + ((1 - p) * 0.78).toFixed(2) + ")");
        g.addColorStop(0.32, "rgba(255,200,82," + ((1 - p) * 0.38).toFixed(2) + ")");
        g.addColorStop(0.68, "rgba(255,112,48," + ((1 - p) * 0.14).toFixed(2) + ")");
        g.addColorStop(1, "rgba(255,80,30,0)");
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(fl.x, fl.y, rad, 0, Math.PI * 2); ctx.fill();
      });
      nySkyShells.forEach(sh => {
        for (let k = 1; k < sh.trail.length; k++) {
          const p0 = sh.trail[k - 1], p1 = sh.trail[k];
          const a = k / sh.trail.length;
          ctx.strokeStyle = sh.pal[0];
          ctx.globalAlpha = a * 0.75;
          ctx.lineWidth = 1.6 + a * 2.2;
          ctx.lineCap = "round";
          ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
        }
        ctx.globalAlpha = 0.98;
        ctx.fillStyle = "#FFFDF2";
        ctx.beginPath(); ctx.arc(sh.x, sh.y, 3.6, 0, Math.PI * 2); ctx.fill();
      });
      nySkySparks.forEach(sp => {
        const prog = sp.age / sp.life;
        const fade = prog < 0.55 ? 1 : Math.max(0, (1 - prog) / 0.45);
        const twk = sp.glitter && prog > 0.42
          ? (0.35 + 0.65 * Math.abs(Math.sin(nowSec * 34 + sp.twinkle)))
          : (0.76 + 0.24 * Math.sin(nowSec * 18 + sp.twinkle));
        const alpha = fade * twk;
        if (alpha <= 0.02) return;
        const tr = sp.trail;
        if (tr && tr.length >= 2) {
          // Tapered photographic golden-willow filament (hair-thin tail -> luminous tip)
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          for (let k = 1; k < tr.length; k++) {
            const frac = k / tr.length;
            const p0 = tr[k - 1], p1 = tr[k];
            ctx.strokeStyle = sp.col;
            ctx.globalAlpha = alpha * frac * 0.62;
            ctx.lineWidth = Math.max(0.45, sp.r * (0.35 + frac * 1.15) * (1 - prog * 0.35));
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();
          }
          // Subtle warm glow on final leading segment
          const last = tr[tr.length - 1];
          ctx.strokeStyle = "#FFF9E0";
          ctx.globalAlpha = alpha * 0.85;
          ctx.lineWidth = Math.max(0.65, sp.r * 0.95);
          ctx.beginPath();
          ctx.moveTo(last.x, last.y);
          ctx.lineTo(sp.x, sp.y);
          ctx.stroke();
        }
        // Pinpoint realistic bright star core
        ctx.globalAlpha = alpha * 0.96;
        ctx.fillStyle = "#FFFDF6";
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, Math.max(0.75, sp.r * (1 - prog * 0.4) * 0.95), 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    }

    if (false && xmasSleigh.active && !livePhotoBoothPose) {
      xmasSleigh.trail.forEach(tr => {
        const p = (nowSec - tr.born) / tr.life;
        drawXmasSnowflakeShape(ctx, tr.x, tr.y + p * 10, tr.r * (1 - p * 0.35), tr.rot + p * 3, (1 - p) * 0.92, tr.col);
      });
      if (xmasSleigh.pauseT <= 0) {
        const sc = xmasSleigh.scale || 0.96;
        const sock = getSleighSockPos(nowSec);
        // 1) 雪橇尾部到圣诞袜的闪金丝带牵引绳
        const tailX = xmasSleigh.x - xmasSleigh.dir * (60 * sc);
        const tailY = xmasSleigh.y + 4 * sc;
        const loopX = sock.x + xmasSleigh.dir * (14 * sc);
        const loopY = sock.y - 18 * sc;
        ctx.save();
        ctx.strokeStyle = "rgba(255, 224, 136, 0.92)";
        ctx.lineWidth = Math.max(1.6, 2.2 * sc);
        ctx.shadowColor = "rgba(255, 210, 100, 0.75)"; ctx.shadowBlur = 6;
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.quadraticCurveTo((tailX + loopX) * 0.5, Math.max(tailY, loopY) + 12 * sc, loopX, loopY);
        ctx.stroke();
        ctx.restore();

        // 2) 雪橇后面拖着的 3D 圣诞大红袜（带暖金微光 + 随风轻摆）
        const sockIm = XMAS_ROOM_IMGS.stocking;
        if (sockIm && sockIm.complete && sockIm.naturalWidth > 0) {
          const skW = 54 * sc, skH = skW * (sockIm.naturalHeight / sockIm.naturalWidth);
          ctx.save();
          ctx.translate(sock.x, sock.y);
          ctx.scale(-xmasSleigh.dir, 1);
          ctx.rotate(-0.18 + Math.sin(nowSec * 6.4) * 0.14);
          ctx.shadowColor = "rgba(255, 214, 110, 0.85)"; ctx.shadowBlur = 14;
          ctx.drawImage(sockIm, -skW * 0.5, -skH * 0.5, skW, skH);
          ctx.restore();
        }

        // 3) 圣诞老人与麋鹿雪橇主体
        const slIm = XMAS_ROOM_IMGS.sleigh;
        if (slIm && slIm.complete && slIm.naturalWidth > 0) {
          const slW = 152 * sc, slH = slW * (slIm.naturalHeight / slIm.naturalWidth);
          ctx.save(); ctx.translate(xmasSleigh.x, xmasSleigh.y);
          ctx.scale(xmasSleigh.dir, 1); ctx.rotate((xmasSleigh.tilt || 0) + Math.cos(nowSec * 5.2) * 0.045);
          ctx.shadowColor = "rgba(255, 226, 150, 0.58)"; ctx.shadowBlur = 14;
          ctx.drawImage(slIm, -slW * 0.5, -slH * 0.5, slW, slH);
          ctx.restore();
        }
        // 只在雪橇处于屏幕可视范围内时显示「叮叮当」小气泡
        if (xmasSleigh.x > -40 && xmasSleigh.x < W + 40) {
          ctx.save();
          const noteTxt = (Math.floor(nowSec * 1.4) % 2 === 0) ? "🔔 叮叮当~ 叮叮当~" : "♪ 2027 跨年锦鲤送好礼~";
          ctx.font = "800 10px -apple-system, 'PingFang SC', sans-serif";
          const nw = ctx.measureText(noteTxt).width + 14;
          const nx = Math.max(10, Math.min(W - nw - 10, xmasSleigh.x - nw * 0.5));
          const ny = xmasSleigh.y - 52 * sc + Math.sin(nowSec * 7) * 2.5;
          ctx.fillStyle = "rgba(18, 28, 22, 0.82)"; ctx.strokeStyle = "rgba(229, 197, 133, 0.82)"; ctx.lineWidth = 1.05;
          rRectPath(ctx, nx, ny, nw, 20, 10); ctx.fill(); ctx.stroke();
          ctx.fillStyle = "#FFF2C9"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText(noteTxt, nx + nw * 0.5, ny + 10);
          ctx.restore();
        }

        // 4) 圣诞袜正上方醒目红金脉冲提示气泡（置于最上层，绝不被雪橇挡住！）：「🧧 领 2027 跨年礼」
        if (sock.x > -30 && sock.x < W + 30) {
          ctx.save();
          const claimed = !!window.__zyXmasGiftClaimed;
          const gTxt = claimed ? "✅ 已领6.6折礼" : "🧧 领 2027 跨年礼";
          ctx.font = "900 10.5px -apple-system, 'PingFang SC', sans-serif";
          const gw = ctx.measureText(gTxt).width + 16;
          const pulse = claimed ? 1 : (1 + Math.sin(nowSec * 7.5) * 0.045);
          const gx = Math.max(8, Math.min(W - gw - 8, sock.x - gw * 0.5));
          const gy = sock.y - 52 * sc + Math.sin(nowSec * 6.4) * 2.5;
          ctx.translate(gx + gw * 0.5, gy + 11);
          ctx.scale(pulse, pulse);
          const bgGrad = ctx.createLinearGradient(-gw * 0.5, -11, gw * 0.5, 11);
          if (claimed) {
            bgGrad.addColorStop(0, "#0FB858"); bgGrad.addColorStop(1, "#09803B");
          } else {
            bgGrad.addColorStop(0, "#F03242"); bgGrad.addColorStop(1, "#B51020");
          }
          ctx.fillStyle = bgGrad;
          ctx.strokeStyle = "#FFE6A0"; ctx.lineWidth = 1.25;
          ctx.shadowColor = claimed ? "rgba(0, 200, 83, 0.45)" : "rgba(235, 40, 56, 0.65)";
          ctx.shadowBlur = 10;
          rRectPath(ctx, -gw * 0.5, -11, gw, 22, 11); ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(-4, 11); ctx.lineTo(4, 11); ctx.lineTo(0, 15.5); ctx.closePath();
          ctx.fillStyle = claimed ? "#09803B" : "#C41424"; ctx.fill();
          ctx.shadowBlur = 0;
          ctx.fillStyle = "#FFF9EC"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText(gTxt, 0, 0.5);
          ctx.restore();
        }
      }
    }

    xmasSnowBursts.forEach(sf => {
      const prog = (nowSec - sf.born) / sf.life;
      const alpha = prog < 0.2 ? (prog / 0.2) : Math.max(0, 1 - (prog - 0.2) / 0.8);
      drawXmasSnowflakeShape(ctx, sf.x, sf.y, sf.r * (0.7 + Math.sin(Math.min(1, prog * 2.2) * Math.PI * 0.5) * 0.45), sf.rot, alpha, sf.col);
    });

    // 房内纯净飘雪（柔雪点 + 六角晶雪）
    xmasRoomSnow.forEach(f => {
      if (f.isCrystal) {
        // V22.10 房内零飘雪零星星
      } else {
        ctx.save(); ctx.globalAlpha = 0; ctx.fillStyle = "#FFFFFF";
        ctx.shadowColor = "rgba(210, 240, 255, 0.8)"; ctx.shadowBlur = 4;
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    });

    ctx.restore();
  };

  if (!isStatic) {
    const loop = nowMs => {
      if (destroyed) return;
      const dt = Math.min(0.04, Math.max(0.004, (nowMs - lastT) / 1000));
      lastT = nowMs;
      if (stage.clientWidth > 40 && (Math.abs(stage.clientWidth - W) > 4 || Math.abs(stage.clientHeight - H) > 4)) fitCanvas();
      stepSim(dt, nowMs / 1000);
      renderFrame(nowMs);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);

    const localPt = e => {
      const r = cv.getBoundingClientRect();
      return { x: (e.clientX - r.left) * (W / (r.width || W)), y: (e.clientY - r.top) * (H / (r.height || H)) };
    };
    const checkSleighClick = pt => {
      if (false && xmasSleigh.active && xmasSleigh.pauseT <= 0 && !livePhotoBoothPose) {
        const sock = getSleighSockPos();
        const hitSock = Math.hypot(pt.x - sock.x, pt.y - (sock.y - 12)) < 68;
        const hitSleigh = Math.hypot(pt.x - xmasSleigh.x, pt.y - xmasSleigh.y) < 74;
        if (hitSock || hitSleigh) {
          spawnAppleSnowExplosion(sock.x, sock.y, 38);
          addPop(sock.x, sock.y - 40, "🧧 拆开2027锦鲤福袋！6.6折券✨", "#FFE9A8");
          playRoomSfx("snowpop");
          if (window.__zyOpenXmasGiftModal) window.__zyOpenXmasGiftModal();
          return true;
        }
      }
      return false;
    };
    const pickAt = pt => {
      if (checkSleighClick(pt)) return null;
      let best = null;
      let bestDist = Infinity;
      for (let i = actors.length - 1; i >= 0; i--) {
        const a = actors[i];
        if (!a || a.state === "morph_orb") continue;
        const ay = a.y - (a.z || 0);
        if (Math.abs(pt.x - a.x) <= 34 && pt.y >= (ay - 88) && pt.y <= (ay + 24)) {
          const d = Math.hypot(pt.x - a.x, pt.y - (ay - 34));
          if (d < bestDist) {
            bestDist = d;
            best = a;
          }
        }
      }
      return best;
    };
    const pickBubbleAt = pt => [...lastPlacedBubbles].reverse().find(b =>
      pt.x >= b.x - 8 && pt.x <= b.x + b.w + 8 && pt.y >= b.y - 8 && pt.y <= b.y + b.h + 10
    );

    cv.addEventListener("pointerdown", e => {
      cv.setPointerCapture && cv.setPointerCapture(e.pointerId);
      const pt = localPt(e);
      dragStartX = lastPtrX = pt.x; dragStartY = lastPtrY = pt.y; ptrVx = 0; ptrVy = 0;
      dragActor = pickAt(pt) || null;
    });
    cv.addEventListener("pointermove", e => {
      const pt = localPt(e);
      if (!dragActor) {
        const overInteractive = Boolean(pickBubbleAt(pt) || pickAt(pt));
        cv.style.cursor = overInteractive ? "pointer" : "default";
        return;
      }
      if (Math.hypot(pt.x - dragStartX, pt.y - dragStartY) > 14 && !dragActor.grabbed) {
        dragActor.grabbed = true; dragActor.state = "idle"; dragActor.walkTo = null; dragActor.z = 25;
        playRoomSfx("cheer"); setSpeech(dragActor, "诶诶别拎我后衣领！！", 2.2);
      }
      if (dragActor.grabbed) {
        ptrVx = (pt.x - lastPtrX) * 42; ptrVy = (pt.y - lastPtrY) * 42;
        dragActor.x = Math.max(26, Math.min(W - 26, pt.x));
        dragActor.y = Math.max(roomGeom.wallY + 12, Math.min(stage.classList.contains("immersive") ? H - 36 : H - 18, pt.y + 14));
        dragActor.facing = ptrVx >= 0 ? 1 : -1;
      }
      lastPtrX = pt.x; lastPtrY = pt.y;
    });
    const endPtr = e => {
      const pt = localPt(e), moved = Math.hypot(pt.x - dragStartX, pt.y - dragStartY), nowMs = performance.now();
      if (dragActor && dragActor.grabbed) {
        const a = dragActor; a.grabbed = false;
        if (Math.hypot(ptrVx, ptrVy) > 150 && !peaceMode) {
          a.vx = Math.max(-350, Math.min(350, ptrVx)); a.vy = Math.max(-250, Math.min(250, ptrVy));
          const throwSec = nowMs / 1000;
          a.vz = 92; a.state = "dropkick"; a.stateT0 = throwSec; a.stateUntil = throwSec + 0.58; playRoomSfx("kick");
          addPop(a.x, a.y - 44, "飞身跳踢!", "#BEEA58");
          updateTicker(a.disp, "被甩出发动了飞身保龄跳踢！", "em");
        } else if (a.x > W - 92 && a.y < roomGeom.wallY + 52) {
          a.vz = 80; a.vx = -105; a.scaredUntil = (nowMs / 1000) + 2.0;
          setSpeech(a, `别把我扔${sceneSpec.plate}门口啊喂！`, 2.8);
        } else { a.vz = -20; }
        dragActor = null; return;
      }
      if (moved <= 14) {
        if (scrEl.classList.contains("v61-pb-mode")) { dragActor = null; return; }
        const bubHit = pickBubbleAt(pt);
        const hit = (bubHit && bubHit.actor) || dragActor || pickAt(pt);
        const me = actors.find(a => a.me) || actors[0];
        if (hit) {
          playRoomSfx("cheer");
          hit.vz = 58;
          addBurst(hit.x, hit.y - 30, "#8CFFBA", 6);
          jumpDirectlyToProfile(hit);
          dragActor = null;
          return;
        } else if (me) {
          const tx = Math.max(28, Math.min(W - 28, pt.x)), ty = Math.max(roomGeom.wallY + 14, Math.min(stage.classList.contains("immersive") ? H - 36 : H - 20, pt.y));
          me.walkTo = { x: tx, y: ty }; me.state = "idle";
          addBurst(tx, ty, "#00E05E", 5);
          if (pt.y < roomGeom.wallY + 34) setSpeech(me, sceneSpec.propHint, 3.0);
        }
      }
      dragActor = null;
    };
    cv.addEventListener("pointerup", endPtr);
    cv.addEventListener("pointercancel", () => { if (dragActor) dragActor.grabbed = false; dragActor = null; });
  } else {
    renderFrame(performance.now());
  }

  function performGroupPose(poseId) {
    const list = actors.slice(0, 5);
    if (!list.length) return;
    const mid = list[Math.min(2, list.length - 1)];
    const lines = {
      snowfight:  "一脚踹飞 2026！手拿烟花迎 2027 来财！",
      pyramid:    "顶住别晃！叠罗汉合影啦",
      lift_vip:   "哇！今天全员托举我当 C 位",
      cheek_lean: "歪头贴贴～微笑看镜头",
      silly_face: "不许正常拍！全员搞怪定格",
      victory:    "通关大吉 ✌ 耶！"
    };
    if (mid) setSpeech(mid, lines[poseId] || "看镜头～", 2.3);
  }

  scrEl._ballCtrl = {
    sayQuickCheer,
    pokeTarget,
    releaseMeDrop,
    dropPeerBall,
    doBrawlCmd,
    performGroupPose,
    setPhotoBoothPose: (poseId) => {
      livePhotoBoothPose = poseId || null;
      if (poseId) performGroupPose(poseId);
    },
    getActorsDomSnapshot: (poseId) => {
      const spKey = (poseId === "snowfight" || poseId === "victory" || poseId === "lift_vip") ? "react" : (poseId === "silly_face" ? "kick" : "idle");
      const src = actors.slice(0, 5);
      const meIdx = src.findIndex(a => a && a.me);
      let ordered = src;
      if (meIdx >= 0 && src.length > 1) {
        const meObj = src[meIdx];
        const others = src.filter((_, i) => i !== meIdx);
        ordered = others.slice();
        ordered.splice(Math.floor(src.length / 2), 0, meObj);
      }
      return ordered.map(a => {
        const sp = getChibiSprite(a.spritePack || "chaiqian", spKey) || getChibiSprite(a.spritePack || "chaiqian", "idle");
        const ava = getPeerSvgImg(a.nick);
        return {
          nick: a.nick,
          disp: a.disp || a.nick,
          lv: a.lv || 1,
          me: !!a.me,
          spritePack: a.spritePack || roomSpritePack || "chaiqian",
          bodySrc: (sp && sp.img && sp.img.getAttribute("src")) || (sp && sp.img && sp.img.src) || "assets/chibi_chaiqian_idle.png",
          avaSrc: (ava && (ava.getAttribute("src") || ava.src)) || (typeof peerAvaUrl === "function" ? peerAvaUrl(a.nick) : "") || "assets/s14_1408_bjd.jpg"
        };
      });
    },
    getCount: () => actors.length,
    getBalls: () => actors.map(a => ({ nick:a.nick, disp:a.disp, x:a.x, y:a.y, r:16, me:a.me, chat:a.chatText })),
    destroy() {
      destroyed = true;
      if (rafId) cancelAnimationFrame(rafId);
      timers.forEach(id => { clearTimeout(id); clearInterval(id); });
      timers = [];
    }
  };
}


function runV62CinemaEntrance(hostEl, tierMeta, opts={}) {
  if (!hostEl || !tierMeta) return;
  if (typeof hostEl._fxCleanup === "function") { try { hostEl._fxCleanup(); } catch(_){} hostEl._fxCleanup = null; }
  hostEl.querySelectorAll(".door-entry-layer, .zy-fx-layer, .zy-cinema-layer").forEach(n => n.remove());

  const sess = opts.sess || curSession();
  const t = opts.t || T(sess.theme) || TH[0];
  const pack = getCinemaThemePack(t.n);
  const isPeer = Boolean(opts.isPeer);
  const nick = opts.peerNick || tierMeta.playerName || "沈夜";
  const spacedNick = nick.length <= 3 ? nick.split("").join(" ") : nick;
  const playsTxt = tierMeta.lvNum >= 1 ? `${tierMeta.title || "VIP玩家"} · 正在进场` : "新探员 · 本场已就位";
  const badgeTxt = tierMeta.title || (tierMeta.lvNum >= 5 ? "Lv.5 殿堂传奇" : "Lv.4 守夜统领");
  const avaHtml = typeof peerAvaMarkup === "function" ? peerAvaMarkup(nick) : `<img src="${peerAvaUrl('沈夜')||''}" alt="">`;

  const layer = document.createElement("div");
  layer.className = `zy-cinema-layer ${pack.isEmerald ? "theme-emerald" : ""}`;

  if (isPeer) {
    layer.innerHTML = `
      <div class="zy-cin-peer">
        <div class="zy-cin-peer-ava">${avaHtml}</div>
        <div style="flex:1;min-width:0">
          <div style="font-size:13px;font-weight:900;color:#FFE9A8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${badgeTxt} · ${nick}</div>
          <div style="font-size:11px;color:rgba(255,255,255,0.85);margin-top:2px">推门进入《${t.n}》· ${playsTxt}</div>
        </div>
      </div>`;
    hostEl.appendChild(layer);
    const bar = layer.querySelector(".zy-cin-peer");
    const t0 = performance.now();
    let raf = 0, dead = false;
    const step = now => {
      if (dead) return;
      const s = (now - t0) / 1000;
      const pIn = Math.min(1, s / 0.32), pOut = Math.max(0, 1 - Math.max(0, s - 2.2) / 0.45);
      bar.style.opacity = String((1 - Math.pow(1 - pIn, 3)) * pOut);
      bar.style.transform = `translateY(${(1 - pIn) * -14}px)`;
      if (s < 2.7) raf = requestAnimationFrame(step);
      else layer.remove();
    };
    raf = requestAnimationFrame(step);
    hostEl._fxCleanup = () => { dead = true; cancelAnimationFrame(raf); layer.remove(); };
    return;
  }

  // 本人 3D 推门大片（零转盘 · 一镜到底直入精绘大房间）
  const dur = sess.isRolling ? 2.1 : 3.65;
  layer.innerHTML = `
    <div class="zy-cin-flyby"></div>
    <div class="zy-cin-door left" style="background-image:url('${pack.doorImg}')"></div>
    <div class="zy-cin-door right" style="background-image:url('${pack.doorImg}')"></div>
    <div class="zy-cin-seam"></div>
    <canvas class="zy-cin-canvas"></canvas>
    <div class="zy-cin-card tier-${(tierMeta && tierMeta.key) || "lv4"}">
      <div class="zy-cin-line"></div>
      <div class="zy-cin-body">
        <div class="zy-cin-ava">${avaHtml}</div>
        <div class="zy-cin-meta">
          <div class="zy-cin-kicker"><span class="zy-cin-badge">${badgeTxt}</span><span>${playsTxt}</span></div>
          <div class="zy-cin-name">${spacedNick}</div>
          <div class="zy-cin-sub">${pack.actionTxt}</div>
        </div>
      </div>
      <div class="zy-cin-line"></div>
    </div>
    <button class="zy-cin-skip" type="button">跳过 &rsaquo;</button>
  `;
  hostEl.appendChild(layer);

  const cam = hostEl.querySelector(".today-imm-cam");
  const dock = hostEl.querySelector(".today-cold-dock");
  const floatBar = hostEl.querySelector(".room-float-bar");
  const stageEl = hostEl.querySelector(".room-ball-stage.immersive");
  const dl = layer.querySelector(".zy-cin-door.left");
  const dr = layer.querySelector(".zy-cin-door.right");
  const seam = layer.querySelector(".zy-cin-seam");
  const flyby = layer.querySelector(".zy-cin-flyby");
  const card = layer.querySelector(".zy-cin-card");
  const cv = layer.querySelector(".zy-cin-canvas");
  const ctx = cv.getContext("2d");
  const dpr = Math.min(2.5, window.devicePixelRatio || 2);
  const W = hostEl.clientWidth || 375, H = hostEl.clientHeight || 812;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);

  if (dock) dock.classList.add("dock-hidden");
  if (floatBar) floatBar.style.opacity = "0";
  if (stageEl) stageEl.style.opacity = "0";

  const embers = Array.from({length: 56}, (_, i) => ({
    x: 10 + Math.random() * (W - 20),
    vy: -(58 + Math.random() * 110),
    sway: 12 + Math.random() * 20,
    r: 1.3 + Math.random() * 2.6,
    ph: Math.random() * 6.28,
    col: i % 3 === 0 ? pack.p3 : (i % 3 === 1 ? pack.p1 : pack.p2)
  }));

  const clamp = x => Math.max(0, Math.min(1, x));
  const eOut = x => 1 - Math.pow(1 - clamp(x), 3);
  const eInOut = x => { const c = clamp(x); return c < 0.5 ? 4*c*c*c : 1 - Math.pow(-2*c+2, 3)/2; };

  let raf = 0, dead = false, landed = false;
  const finish = () => {
    if (dead) return;
    dead = true;
    cancelAnimationFrame(raf);
    layer.remove();
    if (cam) cam.style.transform = "scale(1)";
    if (dock) dock.classList.remove("dock-hidden");
    if (floatBar) floatBar.style.opacity = "1";
    if (stageEl) stageEl.style.opacity = "1";
    if (!landed) {
      landed = true;
      const ctrl = hostEl._ballCtrl || (hostEl.querySelector(".scr") && hostEl.querySelector(".scr")._ballCtrl);
      if (ctrl && typeof ctrl.releaseMeDrop === "function") ctrl.releaseMeDrop();
    }
  };
  layer.querySelector(".zy-cin-skip").addEventListener("click", finish);

  const t0 = performance.now();
  const renderAt = s => {
    const k = dur / 3.65;
    const ts = s / k;
    const seamIn = eOut(ts / 0.32), seamOut = 1 - clamp((ts - 0.52) / 0.48);
    seam.style.opacity = String(seamIn * seamOut);
    seam.style.transform = `scale(${0.72 + eOut(ts / 0.55) * 0.78})`;

    const openP = eInOut((ts - 0.32) / 1.02);
    const doorFade = 1 - clamp((ts - 1.06) / 0.32);
    const ang = openP * 96, pz = openP * 110;
    dl.style.opacity = String(doorFade); dr.style.opacity = String(doorFade);
    dl.style.transform = `translateZ(${pz}px) rotateY(${-ang}deg)`;
    dr.style.transform = `translateZ(${pz}px) rotateY(${ang}deg)`;

    if (cam) cam.style.transform = `scale(${1.26 - 0.26 * eOut((ts - 0.36) / 2.15)})`;

    const fbIn = eOut((ts - 0.42) / 0.42), fbOut = 1 - clamp((ts - 2.65) / 0.72);
    flyby.style.opacity = String(fbIn * fbOut * 0.90);
    flyby.style.transform = `scale(${1 + eOut((ts - 0.42) / 2.8) * 0.32})`;

    const fcIn = eOut((ts - 0.78) / 0.40), fcOut = 1 - clamp((ts - 2.75) / 0.45);
    card.style.opacity = String(fcIn * fcOut);
    card.style.transform = `translateY(${(1 - fcIn) * 24 - (1 - fcOut) * 14}px)`;

    if (ts >= 2.95) {
      if (dock) dock.classList.remove("dock-hidden");
      const showA = String(clamp((ts - 2.95) / 0.32));
      if (floatBar) floatBar.style.opacity = showA;
      if (stageEl) stageEl.style.opacity = showA;
      if (!landed && ts >= 3.12) {
        landed = true;
        const ctrl = hostEl._ballCtrl || (hostEl.querySelector(".scr") && hostEl.querySelector(".scr")._ballCtrl);
        if (ctrl && typeof ctrl.releaseMeDrop === "function") ctrl.releaseMeDrop();
      }
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const ea = eOut((ts - 0.24) / 0.40) * (1 - clamp((ts - 3.05) / 0.55));
    embers.forEach(em => {
      const ey = H - ((ts * (-em.vy) + em.ph * 130) % (H + 60));
      const ex = em.x + Math.sin(ts * 2.2 + em.ph) * em.sway;
      const rr = em.r * 3.2;
      const g = ctx.createRadialGradient(ex, ey, 0, ex, ey, rr);
      g.addColorStop(0, "#FFFFFF"); g.addColorStop(0.35, em.col); g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalAlpha = ea * (0.35 + 0.45 * Math.sin(ts * 5 + em.ph));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(ex, ey, rr, 0, Math.PI * 2); ctx.fill();
    });
    ctx.restore();
  };

  layer._renderAt = renderAt;
  const tick = now => {
    if (dead) return;
    const s = (now - t0) / 1000;
    if (s >= dur) { finish(); return; }
    renderAt(s);
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  hostEl._fxCleanup = () => {
    dead = true; cancelAnimationFrame(raf); layer.remove();
    if (cam) cam.style.transform = "scale(1)";
    if (dock) dock.classList.remove("dock-hidden");
    if (floatBar) floatBar.style.opacity = "1";
    if (stageEl) stageEl.style.opacity = "1";
  };
}

function triggerEntryFx(hostEl, tierMeta, opts={}){
  if (!hostEl || !tierMeta) return;
  return runV62CinemaEntrance(hostEl, tierMeta, opts);
  clearEntryFx(hostEl);
  const sess = opts.sess || curSession();
  const t = opts.t || T(sess.theme) || TH[0];
  const np = getRoomNpcPack(t.n);
  const isPeer = Boolean(opts.isPeer);
  const nick = opts.peerNick || tierMeta.playerName;
  const dur = sess.isRolling ? Math.min(1350, tierMeta.dur) : tierMeta.dur;
  const avaSrc = (t.assets && (t.assets.qCharacter || t.assets.poster || t.assets.room25D)) || '';
  const lv = tierMeta.lvNum;

  const bnTitle = (isPeer ? tierMeta.peerToast : tierMeta.bannerTitle)
    .replace(/\{nick\}/g, nick)
    .replace(/\{theme\}/g, t.n);
  const bnSub = tierMeta.bannerSub
    .replace(/\{nick\}/g, nick)
    .replace(/\{theme\}/g, t.n);
  const singleKicker = isPeer ? "同场队友实时入局" : tierMeta.fxName;

  /* 各档专属纯矢量主图腾（无重复头像贴图） */
  const auroraKeySvg = `
    <svg width="132" height="132" viewBox="0 0 132 132" fill="none">
      <defs>
        <linearGradient id="zyAurG" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#FFFFFF"/><stop offset="48%" stop-color="#CFF07A"/><stop offset="100%" stop-color="#00E05E"/>
        </linearGradient>
      </defs>
      <circle cx="66" cy="66" r="56" stroke="url(#zyAurG)" stroke-width="2" stroke-dasharray="10 6" opacity=".88"/>
      <circle cx="66" cy="66" r="44" fill="rgba(4,22,12,.78)" stroke="#00E05E" stroke-width="2.8"/>
      <circle cx="66" cy="52" r="14" stroke="#CFF07A" stroke-width="4" fill="#0A2E19"/>
      <path d="M66 66v28m0-10h12m-12 8h9" stroke="#00E05E" stroke-width="4.5" stroke-linecap="round"/>
    </svg>`;

  const crestLv1Svg = `
    <svg width="144" height="144" viewBox="0 0 144 144" fill="none">
      <defs>
        <linearGradient id="zyLv1G" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#FFF9C4"/><stop offset="45%" stop-color="#CFF07A"/><stop offset="100%" stop-color="#00E05E"/>
        </linearGradient>
      </defs>
      <circle class="fx-spin-cw" style="transform-origin:72px 72px" cx="72" cy="72" r="64" stroke="#9FE112" stroke-width="2.2" stroke-dasharray="14 8" opacity=".9"/>
      <polygon points="72,14 87,49 125,53 96,79 104,117 72,98 40,117 48,79 19,53 57,49" fill="rgba(4,18,10,.92)" stroke="url(#zyLv1G)" stroke-width="3.2"/>
      <circle cx="72" cy="70" r="15" fill="#00E05E"/>
      <path d="M65 70l5 5 10-10" stroke="#020703" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`;

  const vortexLv2Svg = `
    <svg width="248" height="248" viewBox="0 0 248 248" fill="none">
      <defs>
        <linearGradient id="zyVorG" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#FFFFFF"/><stop offset="40%" stop-color="#CFF07A"/><stop offset="100%" stop-color="#00E05E" stop-opacity="0"/>
        </linearGradient>
      </defs>
      <g class="fx-spin-fast" style="transform-origin:124px 124px">
        <path d="M124 18a106 106 0 0 1 98 64" stroke="url(#zyVorG)" stroke-width="6.5" stroke-linecap="round"/>
        <path d="M230 124a106 106 0 0 1-64 98" stroke="#00E05E" stroke-width="5.5" stroke-linecap="round" opacity=".9"/>
        <path d="M124 230a106 106 0 0 1-98-64" stroke="url(#zyVorG)" stroke-width="6.5" stroke-linecap="round"/>
        <path d="M18 124a106 106 0 0 1 64-98" stroke="#9FE112" stroke-width="4.5" stroke-linecap="round" opacity=".86"/>
        <circle cx="124" cy="124" r="72" stroke="#CFF07A" stroke-width="2" stroke-dasharray="18 12" opacity=".76"/>
      </g>
      <!-- 中心双刃风暴结晶（无重复人脸头像） -->
      <polygon points="124,78 156,124 124,170 92,124" fill="rgba(4,20,10,.92)" stroke="#CFF07A" stroke-width="2.6"/>
      <polygon points="124,94 142,124 124,154 106,124" fill="#00E05E"/>
    </svg>`;

  const compassLv3Svg = `
    <svg width="292" height="292" viewBox="0 0 292 292" fill="none">
      <defs>
        <linearGradient id="zyCompG" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#FFF2AE"/><stop offset="45%" stop-color="#9FE112"/><stop offset="100%" stop-color="#00E05E"/>
        </linearGradient>
      </defs>
      <g class="fx-spin-cw" style="transform-origin:146px 146px">
        <circle cx="146" cy="146" r="134" stroke="url(#zyCompG)" stroke-width="2.6" stroke-dasharray="16 8 4 8" opacity=".9"/>
        <circle cx="146" cy="146" r="115" stroke="#00E05E" stroke-width="1.8" opacity=".68"/>
        <polygon points="146,16 171,121 276,146 171,171 146,276 121,171 16,146 121,121" stroke="url(#zyCompG)" stroke-width="2.4" fill="rgba(0,224,94,.12)"/>
      </g>
      <g class="fx-spin-ccw" style="transform-origin:146px 146px">
        <rect x="77" y="77" width="138" height="138" stroke="#F5C451" stroke-width="2" opacity=".78" transform="rotate(45 146 146)"/>
        <circle cx="146" cy="146" r="68" stroke="#CFF07A" stroke-width="2.2" stroke-dasharray="6 6" opacity=".9"/>
      </g>
      <!-- 镇魂阵眼翠玉圣印 -->
      <circle cx="146" cy="146" r="34" fill="rgba(2,12,6,.94)" stroke="#F5C451" stroke-width="2.5"/>
      <polygon points="146,120 166,146 146,172 126,146" fill="url(#zyCompG)"/>
    </svg>`;

  /* Lv.4 精致敦煌九色翡翠神鹿（S形优雅脖颈、高扬鹿首、分叉金枝角、折叠跃起前腿与后蹬长腿、九色飘逸天衣彩带） */
  const stagLv4Svg = `
    <svg width="340" height="228" viewBox="0 0 340 228" fill="none">
      <defs>
        <linearGradient id="stagCoatG" x1="65" y1="45" x2="235" y2="155" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#FFFDF0"/>
          <stop offset="32%" stop-color="#FFE699"/>
          <stop offset="68%" stop-color="#6BED9B"/>
          <stop offset="100%" stop-color="#00E05E"/>
        </linearGradient>
        <linearGradient id="stagGoldG" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#FFFFFF"/>
          <stop offset="45%" stop-color="#FFE699"/>
          <stop offset="100%" stop-color="#F5C451"/>
        </linearGradient>
        <linearGradient id="haloDiscG" x1="80" y1="40" x2="230" y2="170" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#F5C451" stop-opacity=".42"/>
          <stop offset="50%" stop-color="#00E05E" stop-opacity=".28"/>
          <stop offset="100%" stop-color="#F5C451" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="ribA" x1="90" y1="60" x2="332" y2="115" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#FFF6C4"/>
          <stop offset="35%" stop-color="#F5C451"/>
          <stop offset="72%" stop-color="#00E05E"/>
          <stop offset="100%" stop-color="#6BED9B" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="ribB" x1="115" y1="115" x2="336" y2="160" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#6BED9B"/>
          <stop offset="42%" stop-color="#CFF07A"/>
          <stop offset="78%" stop-color="#F5C451"/>
          <stop offset="100%" stop-color="#00E05E" stop-opacity="0"/>
        </linearGradient>
      </defs>
      <!-- 背光灵环 -->
      <circle cx="152" cy="108" r="76" fill="url(#haloDiscG)"/>
      <circle cx="152" cy="108" r="62" stroke="#F5C451" stroke-width="1.2" stroke-dasharray="6 6" opacity=".55"/>
      <!-- 九色天衣飞天飘带 -->
      <path d="M126 98 C168 48, 236 44, 326 24 C272 62, 206 76, 146 112 Z" fill="url(#ribA)" opacity=".92"/>
      <path d="M138 118 C196 92, 258 108, 334 78 C272 130, 206 126, 152 134 Z" fill="url(#ribB)" opacity=".86"/>
      <path d="M116 126 C172 150, 246 168, 322 142 C258 182, 186 168, 128 144 Z" fill="url(#ribA)" opacity=".68"/>
      <!-- 祥云底座 -->
      <path d="M34 188 C66 172, 98 184, 134 170 C168 156, 208 176, 258 164 C284 158, 304 166, 318 174 C270 194, 184 202, 102 198 C66 196, 46 194, 34 188 Z" fill="url(#ribB)" opacity=".72"/>
      <!-- 后侧远景前肢（折叠屈膝） -->
      <path d="M124 128 C110 144, 96 150, 82 146 C86 156, 100 158, 114 148 C122 142, 128 134, 132 128 Z" fill="#0F6E03" opacity=".88"/>
      <!-- 后侧远景后肢 -->
      <path d="M204 120 C222 134, 244 146, 266 146 C260 154, 242 154, 222 140 C212 134, 204 126, 200 120 Z" fill="#0F6E03" opacity=".86"/>
      <!-- 神鹿主体（高昂S形脖颈 + 优雅躯干 + 上翘灵尾） -->
      <path d="M108 58 C104 49, 97 47, 89 50 L74 58 C71 60, 72 65, 79 66 L93 66 C98 72, 96 86, 98 102 C100 120, 110 132, 128 134 C148 136, 174 128, 198 124 C214 121, 226 112, 226 98 C234 94, 244 86, 248 79 C236 81, 226 85, 220 91 C204 88, 174 94, 146 94 C132 94, 122 86, 116 74 C114 68, 111 62, 108 58 Z" fill="url(#stagCoatG)" stroke="#FFF9D6" stroke-width="1.6"/>
      <!-- 优雅直立耳廓 -->
      <path d="M105 52 C110 42, 118 37, 123 39 C120 45, 114 52, 108 56 Z" fill="url(#stagGoldG)"/>
      <!-- 前侧跃起前蹄（优雅屈膝抬起） -->
      <path d="M116 128 C108 142, 92 148, 76 144 C70 143, 66 138, 61 142 C66 150, 78 156, 94 152 C110 148, 120 138, 126 128 Z" fill="url(#stagCoatG)" stroke="#FFF9D6" stroke-width="1"/>
      <!-- 前侧舒展后腿（腾空踏云） -->
      <path d="M196 120 C210 138, 228 154, 250 162 C256 164, 261 159, 255 154 C238 144, 222 128, 208 114 Z" fill="url(#stagCoatG)" stroke="#FFF9D6" stroke-width="1"/>
      <!-- 鎏金分叉鹿角 -->
      <path d="M102 48 C100 32, 90 18, 76 10 M92 29 C82 25, 72 26, 64 29 M96 36 C104 24, 116 17, 128 14 M110 24 C118 22, 126 24, 134 28" stroke="url(#stagGoldG)" stroke-width="3.2" stroke-linecap="round"/>
      <!-- 鹿身九色梅花星斑 & 灵眸 -->
      <circle cx="88" cy="57" r="2.2" fill="#020703"/>
      <circle cx="148" cy="110" r="2.8" fill="#FFF8D6"/>
      <circle cx="164" cy="106" r="2.2" fill="#F5C451"/>
      <circle cx="176" cy="114" r="2.5" fill="#FFF8D6"/>
      <circle cx="190" cy="106" r="2" fill="#FFFFFF"/>
      <circle cx="76" cy="10" r="3" fill="#FFF8D6"/>
      <circle cx="128" cy="14" r="2.8" fill="#F5C451"/>
    </svg>`;

  /* Lv.5 黑金羽翼皇冠至尊圣杯图腾（纯奢华徽章宝石，零重复头像） */
  const wingsLv5Svg = `
    <svg width="328" height="220" viewBox="0 0 328 220" fill="none">
      <defs>
        <linearGradient id="wingGoldG" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#FFF8D6"/><stop offset="46%" stop-color="#F5C451"/><stop offset="100%" stop-color="#00E05E"/>
        </linearGradient>
        <linearGradient id="gemCoreG" x1="120" y1="68" x2="208" y2="168" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#FFF8D6"/><stop offset="38%" stop-color="#F5C451"/><stop offset="72%" stop-color="#00E05E"/><stop offset="100%" stop-color="#062210"/>
        </linearGradient>
      </defs>
      <!-- 三层对称金翠羽翼 -->
      <path d="M132 104 C98 64, 48 36, 10 34 C34 58, 60 76, 94 92 C56 84, 24 80, 6 88 C38 106, 72 114, 114 116 C76 122, 48 132, 30 144 C64 148, 100 136, 132 124 Z" fill="url(#wingGoldG)" stroke="#FFF8D6" stroke-width="1.3"/>
      <path d="M196 104 C230 64, 280 36, 318 34 C294 58, 268 76, 234 92 C272 84, 304 80, 322 88 C290 106, 256 114, 214 116 C252 122, 280 132, 298 144 C264 148, 228 136, 196 124 Z" fill="url(#wingGoldG)" stroke="#FFF8D6" stroke-width="1.3"/>
      <!-- 顶部至尊金皇冠 -->
      <path d="M130 56 L138 22 L154 40 L164 12 L174 40 L190 22 L198 56 Z" fill="url(#wingGoldG)" stroke="#FFFFFF" stroke-width="1.6"/>
      <circle cx="164" cy="12" r="4" fill="#FFFFFF"/>
      <circle cx="138" cy="22" r="3.2" fill="#FFF8D6"/>
      <circle cx="190" cy="22" r="3.2" fill="#FFF8D6"/>
      <!-- 中央黑金菱形圣徽（刻入 Lv.5） -->
      <circle cx="164" cy="116" r="52" fill="#041008" stroke="#F5C451" stroke-width="3"/>
      <circle cx="164" cy="116" r="44" stroke="#00E05E" stroke-width="1.5" stroke-dasharray="8 5"/>
      <polygon points="164,78 198,116 164,154 130,116" fill="url(#gemCoreG)" stroke="#FFF8D6" stroke-width="1.8"/>
      <polygon points="164,90 186,116 164,142 142,116" fill="#041008"/>
      <text x="164" y="122" text-anchor="middle" fill="#FFE699" font-size="16" font-weight="900" font-family="-apple-system,sans-serif">Lv.5</text>
    </svg>`;

  let extraSceneHtml = "";
  let centerHtml = "";
  let backdropCls = `t${lv}`;
  let stageMainHtml = "";

  if (isPeer && lv <= 1){
    /* 旁观视角 0/1 级：0 模糊、不遮挡中央企微码，只出顶部轻弹幕 + 边缘星光 */
    backdropCls = "peer-clear";
    stageMainHtml = `
      <div class="fx-peer-danmu light">
        <span class="npc-ava" style="border:1.5px solid #00E05E"><img src="${avaSrc}" alt="${np.npcName}"></span>
        <div style="flex:1;min-width:0">
          <div class="fx-rb-k">${singleKicker} · 《${t.n}》</div>
          <div class="fx-rb-t" style="font-size:13px">${bnTitle}</div>
        </div>
      </div>`;
  } else if (isPeer && lv <= 3){
    /* 旁观视角 2/3 级：中心完全透明可扫码，顶部炫彩弹幕条 + 顶部斜切/边角小烟花 */
    backdropCls = "peer-mid";
    extraSceneHtml = lv === 2
      ? `<div class="fx-slash" style="top:16%;height:8px"></div><div class="fx-slash s2" style="top:20%;height:6px"></div>`
      : `<div class="fx-slash" style="top:15%;height:8px"></div>`;
    stageMainHtml = `
      <div class="fx-peer-danmu mid">
        <span class="npc-ava" style="border:1.5px solid #9FE112"><img src="${avaSrc}" alt="${np.npcName}"></span>
        <div style="flex:1;min-width:0">
          <div class="fx-rb-k">${singleKicker} · 《${t.n}》</div>
          <div class="fx-rb-t" style="font-size:13.5px">${bnTitle}</div>
        </div>
      </div>`;
  } else {
    if (lv === 0){
      extraSceneHtml = `<div class="fx-aurora-pillar"></div>`;
      centerHtml = `<div class="fx-crest-pop">${auroraKeySvg}</div>`;
    } else if (lv === 1){
      extraSceneHtml = `<div class="fx-cone c1"></div><div class="fx-cone c2"></div><div class="fx-cone c3"></div><div class="fx-shockwave"></div><div class="fx-shockwave d2"></div>`;
      centerHtml = `<div class="fx-crest-pop">${crestLv1Svg}</div>`;
    } else if (lv === 2){
      extraSceneHtml = `<div class="fx-mist-veil"></div><div class="fx-slash"></div><div class="fx-slash s2"></div><div class="fx-slash s3"></div><div class="fx-shockwave"></div><div class="fx-shockwave d2"></div>`;
      centerHtml = `<div class="fx-crest-pop">${vortexLv2Svg}</div>`;
    } else if (lv === 3){
      extraSceneHtml = `<div class="fx-shockwave"></div><div class="fx-shockwave d2"></div><div class="fx-shockwave d3"></div>`;
      centerHtml = `<div class="fx-crest-pop">${compassLv3Svg}</div>`;
    } else if (lv === 4){
      extraSceneHtml = `<div class="fx-aurora-bridge"></div><div class="fx-shockwave gold"></div><div class="fx-shockwave d2"></div><div class="fx-shockwave gold d3"></div>`;
      centerHtml = `<div class="fx-stag-cruiser ${isPeer ? 'peer-cross' : ''}">${stagLv4Svg}</div>`;
    } else {
      extraSceneHtml = `<div class="fx-portal-border"></div><div class="fx-godrays"></div><div class="fx-shockwave gold"></div><div class="fx-shockwave d2"></div><div class="fx-shockwave gold d3"></div><div class="fx-shockwave d4"></div>`;
      centerHtml = `<div class="fx-totem-drop">${wingsLv5Svg}</div>`;
    }

    const singleRibbonHtml = `
      <div class="fx-ribbon ${tierMeta.bannerStyle}">
        <span class="npc-ava" style="border:2px solid ${lv>=4?'#F5C451':'#00E05E'}"><img src="${avaSrc}" alt="${np.npcName}"></span>
        <div style="flex:1;min-width:0">
          <div class="fx-rb-k">${singleKicker} · 《${t.n}》</div>
          <div class="fx-rb-t">${bnTitle}</div>
          <div class="fx-rb-s">${bnSub}</div>
        </div>
      </div>`;

    stageMainHtml = `
      <div class="fx-centerpiece">${centerHtml}</div>
      ${singleRibbonHtml}`;
  }

  const layer = document.createElement("div");
  layer.className = "zy-fx-layer";
  layer.innerHTML = `
    <div class="fx-backdrop ${backdropCls}"></div>
    ${extraSceneHtml}
    <canvas class="fx-canvas" width="750" height="1624"></canvas>
    <span class="fx-skip" data-fx-skip>跳过 &rsaquo;</span>
    <div class="fx-hero-stage">
      ${stageMainHtml}
    </div>
  `;

  hostEl.appendChild(layer);

  /* Canvas 60fps 抖音礼物级粒子引擎：加法叠光 + 多落点烟花弹道 + 彗星尾迹 + 金箔彩带 */
  const cvs = layer.querySelector(".fx-canvas");
  const ctx = cvs ? cvs.getContext("2d") : null;
  const W = 750, H = 1624;
  const parts = [];
  const palette = tierMeta.colors || ["#00E05E","#9FE112","#FFFFFF"];
  const rand = (a,b) => a + Math.random() * (b - a);
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  function clamp(v, mn, mx){ return Math.max(mn, Math.min(mx, v)); }

  function spawnShellBurst(cx, cy, cnt, spdMax, includeGoldRing=false){
    parts.push({kind:"flash", x:cx, y:cy, r:14, maxR:includeGoldRing?220:150, c:pick(palette), life:1, decay:0.05});
    for (let i=0; i<cnt; i++){
      const ang = (Math.PI * 2 * i) / cnt + rand(-0.08, 0.08);
      const isOuter = i % 3 !== 0;
      const spd = isOuter ? rand(spdMax*0.58, spdMax) : rand(spdMax*0.24, spdMax*0.52);
      parts.push({
        x:cx, y:cy, vx:Math.cos(ang)*spd, vy:Math.sin(ang)*spd - rand(0, 1.4),
        g:0.13, drag:0.955, sz:isOuter ? rand(6, 12.5) : rand(4, 8),
        c:pick(palette), life:1, decay:rand(0.010, 0.018),
        trail:[], kind:Math.random()>0.36 ? "spark" : "star", twinkle:rand(0, 6.28)
      });
    }
    if (lv >= 3){
      const ribCnt = Math.round(cnt * 0.42);
      for (let i=0; i<ribCnt; i++){
        const ang = rand(0, Math.PI*2);
        const spd = rand(3.2, spdMax*0.76);
        parts.push({
          x:cx, y:cy, vx:Math.cos(ang)*spd, vy:Math.sin(ang)*spd - 2.5,
          g:0.15, drag:0.972, sz:rand(11, 20), c:pick(palette),
          life:1, decay:rand(0.008, 0.014), rot:rand(0, 6.28), vr:rand(-0.22, 0.22),
          spin:rand(0, 6.28), kind:"ribbon"
        });
      }
    }
  }

  function launchRocket(tx, ty, colorRing=false){
    const sx = clamp(tx + rand(-90, 90), 80, W-80);
    const sy = H - 30;
    const frames = 20;
    parts.push({
      kind:"rocket", x:sx, y:sy,
      vx:(tx - sx)/frames, vy:(ty - sy)/frames,
      targetY:ty, tx:tx, colorRing:colorRing,
      sz:7.5, c:pick(palette), life:1, trail:[]
    });
  }

  function spawnMeteorSweep(cnt){
    for (let i=0; i<cnt; i++){
      const fromRight = i % 2 === 1;
      parts.push({
        kind:"spark",
        x:fromRight ? rand(W*0.75, W+30) : rand(-30, W*0.25),
        y:rand(H*0.14, H*0.66),
        vx:fromRight ? rand(-24, -14) : rand(14, 24),
        vy:rand(-5, 4),
        g:0.04, drag:0.975, sz:rand(6.5, 13), c:pick(palette),
        life:1, decay:0.016, trail:[], twinkle:rand(0,6.28)
      });
    }
  }

  function spawnAmbient(){
    const cnt = Math.round(tierMeta.particleCount * 0.45);
    for (let i=0; i<cnt; i++){
      parts.push({
        x:rand(26, W-26),
        y:lv <= 1 ? rand(H*0.48, H-40) : rand(80, H-110),
        vx:rand(-2.2, 2.2),
        vy:lv <= 1 ? rand(-12, -4.5) : rand(-4.5, 2.5),
        g:lv <= 1 ? 0.02 : 0.07, drag:0.986,
        sz:lv >= 4 ? rand(6.5, 15) : rand(4.5, 10),
        c:pick(palette), life:rand(0.8, 1), decay:rand(0.007, 0.014),
        rot:rand(0, 6.28), vr:rand(-0.16, 0.16), spin:rand(0, 6.28),
        trail:[], kind:lv >= 3 && Math.random()>0.48 ? "ribbon" : "star", twinkle:rand(0,6.28)
      });
    }
  }

  if (isPeer && lv <= 3){
    /* 旁观 0-3 级粒子严格集中在顶部区与四周边缘，零遮挡企微二维码 */
    for (let i=0; i<(lv<=1 ? 26 : 42); i++){
      parts.push({
        x:rand(24, W-24), y:rand(70, H*0.22),
        vx:rand(-3.2, 3.2), vy:rand(-2.5, 2.2),
        g:0.04, drag:0.97, sz:rand(4.5, 9), c:pick(palette),
        life:rand(0.75, 1), decay:0.015, trail:[], kind:"star", twinkle:rand(0,6.28)
      });
    }
  } else {
    spawnAmbient();
    if (lv === 2) spawnMeteorSweep(38);
    if (lv === 4) spawnMeteorSweep(30);
    if (lv === 5) spawnMeteorSweep(44);
  }

  const waveTimers = [];
  const waveCoords = (isPeer && lv <= 3)
    ? [[W*0.20, H*0.14], [W*0.80, H*0.16], [W*0.22, H*0.86], [W*0.78, H*0.84]]
    : [[W*0.74, H*0.24], [W*0.26, H*0.30], [W*0.50, H*0.20], [W*0.72, H*0.60], [W*0.28, H*0.62]];
  const waveCnt = sess.isRolling ? Math.min(2, tierMeta.fireworkWaves) : tierMeta.fireworkWaves;
  for (let w=0; w<waveCnt; w++){
    const delay = w === 0 ? 40 : 40 + w * 380;
    const [bx, by] = waveCoords[w % waveCoords.length];
    waveTimers.push(setTimeout(()=>{
      if (lv >= 3 && w > 0){
        launchRocket(bx, by, lv >= 4);
      } else {
        spawnShellBurst(bx, by, lv>=4 ? 78 : (lv>=2 ? 56 : 40), lv>=4 ? 17.5 : 13.5, lv>=4);
      }
      if (lv === 5){
        launchRocket(W - bx, clamp(by + rand(-40, 80), H*0.18, H*0.62), true);
      }
    }, delay));
  }

  let rafId = null;
  function tick(){
    if (!ctx || !layer.isConnected) return;
    ctx.clearRect(0, 0, W, H);
    for (let i = parts.length - 1; i >= 0; i--){
      const p = parts[i];
      if (p.kind === "rocket"){
        p.trail.push({x:p.x, y:p.y});
        if (p.trail.length > 8) p.trail.shift();
        p.x += p.vx;
        p.y += p.vy;
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        for (let k=1; k<p.trail.length; k++){
          ctx.strokeStyle = p.c;
          ctx.lineWidth = (k / p.trail.length) * 6;
          ctx.globalAlpha = (k / p.trail.length) * 0.92;
          ctx.beginPath();
          ctx.moveTo(p.trail[k-1].x, p.trail[k-1].y);
          ctx.lineTo(p.trail[k].x, p.trail[k].y);
          ctx.stroke();
        }
        ctx.fillStyle = "#FFFFFF";
        ctx.globalAlpha = 1;
        ctx.beginPath(); ctx.arc(p.x, p.y, 6.5, 0, Math.PI*2); ctx.fill();
        ctx.restore();
        if (p.y <= p.targetY){
          const tx = p.x, ty = p.y, cr = p.colorRing;
          parts.splice(i, 1);
          spawnShellBurst(tx, ty, lv>=5 ? 90 : 70, lv>=5 ? 19 : 16, cr);
        }
        continue;
      }
      if (p.kind === "flash"){
        p.r += (p.maxR - p.r) * 0.22;
        p.life -= p.decay;
        if (p.life <= 0){ parts.splice(i, 1); continue; }
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = Math.max(0, p.life * 0.68);
        const grd = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
        grd.addColorStop(0, "#FFFFFF");
        grd.addColorStop(0.35, p.c);
        grd.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = grd;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI*2); ctx.fill();
        ctx.restore();
        continue;
      }

      if (p.trail){
        p.trail.push({x:p.x, y:p.y});
        if (p.trail.length > 6) p.trail.shift();
      }
      p.vx *= p.drag;
      p.vy = p.vy * p.drag + p.g;
      p.x += p.vx;
      p.y += p.vy;
      if (p.rot !== undefined) p.rot += p.vr;
      if (p.spin !== undefined) p.spin += 0.16;
      if (p.twinkle !== undefined) p.twinkle += 0.26;
      p.life -= p.decay;
      if (p.life <= 0){ parts.splice(i, 1); continue; }

      ctx.save();
      if (p.kind === "ribbon"){
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
        ctx.fillStyle = p.c;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.scale(1, Math.max(0.22, Math.abs(Math.cos(p.spin))));
        ctx.fillRect(-p.sz*0.55, -p.sz*0.24, p.sz*1.1, p.sz*0.48);
      } else {
        ctx.globalCompositeOperation = "lighter";
        const alphaBase = Math.max(0, Math.min(1, p.life)) * (p.twinkle ? (0.68 + 0.32 * Math.sin(p.twinkle)) : 1);
        if (p.trail && p.trail.length > 1){
          for (let k=1; k<p.trail.length; k++){
            ctx.strokeStyle = p.c;
            ctx.lineWidth = (k / p.trail.length) * (p.sz * 0.55);
            ctx.globalAlpha = alphaBase * (k / p.trail.length) * 0.74;
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(p.trail[k-1].x, p.trail[k-1].y);
            ctx.lineTo(p.trail[k].x, p.trail[k].y);
            ctx.stroke();
          }
        }
        ctx.globalAlpha = alphaBase;
        ctx.fillStyle = p.kind === "star" ? "#FFFFFF" : p.c;
        ctx.translate(p.x, p.y);
        ctx.beginPath();
        ctx.moveTo(0, -p.sz);
        ctx.lineTo(p.sz*0.28, -p.sz*0.28);
        ctx.lineTo(p.sz, 0);
        ctx.lineTo(p.sz*0.28, p.sz*0.28);
        ctx.lineTo(0, p.sz);
        ctx.lineTo(-p.sz*0.28, p.sz*0.28);
        ctx.lineTo(-p.sz, 0);
        ctx.lineTo(-p.sz*0.28, -p.sz*0.28);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
    if (parts.length > 0){
      rafId = requestAnimationFrame(tick);
    } else {
      rafId = null;
    }
  }
  if (ctx) rafId = requestAnimationFrame(tick);

  const fadeTimer = setTimeout(()=>{
    layer.classList.add("fadeout");
    if (!isPeer && hostEl._ballCtrl && hostEl._ballCtrl.releaseMeDrop) hostEl._ballCtrl.releaseMeDrop();
  }, Math.max(950, dur - 350));
  const killTimer = setTimeout(()=>{
    if (!isPeer && hostEl._ballCtrl && hostEl._ballCtrl.releaseMeDrop) hostEl._ballCtrl.releaseMeDrop();
    clearEntryFx(hostEl);
  }, dur + 50);

  const cleanup = () => {
    if (rafId) cancelAnimationFrame(rafId);
    waveTimers.forEach(clearTimeout);
    clearTimeout(fadeTimer);
    clearTimeout(killTimer);
    layer.remove();
  };
  hostEl._fxCleanup = cleanup;

  const skipBtn = layer.querySelector("[data-fx-skip]");
  if (skipBtn){
    skipBtn.onclick = ev => {
      ev.stopPropagation();
      if (!isPeer && hostEl._ballCtrl && hostEl._ballCtrl.releaseMeDrop) hostEl._ballCtrl.releaseMeDrop();
      clearEntryFx(hostEl);
    };
  }
}

/* 0.8s 签字盖印 → 推开主题双扇门记忆点 → 直接触发等级满屏欢迎大动效 */
function playDoorEntrySequence(hostEl, tierMeta, opts={}){
  if (!hostEl || !tierMeta) return;
  return runV62CinemaEntrance(hostEl, tierMeta, Object.assign({}, opts, { isPeer: false }));
  clearEntryFx(hostEl);
  const sess = opts.sess || curSession();
  const t = opts.t || T(sess.theme) || TH[0];
  const sigSrc = opts.sigSrc || state.sigDataUrl || makeDemoSigDataUrl(state.who==="none"?"first":state.who);

  const door = document.createElement("div");
  door.className = "door-entry-layer";
  door.innerHTML = `
    <div class="door-leaf left"><span class="door-leaf-tag">已签妥 · 《${t.n}》</span></div>
    <div class="door-leaf right"><span class="door-leaf-tag">推门入房</span></div>
    <div class="door-seam-glow"></div>
    <div class="door-seal-stamp">
      <img src="${sigSrc}" alt="已签">
      <span>协议已印封 · 正在推门进入</span>
    </div>
  `;
  hostEl.appendChild(door);

  const leftLeaf = door.querySelector(".door-leaf.left");
  const rightLeaf = door.querySelector(".door-leaf.right");
  const seam = door.querySelector(".door-seam-glow");
  const stamp = door.querySelector(".door-seal-stamp");

  const t1 = setTimeout(()=>{ if(stamp) stamp.classList.add("in"); if(seam) seam.classList.add("on"); }, 20);
  const t2 = setTimeout(()=>{
    if (seam) seam.classList.remove("on");
    if (stamp){ stamp.classList.remove("in"); stamp.classList.add("out"); }
    if (leftLeaf) leftLeaf.classList.add("open");
    if (rightLeaf) rightLeaf.classList.add("open");
  }, 240);
  const t3 = setTimeout(()=>{
    door.remove();
    triggerEntryFx(hostEl, tierMeta, {sess, t, isPeer:false});
  }, 660);

  hostEl._fxCleanup = () => {
    clearTimeout(t1); clearTimeout(t2); clearTimeout(t3);
    door.remove();
  };
}


function makeDemoSigDataUrl(who="first"){
  const cv = document.createElement("canvas");
  cv.width = 320; cv.height = 76;
  const ctx = cv.getContext("2d");
  ctx.strokeStyle = "#161E19";
  ctx.lineWidth = 3.2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const label = who==="vet" ? "夜猫子" : "小周";
  ctx.font = "italic 700 34px 'Kaiti SC','STKaiti','PingFang SC',cursive,serif";
  ctx.fillStyle = "#181F1B";
  ctx.save();
  ctx.translate(92, 48);
  ctx.rotate(-0.05);
  ctx.fillText(label, 0, 0);
  ctx.beginPath();
  ctx.moveTo(-6, 10);
  ctx.quadraticCurveTo(56, 2, 132, 7);
  ctx.stroke();
  ctx.restore();
  return cv.toDataURL("image/png");
}



function drawStrokesToCanvas(cv, dataUrl){
  if (!cv) return;
  const ctx = cv.getContext("2d");
  ctx.clearRect(0, 0, cv.width, cv.height);
  if (!dataUrl) return;
  const im = new Image();
  im.onload = ()=>{ ctx.drawImage(im, 0, 0, cv.width, cv.height); };
  im.src = dataUrl;
}

function bindSigCanvas(scrEl, stObj){
  if (!scrEl) return;
  const cv = scrEl.querySelector(".sig-canvas");
  if (!cv || cv._bound) return;
  cv._bound = true;
  const phEl = scrEl.querySelector(".sig-ph");
  if (stObj.sigDataUrl) drawStrokesToCanvas(cv, stObj.sigDataUrl);

  let drawing = false, lastX = 0, lastY = 0;
  const getPt = ev => {
    const r = cv.getBoundingClientRect();
    const sx = cv.width / (r.width || 320);
    const sy = cv.height / (r.height || 76);
    return [(ev.clientX - r.left) * sx, (ev.clientY - r.top) * sy];
  };
  cv.addEventListener("pointerdown", ev=>{
    drawing = true;
    cv.setPointerCapture && cv.setPointerCapture(ev.pointerId);
    [lastX, lastY] = getPt(ev);
    if (phEl) phEl.hidden = true;
    ev.stopPropagation();
  });
  cv.addEventListener("pointermove", ev=>{
    if (!drawing) return;
    const [x, y] = getPt(ev);
    const ctx = cv.getContext("2d");
    ctx.strokeStyle = "#161E19";
    ctx.lineWidth = 3.2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(lastX, lastY);
    ctx.lineTo(x, y);
    ctx.stroke();
    lastX = x; lastY = y;
    ev.preventDefault();
    ev.stopPropagation();
  });
  const finish = ()=>{
    if (!drawing) return;
    drawing = false;
    stObj.sigDataUrl = cv.toDataURL("image/png");
  };
  cv.addEventListener("pointerup", finish);
  cv.addEventListener("pointercancel", finish);
}



  function getScreenEl() {
    return document.getElementById("zyPhoneScreen");
  }
  function getScreenBodyEl() {
    return document.getElementById("zyScreenBody");
  }
  function getOvRoot() {
    return document.getElementById("zyOvRoot");
  }
  function overlay(html) {
    const el = getOvRoot();
    if (el) el.innerHTML = html;
  }
  function closeOv() {
    const el = getOvRoot();
    if (el) el.innerHTML = "";
  }
  let _toastTimer = null;
  function toast(t, icon) {
    const el = document.getElementById("zyToastRoot");
    if (!el) return;
    clearTimeout(_toastTimer);
    el.innerHTML = `<div class="wtoast ${icon ? '' : 'txt'}">${icon ? ic(icon, 22, 2.2, "#00E05E") : ""}<span>${t}</span></div>`;
    _toastTimer = setTimeout(() => { el.innerHTML = ""; }, 2100);
  }

  const V20_ACTION_SVGS = {
    kick: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M5 17l6-5 3-6"/><path d="M11 12l7 2.5"/><path d="M16 17.5l3-3"/><circle cx="14.5" cy="4.5" r="1.5"/></svg>',
    hammer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 5.5l4 4-3 3-4-4 3-3z"/><path d="M13 11l-7.5 7.5a1.4 1.4 0 0 1-2-2L11 9"/><path d="M16.5 3.5l4 4"/></svg>',
    money: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><path d="M9.5 9.5h5M9.5 13h5M12 8.5v7.5"/><path d="M9.5 7.5L12 10l2.5-2.5"/></svg>',
    hugthigh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M7 14c0-3 2.2-5 5-5s5 2 5 5"/><path d="M9 19v-5M15 19v-5"/><circle cx="12" cy="5.5" r="2.2"/><path d="M5 14.5l3 1.5M19 14.5l-3 1.5"/></svg>',
    apple: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20L15 9"/><path d="M15 4v3M15 11v3M10 9h3M17 9h3M11.5 5.5l2 2M16.5 10.5l2 2M18.5 5.5l-2 2"/></svg>',
    slipper: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 14.5c0-4 2.4-8.5 5.5-8.5s5.5 4.5 5.5 8.5c0 2.8-2 4.5-5.5 4.5s-5.5-1.7-5.5-4.5z"/><path d="M7.5 12.5c2.2-1.8 6.8-1.8 9 0"/></svg>',
    talisman: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="3.5" width="10" height="17" rx="1.8"/><path d="M10 8h4M12 6.5v11M9.5 12.5h5M10.5 16h3"/></svg>',
    scare: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6 19v-7a6 6 0 0 1 12 0v7l-2.5-1.8L13.5 19 12 17.5 10.5 19l-2-1.8L6 19z"/><circle cx="10" cy="11.5" r="0.9" fill="currentColor"/><circle cx="14" cy="11.5" r="0.9" fill="currentColor"/></svg>',
    shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5l7 3v5.5c0 4.5-3 7.5-7 8.8-4-1.3-7-4.3-7-8.8V6.5l7-3z"/><path d="M9.5 12l1.8 1.8 3.5-3.8"/></svg>',
    lead: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17l8-8"/><path d="M13 6l5 5-2 2-5-5 2-2z"/><path d="M17.5 4.5l2-1M19.5 7.5l2 .3M15 3.2l.4-1.8"/></svg>'
  };

  const V20_ACTION_LABELS = {
    apple: "手拿烟花",
    kick: "一脚踹飞",
    hammer: "大锤暴击",
    money: "撒钱暴富",
    hugthigh: "抱大腿",
    slipper: "扔拖鞋",
    talisman: "贴黄符",
    scare: "背后吓人",
    shield: "拉人垫背",
    lead: "我走第一"
  };

  const V20_ENDED_REAL_PHOTOS = {
    "九龙肉铺": "assets/s14_jiulong_raw.jpg",
    "少年": "assets/s14_shaonian_raw.jpg",
    "青川鬼校": "assets/s14_qingchuan_raw.jpg",
    "青川鬼校 2.0": "assets/s14_qingchuan_raw.jpg",
    "1408": "assets/s14_1408_raw.jpg",
    "安和医院": "assets/s14_anhe_raw.jpg"
  };

  function shortNpcLabel(rawName) {
    let s = String(rawName || "带场NPC").trim();
    if (s.includes("·")) {
      const parts = s.split("·").map(x => x.trim()).filter(Boolean);
      s = parts[parts.length - 1] || s;
    }
    s = s.split(/[&、\/（(]/)[0].trim();
    if (s.length > 5) s = s.slice(0, 5);
    return s || "NPC";
  }

  const V23_HERO_GROUP_PHOTOS = {
    "九龙肉铺": "assets/s14_jiulong_bjd.jpg",
    "1408": "assets/s14_1408_bjd.jpg",
    "青川鬼校": "assets/s14_qingchuan_raw.jpg",
    "青川鬼校 2.0": "assets/s14_qingchuan_raw.jpg",
    "少年": "assets/s14_shaonian_bjd.jpg",
    "安和医院": "assets/s14_anhe_raw.jpg"
  };

  function getNoticeHeroPhoto(themeObj) {
    const nm = (themeObj && themeObj.name) || "";
    if (V23_HERO_GROUP_PHOTOS[nm]) return V23_HERO_GROUP_PHOTOS[nm];
    const pack = (themeObj && themeObj.chibiSpritePack) || "";
    if (pack === "campus" || pack === "home" || pack === "magic" || pack === "xianxia") {
      return "assets/home_ad_winter.jpg";
    }
    if (pack === "hotel" || pack === "hospital") {
      return "assets/s14_1408_y2k.jpg";
    }
    return "assets/home_hero_v14_bjd.jpg";
  }

  const V24_REAR_REAL_PHOTOS = {
    "九龙肉铺": "assets/s14_jiulong_y2k.jpg",
    "1408": "assets/s14_1408_y2k.jpg",
    "青川鬼校": "assets/s14_qingchuan_y2k.jpg",
    "青川鬼校 2.0": "assets/s14_qingchuan_y2k.jpg",
    "少年": "assets/s14_shaonian_y2k.jpg",
    "安和医院": "assets/s14_anhe_y2k.jpg"
  };

  const V24_COVER_OVERLAYS = {
    "九龙肉铺": "assets/cover_wxc_01_jiulong_02.webp",
    "1408": "assets/cover_dwc_01_1408_02.webp",
    "青川鬼校": "assets/cover_wxc_04_qingchuan_02.webp",
    "青川鬼校 2.0": "assets/cover_wxc_04_qingchuan_02.webp",
    "少年": "assets/cover_wxc_05_shaonian_02.webp",
    "安和医院": "assets/cover_wxc_02_anhe_02.webp"
  };

  const V24_BG_PHOTOS = {
    "九龙肉铺": "assets/notice_real_jiulong.jpg",
    "1408": "assets/s14_1408_raw.jpg",
    "少年": "assets/s14_shaonian_raw.jpg"
  };

  function getThemeFinishedPhotoSpec(t) {
    const a = themeAssets(t);
    const frontPhoto = getNoticeHeroPhoto(t);
    const rearPhoto = V24_REAR_REAL_PHOTOS[t.name] || a.poster || a.room25D || frontPhoto;
    const bgPhoto = a.room25D || a.poster || frontPhoto;
    const frontCov = V24_COVER_OVERLAYS[t.name] || "";
    const rearHasBakedTitle = (t.name === "九龙肉铺" || t.name === "1408" || t.name === "少年");
    return { frontPhoto, rearPhoto, bgPhoto, frontCov, rearHasBakedTitle };
  }

  const V24_THEME_SUBLINES = {
    "九龙肉铺": "中恐 · 1988港风实景 · 沉浸破案",
    "1408": "中恐 · 复古酒店实景 · 悬疑演绎",
    "青川鬼校": "重恐 · 午夜校园实景 · 强交互NPC",
    "青川鬼校 2.0": "重恐 · 午夜校园实景 · 强交互NPC",
    "夜嫁": "中恐 · 中式民俗大宅 · 机械演绎"
  };

  const V24_CLAUSE_HIGHLIGHTS = [
    "请您不要参与本游戏",
    "相关后果由您自行承担",
    "禁止辱骂、殴打、调戏真人NPC",
    "损坏需承担相应赔偿责任",
    "禁止携带发光、尖锐、贵重物品，硬质物品",
    "受伤由参与者负责",
    "禁止拉拽、相互惊吓行为",
    "不可申请退款或更换主题",
    "中途退场即为门票作废",
    "自愿签署真实姓名，不可代签"
  ];

  function formatV24Clause(raw) {
    let s = String(raw || "");
    for (const kw of V24_CLAUSE_HIGHLIGHTS) {
      s = s.split(kw).join(`<strong>${kw}</strong>`);
    }
    return s;
  }

  function renderNoticeHtml() {
    const sess = curSession();
    const t = T(sess.theme);
    const st = getStore(sess.store);
    const a = themeAssets(t);
    const { frontPhoto, rearPhoto, bgPhoto, frontCov, rearHasBakedTitle } = getThemeFinishedPhotoSpec(t);
    const subLine = V24_THEME_SUBLINES[t.name] || `${t.category || "沉浸实景"} · ${t.style || "人气主题"} · ${sess.dur || "沉浸演绎"}`;

    const clausesHtml = (DATA.legalClauses || []).map((p, idx) =>
      `<div class="v24-clause"><span class="v24-cno">${String(idx + 1).padStart(2, "0")}</span><p class="v24-ctxt">${formatV24Clause(p)}</p></div>`
    ).join("");

    const penSvg = `<svg class="v24-pen-ic" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13.8 3.2l3 3-9.6 9.6-3.7.7.7-3.7 9.6-9.6z"/><path d="M11.6 5.4l3 3"/></svg>`;
    const resetSvg = `<svg class="v24-reset-ic" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 9a5.5 5.5 0 1 0 1.4-3.7"/><path d="M3.5 3.6v2.6h2.6"/></svg>`;

    const cardFrontImg = frontPhoto || a.poster || a.room25D;
    const cardRearImg = rearPhoto || a.room25D || a.poster;

    return `<div class="scr scr-notice v24-cov-scr v59-dual-postcard-sign">
      <!-- Moody Blurred Theme Interior Atmosphere -->
      <div class="v24-top-bg">
        <img class="v24-top-bg-img" src="${bgPhoto || a.poster || a.room25D}" alt="${t.name} 氛围背景">
        <div class="v24-top-bg-scrim"></div>
      </div>

      ${sbar()}
      ${nav("", {clear:true, back:false, left:`<span class="tap v20-back-pill" data-act="gohome">${ic("back",14,2.3,"#FFFFFF")}<span>返回首页</span></span>`})}

      <div class="v24-stage">
        <!-- Dual Stacked Glossy Postcard Photos Header -->
        <div class="v24-header">
          <div class="v24-header-l">
            <div class="v24-eyebrow">ZHIYOU · 入场游玩契约</div>
            <h2 class="v24-theme-title">《${t.name}》</h2>
            <div class="v24-store-pill">
              <span class="v24-store-dot"></span>
              <span>${st.short} · ${sess.time}场</span>
            </div>
          </div>
          <div class="v24-polaroids" aria-hidden="true">
            <div class="v24-pol v24-pol-rear">
              <img src="${cardRearImg}" alt="" />
            </div>
            <div class="v24-pol v24-pol-front">
              <div class="v24-pol-imgwrap">
                <img src="${cardFrontImg}" alt="${t.name}" />
              </div>
              <div class="v24-pol-cap">《${t.name}》· 通关纪念</div>
            </div>
          </div>
        </div>

        <!-- Crisp Pure-White Modern Agreement Card -->
        <div class="v24-card">
          <div class="v24-card-head">
            <div class="v24-card-head-l">
              <span class="v24-accent-bar"></span>
              <div>
                <div class="v24-card-cn">入场游玩免责协议</div>
                <div class="v24-card-en">ZHIYOU · 客户游玩须知</div>
              </div>
            </div>
            <span class="v24-pill-9">必读 · 共9条</span>
          </div>

          <div class="v24-clauses-wrap">
            <div class="v24-clauses">${clausesHtml}</div>
          </div>

          <div class="v24-dash"></div>

          <div class="v24-sig-sec">
            <div class="v24-sig-top">
              <div class="v24-sig-meta">
                <span class="v24-sig-label">契约签署人</span>
                <span class="v24-sig-hint">本人亲笔 · 不可代签</span>
              </div>
              <button type="button" class="v24-sig-reset tap" data-act="sigclear">${resetSvg}<span>重写</span></button>
            </div>
            <div class="c1-sig-pad v24-sig-pad">
              <canvas class="sig-canvas" width="320" height="72"></canvas>
              <div class="sig-ph v24-sig-ph" ${state.sigDataUrl?'hidden':''}>${penSvg}<span>请在此手写本人真实姓名</span></div>
              <div class="v24-sig-line"></div>
            </div>
          </div>

          <button type="button" class="v24-cta tap" data-act="sign">
            <span>签下协议 · 推门入场</span>
            <span class="v24-cta-arr">&rsaquo;</span>
          </button>
        </div>

        <div class="v24-foot-sub">离店后本场高清通关大片自动送达「修图工坊」</div>
      </div>
    </div>`;
  }

  function renderTodayHtml() {
    const sess = curSession();
    const t = T(sess.theme);
    const st = getStore(sess.store);
    const np = getRoomNpcPack(t.name);
    const tm = curEntryTier(state);
    const allPeers = buildRoomPeers(state);
    const meNick = tm.playerName;
    const stg = state.roomStage;

    const npcCards = getRoomNpcCards(np, t, sess);
    const npcTopCard = npcCards[0] || { name: np.npcName || "主持人", roleTag: np.isMech ? "纯机械·无追逐" : "真人NPC" };
    const npcShort = shortNpcLabel(npcTopCard.name);
    const a = themeAssets(t);
    const npcTopImg = a.qCharacter || a.poster || a.room25D || "";
    const cinPack = getCinemaThemePack(t.name);
    const endedPreviewImg = V20_ENDED_REAL_PHOTOS[t.name] || a.poster || a.room25D || "";
    const hasRealGroupPhoto = Boolean(V20_ENDED_REAL_PHOTOS[t.name]);

    const peerA = tm.lvNum === 4
      ? {nick:"K哥", cls:"em", fxTxt:"已推门入房就位"}
      : (allPeers.some(p => p.nick === "阿泽") && meNick !== "阿泽"
        ? {nick:"阿泽", cls:"gl", fxTxt:"推门入房就位"}
        : {nick:"夜猫子", cls:"gl", fxTxt:"推门入房就位"});

    const latestFeed = Array.isArray(state.roomFeed) && state.roomFeed.length ? state.roomFeed[state.roomFeed.length - 1] : null;
    const tickWho = latestFeed ? ((latestFeed.who || `${meNick}(我)`).replace("(我)","")) : peerA.nick;
    const tickCls = latestFeed ? (latestFeed.cls || (latestFeed.hi ? "gl" : "em")) : peerA.cls;
    const tickTxt = latestFeed
      ? (latestFeed.kind === "poke" ? `<b>${latestFeed.who}</b> 拍了拍 <b>${latestFeed.target}</b>` : `<b>${latestFeed.who || `${meNick}(我)`}</b> ${latestFeed.text}`)
      : `<b>${peerA.nick}</b> ${peerA.fxTxt}`;

    const actionsHtml = (DATA.waitingRoom9Actions || []).map(act => {
      const svg = V20_ACTION_SVGS[act.id] || V20_ACTION_SVGS.kick;
      const lbl = V20_ACTION_LABELS[act.id] || act.label;
      const extraCls = act.id === "apple" ? " xmas-apple-skill" : "";
      return `<span class="dock-skill-btn v20-linear-skill v55-muted-brawl${extraCls}" data-act="roombrawl:${act.id}"><span class="dock-skill-ico v20-svg-ico">${svg}</span><span>${lbl}</span></span>`;
    }).join("");

    const waitingHtml = `
      <div class="today-imm-stage ${cinPack.tintCls}">
        <div class="today-imm-cam">
          <img class="today-imm-bg" src="${cinPack.roomImg}" alt="${t.name}">
          <div class="v59-pb-poster-stage v63-live-stage" id="v59PbPosterStage" hidden>
            <img class="v63-pb-floor" src="${cinPack.roomImg}" alt="${t.name}" />
            <div class="v63-pb-warm-vig"></div>
          </div>
          <div class="today-imm-vig"></div>
        </div>

        <div class="room-float-bar v20-float-bar v76-full-topbar">
          <div class="rf-title-pill v20-rf-title v76-rf-full">
            <div class="v73-rf-main">
              <div class="rf-r1">
                <span class="rf-name">《${t.name}》</span>
                <span class="rf-cnt tap" data-act="peersheet" title="查看本场队友">${allPeers.length}人›</span>
              </div>
              <div class="rf-r2">
                <span>${sess.time}场 · ${st.short}</span>
                <span class="tap rf-proto" data-act="protolook">协议已签›</span>
              </div>
            </div>
            <button type="button" class="v74-rf-npc-btn tap" data-act="npcview:0" title="查看本场 NPC：${npcShort}">
              <span class="v74-rf-npc-ava"><img src="${npcTopImg}" alt="${npcTopCard.name}" /></span>
              <span class="v74-rf-npc-meta">
                <strong>${npcShort}</strong>
                <span>${np.isMech ? "机关" : "NPC"} ›</span>
              </span>
            </button>
          </div>
        </div>

        <div class="room-ball-stage immersive">
          <div class="ball-flash"></div>
          <div class="v76-viewfinder" aria-hidden="true">
            <span class="v76-vf-c tl"></span><span class="v76-vf-c tr"></span>
            <span class="v76-vf-c bl"></span><span class="v76-vf-c br"></span>
            <span class="v76-vf-rec"><i></i>LIVE · 我站 C 位</span>
            <span class="v76-vf-cnt">${allPeers.length}人同框</span>
          </div>
          <div class="ball-ticker v20-ticker">
            <div class="ball-ticker-pill ${tickCls}">
              <span class="ball-ticker-ava">${peerAvaMarkup(tickWho)}</span>
              <span class="ball-ticker-txt">${tickTxt}</span>
            </div>
          </div>
          <canvas class="ball-canvas"></canvas>
        </div>
      </div>

      <div class="today-cold-dock v20-cold-dock v76-photo-dock v78-center-cam-dock">
        <div class="v76-brawl-drawer" id="v76BrawlDrawer" hidden>
          <div class="dock-rail-wrap">
            <div class="dock-rail-scroll">${actionsHtml}</div>
            <div class="dock-rail-fade"><span class="dock-rail-next" role="button" aria-label="查看更多招式">›</span></div>
          </div>
        </div>
        <div class="v78-dock-stage">
          <button type="button" class="v78-side-card tap" data-act="roomgroupphoto" title="查看5套趣味拍立得姿势">
            <span class="v78-mini-pol">
              <img src="${endedPreviewImg}" alt="" />
              <i></i>
            </span>
            <span class="v78-side-txt">
              <strong>6套姿势</strong>
              <small>含手拿烟花</small>
            </span>
          </button>

          <button type="button" class="v78-center-shutter tap" data-act="roomgroupphoto" aria-label="拍本场合照">
            <span class="v78-float-tip"><i></i>点我拍 <b>C位拍立得</b></span>
            <span class="v78-orb-wrap">
              <span class="v78-sonar"></span>
              <span class="v78-orb-ring">
                <span class="v78-orb-core">
                  <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M3.2 8.4a2.2 2.2 0 012.2-2.2h2.2l1.6-2h5.6l1.6 2h2.2a2.2 2.2 0 012.2 2.2v9.9a2.2 2.2 0 01-2.2 2.2H5.4a2.2 2.2 0 01-2.2-2.2V8.4z"/><circle cx="12" cy="13.2" r="3.8"/><circle cx="17.5" cy="9.4" r="1" fill="currentColor" stroke="none"/></svg>
                </span>
              </span>
            </span>
            <span class="v78-orb-label">拍本场合照</span>
          </button>

          <div class="xmas-brawl-wrap" id="xmasBrawlWrap">
            <span class="xmas-brawl-red-tip tap" data-act="togglebrawl">跨年限定 · 手拿烟花</span>
            <button type="button" class="v78-side-brawl tap" id="v76BrawlToggle" data-act="togglebrawl" aria-label="趣味打闹">
              <span class="v78-sb-ico">⚡</span>
              <span class="v78-sb-txt">打闹</span>
            </button>
          </div>
        </div>
      </div>

      <!-- V20.58 CHIBI-NATIVE LIVE PHOTO-BOOTH CONSOLE -->
      <div class="v56-pb-topbar" id="v56PbTopbar" hidden>
        <button type="button" class="v56-pb-exit tap" data-act="exitphotobooth">‹ 退出合影</button>
        <span class="v56-pb-status" id="v56PbStatus">2027 跨年房间实景 · 拍一次定格！</span>
      </div>
      <div class="v56-pb-dock" id="v56PbDock" hidden>
        <div class="v56-pb-pose-rail">
          <button type="button" class="v56-pb-pose xmas-pb-pose active tap" data-act="pbpose:snowfight">2027跨年实景</button>
          <button type="button" class="v56-pb-pose tap" data-act="pbpose:pyramid">🗼 叠罗汉</button>
          <button type="button" class="v56-pb-pose tap" data-act="pbpose:lift_vip">👑 C位托举</button>
          <button type="button" class="v56-pb-pose tap" data-act="pbpose:cheek_lean">💕 歪头贴贴</button>
          <button type="button" class="v56-pb-pose tap" data-act="pbpose:silly_face">👻 鬼脸搞怪</button>
          <button type="button" class="v56-pb-pose tap" data-act="pbpose:victory">🎉 通关比耶</button>
        </div>
        <div class="v56-pb-shutter-row">
          <button type="button" class="v56-pb-cancel tap" data-act="exitphotobooth">取消</button>
          <button type="button" class="v56-pb-shutter tap" data-act="pbcapture" aria-label="拍摄定格">
            <span class="v56-pb-shutter-core"></span>
          </button>
          <span class="v56-pb-tip">点击拍摄</span>
        </div>
      </div>
    `;

    const endedHtml = `
      <div class="v20-ended-wrap">
        <div class="v20-ended-hero">
          <img class="v20-ended-img" src="${endedPreviewImg}" alt="${t.name}">
          <div class="v20-ended-scrim"></div>
          <div class="v20-ended-top-badge"><span class="v20-ended-dot"></span>本场已通关 · 等待房已归档</div>
          <div class="v20-ended-caption">
            <div class="v20-ended-tag">${hasRealGroupPhoto ? "门店实拍高清原图已入库" : "本场通关档案已生成"}</div>
            <h3>《${t.name}》</h3>
            <p>${st.short} · ${sess.time} 场 · ${allPeers.length} 人同场</p>
          </div>
        </div>

        <div class="v20-ended-card">
          <div class="v20-ended-note-title">本场通关合照已就绪</div>
          <p class="v20-ended-note-desc">场次结束后等待房互动自动关闭，高清合照原图与通关记录已同步存入你的修图工坊和个人旅程。</p>
          <button type="button" class="v20-ended-cta tap" data-act="goendedphoto">去修本场通关大片 &rsaquo;</button>
          <button type="button" class="v20-ended-sub tap" data-act="goendedjourney">查看我的旅程档案</button>
          <button type="button" class="v20-ended-reset tap" data-act="backnotice">重新演示签协议进房</button>
        </div>
      </div>
    `;

    const finalNav = stg === "waiting"
      ? nav("", {clear:true, back:false, left:`<span class="tap v20-back-pill" data-act="gohome">${ic("back",14,2.3,"#FFFFFF")}<span>返回首页</span></span>`})
      : nav("本场通关档案", {clear:false, back:false, left:`<span class="tap v20-back-pill-light" data-act="gohome">${ic("back",14,2.3,"#101613")}<span>首页</span></span>`});

    return `<div class="scr ${stg==='waiting'?'scr-today-wait':'v20-ended-scr'}">
      ${sbar()}${finalNav}
      ${stg === "waiting" ? waitingHtml : endedHtml}
    </div>`;
  }

  function render() {
    const scrEl = getScreenEl();
    const bodyEl = getScreenBodyEl();
    if (!scrEl || !bodyEl) return;
    cleanupRoomBallStages(scrEl);
    bodyEl.innerHTML = state.screen === "notice" ? renderNoticeHtml() : renderTodayHtml();
    if (state.screen === "notice") {
      bindSigCanvas(scrEl, state);
    } else if (state.roomStage === "waiting") {
      bindRoomBallStage(scrEl, state, false);
    }
    syncTopBar();
  }

  function jumpDirectlyToProfile(actor) {
    if (typeof window.ZY_ROOM_HOOKS.onOpenProfile === "function") {
      window.ZY_ROOM_HOOKS.onOpenProfile({
        targetView: "journey",
        peer: actor || null,
        state,
        session: curSession()
      });
      return;
    }
    toast("已触发：直达玩家主页");
  }

  function openPeerShowcaseSheet(actor) {
    if (!actor) return;
    const isMe = Boolean(actor.me);
    const lvNum = actor.lv || 0;
    const lvNames = ["密室新客", "智游新友", "智游常客", "智游挚友", "智游黑卡", "智游黑金"];
    const lvTitle = lvNum > 0 ? `LV.${lvNum} ${lvNames[Math.min(5, lvNum)]}` : "首玩新客";
    const avaSrc = peerAvaUrl(actor.nick);
    const photos = isMe
      ? [
          { img: "assets/home_hero_v14_bjd.jpg", theme: "《九龙肉铺》暗黑娃娃大片", tag: "本场精选" },
          { img: "assets/s14_1408_y2k.jpg", theme: "《1408》Y2K 电影剧照", tag: "高赞出片" }
        ]
      : [
          { img: "assets/s14_jiulong_bjd.jpg", theme: "《九龙肉铺》港风通关照", tag: "已公开" },
          { img: "assets/s14_qingchuan_raw.jpg", theme: "《青川鬼校》实景通关照", tag: "已公开" }
        ];
    overlay(`<div class="mask" data-close style="background:rgba(4,9,6,.76);backdrop-filter:blur(6px)"></div>
      <div class="v21-peer-sheet-wrap">
        <div class="v21-peer-card">
          <div class="v21-peer-top">
            <img class="v21-peer-ava" src="${avaSrc}" alt="${actor.disp}">
            <div class="v21-peer-meta">
              <div class="v21-peer-name-row">
                <strong>${actor.disp}${isMe ? "（我）" : ""}</strong>
                <span class="v21-peer-lv ${lvNum >= 4 ? 'gold' : ''}">${lvTitle}</span>
              </div>
              <div class="v21-peer-sub">${isMe ? "我的智游高光合照墙 · 仅展示已公开成片" : "队友公开的精选通关大片 · 零剧透展示"}</div>
            </div>
            <button type="button" class="v21-peer-close tap" data-close aria-label="关闭">×</button>
          </div>
          <div class="v21-peer-gallery">
            ${photos.map(ph => `
              <div class="v21-pg-item">
                <img src="${ph.img}" alt="${ph.theme}">
                <span class="v21-pg-tag">${ph.tag}</span>
                <div class="v21-pg-cap">${ph.theme}</div>
              </div>
            `).join("")}
          </div>
          <div class="v21-peer-acts">
            <button type="button" class="v21-peer-btn primary tap" data-act="openprofile:journey">${isMe ? "进入我的主页看全部 ›" : "查看我的旅程主页 ›"}</button>
            <button type="button" class="v21-peer-btn ghost tap" data-act="openprofile:studio">去修同款大片</button>
          </div>
        </div>
      </div>`);
  }

  function openRoomNpcViewer(npcIdx = 0) {
    const sess = curSession();
    const t = T(sess.theme);
    const np = getRoomNpcPack(t.name);
    const cards = getRoomNpcCards(np, t, sess);
    const item = cards[npcIdx] || cards[0];
    if (!item) return;
    const a = themeAssets(t);
    const imgUrl = a.qCharacter || a.poster || a.room25D || "";
    overlay(`<div class="mask" data-close style="background:rgba(2,7,3,.86)"></div>
      <div style="position:absolute;inset:42px 13px 26px;z-index:32;display:flex;flex-direction:column;gap:8px;pointer-events:none">
        <div class="row" style="pointer-events:auto;flex:none">
          <span class="pill g">${item.roleTag}</span>
          <span class="pill k tap" data-close style="background:rgba(255,255,255,.18);color:#fff;height:28px;padding:0 12px">关闭 ✕</span>
        </div>
        <div class="npc-vsheet">
          <div class="npc-vsheet-hero" style="background-image:url('${imgUrl}')"></div>
          <div class="npc-vsheet-body">
            <div style="font-size:21px;font-weight:900;font-family:var(--serif);color:#FFFFFF;line-height:1.15">${item.name}</div>
            <div style="font-size:12px;font-weight:700;color:#A8FFD0;padding:8px 10px;border-radius:11px;background:rgba(0,224,94,.12);border:1px solid rgba(0,224,94,.26)">“${item.sigLine || item.oneLine}”</div>
            ${(item.tips && item.tips.length) ? `<div style="font-size:11.5px;line-height:1.5;color:#CBE8D5;padding:9px 11px;border-radius:11px;background:rgba(255,255,255,.06);border:1px dashed rgba(255,255,255,.16)"><b>入场前微提醒：</b>${item.tips[0]}</div>` : ""}
          </div>
        </div>
      </div>`);
  }

  function protoLookSheet() {
    const sess = curSession();
    const sigSrc = state.signed ? (state.sigDataUrl || makeDemoSigDataUrl(state.who)) : (state.sigDataUrl || "");
    const clauses = (DATA.legalClauses || []).map(p => `<p class="nld-p">${p}</p>`).join("");
    overlay(`<div class="mask" data-close style="background:rgba(2,7,3,.86)"></div>
      <div style="position:absolute;inset:38px 13px 24px;z-index:31;display:flex;flex-direction:column;gap:10px;pointer-events:none">
        <div class="row" style="pointer-events:auto;flex:none">
          <span class="pill g">${state.signed ? `✓ 已签署 · 《${sess.theme}》（${sess.time}场）` : `智游联盟 · 《客户游玩须知》全文`}</span>
          <span class="pill k tap" data-close style="background:rgba(255,255,255,.18);color:#fff;height:28px;padding:0 12px">关闭 ✕</span>
        </div>
        <div class="notice-legal-doc">
          <div class="nld-title">客户游玩须知</div>
          ${clauses}
          <div class="nld-ft">
            <div style="display:flex;align-items:center;gap:8px">
              <div style="width:30px;height:30px;border-radius:8px;background:#07130C;border:1px solid #00E05E;display:flex;align-items:center;justify-content:center;color:#00E05E;font-weight:900;font-size:11px">ZY</div>
              <div>
                <div style="font-size:13px;font-weight:900;color:#0B1F13">智游联盟 <span style="font-size:9px;font-weight:700;color:#526A5C">ZHIYOU LIANMENG</span></div>
                <div style="font-size:10px;color:#526A5C">${sess.time}场 · ${sess.store}</div>
              </div>
            </div>
            ${sigSrc ? `<img class="nld-sig-img" src="${sigSrc}" alt="本人手写签名">` : `<span class="t11 c3">待手写实名签署</span>`}
          </div>
        </div>
      </div>`);
  }

  function showSubscribeSheet(onProceed) {
    const sess = curSession();
    const t = T(sess.theme);
    overlay(`<div class="mask" style="background:rgba(0,0,0,.56);z-index:94"></div>
      <div class="wx-sub-sheet">
        <div class="wx-sub-head">
          <span class="wx-sub-logo">ZY</span>
          <span class="wx-sub-app">智游密室 · 申请发送以下消息</span>
        </div>
        <div class="wx-sub-ask">开启出片提醒，散场 30 分钟内微信送达《${t.name}》高清合照</div>
        <div class="wx-sub-item">
          <div>
            <div class="wx-sub-item-t">本场通关合照送达提醒</div>
            <div class="wx-sub-item-s">仅推送本场领照提醒，绝不打扰日常</div>
          </div>
          <span class="wx-sub-chk">✓</span>
        </div>
        <label class="wx-sub-keep"><input type="checkbox" checked> 总是保持以上选择，不再询问</label>
        <div class="wx-sub-btns">
          <button type="button" class="wx-sub-btn cancel" data-sub-choice="cancel">取消</button>
          <button type="button" class="wx-sub-btn allow" data-sub-choice="allow">允许并推门</button>
        </div>
      </div>`);
    const root = getOvRoot();
    root.querySelectorAll("[data-sub-choice]").forEach(btn => {
      btn.addEventListener("click", () => {
        const allow = btn.getAttribute("data-sub-choice") === "allow";
        state.subAllowed = allow;
        closeOv();
        if (allow && typeof window.ZY_ROOM_HOOKS.onSubscribeAllow === "function") {
          window.ZY_ROOM_HOOKS.onSubscribeAllow({ state, session: curSession() });
        }
        if (!state.doorPhotoIntroEnabled) {
          toast(allow ? "已开启出片送达提醒" : "已跳过通知授权，直接进房");
        }
        onProceed();
      });
    });
  }

  function getThemeTarotTemplates(t) {
    const a = themeAssets(t);
    const { frontPhoto } = getThemeFinishedPhotoSpec(t);
    if (t.name === "九龙肉铺") {
      return [
        { img: "assets/s14_jiulong_cinema.jpg", cov: "", style: "真人电影大片", sub: "真场地原脸直出 · 实景主推" },
        { img: "assets/s14_jiulong_bjd.jpg", cov: "assets/cover_wxc_01_jiulong_02.webp", style: "立体公仔", sub: "3D 潮玩质感 · 自带电影字" },
        { img: "assets/s14_jiulong_y2k.jpg", cov: "assets/cover_wxc_01_jiulong_04.webp", style: "唯美漫改", sub: "35mm 复古港风氛围" },
        { img: "assets/s14_jiulong_q.jpg", cov: "assets/cover_wxc_01_jiulong_03.webp", style: "软萌 Q 版", sub: "手绘暗光显白合照" }
      ];
    }
    if (t.name === "1408") {
      return [
        { img: "assets/s14_1408_cinema.jpg", cov: "", style: "真人电影大片", sub: "真情酒店实景 · 原脸直出" },
        { img: "assets/s14_1408_bjd.jpg", cov: "assets/cover_dwc_01_1408_02.webp", style: "立体公仔", sub: "3D 潮玩质感" },
        { img: "assets/s14_1408_y2k.jpg", cov: "assets/cover_dwc_01_1408_04.webp", style: "唯美漫改", sub: "复古电影光影" },
        { img: "assets/s14_1408_q.jpg", cov: "assets/cover_dwc_01_1408_03.webp", style: "软萌 Q 版", sub: "手绘萌趣合照" }
      ];
    }
    if (t.name === "少年") {
      return [
        { img: "assets/s14_shaonian_cinema.jpg", cov: "", style: "真人电影大片", sub: "1997 校园实景 · 原脸直出" },
        { img: "assets/s14_shaonian_bjd.jpg", cov: "assets/cover_wxc_05_shaonian_02.webp", style: "立体公仔", sub: "3D 潮玩质感" },
        { img: "assets/s14_shaonian_y2k.jpg", cov: "assets/cover_wxc_05_shaonian_04.webp", style: "唯美漫改", sub: "怀旧胶片氛围" },
        { img: "assets/s14_shaonian_q.jpg", cov: "assets/cover_wxc_05_shaonian_03.webp", style: "软萌 Q 版", sub: "手绘萌趣合照" }
      ];
    }
    return [
      { img: "assets/s14_jiulong_cinema.jpg", cov: "", style: "真人电影大片", sub: "真场地实景 · 原脸直出" },
      { img: frontPhoto, cov: "", style: "立体公仔", sub: "3D 潮玩质感" },
      { img: "assets/s14_jiulong_y2k.jpg", cov: "", style: "唯美漫改", sub: "复古电影氛围" },
      { img: "assets/s14_jiulong_q.jpg", cov: "", style: "软萌 Q 版", sub: "通关解锁同款" }
    ];
  }

  function showDoorPhotoIntroSheet(onProceed) {
    const sess = curSession();
    const t = T(sess.theme);
    const tplCards = getThemeTarotTemplates(t).slice(0, 4);
    let activeIdx = 0;
    let done = false;
    let paused = false;
    let slideTimer = null;
    let finishTimer = null;
    const clearTimers = () => {
      if (slideTimer) { clearInterval(slideTimer); slideTimer = null; }
      if (finishTimer) { clearTimeout(finishTimer); finishTimer = null; }
    };
    const finish = () => {
      if (done) return;
      done = true;
      clearTimers();
      closeOv();
      onProceed();
    };
    const renderSpotlight = () => {
      const cur = tplCards[activeIdx] || tplCards[0];
      const thumbsHtml = tplCards.map((c, idx) => `
        <button type="button" class="v51-sp-thumb ${idx === activeIdx ? 'active' : ''}" data-sp-idx="${idx}">
          <img src="${c.img}" alt="${c.style}" />
          <span>${c.style}</span>
        </button>
      `).join("");
      overlay(`<div class="mask" data-di-skip style="background:rgba(6,10,8,.90);backdrop-filter:blur(14px);z-index:95"></div>
        <div class="v32-tarot-stage v51-spotlight-stage">
          <div class="v32-tarot-top">
            <span class="v32-tarot-kicker">✦ 《${t.name}》本场 4 款通关大片</span>
            <button type="button" class="v32-tarot-skip tap" data-di-skip>跳过 &rsaquo;</button>
          </div>
          <div class="v51-sp-center">
            <div class="v51-sp-frame" data-sp-pause>
              <img class="v51-sp-img" src="${cur.img}" alt="${t.name} ${cur.style}" />
              ${cur.cov ? `<img class="v51-sp-cov" src="${cur.cov}" alt="" />` : ""}
            </div>
            <div class="v51-sp-caption">
              <strong>${cur.style}</strong>
              <span>${cur.sub}</span>
            </div>
            <div class="v51-sp-thumbs">${thumbsHtml}</div>
          </div>
          <div class="v32-tarot-foot">
            ${paused
              ? `<div class="v32-tarot-sub">通关后即领门店高清原图 · 一键生成同款大片</div>
                 <button type="button" class="v32-tarot-go tap" data-di-skip>立即推门入场 &rsaquo;</button>`
              : `<div class="v33-auto-bar v34-auto-bar"><i></i></div>
                 <div class="v32-tarot-sub">通关即领高清原图 · 正在自动推门入场…</div>`}
          </div>
        </div>`);
      const root = getOvRoot();
      root.querySelectorAll("[data-di-skip]").forEach(btn => btn.addEventListener("click", finish));
      root.querySelectorAll("[data-sp-idx]").forEach(btn => {
        btn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          activeIdx = parseInt(btn.getAttribute("data-sp-idx"), 10) || 0;
          paused = true;
          clearTimers();
          renderSpotlight();
        });
      });
      const frame = root.querySelector("[data-sp-pause]");
      if (frame) {
        frame.addEventListener("click", (ev) => {
          ev.stopPropagation();
          paused = true;
          clearTimers();
          renderSpotlight();
        });
      }
    };
    renderSpotlight();
    slideTimer = setInterval(() => {
      if (paused || done) return;
      activeIdx = (activeIdx + 1) % tplCards.length;
      renderSpotlight();
    }, 1150);
    finishTimer = setTimeout(() => {
      if (!paused) finish();
    }, 3600);
  }

  function enterRoomWithDoor() {
    state.signed = true;
    state.signedAt = "刚刚";
    state._dropMePending = true;
    state.screen = "today";
    state.roomStage = "waiting";
    render();
    const scrEl = getScreenEl();
    const tm = curEntryTier(state);
    const sess = curSession();
    const t = T(sess.theme);
    playDoorEntrySequence(scrEl, tm, { sess, t, sigSrc: state.sigDataUrl });
    notifyHost();
  }

  function proceedAfterSubscribe() {
    enterRoomWithDoor();
  }


  const V56_GROUP_POSES = [
    { id: "snowfight",  name: "2027跨年实景", desc: "跨年限定 · 房间实景贴2027标签" },
    { id: "pyramid",    name: "叠罗汉",   desc: "3+2 叠叠乐合影 · 顶住别晃！" },
    { id: "lift_vip",   name: "C位托举",  desc: "全员托举主角 · 今天你最闪耀" },
    { id: "cheek_lean", name: "歪头贴贴", desc: "肩并肩歪头杀 · 软萌治愈系" },
    { id: "silly_face", name: "鬼脸搞怪", desc: "全员放飞抓拍 · 绝不正常站" },
    { id: "victory",    name: "通关比耶", desc: "全员起跳庆祝 · 智游通关大吉" }
  ];
  let _v56ActivePbPose = "snowfight";

  function enterV56LivePhotoBooth() {
    const scrEl = getScreenEl();
    if (!scrEl) return;
    _v56ActivePbPose = "snowfight";
    const normDock = scrEl.querySelector(".today-cold-dock");
    const floatBar = scrEl.querySelector(".room-float-bar");
    const ticker = scrEl.querySelector(".ball-ticker");
    const pbTop = scrEl.querySelector("#v56PbTopbar");
    const pbDock = scrEl.querySelector("#v56PbDock");
    if (normDock) { normDock.hidden = true; normDock.style.display = "none"; }
    if (floatBar) floatBar.style.opacity = "0";
    if (ticker) ticker.style.opacity = "0";
    const pbStage = scrEl.querySelector("#v59PbPosterStage");
    if (pbStage) pbStage.hidden = false;
    scrEl.classList.add("v61-pb-mode");
    if (pbTop) pbTop.hidden = false;
    if (pbDock) pbDock.hidden = false;
    setV56PhotoBoothPose("snowfight");
  }

  function exitV56LivePhotoBooth() {
    const scrEl = getScreenEl();
    if (!scrEl) return;
    const normDock = scrEl.querySelector(".today-cold-dock");
    const floatBar = scrEl.querySelector(".room-float-bar");
    const ticker = scrEl.querySelector(".ball-ticker");
    const pbTop = scrEl.querySelector("#v56PbTopbar");
    const pbDock = scrEl.querySelector("#v56PbDock");
    if (normDock) { normDock.hidden = false; normDock.style.display = ""; }
    if (floatBar) floatBar.style.opacity = "";
    if (ticker) ticker.style.opacity = "";
    const pbStage = scrEl.querySelector("#v59PbPosterStage");
    if (pbStage) pbStage.hidden = true;
    scrEl.classList.remove("v61-pb-mode");
    if (pbTop) pbTop.hidden = true;
    if (pbDock) pbDock.hidden = true;
    if (scrEl._ballCtrl && scrEl._ballCtrl.setPhotoBoothPose) scrEl._ballCtrl.setPhotoBoothPose(null);
  }

  function setV56PhotoBoothPose(poseId) {
    _v56ActivePbPose = poseId || "pyramid";
    const scrEl = getScreenEl();
    if (!scrEl) return;
    const pm = V56_GROUP_POSES.find(p => p.id === _v56ActivePbPose) || V56_GROUP_POSES[0];
    const stEl = scrEl.querySelector("#v56PbStatus");
    if (stEl) stEl.textContent = `✦ ${pm.name} · ${pm.desc}`;
    scrEl.querySelectorAll(".v56-pb-pose").forEach(b => {
      b.classList.toggle("active", b.getAttribute("data-act") === `pbpose:${_v56ActivePbPose}`);
    });
    if (scrEl._ballCtrl && scrEl._ballCtrl.setPhotoBoothPose) scrEl._ballCtrl.setPhotoBoothPose(_v56ActivePbPose);
  }

  function buildV56DomShotMarkup(shot) {
    const poseId = shot.poseId || "pyramid";
    const rawActors = (shot.actors || []).slice(0, 5);
    const meIdx = rawActors.findIndex(a => a && a.me);
    let actors = rawActors;
    if (meIdx >= 0 && rawActors.length > 1) {
      const meObj = rawActors[meIdx];
      const others = rawActors.filter((_, i) => i !== meIdx);
      actors = others.slice();
      actors.splice(Math.floor(rawActors.length / 2), 0, meObj);
    }

    // Always use the theme-matched costume pack (roomSpritePack); vary dynamic poses & mirror symmetry per actor!
    const spriteUrl = (pack, pose) => `room_module/assets/chibi_sprites_8x4/${pack}_${pose}.webp`;

    // Per-pose bespoke choreography: [leftPct, botPct, liftPx, rotDeg, zIdx, showShadow, spritePose, flipX, scale]
    const choreoMap = {
      snowfight: [
        [14,  7,  4,  11, 3, true,  "kick",  false, 0.98],
        [31,  5,  0,  -9, 4, true,  "run",   false, 1.00],
        [50, 14, 14,   4, 8, true,  "react", false, 1.14],
        [69,  5,  0,   9, 4, true,  "run",   true,  1.00],
        [86,  7,  4, -11, 3, true,  "kick",  true,  0.98],
      ],
      pyramid: [
        [15,  5,  0,  7, 2, true,  "run",   false, 0.96],
        [34,  5,  0,  5, 3, true,  "react", false, 0.98],
        [50, 24,  2,  0, 8, false, "react", false, 1.12],
        [66,  5,  0, -5, 3, true,  "react", true,  0.98],
        [85,  5,  0, -7, 2, true,  "run",   true,  0.96],
      ],
      lift_vip: [
        [16,  5,  0,  9, 2, true,  "react", false, 0.95],
        [34,  6,  2,  5, 3, true,  "react", false, 0.98],
        [50, 26,  4,  0, 8, false, "react", false, 1.14],
        [66,  6,  2, -5, 3, true,  "react", true,  0.98],
        [84,  5,  0, -9, 2, true,  "react", true,  0.95],
      ],
      cheek_lean: [
        [17,  6,  0, 12, 2, true,  "idle",  false, 0.97],
        [33,  6,  0,  7, 4, true,  "idle",  false, 1.00],
        [50,  7,  2,  0, 8, true,  "react", false, 1.10],
        [67,  6,  0, -7, 4, true,  "idle",  true,  1.00],
        [83,  6,  0, -12,2, true,  "idle",  true,  0.97],
      ],
      silly_face: [
        [14,  8,  6, -12, 3, true, "run",   true,  0.98],
        [32,  6,  2,  10, 4, true, "kick",  false, 1.00],
        [50, 14, 10,  -8, 8, true, "react", false, 1.12],
        [68,  6,  2, -10, 4, true, "kick",  true,  1.00],
        [86,  8,  6,  12, 3, true, "run",   false, 0.98],
      ],
      victory: [
        [15,  9, 10, -7, 2, true,  "kick",  false, 0.96],
        [32, 12, 14, -4, 4, true,  "react", false, 1.00],
        [50, 17, 18,  0, 8, true,  "react", false, 1.14],
        [68, 12, 14,  4, 4, true,  "react", true,  1.00],
        [85,  9, 10,  7, 2, true,  "kick",  true,  0.96],
      ]
    };
    const choreo = choreoMap[poseId] || choreoMap.pyramid;

    const actorLayers = actors.map((a, idx) => {
      const [leftPct, botPct, liftPx, rotDeg, zIdx, showShadow, spPose, flipX, sc] = choreo[idx] || choreo[0];
      const pack = a.spritePack || "chaiqian";
      const bodySrc = spriteUrl(pack, spPose);
      const isCrown = (idx === 2 && (poseId === "pyramid" || poseId === "lift_vip"));
      const fxHtml = isCrown ? `<span class="v58-ds-crown v79-crown">👑</span>` : "";
      const shScale = Math.max(0.46, 1 - liftPx / 75).toFixed(2);
      const bodyFlipStyle = flipX ? ' style="transform:scaleX(-1);"' : '';
      return `
        <div class="v56-ds-actor v79-actor ${a.me ? "is-me" : ""}" style="left:${leftPct}%;bottom:${botPct}%;z-index:${zIdx};">
          <div class="v56-ds-body-wrap v79-body-wrap" style="transform:translateY(-${liftPx}px) rotate(${rotDeg}deg) scale(${sc});">
            ${fxHtml}
            <img class="xmas-pol-hat" src="assets/deco_ny_chibi_hat_240.png" alt="" />
            <div class="v56-ds-head v79-head ${a.me ? "me" : (a.lv >= 4 ? "gold" : "")}">
              <img src="${a.avaSrc}" alt="${a.disp}" />
            </div>
            <img class="v56-ds-body v79-body"${bodyFlipStyle} src="${bodySrc}" alt="" />
          </div>
          ${showShadow ? `<span class="v56-ds-shadow" style="transform:scale(${shScale});"></span>` : ''}
          <span class="v56-ds-nick v79-nick ${a.me ? "me" : ""}">${a.disp}</span>
        </div>`;
    }).join("");

    const posterSrc = shot.poster || shot.bg;
    const roomFloorSrc = shot.roomBg || "room_module/assets/themes/17_九龙肉铺/04_2.5D房间内景.webp";
    const tName = shot.theme || "";
    const mascotSrc = tName.includes("1408")
      ? "assets/npc_3d_sit_1408.png"
      : (tName.includes("青川") ? "assets/npc_3d_sit_qingchuan.png"
        : (tName.includes("九龙") ? "assets/npc_3d_sit_jiulong.png" : "assets/uu_peek_real.png"));
    const poseIcons = { snowfight: "🎇", pyramid: "🗼", lift_vip: "👑", cheek_lean: "💕", silly_face: "👻", victory: "🎉" };
    const poseIco = poseIcons[poseId] || "✨";
    // STRICT UPPER SKY SAFE ZONE (top 11%..26%): NEVER overlaps any chibi face!
    const poseSceneFx = {
      snowfight: `
        <div class="v76-pol-spot xmas-snow-spot"></div>
        <span class="v76-pol-sticker st-xmas" style="top:13%;left:4%;transform:rotate(-5deg);">🎆 2027 跨年狂欢!</span>
        <span class="v76-pol-sticker st-ice" style="top:13%;right:4%;transform:rotate(5deg);">✨ 2027限定</span>
        <span class="xmas-pol-snowball sb-l" style="top:29%;left:24%;width:15px;height:15px;transform:rotate(-16deg);"></span>
        <span class="xmas-pol-snowball sb-r" style="top:27%;right:22%;width:17px;height:17px;transform:rotate(14deg);"></span>
        <span class="xmas-pol-snowball sb-l" style="top:41%;left:39%;width:12px;height:12px;transform:rotate(-8deg);"></span>
        <span class="xmas-pol-snowball sb-r" style="top:42%;right:36%;width:13px;height:13px;transform:rotate(12deg);"></span>
        <span class="xmas-pol-burst" style="top:25%;left:50%;font-size:15px;">❄️</span>
        <span class="xmas-pol-burst" style="top:35%;left:12%;font-size:13px;">❅</span>
        <span class="xmas-pol-burst" style="top:34%;right:11%;font-size:14px;">❆</span>`,
      pyramid: `
        <div class="v76-pol-spot warm"></div>
        <span class="v76-pol-sticker st-dark" style="top:13%;left:4%;transform:rotate(-6deg);">💧 顶住别晃!</span>
        <span class="v76-pol-sticker st-gold" style="top:13%;right:4%;transform:rotate(5deg);">✨ 稳坐 C 位</span>
        <span class="v76-pol-float" style="top:25%;left:13%;font-size:13px;">✧</span>
        <span class="v76-pol-float" style="top:25%;right:13%;font-size:14px;">✦</span>`,
      lift_vip: `
        <div class="v76-pol-beam"></div>
        <span class="v76-pol-sticker st-mint" style="top:13%;left:4%;transform:rotate(-5deg);">🙌 大佬带飞!</span>
        <span class="v76-pol-sticker st-gold" style="top:13%;right:4%;transform:rotate(5deg);">👑 全场 MVP</span>
        <span class="v76-pol-float" style="top:26%;left:14%;font-size:14px;">✦</span>
        <span class="v76-pol-float" style="top:26%;right:14%;font-size:15px;">★</span>`,
      cheek_lean: `
        <div class="v76-pol-spot pink"></div>
        <span class="v76-pol-sticker st-pink" style="top:13%;left:4%;transform:rotate(-5deg);">💕 贴贴~ ♡</span>
        <span class="v76-pol-float" style="top:14%;right:8%;font-size:17px;">🩷</span>
        <span class="v76-pol-float" style="top:25%;left:16%;font-size:14px;">💕</span>
        <span class="v76-pol-float" style="top:25%;right:16%;font-size:13px;">✦</span>`,
      silly_face: `
        <div class="v76-pol-spot eerie"></div>
        <span class="v76-pol-sticker st-dark" style="top:13%;left:4%;transform:rotate(-6deg);">👻 救命!! 别拍我</span>
        <span class="v76-pol-float" style="top:13%;right:7%;font-size:20px;">👻</span>
        <span class="v76-pol-float" style="top:25%;left:12%;font-size:15px;">⚡</span>
        <span class="v76-pol-float" style="top:25%;right:14%;font-size:14px;">💢</span>`,
      victory: `
        <div class="v76-pol-spot mint"></div>
        <div class="v76-pol-confetti"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
        <span class="v76-pol-sticker st-mint" style="top:13%;left:4%;transform:rotate(-5deg);">🎉 一次通关!</span>
        <span class="v76-pol-stamp" style="top:13%;right:4%;">PASS · 完美通关</span>`
    }[poseId] || "";
    return `
      <div class="v56-dom-shot v63-polaroid-card v76-pol-card">
        <div class="v63-pol-photo v76-pol-photo">
          <img class="v63-pol-floor" src="${roomFloorSrc}" alt="${shot.theme}" />
          <div class="v63-pol-floor-vig"></div>
          ${poseSceneFx}
          <img class="v79-pol-mascot" src="${mascotSrc}" alt="" />
          <div class="v76-pol-hud" aria-hidden="true">
            <span class="v76-pol-brand">ZHIYOU · 智游实景</span>
            <span class="v76-pol-date">'26 12 24</span>
          </div>
          <div class="v56-ds-stage v63-pol-stage">${actorLayers}</div>
        </div>
        <div class="v63-pol-caption v76-pol-caption">
          <div class="v63-pol-cap-meta">
            <img class="v63-pol-mini-poster" src="${posterSrc}" alt="${shot.theme} 海报" />
            <div class="v63-pol-cap-l">
              <strong>${shot.theme}</strong>
              <span>${shot.store} · ${shot.time}场</span>
            </div>
          </div>
          <div class="v76-pol-cap-r">
            <span class="v63-pol-tag">${poseIco} ${shot.poseName}</span>
            <span class="v76-pol-no">COLLECTOR · NO.01</span>
          </div>
        </div>
      </div>`;
  }

  window.__zyTriggerNYFireworkPhoto = function() {
    const sess = curSession(), t = T(sess.theme), st = getStore(sess.store);
    const scrEl = getScreenEl();
    const bgImg = scrEl && scrEl.querySelector(".today-imm-bg");
    const cv = scrEl && scrEl.querySelector("canvas");
    const a = themeAssets(t);
    const roomBgSrc = (a && a.room25D) || (bgImg && bgImg.getAttribute("src")) || "room_module/assets/themes/17_九龙肉铺/04_2.5D房间内景.webp";

    // Shutter flash
    const flash = scrEl && scrEl.querySelector(".ball-flash");
    if (flash) {
      flash.style.background = "rgba(255,255,255,0.88)";
      flash.style.opacity = "1";
      setTimeout(() => { flash.style.opacity = "0"; flash.style.background = ""; }, 220);
    }

    // V26.38: Mathematically center ALL sparkler-holding characters + big sky fireworks in crisp 800x600 (4:3) frame!
    let liveCanvasUrl = "";
    let compositeReady = false;
    if (cv && cv.width > 0 && cv.height > 0) {
      try {
        const outW = 800, outH = 600;
        const comp = document.createElement("canvas");
        comp.width = outW; comp.height = outH;
        const cctx = comp.getContext("2d");
        cctx.fillStyle = "#141010";
        cctx.fillRect(0, 0, outW, outH);

        const scrRect = scrEl.getBoundingClientRect();
        const cvRect = cv.getBoundingClientRect();
        const sW = scrRect.width || 390;
        const sH = scrRect.height || 844;

        // Compute exact bounding box of ALL characters in screen coordinates
        const focus = (typeof window.__ZY_GET_SNAP_FOCUS === "function") ? window.__ZY_GET_SNAP_FOCUS() : null;
        let fx = sW * 0.50, fy = sH * 0.64;
        let cropW = sW * 0.96;
        if (focus && focus.W > 0 && focus.H > 0) {
          const toScrX = (lx) => (cvRect.left - scrRect.left) + (lx / focus.W) * cvRect.width;
          const toScrY = (ly) => (cvRect.top - scrRect.top) + (ly / focus.H) * cvRect.height;
          const sxMin = toScrX(focus.minX), sxMax = toScrX(focus.maxX);
          const syMin = toScrY(focus.minY), syMax = toScrY(focus.maxY);
          const grpW = Math.max(180, sxMax - sxMin);
          cropW = Math.max(sW * 0.80, Math.min(sW, grpW * 1.18));
          fx = (sxMin + sxMax) / 2;
          fy = (syMin + syMax) / 2;
        }
        const cropH = cropW * (outH / outW);
        // Place group center DEAD CENTER horizontally (50%) and golden-centered vertically (66% down so sky fireworks shine above!)
        const cropX = Math.max(0, Math.min(sW - cropW, fx - cropW * 0.50));
        const cropY = Math.max(0, Math.min(sH - cropH, fy - cropH * 0.62));
        const mapX = (x) => (x - cropX) * (outW / cropW);
        const mapY = (y) => (y - cropY) * (outH / cropH);
        const mapS = (v) => v * (outW / cropW);

        if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
          const bgR = bgImg.getBoundingClientRect();
          cctx.drawImage(bgImg, mapX(bgR.left - scrRect.left), mapY(bgR.top - scrRect.top), mapS(bgR.width), mapS(bgR.height));
        }
        // V26.40: Render 3 COMPLETE 360° blooming golden & crimson fireworks cleanly inside the upper sky (NEVER clipped tails!)
        const drawFullBloomFirework = (cx, cy, maxR, pal) => {
          cctx.save();
          cctx.globalCompositeOperation = "lighter";
          // Warm atmospheric burst halo
          const halo = cctx.createRadialGradient(cx, cy, 4, cx, cy, maxR * 1.15);
          halo.addColorStop(0, "rgba(255, 252, 224, 0.58)");
          halo.addColorStop(0.32, pal.halo);
          halo.addColorStop(1, "rgba(255, 110, 30, 0)");
          cctx.fillStyle = halo;
          cctx.beginPath(); cctx.arc(cx, cy, maxR * 1.15, 0, Math.PI * 2); cctx.fill();

          // Outer 360° weeping chrysanthemum filaments (complete full circle!)
          const rays = pal.rays || 64;
          for (let i = 0; i < rays; i++) {
            const ang = (i / rays) * Math.PI * 2 + (i % 3) * 0.025;
            const len = maxR * (0.72 + ((i * 37) % 100) / 340);
            const droop = len * 0.20;
            const ex = cx + Math.cos(ang) * len;
            const ey = cy + Math.sin(ang) * len + droop;
            const mx = cx + Math.cos(ang) * len * 0.54;
            const my = cy + Math.sin(ang) * len * 0.54 + droop * 0.25;

            const grad = cctx.createLinearGradient(cx, cy, ex, ey);
            grad.addColorStop(0, "rgba(255,250,220,0.08)");
            grad.addColorStop(0.45, pal.mid);
            grad.addColorStop(1, pal.tip);
            cctx.strokeStyle = grad;
            cctx.lineWidth = (i % 3 === 0) ? 2.1 : 1.35;
            cctx.lineCap = "round";
            cctx.beginPath();
            cctx.moveTo(cx + Math.cos(ang) * (maxR * 0.10), cy + Math.sin(ang) * (maxR * 0.10));
            cctx.quadraticCurveTo(mx, my, ex, ey);
            cctx.stroke();

            // Sparkling bright star tip at outer ring
            cctx.fillStyle = "#FFFDF4";
            cctx.beginPath(); cctx.arc(ex, ey, (i % 4 === 0) ? 2.4 : 1.5, 0, Math.PI * 2); cctx.fill();
          }

          // Inner dense champagne pistil ring
          const coreRays = 32;
          for (let i = 0; i < coreRays; i++) {
            const ang = (i / coreRays) * Math.PI * 2 + 0.08;
            const len = maxR * (0.34 + ((i * 53) % 100) / 500);
            const ex = cx + Math.cos(ang) * len;
            const ey = cy + Math.sin(ang) * len + len * 0.08;
            cctx.strokeStyle = pal.core;
            cctx.lineWidth = 1.5;
            cctx.beginPath();
            cctx.moveTo(cx, cy);
            cctx.lineTo(ex, ey);
            cctx.stroke();
            cctx.fillStyle = "#FFFFFF";
            cctx.beginPath(); cctx.arc(ex, ey, 1.4, 0, Math.PI * 2); cctx.fill();
          }
          cctx.restore();
        };

        // 3 complete full-circle blooms framed strictly inside upper sky (y=22%..28%) above characters
        drawFullBloomFirework(outW * 0.21, outH * 0.25, 112, {
          halo: "rgba(255, 185, 65, 0.28)", mid: "rgba(255, 206, 92, 0.78)", tip: "rgba(255, 248, 214, 0.96)", core: "rgba(255, 244, 198, 0.85)", rays: 58
        });
        drawFullBloomFirework(outW * 0.51, outH * 0.22, 134, {
          halo: "rgba(255, 110, 75, 0.26)", mid: "rgba(255, 166, 86, 0.82)", tip: "rgba(255, 232, 152, 0.98)", core: "rgba(255, 250, 224, 0.90)", rays: 68
        });
        drawFullBloomFirework(outW * 0.80, outH * 0.26, 108, {
          halo: "rgba(255, 196, 80, 0.26)", mid: "rgba(255, 220, 112, 0.80)", tip: "rgba(255, 252, 232, 0.96)", core: "rgba(255, 242, 192, 0.85)", rays: 54
        });

        cctx.drawImage(cv, 0, 0, cv.width, cv.height, mapX(cvRect.left - scrRect.left), mapY(cvRect.top - scrRect.top), mapS(cvRect.width), mapS(cvRect.height));
        liveCanvasUrl = comp.toDataURL("image/jpeg", 0.93);
        compositeReady = true;
      } catch (e) {
        try { liveCanvasUrl = cv.toDataURL("image/png"); } catch (e2) { liveCanvasUrl = ""; }
      }
    }

    setTimeout(() => {
      overlay(`<div class="mask" data-gp-close style="background:rgba(4,9,6,0.84);backdrop-filter:blur(12px);z-index:98"></div>
        <div class="v53-gp-modal v56-cap-modal">
          <div class="v53-gp-head">
            <div>
              <strong>2027 跨年房间实景 · 已定格</strong>
              <span>真实候场房间画面已拍好（本场拍一次就够啦）</span>
            </div>
            <button type="button" class="v53-gp-x tap" data-gp-close aria-label="关闭">×</button>
          </div>
          <div class="ny-real-room-pol ny-polaroid-v2639" style="background:#FFFDF9;border-radius:14px;padding:10px 10px 14px;box-shadow:0 16px 38px rgba(0,0,0,0.48),inset 0 0 0 1px rgba(16,26,20,0.08);margin:4px 0 10px;">
            <div class="ny-rrp-stage" style="position:relative;width:100%;aspect-ratio:4/3;border-radius:8px;overflow:hidden;border:1px solid rgba(16,26,20,0.12);background:#141010;">
              ${compositeReady ? `<img class="ny-rrp-live" src="${liveCanvasUrl}" alt="全员手拿烟花" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block;" />` : `<img class="ny-rrp-bg" src="${roomBgSrc}" alt="${t.name} 房间实景" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;" />${liveCanvasUrl ? `<img class="ny-rrp-live" src="${liveCanvasUrl}" alt="全员手拿烟花" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;" />` : ""}`}
              <div style="position:absolute;left:8px;right:8px;top:8px;z-index:5;display:flex;justify-content:space-between;align-items:center;pointer-events:none;">
                <span style="padding:2px 8px;border-radius:999px;background:rgba(12,14,14,0.58);color:#FFF8E8;font-size:9px;font-weight:800;letter-spacing:0.04em;backdrop-filter:blur(4px);">ZHIYOU · 2027跨年</span>
                <span style="padding:2px 7px;border-radius:999px;background:rgba(12,14,14,0.58);color:#FFE299;font-size:9px;font-weight:800;font-family:monospace;backdrop-filter:blur(4px);">'26 12 31</span>
              </div>
            </div>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:11px;padding:0 3px 8px;">
              <div style="display:flex;align-items:center;gap:8px;min-width:0;">
                <img src="${(a && a.poster) || roomBgSrc.replace('04_2.5D房间内景.webp','01_海报.jpg')}" alt="" style="width:28px;height:36px;border-radius:5px;object-fit:cover;flex-shrink:0;border:1px solid rgba(16,26,20,0.12);" />
                <div style="min-width:0;text-align:left;">
                  <div style="font-size:14px;font-weight:900;color:#141A16;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">《${t.name}》</div>
                  <div style="font-size:10px;font-weight:700;color:#6E7D75;margin-top:2px;">2026.12.31 · ${st.short} · ${sess.time}场</div>
                </div>
              </div>
              <div style="display:flex;flex-direction:column;align-items:flex-end;gap:2.5px;flex-shrink:0;">
                <span style="padding:2.5px 9px;border-radius:999px;background:linear-gradient(135deg,#FFF2EE,#FFE6E2);border:1px solid #F4B4B8;color:#C81E27;font-size:10px;font-weight:900;">2027 跨年纪念</span>
                <span style="font-size:8.5px;font-weight:800;color:#9BA8A1;letter-spacing:0.1em;">ZHIYOU · NO.01</span>
              </div>
            </div>
            <div style="border-top:1px dashed rgba(20,26,22,0.13);padding-top:8px;text-align:center;font-size:11px;font-weight:700;color:#3B4640;letter-spacing:0.03em;line-height:1.45;">
              ✦ 把尖叫留在 2026，和搭子接住 2027 第一场烟花
            </div>
          </div>
          <div class="v53-gp-acts">
            <button type="button" class="v53-gp-btn sec tap" data-gp-close style="text-align:center;justify-content:center;">关闭</button>
            <button type="button" class="v53-gp-btn pri tap" data-gp-keep>✓ 保存到成品库</button>
          </div>
        </div>`);

      const root = getOvRoot();
      root.querySelectorAll("[data-gp-close]").forEach(el => el.addEventListener("click", () => {
        closeOv();
      }));
      const keepBtn = root.querySelector("[data-gp-keep]");
      if (keepBtn) {
        keepBtn.addEventListener("click", () => {
          if (typeof window.ZY_ROOM_HOOKS.onSaveRoomGroupPhoto === "function") {
            window.ZY_ROOM_HOOKS.onSaveRoomGroupPhoto({
              img: roomBgSrc,
              poseName: "2027跨年实景",
              theme: `${t.name}·2027跨年`,
              store: st.short,
              time: sess.time
            });
          }
          closeOv();
          toast("✓ 「2027 跨年房间实景」已收入成品库");
        });
      }
    }, 180);
  };

  function captureV56LivePhotoBooth() {
    const sess = curSession(), t = T(sess.theme), st = getStore(sess.store);
    const scrEl = getScreenEl();
    const bgImg = scrEl && scrEl.querySelector(".today-imm-bg");
    const ctrl = scrEl && scrEl._ballCtrl;
    const pm = V56_GROUP_POSES.find(p => p.id === _v56ActivePbPose) || V56_GROUP_POSES[0];

    // Trigger bright shutter flash on live room!
    const flash = scrEl && scrEl.querySelector(".ball-flash");
    if (flash) {
      flash.style.background = "rgba(255,255,255,0.88)";
      flash.style.opacity = "1";
      setTimeout(() => { flash.style.opacity = "0"; flash.style.background = ""; }, 220);
    }

    const a = themeAssets(t);
    const actors = (ctrl && ctrl.getActorsDomSnapshot) ? ctrl.getActorsDomSnapshot(_v56ActivePbPose) : [];
    const roomBgSrc = (a && a.room25D) || (bgImg && bgImg.getAttribute("src")) || "room_module/assets/themes/17_九龙肉铺/04_2.5D房间内景.webp";
    const posterSrc = (a && a.poster) || roomBgSrc;
    const bgSrc = posterSrc;
    const shotData = {
      bg: posterSrc,
      roomBg: roomBgSrc,
      poster: posterSrc,
      actors,
      poseId: _v56ActivePbPose,
      poseName: pm.name,
      theme: t.name,
      store: st.short,
      time: sess.time
    };

    setTimeout(() => {
      overlay(`<div class="mask" data-gp-close style="background:rgba(4,9,6,0.84);backdrop-filter:blur(12px);z-index:98"></div>
        <div class="v53-gp-modal v56-cap-modal">
          <div class="v53-gp-head">
            <div>
              <strong>拍摄完成 · ${pm.name}</strong>
              <span>全员 ${actors.length} 人已定格，可保存或重新摆拍</span>
            </div>
            <button type="button" class="v53-gp-x tap" data-gp-close aria-label="关闭">×</button>
          </div>
          <div class="v53-gp-frame v56-dom-frame">${buildV56DomShotMarkup(shotData)}</div>
          <div class="v53-gp-acts">
            <button type="button" class="v53-gp-btn sec tap" data-gp-retake>↺ 重拍换动作</button>
            <button type="button" class="v53-gp-btn pri tap" data-gp-keep>✓ 保存到成品库</button>
          </div>
        </div>`);

      const root = getOvRoot();
      root.querySelectorAll("[data-gp-close]").forEach(el => el.addEventListener("click", () => {
        closeOv();
        exitV56LivePhotoBooth();
      }));
      const retakeBtn = root.querySelector("[data-gp-retake]");
      if (retakeBtn) retakeBtn.addEventListener("click", () => { closeOv(); });
      const keepBtn = root.querySelector("[data-gp-keep]");
      if (keepBtn) {
        keepBtn.addEventListener("click", () => {
          if (typeof window.ZY_ROOM_HOOKS.onSaveRoomGroupPhoto === "function") {
            window.ZY_ROOM_HOOKS.onSaveRoomGroupPhoto({
              img: bgSrc,
              poseShot: shotData,
              poseName: pm.name,
              theme: `${t.name}·${pm.name}`,
              store: st.short,
              time: sess.time
            });
          }
          closeOv();
          exitV56LivePhotoBooth();
          toast(`✓ 「${pm.name}」候场合影已收入成品库`);
        });
      }
    }, 180);
  }

  function doAct(k) {
    if (k === "sign") {
      if (!state.sigDataUrl) state.sigDataUrl = makeDemoSigDataUrl(state.who);
      if (state.subPromptEnabled) {
        showSubscribeSheet(proceedAfterSubscribe);
      } else {
        proceedAfterSubscribe();
      }
      return;
    }
    if (k === "sigclear") {
      state.sigDataUrl = "";
      const scrEl = getScreenEl();
      const cv = scrEl && scrEl.querySelector(".sig-canvas");
      const ph = scrEl && scrEl.querySelector(".sig-ph");
      if (cv) {
        const ctx = cv.getContext("2d");
        ctx.clearRect(0, 0, cv.width, cv.height);
      }
      if (ph) ph.hidden = false;
      toast("已清空签名，请重签");
      return;
    }
    if (k === "openmyprofile") {
      if (typeof window.ZY_ROOM_HOOKS.onOpenProfile === "function") {
        window.ZY_ROOM_HOOKS.onOpenProfile({ peer: { me: true, nick: curEntryTier(state).playerName }, targetView: "journey", state, session: curSession() });
      }
      return;
    }
    if (k === "peersheet") {
      const sess = curSession(), peers = buildRoomPeers(state);
      const rows = peers.map((p, idx) => {
        const ava = (typeof peerAvaUrl === "function" ? peerAvaUrl(p.nick || p.disp) : "") || "room_module/assets/avatars/av_yemaozi.jpg";
        const lv = p.lv || p.level || (p.me ? 4 : Math.max(1, 4 - idx));
        return `<button type="button" class="v66-pr-row tap" data-peer-idx="${idx}">
          <div class="v66-pr-l">
            <img src="${ava}" alt="${p.disp}" />
            <div><strong>${p.disp}${p.me ? "（我）" : ""}</strong><span>LV.${lv} · ${p.me ? "本场本人" : "同场队友"}</span></div>
          </div>
          <span class="v66-pr-go">看主页 ›</span>
        </button>`;
      }).join("");
      overlay(`<div class="mask" data-pr-close style="background:rgba(4,9,6,0.72);backdrop-filter:blur(8px);z-index:96"></div>
        <div class="v66-pr-sheet">
          <div class="v66-pr-hd"><strong>本场队友（${peers.length}人）</strong><button type="button" class="v66-pr-x tap" data-pr-close>×</button></div>
          <div class="v66-pr-list">${rows}</div>
        </div>`);
      const root = getOvRoot();
      root.querySelectorAll("[data-pr-close]").forEach(el => el.addEventListener("click", closeOv));
      root.querySelectorAll("[data-peer-idx]").forEach(btn => btn.addEventListener("click", () => {
        const p = peers[Number(btn.getAttribute("data-peer-idx"))];
        closeOv();
        if (p && typeof window.ZY_ROOM_HOOKS.onOpenPeerProfile === "function") {
          window.ZY_ROOM_HOOKS.onOpenPeerProfile(p, state, sess);
        }
      }));
      return;
    }
    if (k === "protolook") {
      protoLookSheet();
      return;
    }
    if (k.startsWith("npcview:")) {
      openRoomNpcViewer(+k.slice(8) || 0);
      return;
    }
    if (k === "roomgroupphoto") {
      enterV56LivePhotoBooth();
      return;
    }
    if (k === "togglebrawl") {
      const scrEl = getScreenEl();
      const dr = scrEl && scrEl.querySelector("#v76BrawlDrawer");
      const tg = scrEl && scrEl.querySelector("#v76BrawlToggle");
      if (dr) {
        const opening = dr.hidden;
        dr.hidden = !opening;
        if (tg) tg.classList.toggle("active", opening);
        const bw = scrEl && scrEl.querySelector("#xmasBrawlWrap");
        if (bw) bw.classList.toggle("drawer-open", opening);
      }
      return;
    }
    if (k === "exitphotobooth") {
      exitV56LivePhotoBooth();
      return;
    }
    if (k.startsWith("pbpose:")) {
      setV56PhotoBoothPose(k.slice(7));
      return;
    }
    if (k === "pbcapture") {
      captureV56LivePhotoBooth();
      return;
    }
    if (k.startsWith("roombrawl:")) {
      const cmd = k.slice(10);
      const scrEl = getScreenEl();
      if (scrEl && scrEl._ballCtrl && scrEl._ballCtrl.doBrawlCmd) {
        scrEl._ballCtrl.doBrawlCmd(cmd);
      }
      return;
    }
    if (k === "gohome") {
      if (typeof window.ZY_ROOM_HOOKS.onBackHome === "function") {
        window.ZY_ROOM_HOOKS.onBackHome({ state, session: curSession() });
        return;
      }
      overlay(`<div class="mask" data-close></div>
        <div class="modal">
          <div class="mb">
            <div class="t15 b">返回主 Demo 首页（对接挂点）</div>
            <div class="t12 c2" style="line-height:1.6">当前为「进房签协议 → 房内玩游戏」独立交付包。合并入小月主 Demo 时，覆盖 <code>window.ZY_ROOM_HOOKS.onBackHome</code> 即可直跳首页。</div>
          </div>
          <div class="mf">
            <span class="tap" data-close style="color:#5B7464">继续留在房间</span>
            <span class="tap" data-act="backnotice" style="color:#0B8236">回到签协议页</span>
          </div>
        </div>`);
      return;
    }
    if (k === "goendedphoto") {
      if (typeof window.ZY_ROOM_HOOKS.onSessionEndedGoPhoto === "function") {
        window.ZY_ROOM_HOOKS.onSessionEndedGoPhoto({ state, session: curSession() });
        return;
      }
      toast("已触发：跳转修图工坊");
      return;
    }
    if (k.startsWith("openprofile:")) {
      const targetView = k.slice(12) || "journey";
      closeOv();
      if (typeof window.ZY_ROOM_HOOKS.onOpenProfile === "function") {
        window.ZY_ROOM_HOOKS.onOpenProfile({ targetView, state, session: curSession() });
        return;
      }
      toast("即将跳转我的主页");
      return;
    }
    if (k === "goendedjourney") {
      if (typeof window.ZY_ROOM_HOOKS.onSessionEndedGoJourney === "function") {
        window.ZY_ROOM_HOOKS.onSessionEndedGoJourney({ state, session: curSession() });
        return;
      }
      toast("已触发：跳转我的旅程");
      return;
    }
    if (k === "backnotice") {
      closeOv();
      state.screen = "notice";
      state.roomStage = "waiting";
      render();
      return;
    }
  }

  function getMountEl() {
    return document.getElementById("zyRoomMount");
  }
  function isMountedOpen() {
    const m = getMountEl();
    return Boolean(m && m.classList.contains("open"));
  }
  function ensureMountVisible() {
    const m = getMountEl();
    if (m && !m.classList.contains("open")) m.classList.add("open");
  }
  function notifyHost() {
    if (typeof window.ZY_ROOM_HOOKS.onStateChange === "function") {
      try {
        window.ZY_ROOM_HOOKS.onStateChange({
          open: isMountedOpen(),
          state,
          session: curSession(),
          peersCount: buildRoomPeers(state).length
        });
      } catch (e) {}
    }
  }

  function syncTopBar() {
    const selTheme = document.getElementById("zyThemeSel");
    if (selTheme && selTheme.value !== state.themeName) selTheme.value = state.themeName;
    const selTier = document.getElementById("zyTierSel");
    if (selTier && selTier.value !== state.entryTier) selTier.value = state.entryTier;
    const opened = isMountedOpen();
    document.querySelectorAll("[data-nav-step]").forEach(btn => {
      const s = btn.getAttribute("data-nav-step");
      const active = opened && ((s === "notice" && state.screen === "notice")
        || (s === "waiting" && state.screen === "today" && state.roomStage === "waiting")
        || (s === "ended" && state.screen === "today" && state.roomStage === "ended"));
      btn.classList.toggle("on", active);
    });
    const subBtn = document.getElementById("zySubToggleBtn");
    if (subBtn) {
      subBtn.classList.toggle("toggle-on", state.subPromptEnabled);
      subBtn.textContent = state.subPromptEnabled ? "订阅弹窗：开" : "订阅弹窗：关";
    }
    const doorPvBtn = document.getElementById("zyDoorPhotoToggleBtn");
    if (doorPvBtn) {
      doorPvBtn.classList.toggle("toggle-on", state.doorPhotoIntroEnabled);
      doorPvBtn.textContent = state.doorPhotoIntroEnabled ? "推门前大片过场：开" : "推门前大片过场：关";
    }
  }

  function openRoomModule(step, opts) {
    opts = opts || {};
    if (opts.themeName) {
      const matched = TH.find(t => t.name === opts.themeName);
      if (matched) state.themeName = matched.name;
    }
    if (opts.entryTier && TIER_META[opts.entryTier]) {
      state.entryTier = opts.entryTier;
      state.who = (opts.entryTier === "new0") ? "none" : ((opts.entryTier === "lv1" || opts.entryTier === "lv2") ? "first" : "vet");
    }
    ensureMountVisible();
    closeOv();
    const s = step || "notice";
    if (s === "notice") {
      state.screen = "notice";
      state.roomStage = "waiting";
      render();
    } else if (s === "door") {
      if (!state.sigDataUrl) state.sigDataUrl = makeDemoSigDataUrl(state.who);
      enterRoomWithDoor();
    } else if (s === "waiting") {
      if (!state.sigDataUrl) state.sigDataUrl = makeDemoSigDataUrl(state.who);
      state.signed = true;
      state.screen = "today";
      state.roomStage = "waiting";
      render();
    } else if (s === "ended") {
      // V20.20: No redundant post-game archive screen (players scan offline QR for scratch-off lottery)
      state.signed = true;
      state.roomStage = "ended";
      closeRoomModule();
      if (typeof window.ZY_ROOM_HOOKS.onBackHome === "function") {
        window.ZY_ROOM_HOOKS.onBackHome({ state, session: curSession() });
      }
      return;
    } else {
      render();
    }
    notifyHost();
  }

  function closeRoomModule() {
    closeOv();
    const scrEl = getScreenEl();
    if (scrEl) cleanupRoomBallStages(scrEl);
    const m = getMountEl();
    if (m) m.classList.remove("open");
    syncTopBar();
    notifyHost();
  }

  function initTopBar() {
    const selTheme = document.getElementById("zyThemeSel");
    if (selTheme) {
      selTheme.innerHTML = TH.map(t => `<option value="${t.name}">${String(t.index).padStart(2,"0")}. ${t.name}（${t.category}）</option>`).join("");
      selTheme.value = state.themeName;
      selTheme.addEventListener("change", () => {
        state.themeName = selTheme.value;
        ensureMountVisible();
        render();
        if (state.screen === "today" && state.roomStage === "waiting") {
          const sess = curSession();
          playDoorEntrySequence(getScreenEl(), curEntryTier(state), { sess, t: T(sess.theme), sigSrc: state.sigDataUrl });
        }
        notifyHost();
      });
    }
    const selTier = document.getElementById("zyTierSel");
    if (selTier) {
      selTier.value = state.entryTier;
      selTier.addEventListener("change", () => {
        state.entryTier = selTier.value;
        state.who = (selTier.value === "new0") ? "none" : ((selTier.value === "lv1" || selTier.value === "lv2") ? "first" : "vet");
        if (isMountedOpen()) render();
        notifyHost();
      });
    }
    document.querySelectorAll("[data-nav-step]").forEach(btn => {
      btn.addEventListener("click", () => {
        const s = btn.getAttribute("data-nav-step");
        openRoomModule(s);
      });
    });
    const fillBtn = document.getElementById("zyFillSigBtn");
    if (fillBtn) {
      fillBtn.addEventListener("click", () => {
        state.sigDataUrl = makeDemoSigDataUrl(state.who);
        openRoomModule("notice");
        toast("已填入演示手写签名");
      });
    }
    const subBtn = document.getElementById("zySubToggleBtn");
    if (subBtn) {
      subBtn.addEventListener("click", () => {
        state.subPromptEnabled = !state.subPromptEnabled;
        syncTopBar();
        toast(state.subPromptEnabled ? "签字后将弹出含大片预览的订阅弹窗" : "签字后直接跳过订阅弹窗");
      });
    }
    const doorPvBtn = document.getElementById("zyDoorPhotoToggleBtn");
    if (doorPvBtn) {
      doorPvBtn.addEventListener("click", () => {
        state.doorPhotoIntroEnabled = !state.doorPhotoIntroEnabled;
        syncTopBar();
        toast(state.doorPhotoIntroEnabled ? "已开启B版对照：推门前先展示2秒成品大片过场" : "已切回A版推荐：零打断直接推门");
      });
    }
  }

  function bindGlobalEvents() {
    const scopeEl = getMountEl() || document.body;
    scopeEl.addEventListener("click", ev => {
      const closeTarget = ev.target.closest("[data-close]");
      if (closeTarget) {
        closeOv();
        return;
      }
      const toastTarget = ev.target.closest("[data-toast]");
      if (toastTarget) {
        toast(toastTarget.getAttribute("data-toast"));
        return;
      }
      const actTarget = ev.target.closest("[data-act]");
      if (actTarget) {
        doAct(actTarget.getAttribute("data-act"));
        return;
      }
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    initTopBar();
    bindGlobalEvents();
    syncTopBar();
    notifyHost();
  });

  // Expose full embedded module API for V20 host
  window.ZY_ROOM_MODULE = {
    open: openRoomModule,
    close: closeRoomModule,
    isOpen: isMountedOpen,
    getState: () => state,
    getSession: () => curSession(),
    getThemes: () => TH,
    getPeersCount: () => buildRoomPeers(state).length,
    goNotice: () => openRoomModule("notice"),
    enterRoom: () => openRoomModule("door"),
    goWaiting: () => openRoomModule("waiting"),
    goEnded: () => openRoomModule("ended"),
    setTheme: (name, replayDoor) => {
      const matched = TH.find(t => t.name === name);
      if (matched) state.themeName = matched.name;
      if (isMountedOpen()) {
        render();
        if (replayDoor && state.screen === "today" && state.roomStage === "waiting") {
          const sess = curSession();
          playDoorEntrySequence(getScreenEl(), curEntryTier(state), { sess, t: T(sess.theme), sigSrc: state.sigDataUrl });
        }
      }
      syncTopBar();
      notifyHost();
    },
    setDoorPhotoIntroEnabled: enabled => {
      state.doorPhotoIntroEnabled = Boolean(enabled);
      syncTopBar();
      notifyHost();
    },
    setTier: tier => {
      if (TIER_META[tier]) {
        state.entryTier = tier;
        state.who = (tier === "new0") ? "none" : ((tier === "lv1" || tier === "lv2") ? "first" : "vet");
        if (isMountedOpen()) render();
        syncTopBar();
        notifyHost();
      }
    }
  };

})();
