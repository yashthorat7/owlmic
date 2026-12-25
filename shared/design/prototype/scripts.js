(() => {
  const $ = (id) => document.getElementById(id);
  const $$ = (sel) => document.querySelectorAll(sel);

  const iconImg = (name, cls, alt = "") => {
    let key = name.replace(/\.svg$/, "");
    let extraCls = "";
    if (key === "arrow-left") {
      key = "arrow";
      extraCls = " rotate-180";
    } else if (key === "arrow-right") {
      key = "arrow";
    }
    return `<img src="../../assets/icons/${key}.svg" class="${cls}${extraCls}" alt="${alt}" data-icon="${key}" />`;
  };

  const CFG = {
    links: ["USB", "Tethering", "Wi-Fi", "Bluetooth"],
    shortLinks: {
      USB: "USB",
      Tethering: "Tether",
      "Wi-Fi": "Wi-Fi",
      Bluetooth: "BT",
    },
    icons: {
      USB: "usb",
      Tethering: "cable",
      "Wi-Fi": "wifi",
      Bluetooth: "bluetooth",
      Disconnected: "globe",
    },
    qualities: ["Auto", "480p", "720p", "1080p"],
    frameRates: ["Auto", "24", "30", "60"],
    ratios: {
      Auto: 0,
      "16:9": 16 / 9,
      "4:3": 4 / 3,
      "2:1": 2,
      "1:1": 1,
      "1:2": 0.5,
      "3:4": 3 / 4,
      "9:16": 9 / 16,
    },
    help: [
      { k: "howto", ic: "list", t: "How-to" },
      { k: "privacy", ic: "shield", t: "Privacy" },
      {
        href: "https://github.com/diveshpatil9104/owlmic",
        ic: "star",
        t: "Rate",
      },
      {
        href: "https://github.com/diveshpatil9104/owlmic",
        ic: "github",
        t: "GitHub",
      },
      {
        href: "https://github.com/sponsors/diveshpatil9104",
        ic: "coffee",
        t: "Donate",
      },
      { k: "credits", ic: "users", t: "Credits" },
    ],
    credits: [
      ["Divesh Patil", "diveshpatil9104"],
      ["Yash Thorat", "yashthorat7"],
      ["Vedant Newadkar", "vedantnewadkar"],
      ["Vaibhav Sonawane", "Vaibhav-Sonawane105"],
      ["aipd506", "aipd506"],
      ["Little Flower", "a-little-flower"],
    ],
    bars: 25,
    hudIdleMs: 4000,
  };

  // ===================== UNIFIED HIVE-MIND STATE =====================
  const makeDefaultState = () => ({
    booting: true,
    phoneTrusted: false,
    pcTrusted: false,
    pairingRequest: false,
    userDisconnected: false,
    lastConnectedAt: null,
    phoneBlocked: false,
    pcBlocked: false,
    camera: false,
    mic: false,
    speaker: false,
    lens: "Front",
    quality: "Auto",
    fps: "Auto",
    ratio: "Auto",
    showStats: false,
    mirror: true,
    camHidden: false,
    nr: 5,
    vol: 0,
    voiceIso: true,
    normalization: true,
    audioLevel: 0,

    sim: {
      phone: { USB: false, Tethering: false, "Wi-Fi": true, Bluetooth: false },
      pc: { USB: false, Tethering: false, "Wi-Fi": true, Bluetooth: false },
    },

    phone: {
      powered: true,
      isLandscape: false,
      drawer: null,
      camHud: false,
      camMenu: false,
      micQuick: false,
      dockOpen: false,
      links: { USB: true, Tethering: true, "Wi-Fi": true, Bluetooth: true },
    },
    pc: {
      flyoutOpen: false,
      trayOverflowOpen: true,
      drawer: null,
      camHud: false,
      camMenu: false,
      micQuick: false,
      dockOpen: false,
      links: { USB: true, Tethering: true, "Wi-Fi": true, Bluetooth: true },
    },
  });

  const state = makeDefaultState();

  // ===================== BUILD REPEATED TEMPLATES =====================
  const buildSimLinks = (side) =>
    CFG.links
      .map(
        (k) =>
          `<button data-sim-side="${side}" data-sim-link="${k}" aria-label="${side} ${k}" class="sim-link h-[36px] rounded-[8px] flex items-center justify-center gap-1.5 text-[11px] font-medium cursor-pointer">${iconImg(CFG.icons[k], "w-[16px] h-[16px] owl-icon shrink-0", k)}<span>${CFG.shortLinks[k]}</span></button>`,
      )
      .join("");
  $("s-phoneLinks").innerHTML = buildSimLinks("phone");
  $("s-pcLinks").innerHTML = buildSimLinks("pc");

  const buildCamBtns = (items, attr, cls, sz, fmt = (v) => v) =>
    items
      .map(
        (v) =>
          `<button ${attr}="${v}" class="${cls} ${sz} flex items-center justify-center tabular-nums text-center whitespace-nowrap cursor-pointer transition-colors font-medium">${fmt(v)}</button>`,
      )
      .join("");

  const ratioIsWide = () => {
    if (
      state.ratio === "16:9" ||
      state.ratio === "4:3" ||
      state.ratio === "2:1"
    )
      return true;
    if (
      state.ratio === "9:16" ||
      state.ratio === "3:4" ||
      state.ratio === "1:2"
    )
      return false;
    return state.phone.isLandscape;
  };
  let bindRatioBtns = () => {};
  let bindFormatBtns = () => {};
  const formatCamLabel = () => {
    if (state.quality === "Auto" && state.fps === "Auto") return "Auto";
    return `${state.quality} ${state.fps}`;
  };
  const targetFpsValue = () => {
    if (state.fps !== "Auto") return Number(state.fps) || 60;
    return activeLink() === "Bluetooth" ? 30 : 60;
  };
  let liveFps = 60;
  let lastFpsSample = 0;
  const syncFpsBadges = () => {
    const num = String(liveFps);
    const mBadge = $("m-camFpsBadge");
    const pBadge = $("p-camFpsBadge");
    mBadge.textContent = num;
    pBadge.textContent = num;
    const show = Boolean(state.camera && state.showStats);
    mBadge.classList.toggle("is-visible", show);
    pBadge.classList.toggle("is-visible", show);
    mBadge.classList.toggle("is-tucked", show && state.mic && state.phone.dockOpen);
    pBadge.classList.toggle("is-tucked", show && state.mic && state.pc.dockOpen);
  };
  const syncRatioMenus = () => {
    const wide = ratioIsWide();
    const ratios = wide
      ? ["16:9", "4:3", "2:1", "1:1"]
      : ["9:16", "3:4", "1:2", "1:1"];
    [
      ["phone", "m", "text-[11px]"],
      ["pc", "p", "text-[10px]"],
    ].forEach(([side, pfx, sz]) => {
      const autoSlot = $(`${pfx}-camAutoSlot`);
      const rRow = $(`${pfx}-camRatioRow`);
      const qRow = $(`${pfx}-camQualityRow`);
      const fRow = $(`${pfx}-camFpsRow`);
      const rBtns = rRow.querySelectorAll("button");
      if (
        !autoSlot.firstElementChild ||
        rBtns.length !== 4 ||
        rBtns[0].dataset.ratio !== ratios[0]
      ) {
        autoSlot.innerHTML = buildCamBtns(
          ["Auto"],
          "data-ratio",
          `js-${pfx}-ratio cam-auto-pill`,
          "",
        );
        rRow.innerHTML = buildCamBtns(
          ratios,
          "data-ratio",
          `js-${pfx}-ratio cam-seg-btn`,
          `${sz} h-full`,
        );
        bindRatioBtns(side, pfx);
      }
      if (!qRow.firstElementChild || !fRow.firstElementChild) {
        qRow.innerHTML = buildCamBtns(
          CFG.qualities,
          "data-quality",
          `js-${pfx}-quality cam-seg-btn`,
          `${sz} h-full`,
        );
        fRow.innerHTML = buildCamBtns(
          CFG.frameRates,
          "data-fps",
          `js-${pfx}-fps cam-seg-btn`,
          `${sz} h-full`,
        );
        bindFormatBtns(side, pfx);
      }
    });
  };

  $$(".js-audio-slot").forEach((el) => {
    const lg = el.dataset.size === "lg";
    const txt = lg ? "text-[14px]" : "text-[12px]";
    const val = lg ? "text-[13px]" : "text-[11px]";
    const gap = lg ? "gap-2" : "gap-1";
    el.innerHTML = `
      <div class="flex items-center justify-between ${txt}"><span>Voice isolation</span><div class="owl-switch is-on js-iso-sw"></div></div>
      <div class="norm-row js-norm-row flex items-center justify-between ${txt}"><span>Auto level</span><div class="owl-switch is-on js-norm-sw"></div></div>
      <div class="flex flex-col ${gap} ${lg ? "pt-0.5" : ""}"><div class="flex justify-between ${txt}"><span>Noise reduction</span><span class="js-nr-val tabular-nums ${val} text-white/60">5</span></div><div class="fader js-nr-fader"><div class="fader-track"><div class="fader-fill"></div></div><div class="fader-cap"></div><input type="range" class="js-nr-sl" min="0" max="10" value="5" aria-label="Noise reduction" /></div></div>
      <div class="flex flex-col ${gap}"><div class="flex justify-between ${txt}"><span>Volume</span><span class="js-vol-val tabular-nums ${val} text-white/60">0 dB</span></div><div class="fader js-vol-fader"><div class="fader-track"><div class="fader-live"></div><div class="fader-fill"></div></div><div class="fader-cap"></div><input type="range" class="js-vol-sl" min="-12" max="12" step="3" value="0" aria-label="Volume" /></div></div>`;
  });

  const buildTransportFooter = (side) => {
    const m = side === "phone";
    const h = m
      ? "my-2.5 h-[44px] rounded-[8px]"
      : "my-2 h-[36px] rounded-[7px]";
    const ic = m ? "w-[24px] h-[24px]" : "w-[15px] h-[15px]";
    const hov = m ? "" : "hover:border-white/35";
    return (
      `<button id="${m ? "m" : "p"}-btnRefresh" aria-label="Refresh" class="${h} bg-black border border-white/20 ${hov} text-white/80 flex items-center justify-center cursor-pointer">${iconImg("refresh", `${ic} owl-icon`, "Refresh")}</button><div class="transport-divider w-0 h-full border-l border-white/15"></div>` +
      CFG.links
        .map(
          (k) =>
            `<button data-app-side="${side}" data-transport="${k}" aria-label="${k}" class="conn-toggle is-on ${h} border flex items-center justify-center cursor-pointer">${iconImg(CFG.icons[k], `${ic} owl-icon`, k)}</button>`,
        )
        .join("")
    );
  };
  $("m-transportFooter").innerHTML = buildTransportFooter("phone");
  $("p-transportFooter").innerHTML = buildTransportFooter("pc");

  $("m-helpGrid").innerHTML = CFG.help
    .map((h) =>
      h.href
        ? `<a href="${h.href}" target="_blank" rel="noopener noreferrer" class="w-full aspect-square bg-black border border-white/15 rounded-[12px] flex flex-col items-center justify-center gap-2 text-white active:bg-white/10">${iconImg(h.ic, "w-[26px] h-[26px] owl-icon", h.t)}<span class="text-[12px] text-white/70 font-medium">${h.t}</span></a>`
        : `<button data-m-help="${h.k}" class="w-full aspect-square bg-black border border-white/15 rounded-[12px] flex flex-col items-center justify-center gap-2 text-white active:bg-white/10 cursor-pointer">${iconImg(h.ic, "w-[26px] h-[26px] owl-icon", h.t)}<span class="text-[12px] text-white/70 font-medium">${h.t}</span></button>`,
    )
    .join("");

  $("p-helpGrid").innerHTML = CFG.help
    .map((h) =>
      h.href
        ? `<a href="${h.href}" target="_blank" rel="noopener noreferrer" class="w-full aspect-square bg-black border border-white/15 hover:border-white/30 rounded-[10px] flex flex-col items-center justify-center gap-1.5 text-white transition-colors">${iconImg(h.ic, "w-[22px] h-[22px] owl-icon", h.t)}<span class="text-[11px] text-white/70 font-medium">${h.t}</span></a>`
        : `<button data-p-help="${h.k}" class="w-full aspect-square bg-black border border-white/15 hover:border-white/30 rounded-[10px] flex flex-col items-center justify-center gap-1.5 text-white transition-colors cursor-pointer">${iconImg(h.ic, "w-[22px] h-[22px] owl-icon", h.t)}<span class="text-[11px] text-white/70 font-medium">${h.t}</span></button>`,
    )
    .join("");

  $("m-creditsList").innerHTML =
    CFG.credits
      .map(
        ([n, u]) =>
          `<a href="https://github.com/${u}" target="_blank" rel="noopener noreferrer" class="flex justify-between px-4 py-3.5 border-b border-white/10 active:bg-white/5"><span>${n}</span><span class="text-[12px] text-white/50">@${u}</span></a>`,
      )
      .join("") +
    `<a href="https://github.com/diveshpatil9104/owlmic" target="_blank" rel="noopener noreferrer" class="flex justify-between items-center px-4 py-3.5 active:bg-white/5"><span>GitHub</span>${iconImg("external", "w-3.5 h-3.5 owl-img opacity-55", "↗")}</a>`;

  $("p-creditsList").innerHTML =
    CFG.credits
      .map(
        ([n, u]) =>
          `<a href="https://github.com/${u}" target="_blank" rel="noopener noreferrer" class="flex justify-between px-3.5 py-2.5 border-b border-white/10 hover:bg-white/5"><span>${n}</span><span class="text-[11px] text-white/50">@${u}</span></a>`,
      )
      .join("") +
    `<a href="https://github.com/diveshpatil9104/owlmic" target="_blank" rel="noopener noreferrer" class="flex justify-between items-center px-3.5 py-2.5 hover:bg-white/5"><span>GitHub</span>${iconImg("external", "w-3 h-3 owl-img opacity-55", "↗")}</a>`;

  lucide.createIcons();

  // ===================== CONNECTION & ONE-WAY PAIRING LOGIC =====================
  const isTrusted = () => state.phoneTrusted && state.pcTrusted;

  const commonLink = () => {
    if (!state.phone.powered) return null;
    return (
      CFG.links.find(
        (k) =>
          state.sim.phone[k] &&
          state.sim.pc[k] &&
          state.phone.links[k] &&
          state.pc.links[k],
      ) || null
    );
  };

  const activeLink = () => {
    if (
      state.booting ||
      state.phoneBlocked ||
      state.pcBlocked ||
      state.userDisconnected ||
      !isTrusted()
    )
      return null;
    return commonLink();
  };

  const formatLastConnected = (ts) => {
    if (!ts) return null;
    const sec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    if (sec < 60) return "Just now";
    if (sec < 3600) return `${Math.floor(sec / 60)}m ago`;
    const d = new Date(ts);
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  };

  let bootTimer = null,
    rotTimer = null,
    copyTimer = null,
    flashTimer = null;
  const hudTimers = { phone: null, pc: null };
  let lastLink = null,
    wasConnected = false;
  let lastMIc = "",
    lastPIc = "",
    lastMRowSig = "",
    lastPRowSig = "";
  let lastMPreviewHidden = null,
    lastPPreviewHidden = null;

  const triggerSyncFlash = () => {
    clearTimeout(flashTimer);
    $("m-primaryRow").classList.add("is-flash");
    $("p-primaryRow").classList.add("is-flash");
    flashTimer = setTimeout(() => {
      $("m-primaryRow").classList.remove("is-flash");
      $("p-primaryRow").classList.remove("is-flash");
    }, 540);
  };

  // Mobile initiates connection; PC approves only on first-time pairing
  const initiateFromMobile = () => {
    if (state.booting || !commonLink() || state.phoneBlocked || state.pcBlocked)
      return;
    state.userDisconnected = false;
    if (isTrusted()) {
      state.pairingRequest = false;
      triggerSyncFlash();
      render();
      return;
    }
    if (!state.pairingRequest) {
      state.pairingRequest = true;
      state.pc.flyoutOpen = true;
      state.pc.drawer = "wifi";
    }
    render();
  };

  const pairOnPc = () => {
    if (
      !state.pairingRequest ||
      !commonLink() ||
      state.phoneBlocked ||
      state.pcBlocked
    )
      return;
    state.pairingRequest = false;
    state.phoneTrusted = true;
    state.pcTrusted = true;
    state.userDisconnected = false;
    triggerSyncFlash();
    render();
  };

  const cancelOrDeclineRequest = () => {
    state.pairingRequest = false;
    state.userDisconnected = true;
    render();
  };

  const disconnectSession = () => {
    if (activeLink()) state.lastConnectedAt = Date.now();
    state.userDisconnected = true;
    state.pairingRequest = false;
    render();
  };

  const forgetOnPc = () => {
    if (activeLink()) state.lastConnectedAt = Date.now();
    state.pcTrusted = false;
    state.pairingRequest = false;
    state.userDisconnected = true;
    render();
  };

  const clearHudTimer = (side) => {
    clearTimeout(hudTimers[side]);
    hudTimers[side] = null;
  };
  const scheduleHudDim = (side) => {
    clearHudTimer(side);
    const dev = state[side];
    if (!state.camera || !dev.camHud || (state.mic && dev.dockOpen)) return;
    hudTimers[side] = setTimeout(() => {
      if (!(state.mic && dev.dockOpen)) {
        dev.camMenu = false;
        dev.camHud = false;
        render();
      }
    }, CFG.hudIdleMs);
  };

  // ===================== EXACT EDGE-TO-EDGE SENSOR & CAMERA ENGINE =====================
  const sensorCanvas = document.createElement("canvas");
  const sensorCtx = sensorCanvas.getContext("2d");

  const getSensorDims = () => {
    const pgW = $("m-playground").clientWidth || 373;
    const pgH = $("m-playground").clientHeight || 544;
    const land = $("deviceMobile").classList.contains("is-landscape");
    const w = land ? pgH : pgW;
    const h = land ? pgW : pgH;
    return { w, h, ar: w / h };
  };

  const getActiveAr = () => {
    const { ar } = getSensorDims();
    return state.ratio === "Auto" ? ar : CFG.ratios[state.ratio];
  };

  const applyCrop = (layerEl, boxEl, ambEl, targetAr) => {
    const LW = layerEl.clientWidth,
      LH = layerEl.clientHeight;
    if (LW <= 0 || LH <= 0) return;
    let w = LW,
      h = LH,
      mode = "none";
    if (targetAr && Math.abs(LW / LH - targetAr) >= 0.01) {
      if (LW / LH > targetAr) {
        w = Math.round(LH * targetAr);
        mode = "pillar";
      } else {
        h = Math.round(LW / targetAr);
        mode = "letter";
      }
    }
    boxEl.style.width = `${w}px`;
    boxEl.style.height = `${h}px`;
    boxEl.dataset.crop = mode;
    ambEl.classList.toggle("is-visible", mode !== "none");
  };

  const syncAllCrops = () => {
    const activeAr = getActiveAr();
    applyCrop(
      $("m-camLayer"),
      $("m-camBox"),
      $("m-camAmbWrap"),
      state.ratio === "Auto" ? 0 : activeAr,
    );
    applyCrop($("p-camLayer"), $("p-camBox"), $("p-camAmbWrap"), activeAr);
  };

  let ct = 0,
    blink = 0,
    nextBlink = 180;
  const drawPerson = (ctx, W, H, mir) => {
    ctx.save();
    if (mir) {
      ctx.translate(W, 0);
      ctx.scale(-1, 1);
    }
    const S = (Math.min(W, H) / 340) * (state.lens === "Back" ? 0.94 : 1);
    const yaw = Math.sin(ct * 0.55) * 0.14;
    const pitch = Math.sin(ct * 0.85) * 0.06;

    const cx = W * 0.5 + yaw * 18 * S;
    const hy = H * 0.43 + pitch * 14 * S;
    const R = 56 * S;

    const bg = ctx.createRadialGradient(
      W * 0.36,
      H * 0.28,
      20 * S,
      W * 0.5,
      H * 0.5,
      Math.max(W, H) * 0.85,
    );
    bg.addColorStop(0, "#1d2436");
    bg.addColorStop(0.55, "#0d111a");
    bg.addColorStop(1, "#05070b");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const drawBokeh = (bx, by, br, col) => {
      const g = ctx.createRadialGradient(bx, by, 0, bx, by, br);
      g.addColorStop(0, col);
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    };
    drawBokeh(W * 0.18, H * 0.26, 95 * S, "rgba(96, 165, 250, 0.16)");
    drawBokeh(W * 0.84, H * 0.34, 110 * S, "rgba(255, 214, 170, 0.10)");

    const shY = hy + R * 1.32;
    const sh = ctx.createLinearGradient(cx - 140 * S, shY, cx + 140 * S, H);
    sh.addColorStop(0, "#384152");
    sh.addColorStop(0.42, "#1e2430");
    sh.addColorStop(1, "#0b0e14");
    ctx.fillStyle = sh;
    ctx.beginPath();
    ctx.moveTo(cx - 34 * S, shY);
    ctx.bezierCurveTo(
      cx - 102 * S,
      shY + 12 * S,
      cx - 170 * S,
      shY + 56 * S,
      cx - 196 * S,
      H + 24 * S,
    );
    ctx.lineTo(cx + 196 * S, H + 24 * S);
    ctx.bezierCurveTo(
      cx + 170 * S,
      shY + 56 * S,
      cx + 102 * S,
      shY + 12 * S,
      cx + 34 * S,
      shY,
    );
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "rgba(186, 210, 255, 0.22)";
    ctx.lineWidth = 2.5 * S;
    ctx.beginPath();
    ctx.moveTo(cx - 34 * S, shY + 2 * S);
    ctx.bezierCurveTo(
      cx - 100 * S,
      shY + 14 * S,
      cx - 160 * S,
      shY + 54 * S,
      cx - 188 * S,
      H + 12 * S,
    );
    ctx.stroke();

    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.lineWidth = 3 * S;
    ctx.beginPath();
    ctx.arc(cx, shY + 6 * S, 36 * S, 0.14 * Math.PI, 0.86 * Math.PI);
    ctx.stroke();

    const nt = hy + R * 0.7;
    const nk = ctx.createLinearGradient(cx - 24 * S, nt, cx + 24 * S, nt);
    nk.addColorStop(0, "#d89c78");
    nk.addColorStop(0.35, "#c58662");
    nk.addColorStop(1, "#8d573a");
    ctx.fillStyle = nk;
    ctx.beginPath();
    ctx.roundRect(cx - 21 * S, nt, 42 * S, 48 * S, 16 * S);
    ctx.fill();
    ctx.fillStyle = "rgba(25, 10, 4, 0.42)";
    ctx.beginPath();
    ctx.ellipse(cx + 2 * S, nt + 14 * S, 22 * S, 13 * S, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#161822";
    ctx.beginPath();
    ctx.ellipse(cx, hy - 8 * S, R * 1.12, R * 1.16, 0, 0, Math.PI * 2);
    ctx.fill();

    const drawEar = (ex, ey, side) => {
      ctx.fillStyle = side < 0 ? "#dea37e" : "#b57857";
      ctx.beginPath();
      ctx.ellipse(ex, ey, 9.5 * S, 15 * S, side * 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(85, 42, 22, 0.35)";
      ctx.beginPath();
      ctx.ellipse(
        ex - side * 1.5 * S,
        ey,
        4.5 * S,
        8.5 * S,
        side * 0.1,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    };
    drawEar(cx - R * (0.94 - yaw * 0.25), hy + 6 * S, -1);
    drawEar(cx + R * (0.94 + yaw * 0.25), hy + 6 * S, 1);

    const fc = ctx.createRadialGradient(
      cx - 22 * S + yaw * 14 * S,
      hy - 24 * S + pitch * 10 * S,
      8 * S,
      cx + 8 * S,
      hy + 10 * S,
      R * 1.28,
    );
    fc.addColorStop(0, "#ffe0c8");
    fc.addColorStop(0.48, "#e6aa84");
    fc.addColorStop(0.84, "#bc7c58");
    fc.addColorStop(1, "#8c5338");
    ctx.fillStyle = fc;
    ctx.beginPath();
    ctx.ellipse(cx, hy + 2 * S, R * 0.92, R * 1.07, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(147, 197, 253, 0.24)";
    ctx.lineWidth = 2.2 * S;
    ctx.beginPath();
    ctx.ellipse(cx, hy + 2 * S, R * 0.91, R * 1.06, 0, -0.35, 1.05);
    ctx.stroke();

    // parallax offset keeps facial features aligned during head sway
    const fx = cx + yaw * 24 * S;
    const fy = hy + pitch * 14 * S;

    const cheek = ctx.createRadialGradient(
      fx - 24 * S,
      fy + 16 * S,
      2 * S,
      fx - 24 * S,
      fy + 16 * S,
      16 * S,
    );
    cheek.addColorStop(0, "rgba(225, 110, 95, 0.22)");
    cheek.addColorStop(1, "rgba(225, 110, 95, 0)");
    ctx.fillStyle = cheek;
    ctx.beginPath();
    ctx.arc(fx - 24 * S, fy + 16 * S, 16 * S, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(110, 56, 34, 0.28)";
    ctx.beginPath();
    ctx.ellipse(fx + 3 * S, fy + 14 * S, 5.5 * S, 4 * S, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255, 240, 225, 0.35)";
    ctx.beginPath();
    ctx.ellipse(fx - 1 * S, fy + 8 * S, 2.2 * S, 7 * S, 0, 0, Math.PI * 2);
    ctx.fill();

    const ey = fy - 1 * S;
    const eh = Math.max(1.3 * S, 7 * S * (1 - blink));
    [-19 * S, 19 * S].forEach((ox) => {
      ctx.fillStyle = "#f4f4f6";
      ctx.beginPath();
      ctx.ellipse(fx + ox, ey, 7.5 * S, eh, 0, 0, Math.PI * 2);
      ctx.fill();
      if (blink < 0.55) {
        ctx.fillStyle = "#2b2320";
        ctx.beginPath();
        ctx.arc(fx + ox + yaw * 2 * S, ey, 4.4 * S, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#0b0b0e";
        ctx.beginPath();
        ctx.arc(fx + ox + yaw * 2.5 * S, ey, 2.1 * S, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(fx + ox - 1.6 * S, ey - 1.6 * S, 1.4 * S, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = "rgba(60, 32, 20, 0.55)";
      ctx.lineWidth = 1.6 * S;
      ctx.beginPath();
      ctx.ellipse(
        fx + ox,
        ey,
        7.8 * S,
        eh,
        0,
        Math.PI * 1.05,
        Math.PI * 1.95,
      );
      ctx.stroke();
    });

    ctx.strokeStyle = "#1c1e2a";
    ctx.lineWidth = 3.4 * S;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(fx - 28 * S, ey - 12 * S);
    ctx.quadraticCurveTo(fx - 19 * S, ey - 16 * S, fx - 10 * S, ey - 12 * S);
    ctx.moveTo(fx + 10 * S, ey - 12 * S);
    ctx.quadraticCurveTo(fx + 19 * S, ey - 16 * S, fx + 28 * S, ey - 12 * S);
    ctx.stroke();

    ctx.strokeStyle = "#8a4838";
    ctx.lineWidth = 2.6 * S;
    ctx.beginPath();
    ctx.arc(fx, fy + 24 * S, 11 * S, 0.18 * Math.PI, 0.82 * Math.PI);
    ctx.stroke();

    const hr = ctx.createLinearGradient(cx - R, hy - R * 1.2, cx + R, hy);
    hr.addColorStop(0, "#2c3347");
    hr.addColorStop(0.55, "#191d2b");
    hr.addColorStop(1, "#0d0f17");
    ctx.fillStyle = hr;
    ctx.beginPath();
    ctx.arc(cx, hy - 8 * S, R * 1.0, Math.PI * 1.03, Math.PI * 1.97);
    ctx.quadraticCurveTo(
      fx + 26 * S,
      hy - 22 * S,
      fx - 8 * S,
      hy - 27 * S,
    );
    ctx.quadraticCurveTo(
      fx - 42 * S,
      hy - 29 * S,
      cx - R * 0.96,
      hy - 4 * S,
    );
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  const blitFrame = (boxEl, mainCanvas, ambCanvas, sx, sy, sw, sh, fullAmb) => {
    const FW = boxEl.clientWidth,
      FH = boxEl.clientHeight;
    if (FW <= 0 || FH <= 0) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const cw = Math.round(FW * dpr),
      ch = Math.round(FH * dpr);
    if (mainCanvas.width !== cw || mainCanvas.height !== ch) {
      mainCanvas.width = cw;
      mainCanvas.height = ch;
    }
    mainCanvas
      .getContext("2d")
      .drawImage(sensorCanvas, sx, sy, sw, sh, 0, 0, cw, ch);

    if (boxEl.dataset.crop !== "none") {
      const aw = 140,
        ah = 140;
      if (ambCanvas.width !== aw || ambCanvas.height !== ah) {
        ambCanvas.width = aw;
        ambCanvas.height = ah;
      }
      const aCtx = ambCanvas.getContext("2d");
      if (fullAmb)
        aCtx.drawImage(
          sensorCanvas,
          0,
          0,
          sensorCanvas.width,
          sensorCanvas.height,
          0,
          0,
          aw,
          ah,
        );
      else aCtx.drawImage(sensorCanvas, sx, sy, sw, sh, 0, 0, aw, ah);
    }
  };

  const renderCamerasNow = () => {
    if (!state.camera || !activeLink()) return;
    const drawM = state.phone.powered && !state.camHidden;
    const drawP = state.pc.flyoutOpen && !state.camHidden;
    if (!drawM && !drawP) return;
    const { w, h } = getSensorDims();
    const scale = Math.min(devicePixelRatio || 1, 2);
    const SW = Math.round(w * scale),
      SH = Math.round(h * scale);
    if (sensorCanvas.width !== SW || sensorCanvas.height !== SH) {
      sensorCanvas.width = SW;
      sensorCanvas.height = SH;
    }

    const mir = state.mirror && state.lens === "Front";
    drawPerson(sensorCtx, SW, SH, mir);

    const activeAr = getActiveAr();
    let sx = 0,
      sy = 0,
      sw = SW,
      sh = SH;
    if (Math.abs(SW / SH - activeAr) >= 0.01) {
      if (SW / SH > activeAr) {
        sw = Math.round(SH * activeAr);
        sx = Math.round((SW - sw) / 2);
      } else {
        sh = Math.round(SW / activeAr);
        sy = Math.round((SH - sh) / 2);
      }
    }

    if (drawM)
      blitFrame(
        $("m-camBox"),
        $("m-camCanvas"),
        $("m-camAmbCanvas"),
        sx,
        sy,
        sw,
        sh,
        true,
      );
    if (drawP)
      blitFrame(
        $("p-camBox"),
        $("p-camCanvas"),
        $("p-camAmbCanvas"),
        sx,
        sy,
        sw,
        sh,
        false,
      );
  };

  const syncMobilePg = () => {
    const w = $("m-playground").clientWidth,
      h = $("m-playground").clientHeight;
    if (w <= 0 || h <= 0) return;
    const root = document.documentElement.style;
    root.setProperty("--pg-w", `${w}px`);
    root.setProperty("--pg-h", `${h}px`);
    syncAllCrops();
    renderCamerasNow();
  };

  const fitPhoneStage = () => {
    const z = $("phoneZone");
    const availW = Math.max(200, z.clientWidth - 48);
    const availH = Math.max(200, z.clientHeight - 36);
    const needW = state.phone.isLandscape ? 828 : 391;
    const needH = state.phone.isLandscape ? 391 : 828;
    const scale = Math.min(0.96, availW / needW, availH / needH);
    $("phoneScaler").style.transform = `scale(${scale.toFixed(3)})`;
  };

  new ResizeObserver(syncMobilePg).observe($("m-playground"));
  new ResizeObserver(() => {
    syncAllCrops();
    renderCamerasNow();
  }).observe($("p-playground"));
  new ResizeObserver(fitPhoneStage).observe($("phoneZone"));

  // ===================== AUDIO WAVEFORM & MAIN LOOP =====================
  const mWaveBars = Array.from({ length: CFG.bars }, () => {
    const b = document.createElement("div");
    b.className = "wave-bar";
    $("m-waveBars").appendChild(b);
    return b;
  });
  const pWaveBars = Array.from({ length: CFG.bars }, () => {
    const b = document.createElement("div");
    b.className = "wave-bar";
    $("p-waveBars").appendChild(b);
    return b;
  });
  let wt = 0,
    wTgt = 0,
    normLvl = 0,
    wFrm = 0;

  (function mainLoop() {
    ct += 0.028;
    wt += 0.055;
    wFrm++;
    const ok = Boolean(activeLink());

    if (ok && state.camera) {
      if (--nextBlink <= 0) {
        blink = Math.min(1, blink + 0.24);
        if (blink >= 1) nextBlink = 140 + Math.random() * 140;
      } else if (blink > 0) blink = Math.max(0, blink - 0.22);
      renderCamerasNow();
      const now = performance.now();
      if (now - lastFpsSample >= 500) {
        lastFpsSample = now;
        const tgt = targetFpsValue();
        const wobble = Math.random() < 0.28 ? -1 : Math.random() < 0.08 ? -2 : 0;
        liveFps = Math.max(1, tgt + wobble);
        if (state.showStats) syncFpsBadges();
      }
    }

    if (ok && state.mic) {
      if (Math.random() < 0.14) wTgt = Math.random() * 0.82 + 0.12;
      else if (Math.random() < 0.2) wTgt = 0.06;
      state.audioLevel += (wTgt - state.audioLevel) * 0.24;
      const v = Math.min(1, Math.max(0, (state.audioLevel - 0.08) / 0.92));
      const loud = Math.min(1, Math.pow(v, 0.7) * 1.2);
      normLvl += (loud - normLvl) * 0.18;

      const mid = (CFG.bars - 1) / 2;
      const mDocked = $("m-waveDock").classList.contains("is-docked");
      const pDocked = $("p-waveDock").classList.contains("is-docked");
      const mMin = mDocked ? 4 : 5,
        mMax = mDocked ? 24 : 76;
      const pMin = pDocked ? 3 : 4,
        pMax = pDocked ? 18 : 60;

      for (let i = 0; i < CFG.bars; i++) {
        const env = Math.max(
          0.2,
          Math.cos((Math.abs(i - mid) / mid) * Math.PI * 0.46),
        );
        const mot =
          (Math.sin(wt * 5.2 + i * 0.52) + Math.sin(wt * 9.1 + i * 1.1) * 0.5) /
          1.5;
        const normH = Math.min(
          1,
          Math.max(0.08, (loud * 0.95 + (mot + 1) * 0.14 * (0.2 + loud)) * env),
        );
        mWaveBars[i].style.height =
          `${(mMin + (mMax - mMin) * normH).toFixed(1)}px`;
        if (state.pc.flyoutOpen)
          pWaveBars[i].style.height =
            `${(pMin + (pMax - pMin) * normH).toFixed(1)}px`;
      }
      if (wFrm % 4 === 0)
        $$(".js-vol-fader").forEach((f) =>
          f.style.setProperty(
            "--live",
            `${Math.round(Math.min(100, normLvl * 100))}%`,
          ),
        );
    } else {
      state.audioLevel = 0;
      normLvl = 0;
    }
    requestAnimationFrame(mainLoop);
  })();

  // ===================== UI HELPERS =====================
  const mHelpViews = {
    bento: $("m-helpBento"),
    howto: $("m-helpHowto"),
    credits: $("m-helpCredits"),
    privacy: $("m-helpPrivacy"),
  };
  const pHelpViews = {
    bento: $("p-helpBento"),
    howto: $("p-helpHowto"),
    credits: $("p-helpCredits"),
    privacy: $("p-helpPrivacy"),
  };
  const showHelp = (map, k) =>
    Object.entries(map).forEach(([key, el]) => {
      el.classList.toggle("hidden", key !== k);
      el.classList.toggle("flex", key === k);
    });

  const toggleAddForm = (open) => {
    $("m-addHostForm").classList.toggle("hidden", !open);
    $("m-addHostForm").classList.toggle("flex", open);
    if ($("m-btnShowAdd")) $("m-btnShowAdd").classList.toggle("hidden", open);
    if (open) $("m-addPcInput").focus();
    else $("m-addPcInput").value = "";
  };

  const flipRatioForOrient = (land) => {
    if (state.ratio === "16:9" || state.ratio === "9:16")
      state.ratio = land ? "16:9" : "9:16";
    else if (state.ratio === "4:3" || state.ratio === "3:4")
      state.ratio = land ? "4:3" : "3:4";
    else if (state.ratio === "2:1" || state.ratio === "1:2")
      state.ratio = land ? "2:1" : "1:2";
  };

  const setOrientation = (land) => {
    clearTimeout(rotTimer);
    state.phone.isLandscape = land;
    if (land) $("m-notifShade").classList.remove("is-open");
    $("deviceMobile").classList.toggle("is-landscape-chassis", land);
    $("deviceMobile").classList.toggle("is-portrait-chassis", !land);
    fitPhoneStage();
    render();
    rotTimer = setTimeout(() => {
      flipRatioForOrient(land);
      $("deviceMobile").classList.toggle("is-landscape", land);
      $("deviceMobile").classList.toggle("is-portrait", !land);
      render();
      requestAnimationFrame(() => {
        syncMobilePg();
        syncAllCrops();
        renderCamerasNow();
      });
    }, 230);
  };

  const runBoot = () => {
    clearTimeout(bootTimer);
    state.booting = true;
    render();
    bootTimer = setTimeout(() => {
      state.booting = false;
      const avail = commonLink();
      if (
        avail &&
        !state.phoneBlocked &&
        !state.pcBlocked &&
        !state.userDisconnected
      ) {
        if (isTrusted()) triggerSyncFlash();
        else {
          state.pairingRequest = true;
          state.pc.flyoutOpen = true;
          state.pc.drawer = "wifi";
        }
      }
      render();
    }, 650);
  };

  const syncAudio = () => {
    const nrP = `${state.nr * 10}%`;
    const pos = ((state.vol + 12) / 24) * 100;
    const fillLeft = `${Math.min(50, pos)}%`;
    const fillWidth = `${Math.abs(pos - 50)}%`;
    const volText = state.vol > 0 ? `+${state.vol} dB` : `${state.vol} dB`;
    $$(".js-nr-fader").forEach((f) => {
      f.style.setProperty("--left", "0%");
      f.style.setProperty("--width", nrP);
      f.style.setProperty("--pos", nrP);
    });
    $$(".js-nr-sl").forEach((s) => (s.value = state.nr));
    $$(".js-nr-val").forEach((el) => (el.textContent = state.nr));
    $$(".js-vol-fader").forEach((f) => {
      f.style.setProperty("--left", fillLeft);
      f.style.setProperty("--width", fillWidth);
      f.style.setProperty("--pos", `${pos}%`);
    });
    $$(".js-vol-sl").forEach((s) => (s.value = state.vol));
    $$(".js-vol-val").forEach((el) => (el.textContent = volText));
    $$(".js-iso-sw").forEach((el) =>
      el.classList.toggle("is-on", state.voiceIso),
    );
    $$(".js-norm-sw").forEach((el) =>
      el.classList.toggle("is-on", state.normalization),
    );
  };

  // Clean, borderless connection rows (no pills, no duplicate transport text)
  const renderConnRow = (side, avail, link) => {
    const isM = side === "phone";
    const row = $(isM ? "m-primaryRow" : "p-primaryRow");
    const nameEl = $(isM ? "m-pcName" : "p-phoneName");
    const metaEl = $(isM ? "m-pcMeta" : "p-phoneMeta");
    const icWrap = $(isM ? "m-pcLinkIc" : "p-phoneLinkIc");
    const actEl = $(isM ? "m-pcActions" : "p-phoneActions");
    const ip = isM ? "192.168.1.15:7653" : "192.168.1.42:7653";
    const localBlocked = isM ? state.phoneBlocked : state.pcBlocked;
    const remoteBlocked = isM ? state.pcBlocked : state.phoneBlocked;

    const ok = Boolean(link);
    const pending = Boolean(
      state.pairingRequest && avail && !localBlocked && !remoteBlocked,
    );
    const lastStr = formatLastConnected(state.lastConnectedAt);

    let mode = "offline";
    if (localBlocked) mode = "localBlocked";
    else if (remoteBlocked) mode = "remoteBlocked";
    else if (pending) mode = "pending";
    else if (ok) mode = "connected";
    else if (avail) mode = "ready";

    const showEmptyPc = !isM && !state.pcTrusted && mode === "offline";
    const icKey = ok ? link : pending ? avail : "Disconnected";
    const canTapRow = isM && mode === "ready";

    row.classList.toggle("is-pairing", pending || state.booting);
    row.classList.toggle("cursor-pointer", canTapRow);
    row.dataset.rowConnect = canTapRow ? "1" : "";

    nameEl.textContent = isM
      ? "YASH-PC"
      : showEmptyPc
        ? "No phone connected"
        : "Pixel 8";
    nameEl.className = `${isM ? "text-[15px]" : "text-[14px]"} font-medium leading-snug truncate ${ok || pending || (isM && mode === "ready") ? "text-white" : "text-white/50"}`;
    icWrap.className = `conn-row-ic ${isM ? "w-5 h-5" : "w-[18px] h-[18px]"} flex items-center justify-center shrink-0 transition-opacity ${ok ? "opacity-100" : pending ? "opacity-85" : "opacity-25"}`;

    const metaCls = `tabular-nums ${isM ? "text-[13px]" : "text-[12px]"} leading-snug mt-0.5 truncate`;
    if (showEmptyPc) {
      metaEl.textContent = "Open Owlmic on your phone";
      metaEl.className = `${metaCls} text-white/35`;
    } else if (mode === "localBlocked") {
      metaEl.textContent = "Blocked";
      metaEl.className = `${metaCls} text-white/35`;
    } else if (mode === "remoteBlocked") {
      metaEl.textContent = `Blocked by ${isM ? "PC" : "phone"}`;
      metaEl.className = `${metaCls} text-white/35`;
    } else if (mode === "pending") {
      metaEl.textContent = isM ? "Waiting for PC" : "Wants to pair";
      metaEl.className = `${metaCls} text-white/70`;
    } else if (mode === "connected") {
      const pcLinkLabel = link === "Tethering" ? "USB tethering" : link;
      metaEl.textContent = isM
        ? `${CFG.shortLinks[link]} · ${ip}`
        : `Connected by ${pcLinkLabel}`;
      metaEl.className = `${metaCls} text-white/50`;
    } else if (lastStr) {
      metaEl.textContent = lastStr;
      metaEl.className = `${metaCls} text-white/35`;
    } else if (mode === "ready") {
      metaEl.textContent = ip;
      metaEl.className = `${metaCls} text-white/45`;
    } else {
      metaEl.textContent = "Offline";
      metaEl.className = `${metaCls} text-white/35`;
    }

    const sig = `${mode}|${icKey}|${state.pcTrusted ? 1 : 0}|${showEmptyPc ? 1 : 0}`;
    if (isM) {
      if (sig === lastMRowSig) return;
      lastMRowSig = sig;
    } else {
      if (sig === lastPRowSig) return;
      lastPRowSig = sig;
    }

    const icSz = isM ? "w-[19px] h-[19px]" : "w-[17px] h-[17px]";
    icWrap.innerHTML = iconImg(
      CFG.icons[icKey] || "globe",
      `${icSz} owl-img`,
      icKey,
    );

    if (isM) {
      if (mode === "localBlocked") {
        actEl.innerHTML = `<button data-conn-act="unblock" data-side="phone" class="py-1 text-[13.5px] font-medium text-white active:opacity-70 cursor-pointer">Unblock</button>`;
      } else if (mode === "remoteBlocked") {
        actEl.innerHTML = "";
      } else if (mode === "pending") {
        actEl.innerHTML = `<button data-conn-act="cancel" data-side="phone" aria-label="Cancel" class="w-8 h-8 rounded-[8px] bg-white/10 text-white/70 active:text-white flex items-center justify-center cursor-pointer">${iconImg("close", "w-4 h-4 owl-icon", "Cancel")}</button>`;
      } else if (mode === "connected") {
        actEl.innerHTML =
          `<button data-conn-act="disconnect" data-side="phone" aria-label="Disconnect" class="w-8 h-8 flex items-center justify-center opacity-70 active:opacity-100 cursor-pointer">${iconImg("unplug", "w-[17px] h-[17px] owl-icon", "Disconnect")}</button>` +
          `<button data-conn-act="block" data-side="phone" class="py-1 text-[13px] text-white/50 active:text-white cursor-pointer">Block</button>`;
      } else if (mode === "ready") {
        actEl.innerHTML = `<button data-conn-act="connect" data-side="phone" aria-label="Connect" class="w-8 h-8 rounded-[8px] bg-white text-black flex items-center justify-center active:bg-white/80 cursor-pointer transition-all">${iconImg("link", "w-4 h-4 owl-icon", "Connect")}</button>`;
      } else {
        actEl.innerHTML = `<button data-conn-act="block" data-side="phone" class="py-1 text-[13px] text-white/45 active:text-white cursor-pointer">Block</button>`;
      }
    } else {
      if (showEmptyPc) {
        actEl.innerHTML = "";
      } else if (mode === "localBlocked") {
        actEl.innerHTML = `<button data-conn-act="unblock" data-side="pc" class="py-1 text-[13px] font-medium text-white hover:opacity-80 cursor-pointer transition-opacity">Unblock</button>`;
      } else if (mode === "remoteBlocked") {
        actEl.innerHTML = "";
      } else if (mode === "pending") {
        actEl.innerHTML =
          `<button data-conn-act="pair" data-side="pc" aria-label="Pair" class="w-7 h-7 rounded-[6px] bg-white text-black flex items-center justify-center hover:bg-white/90 cursor-pointer transition-all">${iconImg("check", "w-3.5 h-3.5 owl-icon", "Pair")}</button>` +
          `<button data-conn-act="decline" data-side="pc" aria-label="Decline" class="w-7 h-7 rounded-[6px] bg-white/10 text-white/50 hover:text-white flex items-center justify-center cursor-pointer transition-all">${iconImg("close", "w-3.5 h-3.5 owl-icon", "Decline")}</button>`;
      } else if (mode === "connected") {
        actEl.innerHTML =
          `<button data-conn-act="disconnect" data-side="pc" aria-label="Disconnect" class="w-7 h-7 flex items-center justify-center opacity-65 hover:opacity-100 cursor-pointer transition-opacity">${iconImg("unplug", "w-[15px] h-[15px] owl-icon", "Disconnect")}</button>` +
          `<button data-conn-act="block" data-side="pc" class="py-1 text-[12.5px] text-white/45 hover:text-white cursor-pointer transition-colors">Block</button>`;
      } else if (state.pcTrusted) {
        actEl.innerHTML = `<button data-conn-act="forget" data-side="pc" class="py-1 text-[12.5px] text-white/50 hover:text-white cursor-pointer transition-colors">Forget</button>`;
      } else {
        actEl.innerHTML = `<button data-conn-act="block" data-side="pc" class="py-1 text-[12.5px] text-white/45 hover:text-white cursor-pointer transition-colors">Block</button>`;
      }
    }
  };

  const renderWaveDock = (dockEl, quickEl, dev) => {
    if (state.mic) {
      const wasAct = dockEl.classList.contains("is-active");
      const wasD = dockEl.classList.contains("is-docked");
      const d = state.camera;
      if (!d) dev.dockOpen = false;
      else dev.micQuick = false;
      const quickOpen = !d && !dev.drawer && dev.micQuick;
      dockEl.classList.toggle("is-animating", (wasAct && wasD !== d) || d);
      dockEl.classList.add("is-active");
      dockEl.classList.toggle("is-docked", d);
      dockEl.classList.toggle("is-centered", !d);
      dockEl.classList.toggle("is-lifted", quickOpen);
      dockEl.classList.toggle("is-expanded", d && dev.dockOpen);
      quickEl.classList.toggle("is-open", quickOpen);
    } else {
      dev.dockOpen = dev.micQuick = false;
      dockEl.classList.remove(
        "is-animating",
        "is-active",
        "is-centered",
        "is-lifted",
        "is-docked",
        "is-expanded",
      );
      quickEl.classList.remove("is-open");
    }
  };

  const setOptionActive = (nodes, matchVal, key) =>
    nodes.forEach((b) => {
      b.classList.toggle("is-active", b.dataset[key] === matchVal);
    });

  // ===================== MASTER RENDER =====================
  function render() {
    const avail = commonLink();
    if (!avail || state.phoneBlocked || state.pcBlocked)
      state.pairingRequest = false;

    // Auto-initiate first-time request if link comes up while not manually disconnected
    if (
      !state.booting &&
      avail &&
      !state.phoneBlocked &&
      !state.pcBlocked &&
      !state.userDisconnected &&
      !isTrusted() &&
      !state.pairingRequest
    ) {
      state.pairingRequest = true;
      state.pc.flyoutOpen = true;
      state.pc.drawer = "wifi";
    }

    const link = activeLink();
    const ok = Boolean(link);

    if (wasConnected && !ok) state.lastConnectedAt = Date.now();
    if (ok && lastLink && lastLink !== link) triggerSyncFlash();
    wasConnected = ok;
    lastLink = link;

    if (!ok) {
      clearHudTimer("phone");
      clearHudTimer("pc");
      Object.assign(state, { camera: false, mic: false, speaker: false });
      Object.assign(state.phone, {
        camHud: false,
        camMenu: false,
        micQuick: false,
        dockOpen: false,
      });
      Object.assign(state.pc, {
        camHud: false,
        camMenu: false,
        micQuick: false,
        dockOpen: false,
      });
    }

    const qDisp = state.quality === "Auto" ? "Auto" : state.quality;
    const fmtLabel = formatCamLabel();
    const pending = Boolean(
      state.pairingRequest && avail && !state.phoneBlocked && !state.pcBlocked,
    );

    // Mobile State
    $("deviceMobile").classList.toggle("is-powered-off", !state.phone.powered);
    $("m-appLayout").classList.toggle("is-disconnected", !ok);
    $("m-appLayout").classList.toggle("is-pulsing", !ok);
    $("m-sbWifi").style.opacity = state.sim.phone["Wi-Fi"] ? "1" : "0.22";

    const mHdrK = link || "Disconnected";
    if (mHdrK !== lastMIc) {
      lastMIc = mHdrK;
      $("m-headerTransport").innerHTML = iconImg(
        CFG.icons[mHdrK] || "globe",
        "w-[26px] h-[26px] owl-icon",
        mHdrK,
      );
    }

    $("m-btnHelp").classList.toggle("is-on", state.phone.drawer === "help");
    $("m-btnWifi").classList.toggle("is-on", state.phone.drawer === "wifi");
    $("m-btnCam").classList.toggle("is-on", state.camera);
    $("m-btnMic").classList.toggle("is-on", state.mic);
    $("m-btnSpk").classList.toggle("is-on", state.speaker);
    $("m-watermark").classList.toggle(
      "opacity-0",
      (state.camera && !state.camHidden) || state.mic,
    );

    $("m-camLayer").classList.toggle("opacity-100", state.camera);
    $("m-camLayer").classList.toggle("pointer-events-auto", state.camera);
    $("m-camLayer").classList.toggle("opacity-0", !state.camera);
    $("m-camLayer").classList.toggle("pointer-events-none", !state.camera);
    $("m-camLayer").classList.toggle("is-preview-hidden", state.camHidden);

    const mHudOn =
      state.phone.camHud ||
      state.phone.camMenu ||
      (state.camera && state.mic && state.phone.dockOpen);
    syncRatioMenus();
    const wideRot = ratioIsWide() ? "rotate(90deg)" : "rotate(0deg)";
    $("m-camHud").classList.toggle("is-quiet", !mHudOn);
    $("m-camMenuBox").classList.toggle("is-open", state.phone.camMenu);
    $("m-camFormatLabel").textContent = fmtLabel;
    $("m-btnPreview").classList.toggle("is-on", state.camHidden);
    $("m-btnPreview").setAttribute(
      "aria-label",
      state.camHidden ? "Show preview" : "Hide preview",
    );
    if (state.camHidden !== lastMPreviewHidden) {
      lastMPreviewHidden = state.camHidden;
      $("m-btnPreview").innerHTML = iconImg(
        state.camHidden ? "eye-off" : "eye",
        "w-[15px] h-[15px] owl-icon",
        "Preview",
      );
    }
    $("m-btnMirror").classList.toggle("is-on", state.mirror);
    $("m-camOrientIc").style.transform = wideRot;
    setOptionActive($$(".js-m-ratio"), state.ratio, "ratio");
    setOptionActive($$(".js-m-quality"), state.quality, "quality");
    setOptionActive($$(".js-m-fps"), state.fps, "fps");
    $("m-camStatsToggle").setAttribute(
      "aria-pressed",
      state.showStats ? "true" : "false",
    );
    $("m-camStatsSw").classList.toggle("is-on", state.showStats);

    renderWaveDock($("m-waveDock"), $("m-micQuick"), state.phone);
    renderConnRow("phone", avail, link);

    $("m-drawer").classList.toggle("is-open", Boolean(state.phone.drawer));
    $("m-drawerWifi").classList.toggle("hidden", state.phone.drawer !== "wifi");
    $("m-drawerWifi").classList.toggle("flex", state.phone.drawer === "wifi");
    $("m-drawerHelp").classList.toggle("hidden", state.phone.drawer !== "help");
    $("m-drawerHelp").classList.toggle("flex", state.phone.drawer === "help");

    $("m-notifDesc").textContent = !ok
      ? pending
        ? "Waiting for PC"
        : "Disconnected"
      : state.camera && state.mic
        ? `Mic & ${qDisp} camera · ${link}`
        : state.mic
          ? `Mic active · ${link}`
          : state.camera
            ? `${qDisp} camera · ${link}`
            : `Connected · ${link}`;

    // PC State
    $("pcFlyoutAnchor").classList.toggle("is-hidden", !state.pc.flyoutOpen);
    $("pcFlyoutAnchor").classList.toggle(
      "is-tray-open",
      state.pc.trayOverflowOpen,
    );
    $("btnTrayOwl").classList.toggle("is-open", state.pc.flyoutOpen);
    $("trayOverflowFlyout").classList.toggle(
      "is-hidden",
      !state.pc.trayOverflowOpen,
    );
    $("btnTrayChevron").classList.toggle("is-open", state.pc.trayOverflowOpen);
    $("p-bento").classList.toggle("is-disconnected", !ok);
    $("p-bento").classList.toggle("is-pulsing", !ok || pending);

    const pTrayK = link || "Disconnected";
    if (pTrayK !== lastPIc) {
      lastPIc = pTrayK;
      $("p-trayTransport").innerHTML = iconImg(
        CFG.icons[pTrayK] || "globe",
        "w-[21px] h-[21px] owl-icon",
        pTrayK,
      );
    }

    $("p-btnWifi").classList.toggle("is-on", state.pc.drawer === "wifi");
    $("p-btnCam").classList.toggle("is-on", state.camera);
    $("p-btnMic").classList.toggle("is-on", state.mic);
    $("p-btnSpk").classList.toggle("is-on", state.speaker);
    $("p-btnHelp").classList.toggle("is-on", state.pc.drawer === "help");
    $("p-watermark").classList.toggle(
      "opacity-0",
      (state.camera && !state.camHidden) || state.mic,
    );

    $("p-camLayer").classList.toggle("opacity-100", state.camera);
    $("p-camLayer").classList.toggle("pointer-events-auto", state.camera);
    $("p-camLayer").classList.toggle("opacity-0", !state.camera);
    $("p-camLayer").classList.toggle("pointer-events-none", !state.camera);
    $("p-camLayer").classList.toggle("is-preview-hidden", state.camHidden);

    const pHudOn =
      state.pc.camHud ||
      state.pc.camMenu ||
      (state.camera && state.mic && state.pc.dockOpen);
    $("p-camHud").classList.toggle("is-quiet", !pHudOn);
    $("p-camMenuBox").classList.toggle("is-open", state.pc.camMenu);
    $("p-camFormatLabel").textContent = fmtLabel;
    $("p-btnPreview").classList.toggle("is-on", state.camHidden);
    $("p-btnPreview").setAttribute(
      "aria-label",
      state.camHidden ? "Show preview" : "Hide preview",
    );
    if (state.camHidden !== lastPPreviewHidden) {
      lastPPreviewHidden = state.camHidden;
      $("p-btnPreview").innerHTML = iconImg(
        state.camHidden ? "eye-off" : "eye",
        "w-[13px] h-[13px] owl-icon",
        "Preview",
      );
    }
    $("p-btnMirror").classList.toggle("is-on", state.mirror);
    $("p-camOrientIc").style.transform = wideRot;
    setOptionActive($$(".js-p-ratio"), state.ratio, "ratio");
    setOptionActive($$(".js-p-quality"), state.quality, "quality");
    setOptionActive($$(".js-p-fps"), state.fps, "fps");
    $("p-camStatsToggle").setAttribute(
      "aria-pressed",
      state.showStats ? "true" : "false",
    );
    $("p-camStatsSw").classList.toggle("is-on", state.showStats);
    syncFpsBadges();

    renderWaveDock($("p-waveDock"), $("p-micQuick"), state.pc);
    renderConnRow("pc", avail, link);

    $("p-drawer").classList.toggle("is-open", Boolean(state.pc.drawer));
    $("p-drawerWifi").classList.toggle("hidden", state.pc.drawer !== "wifi");
    $("p-drawerWifi").classList.toggle("flex", state.pc.drawer === "wifi");
    $("p-drawerHelp").classList.toggle("hidden", state.pc.drawer !== "help");
    $("p-drawerHelp").classList.toggle("flex", state.pc.drawer === "help");

    const tbNet = $("tbNetIc"),
      tbVol = $("tbVolIc");
    if (tbNet) tbNet.style.opacity = state.sim.pc["Wi-Fi"] ? "1" : "0.28";
    if (tbVol) tbVol.style.opacity = state.speaker ? "1" : "0.55";

    $$("[data-app-side]").forEach((b) => {
      b.classList.toggle(
        "is-on",
        state[b.dataset.appSide].links[b.dataset.transport],
      );
    });

    // Merged 2-Column Sandbox Panel
    $("s-phonePower").classList.toggle("is-on", state.phone.powered);
    $("s-phoneRotate").classList.toggle("is-on", state.phone.isLandscape);
    $("s-phoneStat").textContent = !state.phone.powered
      ? "Off"
      : state.phone.isLandscape
        ? "Landscape"
        : "Portrait";
    $("s-pcFlyout").classList.toggle("is-on", state.pc.flyoutOpen);
    $("s-pcStat").textContent = state.pc.flyoutOpen ? "Open" : "Hidden";

    $$("[data-sim-side]").forEach((b) => {
      const side = b.dataset.simSide,
        k = b.dataset.simLink;
      const on = state.sim[side][k];
      b.classList.toggle("is-on", on);
      b.classList.toggle("is-active", Boolean(ok && link === k));
    });

    $("s-hud").classList.toggle("is-on", state.camera && (mHudOn || pHudOn));

    $("s-syncDot").className =
      `w-2 h-2 rounded-full shrink-0 transition-colors ${ok ? "bg-white" : pending ? "bg-white/75 animate-pulse" : "bg-white/25"}`;
    $("s-syncLabel").textContent = state.booting
      ? "Syncing"
      : ok
        ? `Synced · ${link}`
        : state.phoneBlocked || state.pcBlocked
          ? "Blocked"
          : pending
            ? "Pair on PC"
            : !state.phone.powered
              ? "Phone Off"
              : avail
                ? `Ready · ${avail}`
                : "No Link";

    syncAllCrops();
    if (ok && state.camera) renderCamerasNow();
  }

  // ===================== EVENT BINDINGS =====================
  $("s-phonePower").onclick = () => {
    state.phone.powered = !state.phone.powered;
    if (state.phone.powered) runBoot();
    else render();
  };
  $("m-screenOff").onclick = () => {
    if (!state.phone.powered) {
      state.phone.powered = true;
      runBoot();
    }
  };
  $("s-phoneRotate").onclick = () => setOrientation(!state.phone.isLandscape);
  $("s-pcFlyout").onclick = () => {
    state.pc.flyoutOpen = !state.pc.flyoutOpen;
    render();
  };

  $("s-phoneReset").onclick = () => {
    clearHudTimer("phone");
    const wasLand = state.phone.isLandscape;
    Object.assign(state, {
      phoneTrusted: false,
      pairingRequest: false,
      userDisconnected: false,
      phoneBlocked: false,
      camera: false,
      mic: false,
      speaker: false,
    });
    state.sim.phone = {
      USB: false,
      Tethering: false,
      "Wi-Fi": true,
      Bluetooth: false,
    };
    state.phone = {
      powered: true,
      isLandscape: false,
      drawer: null,
      camHud: false,
      camMenu: false,
      micQuick: false,
      dockOpen: false,
      links: { USB: true, Tethering: true, "Wi-Fi": true, Bluetooth: true },
    };
    if (wasLand) setOrientation(false);
    $$(".js-saved-host").forEach((el) => el.remove());
    $("m-notifShade").classList.remove("is-open");
    toggleAddForm(false);
    showHelp(mHelpViews, "bento");
    runBoot();
  };

  $("s-pcReset").onclick = () => {
    clearHudTimer("pc");
    Object.assign(state, {
      pcTrusted: false,
      pairingRequest: false,
      userDisconnected: false,
      pcBlocked: false,
      camera: false,
      mic: false,
      speaker: false,
    });
    state.sim.pc = {
      USB: false,
      Tethering: false,
      "Wi-Fi": true,
      Bluetooth: false,
    };
    state.pc = {
      flyoutOpen: false,
      trayOverflowOpen: true,
      drawer: null,
      camHud: false,
      camMenu: false,
      micQuick: false,
      dockOpen: false,
      links: { USB: true, Tethering: true, "Wi-Fi": true, Bluetooth: true },
    };
    $("p-pairedRow").classList.remove("hidden");
    showHelp(pHelpViews, "bento");
    runBoot();
  };

  $$("[data-sim-side]").forEach(
    (b) =>
      (b.onclick = () => {
        const side = b.dataset.simSide,
          k = b.dataset.simLink;
        state.sim[side][k] = !state.sim[side][k];
        state.booting = false;
        render();
      }),
  );

  const toggleMedia = (key) => {
    if (!activeLink()) return;
    state.phone.drawer = state.pc.drawer = null;
    state[key] = !state[key];
    if (key === "camera" && !state.camera) {
      clearHudTimer("phone");
      clearHudTimer("pc");
      state.phone.camHud =
        state.phone.camMenu =
        state.pc.camHud =
        state.pc.camMenu =
          false;
    }
    if (key === "mic" && !state.mic)
      state.phone.micQuick = state.pc.micQuick = false;
    render();
  };

  $("s-hud").onclick = () => {
    if (!activeLink()) return;
    state.phone.drawer = state.pc.drawer = null;
    state.camera = true;
    const next = !(state.phone.camHud || state.pc.camHud);
    state.phone.camHud = state.pc.camHud = next;
    state.phone.camMenu = state.pc.camMenu = false;
    render();
    if (next) {
      scheduleHudDim("phone");
      scheduleHudDim("pc");
    } else {
      clearHudTimer("phone");
      clearHudTimer("pc");
    }
  };

  $("m-primaryRow").onclick = (e) => {
    if (e.target.closest("button")) return;
    if ($("m-primaryRow").dataset.rowConnect === "1") initiateFromMobile();
  };

  document.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-conn-act]");
    if (!btn) return;
    const act = btn.dataset.connAct,
      side = btn.dataset.side;
    if (act === "connect" && side === "phone") initiateFromMobile();
    else if (act === "pair" && side === "pc") pairOnPc();
    else if (act === "cancel" || act === "decline") cancelOrDeclineRequest();
    else if (act === "disconnect") disconnectSession();
    else if (act === "forget" && side === "pc") forgetOnPc();
    else if (act === "block") {
      if (activeLink()) state.lastConnectedAt = Date.now();
      if (side === "phone") state.phoneBlocked = true;
      else state.pcBlocked = true;
      state.pairingRequest = false;
      render();
    } else if (act === "unblock") {
      if (side === "phone") state.phoneBlocked = false;
      else state.pcBlocked = false;
      if (activeLink()) triggerSyncFlash();
      render();
    }
  });

  $$("[data-app-side]").forEach(
    (b) =>
      (b.onclick = () => {
        const side = b.dataset.appSide,
          k = b.dataset.transport;
        const next = !state[side].links[k];
        if (activeLink()) {
          state.phone.links[k] = next;
          state.pc.links[k] = next;
        } else {
          state[side].links[k] = next;
        }
        render();
      }),
  );

  const bindRefresh = (id) => {
    $(id).onclick = () => {
      $(id).classList.add("is-spinning");
      setTimeout(() => $(id).classList.remove("is-spinning"), 420);
      runBoot();
    };
  };
  bindRefresh("m-btnRefresh");
  bindRefresh("p-btnRefresh");

  $("m-statusBar").onclick = () => {
    $("m-notifShade").classList.toggle("is-open");
    render();
  };
  $("m-btnNotifMic").onclick = () => {
    if (activeLink()) toggleMedia("mic");
  };
  $("m-btnNotifStop").onclick = () => {
    clearHudTimer("phone");
    clearHudTimer("pc");
    Object.assign(state, { camera: false, mic: false, speaker: false });
    state.phone.camHud =
      state.phone.camMenu =
      state.pc.camHud =
      state.pc.camMenu =
        false;
    $("m-notifShade").classList.remove("is-open");
    render();
  };

  $("m-btnHelp").onclick = () => {
    $("m-notifShade").classList.remove("is-open");
    state.phone.drawer = state.phone.drawer === "help" ? null : "help";
    if (state.phone.drawer === "help") showHelp(mHelpViews, "bento");
    render();
  };
  $("m-btnWifi").onclick = () => {
    $("m-notifShade").classList.remove("is-open");
    state.phone.drawer = state.phone.drawer === "wifi" ? null : "wifi";
    if (state.phone.drawer !== "wifi") toggleAddForm(false);
    render();
  };
  $("m-btnCam").onclick = () => {
    state.phone.drawer = null;
    toggleMedia("camera");
  };
  $("m-btnMic").onclick = () => {
    state.phone.drawer = null;
    toggleMedia("mic");
  };
  $("m-btnSpk").onclick = () => {
    state.phone.drawer = null;
    toggleMedia("speaker");
  };

  $("btnTrayChevron").onclick = (e) => {
    e.stopPropagation();
    state.pc.trayOverflowOpen = !state.pc.trayOverflowOpen;
    render();
  };

  $("btnTrayOwl").onclick = (e) => {
    e.stopPropagation();
    state.pc.flyoutOpen = !state.pc.flyoutOpen;
    render();
  };

  document.addEventListener("pointerdown", (e) => {
    const inPc = e.target.closest(
      "#pcFlyoutAnchor, #btnTrayOwl, #sandboxPanel, #deviceMobile",
    );
    const inTray = e.target.closest("#trayOverflowFlyout, #btnTrayChevron");

    let changed = false;
    if (state.pc.flyoutOpen && !inPc && !inTray) {
      state.pc.flyoutOpen = false;
      changed = true;
    }
    if (state.pc.trayOverflowOpen && !inTray && !inPc) {
      state.pc.trayOverflowOpen = false;
      changed = true;
    }
    let closedMenuOnDown = false;
    if (state.phone.camMenu && !e.target.closest("#m-camMenuBox")) {
      state.phone.camMenu = false;
      scheduleHudDim("phone");
      closedMenuOnDown = true;
      changed = true;
    }
    if (state.pc.camMenu && !e.target.closest("#p-camMenuBox")) {
      state.pc.camMenu = false;
      scheduleHudDim("pc");
      closedMenuOnDown = true;
      changed = true;
    }
    if (closedMenuOnDown) {
      document.documentElement.dataset.closedCamMenu = "1";
      setTimeout(() => {
        delete document.documentElement.dataset.closedCamMenu;
      }, 0);
    }
    if (changed) render();
  });

  $("p-btnWifi").onclick = () => {
    state.pc.drawer = state.pc.drawer === "wifi" ? null : "wifi";
    render();
  };
  $("p-btnHelp").onclick = () => {
    state.pc.drawer = state.pc.drawer === "help" ? null : "help";
    if (state.pc.drawer === "help") showHelp(pHelpViews, "bento");
    render();
  };
  $("p-btnCam").onclick = () => {
    state.pc.drawer = null;
    toggleMedia("camera");
  };
  $("p-btnMic").onclick = () => {
    state.pc.drawer = null;
    toggleMedia("mic");
  };
  $("p-btnSpk").onclick = () => {
    state.pc.drawer = null;
    toggleMedia("speaker");
  };

  $("p-btnRemovePaired").onclick = () =>
    $("p-pairedRow").classList.add("hidden");
  $("p-btnCopyIp").onclick = () => {
    navigator.clipboard?.writeText($("p-hostIp").textContent).catch(() => {});
    clearTimeout(copyTimer);
    $("p-btnCopyIp").innerHTML = iconImg(
      "check",
      "w-3.5 h-3.5 owl-icon text-white",
      "Copied",
    );
    $("p-btnCopyIp").classList.add("text-white");
    copyTimer = setTimeout(() => {
      $("p-btnCopyIp").innerHTML = iconImg(
        "copy",
        "w-3.5 h-3.5 owl-icon",
        "Copy",
      );
      $("p-btnCopyIp").classList.remove("text-white");
    }, 1400);
  };

  // Camera HUD & Waveform Controls
  bindRatioBtns = (side, pfx) => {
    const dev = state[side];
    $$(`.js-${pfx}-ratio`).forEach(
      (b) =>
        (b.onclick = (e) => {
          e.stopPropagation();
          if (state.ratio === b.dataset.ratio) dev.camMenu = false;
          else state.ratio = b.dataset.ratio;
          dev.camHud = true;
          scheduleHudDim(side);
          render();
        }),
    );
  };
  bindFormatBtns = (side, pfx) => {
    const dev = state[side];
    $$(`.js-${pfx}-quality`).forEach(
      (b) =>
        (b.onclick = (e) => {
          e.stopPropagation();
          if (state.quality === b.dataset.quality) dev.camMenu = false;
          else state.quality = b.dataset.quality;
          dev.camHud = true;
          scheduleHudDim(side);
          render();
        }),
    );
    $$(`.js-${pfx}-fps`).forEach(
      (b) =>
        (b.onclick = (e) => {
          e.stopPropagation();
          if (state.fps === b.dataset.fps) dev.camMenu = false;
          else {
            state.fps = b.dataset.fps;
            liveFps = targetFpsValue();
            lastFpsSample = performance.now();
          }
          dev.camHud = true;
          scheduleHudDim(side);
          render();
        }),
    );
  };
  const bindCamUi = (side, pfx) => {
    const dev = state[side];
    $(`${pfx}-camLayer`).onclick = (e) => {
      if (e.target.closest(`#${pfx}-camHud`)) return;
      if (document.documentElement.dataset.closedCamMenu) return;
      if (dev.camMenu) {
        dev.camMenu = false;
        dev.camHud = true;
        render();
        scheduleHudDim(side);
      } else {
        dev.camHud = !dev.camHud;
        render();
        dev.camHud ? scheduleHudDim(side) : clearHudTimer(side);
      }
    };
    $(`${pfx}-btnCamMenu`).onclick = () => {
      dev.camHud = true;
      dev.camMenu = !dev.camMenu;
      if (dev.camMenu) dev.dockOpen = false;
      scheduleHudDim(side);
      render();
    };
    bindRatioBtns(side, pfx);
    bindFormatBtns(side, pfx);
    $(`${pfx}-camStatsToggle`).onclick = (e) => {
      e.stopPropagation();
      state.showStats = !state.showStats;
      if (state.showStats) {
        liveFps = targetFpsValue();
        lastFpsSample = performance.now();
      }
      dev.camHud = true;
      scheduleHudDim(side);
      render();
    };
    $(`${pfx}-btnCamOrient`).onclick = (e) => {
      e.stopPropagation();
      const nextLand = !state.phone.isLandscape;
      dev.camHud = true;
      scheduleHudDim(side);
      setOrientation(nextLand);
    };
    $(`${pfx}-btnPreview`).onclick = () => {
      dev.camHud = true;
      dev.camMenu = false;
      state.camHidden = !state.camHidden;
      render();
      scheduleHudDim(side);
    };
    $(`${pfx}-btnMirror`).onclick = () => {
      dev.camHud = true;
      dev.camMenu = false;
      state.mirror = !state.mirror;
      render();
      scheduleHudDim(side);
    };
    $(`${pfx}-btnFlip`).onclick = () => {
      dev.camHud = true;
      dev.camMenu = false;
      state.lens = state.lens === "Front" ? "Back" : "Front";
      render();
      scheduleHudDim(side);
    };
    $(`${pfx}-waveHeader`).onclick = () => {
      if (!state.mic) return;
      if (state.camera) {
        dev.dockOpen = !dev.dockOpen;
        if (dev.dockOpen) {
          dev.camMenu = false;
          clearHudTimer(side);
        } else scheduleHudDim(side);
      } else dev.micQuick = !dev.micQuick;
      render();
    };
    $(`${pfx}-playground`).onclick = (e) => {
      if (
        state.mic &&
        !state.camera &&
        !dev.drawer &&
        !e.target.closest(`#${pfx}-waveDock, #${pfx}-micQuick`)
      ) {
        dev.micQuick = !dev.micQuick;
        render();
      }
    };
  };
  bindCamUi("phone", "m");
  bindCamUi("pc", "p");

  $("m-btnShowAdd").onclick = () => {
    const isOpen = !$("m-addHostForm").classList.contains("hidden");
    toggleAddForm(!isOpen);
  };
  $("m-btnCancelAdd").onclick = () => toggleAddForm(false);
  const addHost = () => {
    const val = $("m-addPcInput").value.trim();
    if (!val) return;
    const clean = val.toLowerCase();
    if (clean === "yash-pc" || clean.startsWith("192.168.1.15")) {
      toggleAddForm(false);
      initiateFromMobile();
      return;
    }
    const row = document.createElement("div");
    row.className =
      "js-saved-host border-b border-white/10 px-4 py-3.5 flex items-center gap-3.5";
    row.innerHTML =
      `<span class="w-5 h-5 flex items-center justify-center shrink-0 opacity-25">${iconImg("globe", "w-[19px] h-[19px] owl-img", "Link")}</span>` +
      `<div class="min-w-0 flex-1"><div class="text-[14px] font-medium text-white/50 leading-snug truncate">${val}</div><div class="text-[12px] text-white/35 leading-snug mt-0.5 truncate">Saved</div></div>` +
      `<button class="py-1 text-[12px] text-white/35 active:text-white/70 shrink-0 cursor-pointer">Remove</button>`;
    row.querySelector("button").onclick = () => row.remove();
    $("m-addHostForm").insertAdjacentElement("beforebegin", row);
    toggleAddForm(false);
  };
  $("m-btnAddPc").onclick = addHost;
  $("m-addPcInput").onkeydown = (e) => {
    if (e.key === "Enter") addHost();
    if (e.key === "Escape") toggleAddForm(false);
  };

  $$("[data-m-help]").forEach(
    (el) => (el.onclick = () => showHelp(mHelpViews, el.dataset.mHelp)),
  );
  $$("[data-m-help-back]").forEach(
    (b) => (b.onclick = () => showHelp(mHelpViews, "bento")),
  );
  $$("[data-p-help]").forEach(
    (el) => (el.onclick = () => showHelp(pHelpViews, el.dataset.pHelp)),
  );
  $$("[data-p-help-back]").forEach(
    (b) => (b.onclick = () => showHelp(pHelpViews, "bento")),
  );

  $$(".js-nr-sl").forEach(
    (s) =>
      (s.oninput = (e) => {
        state.nr = +e.target.value;
        syncAudio();
      }),
  );
  $$(".js-vol-sl").forEach(
    (s) =>
      (s.oninput = (e) => {
        state.vol = +e.target.value;
        syncAudio();
      }),
  );
  $$(".js-iso-sw").forEach(
    (sw) =>
      (sw.onclick = () => {
        state.voiceIso = !state.voiceIso;
        syncAudio();
      }),
  );
  $$(".js-norm-sw").forEach(
    (sw) =>
      (sw.onclick = () => {
        state.normalization = !state.normalization;
        syncAudio();
      }),
  );

  const tickClock = () => {
    const d = new Date();
    const hm = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
    $("m-statusTime").textContent = $("m-lockClock").textContent = hm;

    let hours = d.getHours();
    const ampm = hours >= 12 ? "PM" : "AM";
    hours = hours % 12 || 12;
    const trayHm = `${hours}:${String(d.getMinutes()).padStart(2, "0")} ${ampm}`;
    $("trayTime").textContent = trayHm;
    $("trayDate").textContent =
      `${d.getMonth() + 1}/${d.getDate()}/${d.getFullYear()}`;
    if (state.lastConnectedAt && !activeLink()) render();
  };
  tickClock();
  setInterval(tickClock, 15000);

  syncAudio();
  syncMobilePg();
  fitPhoneStage();
  runBoot();
})();
