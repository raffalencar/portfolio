(() => {
  document.querySelectorAll(".interactive-page").forEach((viewer) => {
    const tabs = [...viewer.querySelectorAll(".page-tab")];
    const panels = [...viewer.querySelectorAll("[data-page-panel]")];

    function selectPage(button) {
      const activePanel = panels.find((panel) => panel.dataset.pagePanel === button.dataset.page);
      if (!activePanel) return;
      tabs.forEach((tab) => {
        const selected = tab === button;
        tab.classList.toggle("is-selected", selected);
        tab.setAttribute("aria-selected", String(selected));
        tab.tabIndex = selected ? 0 : -1;
      });
      panels.forEach((panel) => {
        const selected = panel === activePanel;
        panel.hidden = !selected;
        if (selected && panel.classList.contains("landing-frame")) panel.scrollTop = 0;
        panel.querySelectorAll("video").forEach((video) => {
          if (selected) {
            if (video.dataset.src && !video.dataset.sourceAttached) {
              video.src = video.dataset.src;
              video.dataset.sourceAttached = "true";
            }
            video.play().catch(() => panel.classList.add("is-media-error"));
          } else {
            video.pause();
          }
        });
      });
    }

    tabs.forEach((button, index) => {
      button.addEventListener("click", () => selectPage(button));
      button.addEventListener("keydown", (event) => {
        let nextIndex = index;
        if (event.key === "ArrowRight") nextIndex = (index + 1) % tabs.length;
        else if (event.key === "ArrowLeft") nextIndex = (index - 1 + tabs.length) % tabs.length;
        else if (event.key === "Home") nextIndex = 0;
        else if (event.key === "End") nextIndex = tabs.length - 1;
        else return;
        event.preventDefault();
        tabs[nextIndex].focus();
        selectPage(tabs[nextIndex]);
      });
    });

    viewer.querySelectorAll("video").forEach((video) => {
      const panel = video.closest("[data-page-panel]");
      video.addEventListener("canplay", () => panel?.classList.add("is-media-ready"));
      video.addEventListener("error", () => panel?.classList.add("is-media-error"));
    });
    const initialTab = tabs.find((tab) => tab.classList.contains("is-selected")) || tabs[0];
    if (initialTab) selectPage(initialTab);
  });

  const hero = document.querySelector(".hero");
  const heroStage = document.querySelector(".hero-stage");
  const heroVideo = hero?.querySelector(".hero-television video");
  const about = document.querySelector("#about");
  const aboutVideo = document.querySelector(".variant-video");
  const aboutMotion = document.querySelector(".about-motion");

  async function connectGeneratedVideo() {
    try {
      const response = await fetch("assets/hero-video-manifest.json", { cache: "no-store" });
      if (!response.ok) return;
      const manifest = await response.json();

      if (manifest.variant && aboutVideo && aboutMotion) {
        aboutMotion.hidden = false;
        aboutVideo.src = manifest.variant;
        aboutVideo.load();
      }
    } catch {
      // The still image remains as the polished fallback until the OpenRouter clips exist.
    }
  }

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  let sceneFrameRequested = false;
  function renderScrollScenes() {
    if (sceneFrameRequested) return;
    sceneFrameRequested = true;
    window.requestAnimationFrame(() => {
      sceneFrameRequested = false;
      if (heroVideo?.readyState >= 1 && Number.isFinite(heroVideo.duration)) {
        const travel = Math.max(1, hero.offsetHeight - heroStage.offsetHeight);
        const distance = heroStage.getBoundingClientRect().top - hero.getBoundingClientRect().top;
        const progress = reducedMotion.matches ? 0 : Math.max(0, Math.min(1, distance / travel));
        const target = progress * Math.max(0, heroVideo.duration - 0.1);
        if (Math.abs(heroVideo.currentTime - target) >= 0.08) heroVideo.currentTime = target;
      }

      updateTelevision();

      if (about && aboutVideo?.readyState >= 2 && aboutVideo.duration) {
        const bounds = about.getBoundingClientRect();
        const progress = Math.max(0, Math.min(1, (window.innerHeight - bounds.top) / (bounds.height + window.innerHeight)));
        const target = Math.min(aboutVideo.duration - .04, progress * aboutVideo.duration);
        if (Math.abs(aboutVideo.currentTime - target) > .045) aboutVideo.currentTime = Math.max(0, target);
      }
    });
  }

  window.addEventListener("scroll", renderScrollScenes, { passive: true });
  window.addEventListener("resize", renderScrollScenes, { passive: true });
  heroVideo?.addEventListener("loadedmetadata", renderScrollScenes);
  reducedMotion.addEventListener("change", renderScrollScenes);
  connectGeneratedVideo();

  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-visible");
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.11, rootMargin: "0px 0px -36px 0px" });
  document.querySelectorAll(".reveal").forEach((item) => revealObserver.observe(item));

  renderScrollScenes();

  document.querySelectorAll(".social-filters button").forEach((button) => {
    button.addEventListener("click", () => {
      const filter = button.dataset.socialFilter;
      document.querySelectorAll(".social-filters button").forEach((item) => {
        const selected = item === button;
        item.classList.toggle("is-active", selected);
        item.setAttribute("aria-pressed", String(selected));
      });
      document.querySelectorAll(".social-placeholder").forEach((slot) => {
        slot.hidden = filter !== "all" && slot.dataset.socialCategory !== filter;
      });
    });
  });

  const languageButton = document.querySelector(".language-button");
  let language = "en";
  languageButton?.addEventListener("click", () => {
    language = language === "en" ? "pt" : "en";
    document.documentElement.lang = language === "pt" ? "pt-BR" : "en";
    document.querySelectorAll("[data-en][data-pt]").forEach((element) => {
      element.innerHTML = element.dataset[language];
    });
    languageButton.innerHTML = language === "en" ? "PT <span>↗</span>" : "EN <span>↗</span>";
    languageButton.setAttribute("aria-label", language === "en" ? "Switch to Portuguese" : "Mudar para inglês");
  });

  if ("IntersectionObserver" in window) {
    document.querySelector(".intro")?.classList.add("observer-ready");
  } else {
    document.querySelectorAll(".reveal").forEach((element) => element.classList.add("is-visible"));
  }
})();
