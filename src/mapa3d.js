/* Mapa 3D da rota do dia: chão com o mapa do OpenStreetMap, picape amarela com fumaça e bandeiras nas paradas.
   Usa three.js (vendor/three.min.js), que só é baixado quando o mapa aparece pela primeira vez.
   API: Mapa3D.montar(el, dados, opcoes), Mapa3D.soltar(), Mapa3D.camera('geral'|'seguir'), Mapa3D.selecionar(id), Mapa3D.marcar(bool) */
(function () {
  'use strict';
  let carregando = null;
  function carregarThree() {
    if (window.THREE) return Promise.resolve();
    if (carregando) return carregando;
    carregando = new Promise((ok, falha) => {
      const s = document.createElement('script'); s.src = 'vendor/three.min.js'; s.async = true;
      s.onload = ok; s.onerror = () => { carregando = null; falha(new Error('three')); };
      document.head.appendChild(s);
    });
    return carregando;
  }

  /* ---------- Mercator ---------- */
  const mx = (lng) => (lng + 180) / 360;
  const my = (lat) => { const s = Math.sin(lat * Math.PI / 180); return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI); };
  const lngDe = (x) => x * 360 - 180;
  const latDe = (y) => { const n = Math.PI - 2 * Math.PI * y; return 180 / Math.PI * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n))); };

  /* ---------- Cores (as do app; convertidas para o 3D sair igual à logo) ---------- */
  const AM = '#FAB602', AM2 = '#D99A00', BR = '#F3EEE6', VID = '#2B2A3A', ESCURO = '#17140F', CINZA = '#8A8378', FUNDO = '#1A1612';
  let T = null;
  const col = (c) => new T.Color(c).convertSRGBToLinear();
  const MAT = {};
  function mat(c, o) {
    const k = c + JSON.stringify(o || {}); if (MAT[k]) return MAT[k];
    const op = Object.assign({ roughness: 0.5, metalness: 0 }, o || {}); if (op.emissive) op.emissive = col(op.emissive);
    return (MAT[k] = new T.MeshStandardMaterial(Object.assign(op, { color: col(c) })));
  }
  function rr(w, h, c) {
    const s = new T.Shape(), x = -w / 2, y = -h / 2;
    s.moveTo(x + c, y); s.lineTo(x + w - c, y); s.quadraticCurveTo(x + w, y, x + w, y + c); s.lineTo(x + w, y + h - c); s.quadraticCurveTo(x + w, y + h, x + w - c, y + h);
    s.lineTo(x + c, y + h); s.quadraticCurveTo(x, y + h, x, y + h - c); s.lineTo(x, y + c); s.quadraticCurveTo(x, y, x + c, y); return s;
  }
  function rbox(w, h, d, r, cor, o) {
    const g = new T.ExtrudeGeometry(rr(w - 2 * r, h - 2 * r, Math.min(w - 2 * r, h - 2 * r) * 0.25), { depth: Math.max(0.001, d - 2 * r), bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 4, curveSegments: 6 });
    g.center(); const m = new T.Mesh(g, mat(cor, o)); m.castShadow = true; return m;
  }
  const at = (m, x, y, z, rz) => { m.position.set(x, y, z); if (rz) m.rotation.z = rz; return m; };

  /* ---------- Estado ---------- */
  let R = null, S = null, C = null, cv = null, chao = null, din = null, falhou = false;
  let carro, ch, rodas, ESC, puffs = [], pi = 0, aneis = [];
  let slot = null, opc = {}, dados = null, chaveCena = '', chaveChao = '', modoCam = 'geral', sel = null, marcando = false;
  let mundo = null, caminho = null, bandeiras = [], proxBand = null;
  let raf = 0, t0 = null, ult = 0, head = 0, prevP = null, prevV = 0, tilt = 0, emit = 0, quadro = 0, ro = null;
  const RR = 0.46, ESCALA_CARRO = 1.45, ESC_BAND = 1.3;
  const camPos = { x: 0, y: 24, z: 33 }, camAlvo = { x: 0, y: 0, z: 0 };

  function iniciar3d() {
    T = window.THREE;
    cv = document.createElement('canvas'); cv.className = 'mapa3d-cv';
    try { R = new T.WebGLRenderer({ canvas: cv, antialias: true }); } catch (e) { falhou = true; return; }
    R.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.outputEncoding = T.sRGBEncoding;
    S = new T.Scene(); S.background = new T.Color(FUNDO); S.fog = new T.Fog(col(FUNDO), 40, 80);
    C = new T.PerspectiveCamera(42, 1, 0.1, 400);
    S.add(new T.HemisphereLight(col('#FFF6E6'), col('#3A3026'), 0.75));
    const sol = new T.DirectionalLight(col('#FFF4E2'), 1.6); sol.position.set(-20, 32, 18); sol.castShadow = true; sol.shadow.mapSize.set(1024, 1024);
    Object.assign(sol.shadow.camera, { left: -60, right: 60, top: 55, bottom: -55, near: 1, far: 140 }); sol.shadow.bias = -0.0006; S.add(sol);
    const borda = new T.Mesh(new T.PlaneGeometry(800, 800), mat('#1F1B16', { roughness: 1 })); borda.rotation.x = -Math.PI / 2; borda.position.y = -0.03; S.add(borda);
    montarCarro(); montarFumaca();
    aneis = [0, 1].map(() => { const m = new T.Mesh(new T.RingGeometry(0.95, 1.2, 56), new T.MeshBasicMaterial({ color: col(AM), transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide })); m.rotation.x = -Math.PI / 2; S.add(m); return m; });
    cv.addEventListener('click', clique);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) ligar(); });
  }

  /* ---------- Picape ---------- */
  function montarCarro() {
    carro = new T.Group(); ch = new T.Group(); carro.add(ch);
    const LUZ = ['#FFF0B0', { emissive: '#6A5A20' }], FREIO = ['#E24B4A', { emissive: '#3A0E0E' }], VG = { roughness: 0.15 };
    ch.add(at(rbox(3.3, 0.72, 1.55, 0.28, AM), 0, 0.82, 0)); ch.add(at(rbox(1.25, 0.85, 1.42, 0.3, AM), 0.42, 1.52, 0));
    ch.add(at(rbox(0.08, 0.52, 1.14, 0.035, VID, VG), 1.07, 1.52, 0, -0.18)); ch.add(at(rbox(0.08, 0.45, 1.1, 0.035, VID, VG), -0.22, 1.55, 0));
    [0.7, -0.7].forEach((z) => ch.add(at(rbox(0.8, 0.46, 0.06, 0.025, VID, VG), 0.42, 1.54, z)));
    [0.72, -0.72].forEach((z) => ch.add(at(rbox(1.45, 0.36, 0.1, 0.04, AM), -0.92, 1.32, z))); ch.add(at(rbox(0.1, 0.36, 1.5, 0.04, AM), -1.62, 1.32, 0));
    ch.add(at(rbox(1.4, 0.06, 1.34, 0.02, '#3A342B'), -0.92, 1.2, 0)); [0.78, -0.78].forEach((z) => ch.add(at(rbox(1.2, 0.05, 0.04, 0.015, AM2), 0, 1.0, z)));
    [[-0.55, 0], [-0.95, 0.15], [-1.32, 0.3]].forEach(([x, r], k) => {
      const cad = new T.Group(); cad.add(at(rbox(0.5, 0.07, 0.5, 0.025, BR), 0, 0, 0)); cad.add(at(rbox(0.07, 0.55, 0.5, 0.025, BR), -0.24, 0.27, 0));
      [[0.2, 0.2], [0.2, -0.2], [-0.2, 0.2], [-0.2, -0.2]].forEach(([a, b]) => { const p = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 0.42, 6), mat('#B9B3A8')); p.position.set(a, -0.21, b); cad.add(p); });
      cad.position.set(x, 1.55 + k * 0.02, k % 2 ? 0.15 : -0.15); cad.rotation.z = 0.5 + r * 0.3; cad.rotation.y = r; cad.traverse((o) => { o.castShadow = true; }); ch.add(cad);
    });
    ch.add(at(rbox(0.3, 0.32, 1.66, 0.13, BR), 1.66, 0.52, 0)); ch.add(at(rbox(0.3, 0.3, 1.66, 0.13, '#B9B3A8'), -1.66, 0.52, 0));
    [0.52, -0.52].forEach((z) => { ch.add(at(rbox(0.14, 0.22, 0.34, 0.06, LUZ[0], LUZ[1]), 1.6, 0.95, z)); ch.add(at(rbox(0.12, 0.2, 0.28, 0.05, FREIO[0], FREIO[1]), -1.6, 0.95, z)); });
    [0.82, -0.82].forEach((z) => ch.add(at(rbox(0.24, 0.17, 0.13, 0.05, BR), 0.98, 1.25, z)));
    const e = new T.Mesh(new T.CylinderGeometry(0.09, 0.09, 0.3, 10), mat('#8C877E', { metalness: 0.4, roughness: 0.35 })); e.rotation.z = Math.PI / 2; e.position.set(-1.75, 0.45, 0.5); ch.add(e);
    ESC = new T.Vector3(-1.95, 0.45, 0.5); rodas = [];
    [[1.05, 0.78], [1.05, -0.78], [-1.05, 0.78], [-1.05, -0.78]].forEach(([x, z]) => {
      const piv = new T.Group(); piv.position.set(x, RR, z);
      const pn = new T.Mesh(new T.CylinderGeometry(RR, RR, 0.4, 26), mat(VID, { roughness: 0.85 })); pn.rotation.x = Math.PI / 2; pn.castShadow = true; piv.add(pn);
      const cubo = new T.Mesh(new T.CylinderGeometry(RR * 0.46, RR * 0.46, 0.42, 16), mat(AM)); cubo.rotation.x = Math.PI / 2; piv.add(cubo);
      piv.add(new T.Mesh(new T.BoxGeometry(RR * 0.8, 0.07, 0.43), mat('#8C877E'))); carro.add(piv); rodas.push(piv);
    });
    carro.scale.setScalar(ESCALA_CARRO); S.add(carro);
  }
  function montarFumaca() {
    const g = new T.SphereGeometry(0.26, 10, 8);
    for (let i = 0; i < 40; i++) {
      const m = new T.Mesh(g, new T.MeshStandardMaterial({ color: col('#E8E2D8'), roughness: 1, transparent: true, opacity: 0, depthWrite: false }));
      m.visible = false; S.add(m); puffs.push({ m: m, age: 9, life: 1 });
    }
  }
  function soltar(forte) {
    const p = puffs[pi++ % puffs.length]; p.m.position.copy(ESC.clone().applyMatrix4(carro.matrixWorld));
    p.age = 0; p.life = forte ? 1.3 : 1.0; p.vx = (Math.random() - 0.5) * 0.4; p.vz = (Math.random() - 0.5) * 0.4; p.s0 = forte ? 0.55 : 0.4; p.m.visible = true;
  }

  /* ---------- Bandeiras e casa ---------- */
  function texNum(txt, cor) {
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
    if (txt === 'ok') { x.strokeStyle = cor; x.lineWidth = 30; x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath(); x.moveTo(72, 132); x.lineTo(112, 172); x.lineTo(186, 90); x.stroke(); }
    else { x.fillStyle = cor; x.font = '800 ' + (txt.length > 1 ? 150 : 180) + 'px "DM Sans", Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, 128, 142); }
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; return t;
  }
  function bandeira(p) {
    const e = p.tipo === 'e', g0 = new T.Group(), giro = new T.Group(); g0.add(giro);
    const base = new T.Mesh(new T.CylinderGeometry(0.62, 0.72, 0.14, 40), mat('#2A251D', { roughness: 0.7 })); base.position.y = 0.07; base.receiveShadow = base.castShadow = true; g0.add(base);
    const aro = new T.Mesh(new T.TorusGeometry(0.6, 0.05, 10, 40), mat(e ? AM : BR)); aro.rotation.x = Math.PI / 2; aro.position.y = 0.15; g0.add(aro);
    const mastro = new T.Mesh(new T.CylinderGeometry(0.06, 0.06, 3, 16), mat(BR)); mastro.position.y = 1.6; mastro.castShadow = true; giro.add(mastro);
    const bola = new T.Mesh(new T.SphereGeometry(0.14, 16, 12), mat(AM)); bola.position.y = 3.12; giro.add(bola);
    const geo = new T.PlaneGeometry(1.4, 0.95, 14, 4); geo.translate(0.7, 0, 0);
    const cor = new T.MeshStandardMaterial({ color: col(p.feito ? CINZA : (e ? AM : ESCURO)), side: T.DoubleSide, roughness: 0.5 });
    const fl = new T.Mesh(geo, cor); fl.position.set(0.06, 2.55, 0); fl.castShadow = true; giro.add(fl);
    const ng = new T.PlaneGeometry(0.7, 0.7, 8, 8); ng.translate(0.62, 0, 0.02);
    const nm = new T.Mesh(ng, new T.MeshStandardMaterial({ map: p.feito ? texNum('ok', BR) : texNum(String(p.num), e ? ESCURO : AM), transparent: true, side: T.DoubleSide }));
    nm.position.copy(fl.position); giro.add(nm);
    g0.userData = { id: p.id, giro: giro, feito: p.feito, geos: [[geo, geo.attributes.position.array.slice()], [ng, ng.attributes.position.array.slice()]], fase: p.num * 1.1 };
    g0.traverse((o) => { o.userData.raiz = g0; });
    return g0;
  }
  function casinha() {
    const c = new T.Group(), VG = { roughness: 0.15 };
    c.add(at(rbox(1.8, 1.15, 1.45, 0.14, BR), 0, 0.6, 0));
    [1, -1].forEach((s) => { const t = rbox(2.1, 0.16, 1.02, 0.07, AM); t.position.set(0, 1.5, s * 0.36); t.rotation.x = s * 0.62; c.add(t); });
    c.add(at(rbox(0.42, 0.66, 0.1, 0.05, ESCURO), 0, 0.36, 0.74)); [-0.55, 0.55].forEach((x) => c.add(at(rbox(0.34, 0.34, 0.08, 0.04, VID, VG), x, 0.72, 0.74)));
    c.add(at(rbox(0.26, 0.55, 0.26, 0.05, '#8C6A4A'), 0.55, 1.7, -0.3));
    const b = new T.Mesh(new T.CylinderGeometry(1.5, 1.6, 0.12, 40), mat('#2A251D', { roughness: 0.7 })); b.position.y = 0.03; b.receiveShadow = true; c.add(b);
    c.rotation.y = 0.35; c.scale.setScalar(1.35); return c;
  }

  /* ---------- Mundo: área do mapa e conversão lat/lng → 3D ---------- */
  function calcularMundo(d) {
    const caixa = (ps) => { let x0 = 1, x1 = 0, y0 = 1, y1 = 0; ps.forEach(([la, ln]) => { const x = mx(ln), y = my(la); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }); return { x0, x1, y0, y1 }; };
    const pontos = [[d.casa.lat, d.casa.lng]].concat(d.paradas.filter((p) => p.lat != null).map((p) => [p.lat, p.lng]));
    const a = caixa(pontos), t = caixa(pontos.concat(d.rota || []));
    const vao = Math.max(a.x1 - a.x0, (a.y1 - a.y0) * 1.3, 1.6e-5); // tamanho da área das paradas (mínimo ~600 m)
    const k = 30 / vao; // as paradas ocupam ~30 unidades: picape e bandeiras ficam num tamanho bom de ver
    const m = vao * 1.15; // chão sobrando em volta, para o mapa ir até a borda da tela
    const x0 = Math.min(a.x0, t.x0) - m, x1 = Math.max(a.x1, t.x1) + m, y0 = Math.min(a.y0, t.y0) - m * 0.8, y1 = Math.max(a.y1, t.y1) + m * 0.5;
    const xc = (x0 + x1) / 2, yc = (y0 + y1) / 2;
    return { x0: x0, x1: x1, y0: y0, y1: y1, xc: xc, yc: yc, k: k, W: (x1 - x0) * k, H: (y1 - y0) * k };
  }
  const wx = (lng) => (mx(lng) - mundo.xc) * mundo.k;
  const wz = (lat) => (my(lat) - mundo.yc) * mundo.k;

  /* ---------- Chão: azulejos do OpenStreetMap, escurecidos no tom do app ---------- */
  function criarChao() {
    if (chao) { S.remove(chao); chao.geometry.dispose(); if (chao.material.map) chao.material.map.dispose(); chao.material.dispose(); }
    const c = document.createElement('canvas'), m = mundo;
    let z = 17; while (z > 10 && ((m.x1 - m.x0) * 256 * Math.pow(2, z) > 2048 || (m.y1 - m.y0) * 256 * Math.pow(2, z) > 2048)) z--;
    const n = 256 * Math.pow(2, z);
    c.width = Math.max(64, Math.round((m.x1 - m.x0) * n)); c.height = Math.max(64, Math.round((m.y1 - m.y0) * n));
    const g = c.getContext('2d'); g.fillStyle = '#24201A'; g.fillRect(0, 0, c.width, c.height);
    const tex = new T.CanvasTexture(c); tex.encoding = T.sRGBEncoding; tex.anisotropy = R.capabilities.getMaxAnisotropy();
    chao = new T.Mesh(new T.PlaneGeometry(m.W, m.H), new T.MeshStandardMaterial({ map: tex, roughness: 1 })); chao.rotation.x = -Math.PI / 2; chao.receiveShadow = true; S.add(chao);
    const px = (la, ln) => [(mx(ln) - m.x0) * n, (my(la) - m.y0) * n];
    const desenharRota = () => {
      if (!dados.rota || dados.rota.length < 2) return;
      g.save(); g.strokeStyle = 'rgba(250,182,2,.55)'; g.lineWidth = Math.max(3, c.width / 260); g.lineCap = 'round'; g.lineJoin = 'round';
      g.setLineDash([g.lineWidth * 2, g.lineWidth * 2]); g.beginPath(); dados.rota.forEach(([la, ln], i) => { const [x, y] = px(la, ln); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke(); g.restore();
    };
    desenharRota(); tex.needsUpdate = true;
    const chave = chaveChao, tx0 = Math.floor(m.x0 * Math.pow(2, z)), tx1 = Math.floor(m.x1 * Math.pow(2, z)), ty0 = Math.floor(m.y0 * Math.pow(2, z)), ty1 = Math.floor(m.y1 * Math.pow(2, z));
    const base = document.createElement('canvas'); base.width = c.width; base.height = c.height; const bg = base.getContext('2d');
    const pend = [];
    for (let tx = tx0; tx <= tx1; tx++) for (let ty = ty0; ty <= ty1; ty++) {
      pend.push(new Promise((ok) => {
        const im = new Image(); im.crossOrigin = 'anonymous';
        im.onload = () => { bg.drawImage(im, tx * 256 - m.x0 * n, ty * 256 - m.y0 * n); ok(true); }; im.onerror = () => ok(false);
        im.src = 'https://tile.openstreetmap.org/' + z + '/' + tx + '/' + ty + '.png';
      }));
    }
    Promise.all(pend).then((r) => {
      if (chave !== chaveChao || !r.some(Boolean)) return;
      try { escurecer(bg, base.width, base.height); } catch (e) { return; }
      g.drawImage(base, 0, 0); desenharRota(); tex.needsUpdate = true;
    });
  }
  function escurecer(g, w, h) {
    const im = g.getImageData(0, 0, w, h), d = im.data;
    const BG = [36, 32, 26], RUA = [70, 62, 50], RUAP = [92, 80, 58], VERDE = [37, 52, 31], AGUA = [28, 42, 54], PREDIO = [46, 41, 34], TXT = [190, 180, 164];
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], gg = d[i + 1], b = d[i + 2]; if (!d[i + 3]) { d[i] = BG[0]; d[i + 1] = BG[1]; d[i + 2] = BG[2]; d[i + 3] = 255; continue; }
      const L = 0.299 * r + 0.587 * gg + 0.114 * b; let o;
      if (L < 150) { const t = (150 - L) / 150; o = [BG[0] + (TXT[0] - BG[0]) * t, BG[1] + (TXT[1] - BG[1]) * t, BG[2] + (TXT[2] - BG[2]) * t]; }
      else if (b > r + 12 && b >= gg - 6) o = AGUA;
      else if (gg > r + 8 && gg > b + 8) o = VERDE;
      else if (r - b > 35 && L > 185) o = RUAP;
      else if (L >= 247) o = RUA;
      else if (L < 229) o = PREDIO;
      else o = BG;
      d[i] = o[0]; d[i + 1] = o[1]; d[i + 2] = o[2]; d[i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
  }

  /* ---------- Caminho que a picape faz (só o que falta) ---------- */
  function montarCaminho() {
    const pts = (dados.caminho || []).map(([la, ln]) => ({ x: wx(ln), z: wz(la) }));
    if (pts.length < 2) { caminho = null; return; }
    const acc = [0]; for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
    const total = acc[acc.length - 1]; if (total < 0.01) { caminho = null; return; }
    // Cada parada cai no primeiro ponto do caminho que passa por ela, sempre depois da parada anterior.
    let desde = 0;
    const paradas = (dados.paradasCaminho || []).map(([la, ln]) => {
      const x = wx(ln), z = wz(la); let bi = desde, bd = Infinity;
      for (let i = desde; i < pts.length; i++) { const dd = Math.hypot(pts[i].x - x, pts[i].z - z); if (dd < bd) { bd = dd; bi = i; } if (bd < 0.5 && dd > bd + 1.5) break; }
      desde = bi; return acc[bi];
    });
    const marcos = [0].concat(paradas.filter((s, i, a) => s > 0 && (i === 0 || s > a[i - 1]))); if (marcos[marcos.length - 1] < total - 0.01) marcos.push(total);
    const pernas = []; for (let i = 1; i < marcos.length; i++) pernas.push({ s0: marcos[i - 1], s1: marcos[i] });
    const tempoTotal = Math.min(40, Math.max(14, total / 2.4));
    pernas.forEach((p) => { p.dur = Math.max(2.2, tempoTotal * (p.s1 - p.s0) / total); });
    // fita amarela do trecho já percorrido na animação
    const pos = new Float32Array((pts.length - 1) * 18);
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, nx = -dz / l * 0.26, nz = dx / l * 0.26, y = 0.06;
      pos.set([a.x + nx, y, a.z + nz, a.x - nx, y, a.z - nz, b.x + nx, y, b.z + nz, a.x - nx, y, a.z - nz, b.x - nx, y, b.z - nz, b.x + nx, y, b.z + nz], i * 18);
    }
    const gfita = new T.BufferGeometry(); gfita.setAttribute('position', new T.BufferAttribute(pos, 3)); gfita.computeVertexNormals();
    const fita = new T.Mesh(gfita, new T.MeshBasicMaterial({ color: col(AM), side: T.DoubleSide })); fita.renderOrder = 2; din.add(fita);
    caminho = { pts: pts, acc: acc, total: total, pernas: pernas, fita: fita, ciclo: pernas.reduce((s, p) => s + p.dur, 0) + 1.6 * (pernas.length - 1) + 2.6 };
  }
  function pontoEm(s) {
    const c = caminho; s = Math.max(0, Math.min(c.total, s));
    let lo = 0, hi = c.acc.length - 1; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (c.acc[mid] <= s) lo = mid; else hi = mid; }
    const a = c.pts[lo], b = c.pts[hi], f = (s - c.acc[lo]) / ((c.acc[hi] - c.acc[lo]) || 1);
    return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, i: lo };
  }
  const suave = (f) => (f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2);
  function estado(seg) {
    const c = caminho; let m = seg % c.ciclo;
    for (let i = 0; i < c.pernas.length; i++) {
      const p = c.pernas[i];
      if (m < p.dur) return { s: p.s0 + (p.s1 - p.s0) * suave(m / p.dur), parado: false };
      m -= p.dur; const pz = i < c.pernas.length - 1 ? 1.6 : 2.6;
      if (m < pz) return { s: p.s1, parado: true, virar: m / pz > 0.5 && i < c.pernas.length - 1 };
      m -= pz;
    }
    return { s: 0, parado: true };
  }

  /* ---------- Montar cena com os dados ---------- */
  function aplicarDados() {
    const chave = JSON.stringify([dados.casa, dados.semCasa, dados.paradas, dados.caminho && dados.caminho.length, dados.rota && dados.rota.length]);
    if (chave === chaveCena) return; chaveCena = chave;
    const novoMundo = calcularMundo(dados), cc = [novoMundo.x0, novoMundo.y0, novoMundo.x1, novoMundo.y1].map((v) => v.toFixed(7)).join() + (dados.rota ? dados.rota.length : 0);
    mundo = novoMundo;
    if (din) { S.remove(din); din.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
    din = new T.Group(); S.add(din);
    if (cc !== chaveChao) { chaveChao = cc; criarChao(); }
    if (!dados.semCasa) { const casa = casinha(); casa.position.set(wx(dados.casa.lng), 0, wz(dados.casa.lat)); din.add(casa); }
    bandeiras = dados.paradas.filter((p) => p.lat != null).map((p) => { const b = bandeira(p); b.position.set(wx(p.lng), 0, wz(p.lat)); b.scale.setScalar(ESC_BAND); din.add(b); return b; });
    // Bandeiras no mesmo ponto (mesma rua ou bairro) ficam lado a lado, em vez de uma em cima da outra.
    const grupos = [];
    bandeiras.forEach((b) => { const g = grupos.find((x) => Math.hypot(x[0].position.x - b.position.x, x[0].position.z - b.position.z) < 2.2); if (g) g.push(b); else grupos.push([b]); });
    grupos.forEach((g) => { if (g.length < 2) return; const cx = g[0].position.x, cz = g[0].position.z, r = 1.3 + g.length * 0.25;
      g.forEach((b, i) => { const a = i / g.length * Math.PI * 2 - Math.PI / 2; b.position.set(cx + Math.cos(a) * r, 0, cz + Math.sin(a) * r); }); });
    proxBand = bandeiras.find((b) => b.userData.id === dados.proxId) || null;
    montarCaminho(); t0 = null;
    if (!caminho) { const c0 = { x: wx(dados.casa.lng) + 2.2, z: wz(dados.casa.lat) + 1.2 }; carro.position.set(c0.x, 0, c0.z); }
    enquadrar(true);
  }
  /** Põe a câmera inclinada de um jeito que a casa e todas as bandeiras caibam na tela. */
  function enquadrar(pular) {
    if (!mundo || !dados) return;
    const pts = [[wx(dados.casa.lng), wz(dados.casa.lat)]].concat(bandeiras.map((b) => [b.position.x, b.position.z]));
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    pts.forEach(([x, z]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); });
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, ang = 44 * Math.PI / 180, dy = Math.sin(ang), dz = Math.cos(ang);
    const topo = opc.modo === 'mini' ? 0.78 : 0.6, v = new T.Vector3();
    const cabe = (d) => {
      C.position.set(cx, d * dy, cz + d * dz); C.lookAt(cx, 0, cz); C.updateMatrixWorld();
      return pts.every(([x, z]) => [[0, 0.2], [0, 3.6], [1.6, 3.2], [-1.6, 0.2]].every(([ox, oy]) => { v.set(x + ox, oy, z).project(C); return v.x > -0.86 && v.x < 0.86 && v.y > -0.84 && v.y < topo; }));
    };
    let d = 16; while (d < 400 && !cabe(d)) d *= 1.06;
    camPos.x = cx; camPos.y = d * dy; camPos.z = cz + d * dz; camAlvo.x = cx; camAlvo.y = 0; camAlvo.z = cz;
    S.fog.near = d * 1.2; S.fog.far = d * 2.6;
    if (pular) { C.position.set(camPos.x, camPos.y, camPos.z); C.userData.alvo = { x: cx, y: 0, z: cz }; C.lookAt(cx, 0, cz); }
    else { C.position.set(camPos.x, camPos.y, camPos.z); C.lookAt(cx, 0, cz); }
  }

  /* ---------- Toques ---------- */
  function clique(e) {
    if (!T) return;
    if (opc.modo === 'mini') { if (opc.aoTocar) opc.aoTocar(null); return; }
    const r = cv.getBoundingClientRect(), ray = new T.Raycaster();
    ray.setFromCamera({ x: (e.clientX - r.left) / r.width * 2 - 1, y: -(e.clientY - r.top) / r.height * 2 + 1 }, C);
    if (marcando && chao) {
      const h = ray.intersectObject(chao); if (!h.length) return;
      const p = h[0].point, x = p.x / mundo.k + mundo.xc, y = p.z / mundo.k + mundo.yc;
      if (opc.aoMarcar) opc.aoMarcar(latDe(y), lngDe(x)); return;
    }
    const h = ray.intersectObjects(bandeiras, true);
    if (h.length && opc.aoTocar) opc.aoTocar(h[0].object.userData.raiz.userData.id);
  }

  /* ---------- Animação ---------- */
  function angMix(a, b, f) { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * f; }
  function quadroAnim(ts) {
    raf = 0;
    if (!cv.isConnected || document.hidden) return;
    const mini = opc.modo === 'mini', reduz = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    quadro++; if (mini && quadro % 2) { raf = requestAnimationFrame(quadroAnim); return; }
    if (t0 === null) { t0 = ts; ult = ts; }
    const dt = Math.min(0.06, (ts - ult) / 1000); ult = ts; const t = ts / 1000;
    let parado = true, acc = 0;
    if (caminho) {
      const e = reduz ? { s: 0, parado: true } : estado((ts - t0) / 1000);
      const p = pontoEm(e.s), adiante = pontoEm(e.s + 0.6), atras = pontoEm(e.s - 0.6);
      let alvoAng = Math.atan2(adiante.z - atras.z, adiante.x - atras.x);
      if (e.virar) { const q = pontoEm(e.s + 1.2); alvoAng = Math.atan2(q.z - p.z, q.x - p.x); }
      if (prevP === null) head = alvoAng;
      head = angMix(head, alvoAng, 1 - Math.exp(-dt * 6));
      carro.position.set(p.x, 0, p.z); carro.rotation.y = -head;
      const dist = prevP ? Math.hypot(p.x - prevP.x, p.z - prevP.z) : 0; prevP = { x: p.x, z: p.z };
      const v = dist / Math.max(dt, 1e-3); acc = (v - prevV) / Math.max(dt, 1e-3); prevV = v; parado = e.parado;
      rodas.forEach((r) => { r.rotation.z -= dist / (RR * ESCALA_CARRO); });
      caminho.fita.geometry.setDrawRange(0, p.i * 6);
    }
    tilt += (Math.max(-0.07, Math.min(0.07, -acc * 0.004)) - tilt) * Math.min(1, dt * 6);
    ch.rotation.z = tilt; ch.position.y = parado ? Math.sin(ts * 0.025) * 0.012 : Math.abs(Math.sin(ts * 0.012)) * 0.04;
    carro.updateMatrixWorld();
    emit -= dt; if (!reduz && emit <= 0) { soltar(!parado && acc > 2); emit = parado ? 0.35 : 0.09; }
    puffs.forEach((p) => {
      if (!p.m.visible) return; p.age += dt; const f = p.age / p.life; if (f >= 1) { p.m.visible = false; return; }
      p.m.position.y += dt * 0.9; p.m.position.x += p.vx * dt; p.m.position.z += p.vz * dt; p.m.scale.setScalar(p.s0 + f * 1.6); p.m.material.opacity = 0.75 * (1 - f) * (f < 0.1 ? f * 10 : 1);
    });
    bandeiras.forEach((g0) => {
      const u = g0.userData, on = sel === u.id, alvo = ESC_BAND * (on ? 1.3 : (g0 === proxBand ? 1.1 : 1)) * (u.feito ? 0.85 : 1);
      g0.scale.setScalar(g0.scale.x + (alvo - g0.scale.x) * Math.min(1, dt * 8));
      u.giro.rotation.y = Math.atan2(C.position.x - g0.position.x, C.position.z - g0.position.z) - Math.PI / 2 + 0.35;
      const forca = u.feito ? 0.05 : 0.13;
      u.geos.forEach(([geo, b]) => { const a = geo.attributes.position; for (let i = 0; i < a.count; i++) { const x = b[i * 3]; a.array[i * 3 + 2] = b[i * 3 + 2] + Math.sin(x * 3.2 - t * 4 + u.fase) * forca * Math.min(1, x / 0.4); } a.needsUpdate = true; geo.computeVertexNormals(); });
    });
    const fr = (ts * 0.0011) % 1;
    aneis.forEach((a, j) => { if (!proxBand) { a.material.opacity = 0; return; } const f = (fr + j * 0.5) % 1; a.position.set(proxBand.position.x, 0.09, proxBand.position.z); a.scale.setScalar(1 + f * 2.4); a.material.opacity = 0.85 * (1 - f); });
    let px = camPos.x, py = camPos.y, pz = camPos.z, ax = camAlvo.x, ay = camAlvo.y, az = camAlvo.z;
    if (modoCam === 'seguir' && !mini) { const fx = Math.cos(head), fz = Math.sin(head), q = carro.position; px = q.x - fx * 14; py = 10; pz = q.z - fz * 14; ax = q.x + fx * 6; ay = 0; az = q.z + fz * 6; }
    const k = 1 - Math.exp(-dt * 2.5);
    C.position.x += (px - C.position.x) * k; C.position.y += (py - C.position.y) * k; C.position.z += (pz - C.position.z) * k;
    C.userData.alvo = C.userData.alvo || { x: ax, y: ay, z: az }; const al = C.userData.alvo; al.x += (ax - al.x) * k; al.y += (ay - al.y) * k; al.z += (az - al.z) * k; C.lookAt(al.x, al.y, al.z);
    R.render(S, C);
    if (!reduz) raf = requestAnimationFrame(quadroAnim);
  }
  function ligar() { if (!raf && cv && cv.isConnected && !document.hidden) raf = requestAnimationFrame(quadroAnim); }
  function tamanho() {
    if (!slot || !R) return; const w = slot.clientWidth, h = slot.clientHeight; if (!w || !h) return;
    R.setPixelRatio(Math.min(window.devicePixelRatio || 1, opc.modo === 'mini' ? 1.5 : 2)); R.setSize(w, h, false); C.aspect = w / h; C.updateProjectionMatrix();
    if (Math.abs((C.userData.aspecto || 0) - C.aspect) > 0.01 || C.userData.modo !== opc.modo) { C.userData.aspecto = C.aspect; C.userData.modo = opc.modo; enquadrar(true); }
    if (!raf) R.render(S, C);
  }

  /* ---------- API ---------- */
  window.Mapa3D = {
    /** Mostra o mapa dentro de el. dados: { casa:{lat,lng}, paradas:[{id,lat,lng,tipo:'e'|'r',num,feito}], proxId, rota:[[lat,lng]], caminho:[[lat,lng]], paradasCaminho:[[lat,lng]] } */
    montar(el, d, o) {
      slot = el; dados = d; opc = o || {};
      return carregarThree().then(() => {
        if (!T) iniciar3d();
        if (falhou) { el.innerHTML = '<div class="mapa3d-erro">Este aparelho não consegue mostrar o mapa em 3D.</div>'; return; }
        if (slot !== el || !el.isConnected) return;
        if (cv.parentNode !== el) el.appendChild(cv);
        el.classList.toggle('marcando', marcando);
        if (ro) ro.disconnect(); ro = new ResizeObserver(tamanho); ro.observe(el);
        aplicarDados(); tamanho(); ligar();
      }).catch(() => { el.innerHTML = '<div class="mapa3d-erro">Sem internet para abrir o mapa agora.</div>'; });
    },
    soltar() { if (raf) cancelAnimationFrame(raf); raf = 0; slot = null; },
    camera(m) { modoCam = m; },
    selecionar(id) { sel = id; },
    marcar(on) { marcando = !!on; if (slot) slot.classList.toggle('marcando', marcando); },
  };
})();
