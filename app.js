// Entrada suave dos blocos ao rolar (some com movimento reduzido via CSS).
(function () {
  var itens = document.querySelectorAll('.passos li, .bolha, .livro, .plano, .cartao');
  if (!('IntersectionObserver' in window)) return;
  var obs = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('vista'); obs.unobserve(e.target); } });
  }, { threshold: 0.15 });
  itens.forEach(function (el, i) {
    // cenas do vídeo têm a própria animação
    if (el.closest('#video')) return;
    el.classList.add('entra'); el.style.transitionDelay = (el.classList.contains('bolha') ? (i % 5) * 120 : 0) + 'ms'; obs.observe(el); });
})();

// Player de exemplo: a "voz" é sintetizada com Web Audio (murmúrio, sem fala real).
(function () {
  var FRASES = [
    [0, 4.5, 'Foi na loja do seu Anselmo, em 1962.'],
    [4.5, 10, 'Eu tinha quinze anos e uma saia emprestada da minha prima.'],
    [10, 16.5, 'No primeiro dia, ele me deu um caderninho e disse: anota tudo, Lourdes.'],
    [16.5, 22.5, 'Eu anotava cada botão, cada metro de fita, cada freguês que entrava.'],
    [22.5, 28, 'Foi ali que eu aprendi a contar troco sem errar um tostão.'],
    [28, 34.5, 'Meu pai não queria que eu trabalhasse, mas minha mãe fingiu que não viu.'],
    [34.5, 40, 'Todo sábado eu levava para casa um pacote de bala de coco.'],
    [40, 46, 'Até hoje, quando sinto cheiro de tecido novo, lembro daquela loja.']
  ];
  var TOTAL = FRASES[FRASES.length - 1][1];
  var linha = document.getElementById('linha');
  var tocar = document.getElementById('tocar');
  var volta = document.getElementById('volta');
  var caixa = document.getElementById('transcricao');
  var tAtual = document.getElementById('t-atual');
  if (!linha || !tocar) return;

  var fmt = function (s) { s = Math.floor(s); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); };
  var tempo = 0, tocando = false, inicioRel = 0, inicioTempo = 0, raf = 0;
  var ctx = null, nos = [], mestre = null;

  var botoes = FRASES.map(function (f, i) {
    var b = document.createElement('button');
    b.type = 'button'; b.textContent = f[2];
    b.addEventListener('click', function () { ir(f[0]); if (!tocando) tocarAgora(); });
    caixa.appendChild(b); caixa.appendChild(document.createTextNode(' '));
    return b;
  });

  function atual() { for (var i = FRASES.length - 1; i >= 0; i--) if (tempo >= FRASES[i][0]) return i; return 0; }

  function pintar() {
    linha.value = tempo; tAtual.textContent = fmt(tempo);
    var a = atual();
    botoes.forEach(function (b, i) {
      if (i === a) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
    });
    var b = botoes[a];
    // Rola só a caixa da transcrição, não a página.
    if (tocando && (b.offsetTop < caixa.scrollTop || b.offsetTop + b.offsetHeight > caixa.scrollTop + caixa.clientHeight))
      caixa.scrollTop = b.offsetTop - caixa.clientHeight / 3;
  }

  function parar() {
    nos.forEach(function (n) { try { n.stop(); } catch (e) {} });
    nos = [];
    if (mestre) { mestre.disconnect(); mestre = null; }
  }

  // Um murmúrio por frase: sílabas com altura e volume variando, filtradas para soar abafado.
  function agendar(de) {
    parar();
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return; // sem áudio, a linha e a transcrição continuam andando
    ctx = ctx || new AC();
    if (ctx.state === 'suspended') ctx.resume();
    mestre = ctx.createGain(); mestre.gain.value = 0.18;
    var filtro = ctx.createBiquadFilter(); filtro.type = 'lowpass'; filtro.frequency.value = 900;
    mestre.connect(filtro); filtro.connect(ctx.destination);
    var base = ctx.currentTime + 0.05;
    FRASES.forEach(function (f) {
      if (f[1] <= de) return;
      var ini = Math.max(f[0], de), palavras = f[2].split(' ').length;
      var silabas = Math.max(2, Math.round(palavras * 1.8)), passo = (f[1] - 0.4 - ini) / silabas;
      var osc = ctx.createOscillator(), g = ctx.createGain();
      osc.type = 'sawtooth'; g.gain.value = 0;
      osc.connect(g); g.connect(mestre);
      for (var s = 0; s < silabas; s++) {
        var t = base + (ini - de) + s * passo;
        osc.frequency.setValueAtTime(150 + Math.random() * 60, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.6 + Math.random() * 0.4, t + passo * 0.25);
        g.gain.linearRampToValueAtTime(0.001, t + passo * 0.85);
      }
      osc.start(base + (ini - de)); osc.stop(base + (f[1] - de));
      nos.push(osc);
    });
  }

  function passo() {
    tempo = Math.min(TOTAL, inicioTempo + (performance.now() - inicioRel) / 1000);
    pintar();
    if (tempo >= TOTAL) { pausar(); tempo = TOTAL; pintar(); return; }
    raf = requestAnimationFrame(passo);
  }

  function tocarAgora() {
    if (tempo >= TOTAL) tempo = 0;
    tocando = true; inicioTempo = tempo; inicioRel = performance.now();
    agendar(tempo);
    tocar.firstElementChild.textContent = '❚❚'; tocar.setAttribute('aria-label', 'Pausar');
    cancelAnimationFrame(raf); raf = requestAnimationFrame(passo);
  }
  function pausar() {
    tocando = false; cancelAnimationFrame(raf); parar();
    tocar.firstElementChild.textContent = '▶'; tocar.setAttribute('aria-label', 'Tocar');
  }
  function ir(t) {
    tempo = Math.max(0, Math.min(TOTAL, t)); pintar();
    if (tocando) { inicioTempo = tempo; inicioRel = performance.now(); agendar(tempo); }
  }

  tocar.addEventListener('click', function () { tocando ? pausar() : tocarAgora(); });
  volta.addEventListener('click', function () { ir(tempo - 10); });
  linha.addEventListener('input', function () { ir(parseFloat(linha.value)); });
  pintar();
})();

