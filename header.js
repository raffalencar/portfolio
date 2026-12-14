(() => {
  const home = document.getElementById("home");
  const chat = document.querySelector('#contact a[href^="https://wa.me"]').href;
  document.body.insertAdjacentHTML("afterbegin", `
    <header class="portfolio-bar">
      <a class="bar-brand" href="#home" aria-label="Rafaela Alencar — início">
        <img class="bar-logo" src="assets/brand/Rafaela_Alencar_logotype_negative.svg" alt="Rafaela Alencar">
        <img class="bar-mark" src="assets/brand/rafaela-mark.png" alt="" aria-hidden="true">
      </a>
      <div class="bar-tools">
        <div class="languages" role="group" aria-label="Idioma">${["pt","en","es"].map(lang =>
          `<button type="button" lang="${lang}" aria-pressed="${lang === "pt"}">${lang.toUpperCase()}</button>`).join(" / ")}</div>
        <a class="bar-link" href="https://www.linkedin.com/in/rafaela-alencar/" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn">in</a>
        <a class="bar-chat" href="${chat}" target="_blank" rel="noreferrer" data-en="Let's chat" data-pt="Vamos conversar" data-es="Hablemos">Let's chat</a>
      </div>
    </header>`);
  home.innerHTML = `<div class="opening" aria-label="Rafaela Alencar introduction">
    <div class="opening-frame">
      <canvas id="header-canvas" aria-hidden="true"></canvas>
    </div>
    <div class="opening-copy" aria-live="polite">
      <h1 data-en="Hey!<br>I'm Rafaela" data-pt="Oi!<br>Sou a Rafaela" data-es="¡Hola!<br>Soy Rafaela">Oi!<br>Sou a Rafaela</h1>
      <strong data-en="ART DIRECTOR · BRANDING · UI DESIGN" data-pt="DIREÇÃO DE ARTE · BRANDING · DESIGN DE UI" data-es="DIRECCIÓN DE ARTE · BRANDING · DISEÑO UI">DIREÇÃO DE ARTE · BRANDING · DESIGN DE UI</strong>
    </div>
  </div>`;
  const copy = home.querySelector(".opening-copy");
  const canvas = home.querySelector("canvas");
  const ctx = canvas.getContext("2d", { alpha: true });
  const bar = document.querySelector(".portfolio-bar");
  const frameCount = 152;
  const sequenceStart = 8;
  const frames = new Array(frameCount);
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let current = sequenceStart, target = sequenceStart, raf = 0, loaded = 0;
  let width = 0, height = 0;

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, 2);
    width = Math.max(1, Math.round(rect.width * dpr)); height = Math.max(1, Math.round(rect.height * dpr));
    canvas.width = width; canvas.height = height; draw();
  }
  function draw() {
    if (!ctx || !width || !height) return;
    const index = Math.min(frameCount - 1, Math.max(0, Math.round(current)));
    const image = frames[index] || frames.find(Boolean);
    if (!image?.naturalWidth) return;
    const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
    const sw = width / scale, sh = height / scale;
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(image, (image.naturalWidth - sw) / 2, (image.naturalHeight - sh) / 2, sw, sh, 0, 0, width, height);
    if (index >= 112) {
      const x = Math.round(width * .205), y = Math.round(height * .785);
      const w = Math.round(width * .19), h = Math.round(height * .078);
      const stamp = ctx.getImageData(x, y, w, h);
      const source = new Uint8ClampedArray(stamp.data);
      for (let row = 0; row < h; row++) {
        for (let col = 0; col < w; col++) {
          const pixel = (row * w + col) * 4;
          const r = source[pixel], g = source[pixel + 1], b = source[pixel + 2];
          if (Math.min(r, g, b) < 205 || Math.max(r, g, b) - Math.min(r, g, b) > 24) continue;
          const left = Math.max(0, col - 5) * 4 + row * w * 4;
          const right = Math.min(w - 1, col + 5) * 4 + row * w * 4;
          const leftClean = Math.max(source[left], source[left + 1], source[left + 2]) < 205;
          const rightClean = Math.max(source[right], source[right + 1], source[right + 2]) < 205;
          if (!leftClean && !rightClean) continue;
          const a = leftClean ? left : right, z = rightClean ? right : left;
          stamp.data[pixel] = (source[a] + source[z]) / 2;
          stamp.data[pixel + 1] = (source[a + 1] + source[z + 1]) / 2;
          stamp.data[pixel + 2] = (source[a + 2] + source[z + 2]) / 2;
        }
      }
      ctx.putImageData(stamp, x, y);
      ctx.save();
      ctx.font = `600 ${Math.max(12, height * .034)}px "DM Mono", monospace`;
      ctx.textBaseline = "middle";
      ctx.fillStyle = "rgba(255,255,255,.94)";
      ctx.shadowColor = "rgba(255,255,255,.4)";
      ctx.shadowBlur = height * .003;
      ctx.fillText("00:00:01", width * .705, height * .825, width * .2);
      ctx.restore();
    }
  }
  const clamp = n => Math.min(1, Math.max(0, n));
  const smooth = (a,b,p) => { const t=clamp((p-a)/(b-a)); return t*t*(3-2*t); };
  function render() {
    raf = 0;
    const travel = Math.max(1, home.offsetHeight - home.querySelector(".opening").offsetHeight);
    const progress = clamp(-home.getBoundingClientRect().top / travel);
    target = reducedMotion.matches
      ? sequenceStart
      : sequenceStart + progress * (frameCount - sequenceStart - 1);
    const center = Math.round(target);
    for (let offset = 0; offset < 10; offset++) {
      loadFrame(center + offset);
      if (offset) loadFrame(center - offset);
    }
    current += (target - current) * .18;
    if (Math.abs(target - current) < .08) current = target;
    draw();
    copy.style.opacity = String(smooth(.23,.29,progress) * (1 - smooth(.58,.8,progress)));
    if (Math.abs(target-current) >= .08) schedule();
  }
  function schedule() { if (!raf) raf = requestAnimationFrame(render); }
  function loadFrame(index) {
    if (index < 0 || index >= frameCount || frames[index]) return;
    const image = new Image();
    image.decoding = "async";
    image.onload = () => { frames[index] = image; loaded++; if (index === 0 || Math.abs(index-current)<3 || loaded===1) draw(); };
    image.src = `assets/frames/frame_${String(index+1).padStart(4,"0")}.webp`;
    frames[index] = image;
  }
  // Carrega o primeiro e o último quadro; o restante acompanha a posição do scroll.
  loadFrame(sequenceStart); loadFrame(frameCount-1);
  const observer = new IntersectionObserver(entries => {
    if (entries[0].isIntersecting) {
      const center = Math.round(target);
      for (let offset=0; offset<10; offset++) { loadFrame(center+offset); if (offset) loadFrame(center-offset); }
      schedule();
    }
  }, { rootMargin: "500px 0px" });
  observer.observe(home);
  window.addEventListener("scroll", schedule, {passive:true});
  window.addEventListener("resize", resizeCanvas);
  reducedMotion.addEventListener?.("change", schedule);
  new ResizeObserver(resizeCanvas).observe(canvas);
  function updateBar() { bar.classList.toggle("scrolled", window.scrollY > 60); }
  updateBar(); window.addEventListener("pageshow", updateBar); window.addEventListener("scroll", updateBar, {passive:true});
  resizeCanvas(); schedule();

  const spanish = {
    "Skip to content":"Saltar al contenido", "Making complex ideas <em>impossible to ignore.</em>":"Hacer que las ideas complejas sean <em>imposibles de ignorar.</em>",
    "Making complex ideas impossible to ignore.":"Haciendo que las ideas complejas sean imposibles de ignorar.", "A CREATIVE PRACTICE":"UNA PRÁCTICA CREATIVA",
    "I’m Rafaela — an art director and designer bringing strategy, craft and a little bit of curiosity into every frame.":"Soy Rafaela, directora de arte y diseñadora. Combino estrategia, oficio y curiosidad en cada proyecto.",
    "DISCOVER THE WORK":"EXPLORA LOS PROYECTOS", "Selected <em>work.</em>":"Proyectos <em>destacados.</em>", "A FEW FAVORITES":"ALGUNOS FAVORITOS"
  };
  const labels = {"ART DIRECTOR · BRANDING · UI DESIGN":["DIREÇÃO DE ARTE · BRANDING · DESIGN DE UI","DIRECCIÓN DE ARTE · BRANDING · DISEÑO UI"]};
  const texts=[]; const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
  while(walker.nextNode()) { const node=walker.currentNode,en=node.data.trim(); if(!Object.hasOwn(labels,en)||node.parentElement.closest("[data-en]")) continue; const [pt,es]=labels[en]; texts.push({node,en:node.data,pt:node.data.replace(en,pt),es:node.data.replace(en,es)}); }
  const buttons=document.querySelectorAll(".languages button");
  function applyLanguage(lang) {
    document.documentElement.lang=lang==="pt"?"pt-BR":lang;
    buttons.forEach(b=>b.setAttribute("aria-pressed",String(b.lang===lang)));
    document.querySelectorAll("[data-en]").forEach(el=>{el.innerHTML=el.dataset[lang] ?? spanish[el.dataset.en] ?? el.dataset.en;});
    texts.forEach(t=>{t.node.data=t[lang];});
  }
  buttons.forEach(button => button.onclick=() => applyLanguage(button.lang));
  applyLanguage("pt");
})();
