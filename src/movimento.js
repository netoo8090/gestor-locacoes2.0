/* Movimento: animações com física de mola, todas num único relógio (requestAnimationFrame).
   Só mexe em posição, escala, rotação e transparência, que o celular desenha sem esforço.
   Quem liga "Reduzir movimento" no iPhone vê tudo pronto, sem animação. */
const Mov = (function () {
  'use strict';
  const reduz = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // [rigidez, amortecimento]: follow segue o dedo; settle assenta com um leve balanço; soft para painéis;
  // lead/trail para a pílula elástica; pop para o "pulinho"; papel para o recibo saindo da impressora.
  const PR = { follow: [900, 50], settle: [280, 22], soft: [260, 24], lead: [640, 38], trail: [190, 19], pop: [520, 16], papel: [95, 17], firme: [420, 36] };
  const ativas = new Set(); let raf = 0, ult = 0;
  function relogio(ts) {
    const dt = Math.min(0.034, ult ? (ts - ult) / 1000 : 1 / 60); ult = ts;
    ativas.forEach((m) => m._passo(dt));
    if (ativas.size) raf = requestAnimationFrame(relogio); else { raf = 0; ult = 0; }
  }
  function ligar() { if (!raf) { ult = 0; raf = requestAnimationFrame(relogio); } }
  function mola(x0, pr, cb) {
    const m = {
      x: x0, v: 0, alvo: x0, k: PR[pr][0], c: PR[pr][1], fim: null,
      _acabar() { ativas.delete(m); m.cb(m.x); const f = m.fim; m.fim = null; if (f) f(); },
      _passo(dt) {
        let t = dt;
        while (t > 1e-6) { const h = Math.min(t, 1 / 240); m.v += (-m.k * (m.x - m.alvo) - m.c * m.v) * h; m.x += m.v * h; t -= h; }
        const tol = 1e-3 * Math.max(1, Math.abs(m.alvo));
        if (Math.abs(m.x - m.alvo) < tol && Math.abs(m.v) < tol * 10) { m.x = m.alvo; m.v = 0; m._acabar(); return; }
        m.cb(m.x);
      },
      para(a, p) { if (p) { m.k = PR[p][0]; m.c = PR[p][1]; } m.alvo = a; if (reduz()) { m.x = a; m.v = 0; m._acabar(); return m; } ativas.add(m); ligar(); return m; },
      ja(a) { m.x = m.alvo = a; m.v = 0; ativas.delete(m); m.cb(a); return m; },
      chute(v) { if (reduz()) return m; m.v += v; ativas.add(m); ligar(); return m; },
      depois(f) { if (!ativas.has(m)) { f(); return m; } m.fim = f; return m; },
    };
    m.cb = cb;
    return m;
  }
  const espera = (ms) => new Promise((ok) => setTimeout(ok, reduz() ? 0 : ms));
  const limite = (x, a, b) => Math.max(a, Math.min(b, x));

  /* ---------- 4. Aperto: tudo que se toca afunda e volta com mola ---------- */
  const aperto = new WeakMap();
  function molaAperto(el) {
    let m = aperto.get(el);
    if (!m) { m = mola(1, 'follow', (s) => { el.style.scale = s === 1 ? '' : s.toFixed(4); }); aperto.set(el, m); }
    return m;
  }
  const ALVO_APERTO = 'button, a.btn, a.iconbtn, [role="button"], .tel-wa';
  document.addEventListener('pointerdown', (e) => {
    const el = e.target.closest && e.target.closest(ALVO_APERTO);
    if (!el || el.disabled || el.closest('.sem-aperto')) return;
    const r = el.getBoundingClientRect(), grande = r.width > 260 && r.height > 90;
    molaAperto(el).para(grande ? 0.985 : 0.95, 'follow');
    const soltar = () => { molaAperto(el).para(1, 'settle'); ['pointerup', 'pointercancel', 'pointerleave'].forEach((t) => el.removeEventListener(t, soltar)); };
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((t) => el.addEventListener(t, soltar));
  }, { passive: true });

  /* ---------- 3. Cascata: os cartões da tela entram um após o outro ---------- */
  function cascata(raiz) {
    if (reduz() || !raiz) return;
    const itens = [];
    const juntar = (el) => { for (const c of el.children) { if (itens.length >= 18) return; if (c.matches('.section, .stack-lista, .rota, .lista') && c.children.length > 1) juntar(c); else itens.push(c); } };
    juntar(raiz);
    const H = window.innerHeight;
    let n = 0;
    itens.forEach((el) => {
      if (el.matches('.fab, script, style') || el.offsetParent === null) return;
      const r = el.getBoundingClientRect(); if (r.top > H) return;
      const atraso = Math.min(n++, 10) * 34;
      el.style.opacity = '0'; el.style.translate = '0 14px';
      setTimeout(() => {
        mola(14, 'soft', (y) => { el.style.translate = Math.abs(y) < 0.05 ? '' : '0 ' + y.toFixed(2) + 'px'; el.style.opacity = y <= 0 ? '' : String(limite(1 - y / 14, 0, 1)); }).para(0);
      }, atraso);
    });
  }

  /* ---------- 9. Odômetro: números rolam até o valor novo ---------- */
  const memo = {};
  function odometros(raiz, doZero) {
    if (!raiz) return;
    raiz.querySelectorAll('[data-odo]').forEach((el) => {
      const chave = el.dataset.odo, txt = el.textContent, antes = doZero ? null : memo[chave];
      memo[chave] = txt;
      if (reduz() || antes === txt) return;
      const velho = antes || txt.replace(/\d/g, '0');
      el.setAttribute('aria-label', txt); el.textContent = '';
      const chars = [...txt], vchars = [...velho];
      chars.forEach((ch, i) => {
        if (!/\d/.test(ch)) { const s = document.createElement('span'); s.textContent = ch; s.setAttribute('aria-hidden', 'true'); el.appendChild(s); return; }
        const j = vchars.length - (chars.length - i), de = j >= 0 && /\d/.test(vchars[j]) ? +vchars[j] : 0;
        const col = document.createElement('span'); col.className = 'odo-c'; col.setAttribute('aria-hidden', 'true');
        const fita = document.createElement('span'); fita.className = 'odo-f'; fita.innerHTML = '<span>0</span><span>1</span><span>2</span><span>3</span><span>4</span><span>5</span><span>6</span><span>7</span><span>8</span><span>9</span>';
        col.appendChild(fita); el.appendChild(col);
        const m = mola(de, 'settle', (y) => { fita.style.translate = '0 ' + (-y * 10).toFixed(3) + '%'; }); m.ja(de);
        if (de !== +ch) setTimeout(() => m.para(+ch), i * 28);
      });
    });
  }

  /* ---------- 1. Barra de baixo: pílula amarela elástica ---------- */
  let pilAba = null, mlA = null, mrA = null, abaAntes = -1;
  function abas(nav) {
    const inn = nav && nav.querySelector('.in'); if (!inn) return;
    const bts = [...inn.querySelectorAll('button')], i = bts.findIndex((b) => b.getAttribute('aria-current') === 'page');
    if (!pilAba || !inn.contains(pilAba)) {
      pilAba = document.createElement('span'); pilAba.className = 'tab-pill'; pilAba.setAttribute('aria-hidden', 'true'); inn.prepend(pilAba);
      mlA = mola(0, 'settle', () => desenharPil()); mrA = mola(0, 'settle', () => desenharPil()); abaAntes = -1;
    }
    if (i < 0) { pilAba.style.opacity = '0'; return; }
    const ico = bts[i].querySelector('.tabico'), ri = inn.getBoundingClientRect(), r = ico.getBoundingClientRect();
    const L = r.left - ri.left, R = r.right - ri.left;
    pilAba.style.top = (r.top - ri.top) + 'px'; pilAba.style.height = r.height + 'px'; pilAba.style.opacity = '1';
    if (abaAntes < 0) { mlA.ja(L); mrA.ja(R); }
    else if (i !== abaAntes) { const dir = i > abaAntes; mlA.para(L, dir ? 'trail' : 'lead'); mrA.para(R, dir ? 'lead' : 'trail'); }
    else { mlA.para(L, 'settle'); mrA.para(R, 'settle'); }
    abaAntes = i;
  }
  function desenharPil() { if (!pilAba) return; pilAba.style.translate = mlA.x.toFixed(2) + 'px 0'; pilAba.style.width = Math.max(24, mrA.x - mlA.x).toFixed(2) + 'px'; }
  window.addEventListener('resize', () => { abaAntes = -1; abas(document.getElementById('tabs')); });

  /* ---------- 11. Pílulas deslizantes nos grupos de opções ---------- */
  const GRUPO = '.chips[role="group"], .chips-wrap[role="group"], .two[role="group"]';
  const pilMemo = {};
  function chaveGrupo(g) { return g.getAttribute('aria-label') || g.className; }
  function pilula(g) {
    if (!g || !g.isConnected) return;
    let p = g.querySelector(':scope > .chip-pill');
    const on = g.querySelector(':scope > .chip[aria-pressed="true"]');
    if (!p) {
      p = document.createElement('span'); p.className = 'chip-pill'; p.setAttribute('aria-hidden', 'true'); g.prepend(p); g.classList.add('com-pilula');
      p._m = ['x', 'y', 'w', 'h'].map(() => mola(0, 'settle', () => { const [x, y, w, h] = p._m.map((q) => q.x); p.style.translate = x.toFixed(2) + 'px ' + y.toFixed(2) + 'px'; p.style.width = w.toFixed(2) + 'px'; p.style.height = h.toFixed(2) + 'px'; }));
    }
    if (!on) { p.style.opacity = '0'; return; }
    const alvo = [on.offsetLeft, on.offsetTop, on.offsetWidth, on.offsetHeight], k = chaveGrupo(g), antes = pilMemo[k];
    if (p.style.opacity !== '1') {
      // primeira vez neste grupo (ou grupo recriado pela tela): parte de onde estava, se a tela foi redesenhada
      p._m.forEach((m, j) => m.ja(antes ? antes[j] : alvo[j]));
      p.style.opacity = '1';
    }
    p._m.forEach((m, j) => m.para(alvo[j], 'settle'));
    pilMemo[k] = alvo;
  }
  function pilulas(raiz) { (raiz || document).querySelectorAll(GRUPO).forEach(pilula); }
  new MutationObserver((ms) => { const gs = new Set(); ms.forEach((m) => { const g = m.target.closest && m.target.closest(GRUPO); if (g) gs.add(g); }); gs.forEach(pilula); })
    .observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['aria-pressed'] });

  /* ---------- 2. Troca de telas como no iPhone ---------- */
  let camada = null, emCurso = null;
  function encerrar() { if (emCurso) { const f = emCurso; emCurso = null; f(); } }
  /** Fotografa a tela atual antes de trocar (o clone fica por cima enquanto a nova entra). */
  function foto(els) {
    encerrar();
    if (reduz()) return null;
    const vis = els.filter((e) => e && e.offsetHeight);
    if (!vis.length) return null;
    const topo = vis[0].getBoundingClientRect().top;
    const c = document.createElement('div'); c.className = 'troca-foto'; c.setAttribute('aria-hidden', 'true');
    const dentro = document.createElement('div'); dentro.style.translate = '0 ' + topo + 'px'; dentro.style.maxWidth = '560px'; dentro.style.margin = '0 auto'; c.appendChild(dentro);
    vis.forEach((e) => { const k = e.cloneNode(true); k.removeAttribute('id'); k.querySelectorAll('[id]').forEach((x) => x.removeAttribute('id')); k.querySelectorAll('.fab, canvas').forEach((x) => x.remove()); dentro.appendChild(k); });
    const sombra = document.createElement('div'); sombra.className = 'troca-sombra'; c.appendChild(sombra);
    return c;
  }
  function trocar(tipo, f, els) {
    if (!f || reduz()) return;
    const W = window.innerWidth, novos = els.filter(Boolean), fabs = document.querySelectorAll('#view .fab');
    fabs.forEach((x) => { x.style.opacity = '0'; });
    document.body.appendChild(f);
    const sombra = f.querySelector('.troca-sombra');
    // empurrar: a tela nova (#app) passa por cima da foto; voltar: a foto sai por cima, mas abaixo da barra de abas
    let veu = null; const app = document.getElementById('app');
    if (tipo === 'push') { f.style.zIndex = '1'; app.classList.add('trocando'); } else { f.style.zIndex = '5'; veu = document.createElement('div'); veu.className = 'troca-veu'; document.body.appendChild(veu); }
    const m = mola(0, 'soft', (p) => {
      if (tipo === 'push') {
        const x = (1 - p) * W; novos.forEach((e) => { e.style.translate = p >= 1 ? '' : x.toFixed(1) + 'px 0'; });
        f.style.translate = (-0.28 * W * p).toFixed(1) + 'px 0'; sombra.style.opacity = String(limite(p, 0, 1) * 0.45);
      } else {
        const x = -0.28 * W * (1 - p); novos.forEach((e) => { e.style.translate = p >= 1 ? '' : x.toFixed(1) + 'px 0'; });
        f.style.translate = (W * p).toFixed(1) + 'px 0'; if (veu) veu.style.opacity = String(limite(1 - p, 0, 1) * 0.45);
      }
    });
    const fim = () => { f.remove(); if (veu) veu.remove(); app.classList.remove('trocando'); novos.forEach((e) => { e.style.translate = ''; }); fabs.forEach((x) => { x.style.opacity = ''; pop(x); }); };
    emCurso = () => { m.ja(1); fim(); };
    m.para(1).depois(() => { if (emCurso) { emCurso = null; fim(); } });
  }

  /* ---------- 8. Botão + e "pulinhos" ---------- */
  function pop(el) {
    if (!el || reduz()) return;
    const m = mola(0.82, 'pop', (s) => { el.style.scale = Math.abs(s - 1) < 0.001 ? '' : s.toFixed(4); });
    m.ja(0.82).para(1);
  }
  function fabGira(el) {
    if (!el || reduz()) return;
    pop(el);
    const ico = el.querySelector('svg'); if (!ico) return;
    mola(0, 'pop', (r) => { ico.style.rotate = r.toFixed(2) + 'deg'; }).para(90);
  }

  /* ---------- 7. Gavetas: as janelinhas sobem de baixo com mola ---------- */
  const folhas = new WeakMap();
  function abrirFolha(bg) {
    const caixa = bg.querySelector('.dlg'); if (!caixa) return;
    const m = mola(1, 'soft', (p) => { caixa.style.translate = '0 ' + (p * 100).toFixed(2) + '%'; bg.style.backgroundColor = 'rgba(8,12,18,' + (0.55 * limite(1 - p, 0, 1)).toFixed(3) + ')'; });
    folhas.set(bg, m);
    if (reduz()) { m.ja(0); return; }
    m.ja(1); m.para(0, 'soft');
    // arrastar para baixo pela alça fecha
    let y0 = null, h = 1;
    caixa.addEventListener('pointerdown', (e) => {
      const r = caixa.getBoundingClientRect(); if (e.clientY - r.top > 44 || e.target.closest('input, textarea, button')) return;
      y0 = e.clientY; h = r.height; try { caixa.setPointerCapture(e.pointerId); } catch (x) { /* ignora */ }
    });
    caixa.addEventListener('pointermove', (e) => { if (y0 === null) return; m.para(Math.max(-0.02, (e.clientY - y0) / h), 'follow'); });
    const soltar = (e) => {
      if (y0 === null) return; const d = (e.clientY - y0) / h; y0 = null;
      if (d > 0.22) bg.dispatchEvent(new MouseEvent('click', { bubbles: true })); else m.para(0, 'settle');
    };
    caixa.addEventListener('pointerup', soltar); caixa.addEventListener('pointercancel', soltar);
  }
  /** Fecha a gaveta descendo e só então tira da tela (sem apagar uma janela nova que tenha aberto no lugar). */
  function fecharFolha(root) {
    const bg = root.querySelector('.dlg-bg:not(.fechando)'); if (!bg) return;
    bg.classList.add('fechando'); bg.style.pointerEvents = 'none';
    const m = folhas.get(bg);
    if (!m || reduz()) { bg.remove(); return; }
    m.para(1, 'firme').depois(() => bg.remove());
  }
  new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => { if (n.nodeType === 1 && n.classList.contains('dlg-bg')) abrirFolha(n); })))
    .observe(document.getElementById('dlg') || document.body, { childList: true });

  /* ---------- 5. Conferir/Entregue vira círculo girando e abre em pílula verde ---------- */
  let ocupados = 0;
  async function morfar(btn) {
    if (!btn || reduz()) return;
    ocupados++; try { await morfar2(btn); } finally { ocupados--; }
  }
  async function morfar2(btn) {
    const r = btn.getBoundingClientRect(), H = Math.min(r.height - 10, 40);
    const o = document.createElement('span'); o.className = 'morf'; o.innerHTML = '<span class="morf-spin"></span><svg class="morf-ok" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" pathLength="1"/></svg>';
    btn.appendChild(o);
    const W0 = r.width - 8, m = mola(W0, 'soft', (w) => { o.style.width = w.toFixed(1) + 'px'; });
    m.ja(W0); o.style.height = H + 'px';
    await espera(16); m.para(H);
    await espera(180); o.classList.add('girando');
    await espera(560); o.classList.remove('girando'); o.classList.add('feito'); m.para(W0, 'settle');
    await espera(380);
  }

  /* ---------- 12. Recibo saindo da impressora e o carimbo batendo ---------- */
  async function imprimir(papel, carimboImg) {
    if (reduz()) return;
    const H = papel.offsetHeight || 600;
    const mp = mola(-H, 'papel', (y) => { papel.style.translate = '0 ' + y.toFixed(1) + 'px'; });
    mp.ja(-H); mp.para(0);
    await espera(Math.min(1500, 500 + H * 0.9));
    if (!carimboImg) return;
    const mc = mola(0, 'pop', (p) => { carimboImg.style.opacity = String(limite(p * 1.6, 0, 1)); carimboImg.style.scale = (2.3 - 1.3 * p).toFixed(4); carimboImg.style.rotate = (-14 + 14 * p).toFixed(2) + 'deg'; });
    mc.ja(0); mc.para(1);
    await espera(140); mp.chute(320);
    await espera(420);
  }

  /* ---------- Aviso (toast) com pulinho ---------- */
  function aviso(el) {
    if (!el || reduz()) return;
    const m = mola(0, 'pop', (p) => { el.style.opacity = String(limite(p, 0, 1)); el.style.translate = '0 ' + ((1 - p) * 18).toFixed(2) + 'px'; el.style.scale = (0.92 + 0.08 * p).toFixed(4); });
    m.ja(0); m.para(1);
    return m;
  }

  /* ---------- 10. Gráficos que se montam ---------- */
  function graficos(raiz) {
    if (reduz() || !raiz) return;
    raiz.querySelectorAll('.bar-track > i').forEach((b, i) => {
      b.style.transformOrigin = 'left center';
      const m = mola(0, 'settle', (s) => { b.style.scale = Math.abs(s - 1) < 0.001 ? '' : Math.max(0, s).toFixed(4) + ' 1'; }); m.ja(0);
      setTimeout(() => m.para(1), 120 + i * 70);
    });
    const pz = raiz.querySelector('.pz-svg');
    if (pz) {
      pz.style.transformOrigin = '50% 50%';
      mola(0, 'soft', (p) => { pz.style.rotate = (-80 * (1 - p)).toFixed(2) + 'deg'; pz.style.scale = (0.82 + 0.18 * p).toFixed(4); pz.style.opacity = String(limite(p * 1.4, 0, 1)); }).para(1);
      pz.querySelectorAll('.pz-f').forEach((f, i) => { f.style.opacity = '0'; setTimeout(() => { f.style.transition = 'opacity .25s'; f.style.opacity = ''; }, 90 + i * 60); });
    }
  }

  return { ocupado: () => ocupados > 0, mola, espera, cascata, odometros, abas, pilulas, foto, trocar, pop, fabGira, fecharFolha, morfar, imprimir, aviso, graficos, reduz };
})();