// Vídeo demonstrativo (40 s): tudo é função do tempo t, então dá para pausar e retomar.
// Elementos com data-at/data-until aparecem no tempo certo; .dig digita o texto; .cont conta segundos.
(function () {
  var cenas = document.querySelectorAll('#video .cena');
  if (!cenas.length) return;
  var INICIOS = [0, 5, 11, 17, 23, 29, 36], TOTAL = 40;
  var tempos = document.querySelectorAll('#video [data-at]'), digs = document.querySelectorAll('#video .dig'), conts = document.querySelectorAll('#video .cont');
  var leg = document.getElementById('v-leg'), tela = document.getElementById('v-tela');
  var capa = document.getElementById('v-capa'), grande = document.getElementById('v-grande');
  var barrasEl = document.getElementById('v-barras'), barras = [];
  for (var b = 0; b < 30; b++) { var bi = document.createElement('i'); barrasEl.appendChild(bi); barras.push(bi); }
  var t = 0, rodando = false, tmr = 0, ultimo = 0, atual = -1;
  var fmt = function (s) { s = Math.floor(s); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); };
  var num = function (el, a, d) { return parseFloat(el.getAttribute(a) || d); };

  function pintar() {
    var i = 0;
    while (i + 1 < INICIOS.length && t >= INICIOS[i + 1]) i++;
    if (i !== atual) {
      atual = i;
      Array.prototype.forEach.call(cenas, function (c, k) { c.classList.toggle('ativa', k === i); c.classList.toggle('passada', k < i); });
      leg.textContent = cenas[i].getAttribute('data-leg');
    }
    Array.prototype.forEach.call(tempos, function (el) {
      var ate = el.getAttribute('data-until');
      el.classList.toggle('on', t >= num(el, 'data-at') && (ate === null || t < parseFloat(ate)));
    });
    Array.prototype.forEach.call(digs, function (el) {
      var txt = el.getAttribute('data-text'), p = (t - num(el, 'data-at')) / num(el, 'data-dur');
      el.textContent = txt.slice(0, Math.round(txt.length * Math.max(0, Math.min(1, p))));
    });
    Array.prototype.forEach.call(conts, function (el) {
      var p = Math.max(0, Math.min(1, (t - num(el, 'data-at')) / num(el, 'data-dur')));
      el.textContent = fmt(num(el, 'data-ate') * p);
    });
    var falando = t >= 17.8 && t < 21.6; // onda de voz: altura varia com o tempo
    barras.forEach(function (el, k) {
      el.style.height = falando ? (12 + 88 * Math.abs(Math.sin(t * 9 + k * 0.8)) * (0.45 + 0.55 * Math.abs(Math.sin(t * 2.7 + k * 0.35)))) + '%' : '8%';
    });
  }
  function parar() { rodando = false; clearInterval(tmr); }
  function passo() {
    var agora = performance.now(); t = Math.min(TOTAL, t + (agora - ultimo) / 1000); ultimo = agora;
    pintar();
    if (t >= TOTAL) { parar(); capa.classList.remove('some'); } // no fim, volta a capa para assistir de novo
  }
  function comecar() {
    if (t >= TOTAL) t = 0;
    capa.classList.add('some');
    rodando = true; ultimo = performance.now(); tmr = setInterval(passo, 50);
    pintar();
  }
  grande.addEventListener('click', function (e) { e.stopPropagation(); comecar(); });
  function alternar() { rodando ? parar() : comecar(); }
  tela.addEventListener('click', alternar);
  tela.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); alternar(); } });
  pintar();
})();
