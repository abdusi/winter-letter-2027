(() => {
  "use strict";

  const gsap = window.gsap;
  const scrollTrigger = gsap && window.ScrollTrigger;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const visibleImages = [...document.querySelectorAll("img[data-src]")];
  const memoryCards = [...document.querySelectorAll(".memory-card")];
  const hero = document.querySelector("#hero");
  const frost = hero.querySelector(".hero-frost");
  const journey = document.querySelector("#journey");
  const story = document.querySelector("#story-stroke");
  const finalSymbol = document.querySelector("#final-symbol");
  const storyLayer = story.ownerSVGElement;
  const heart = finalSymbol.ownerSVGElement;

  if (scrollTrigger) {
    gsap.registerPlugin(scrollTrigger);
    scrollTrigger.config({ ignoreMobileResize: true });
  }

  function setupImages() {
    function load(image) {
      image.addEventListener("load", () => {
        image.closest(".media-shell").classList.add("has-media");
      }, { once: true });
      image.src = image.dataset.src;
    }

    if (!("IntersectionObserver" in window)) {
      visibleImages.forEach(load);
      return;
    }

    const observer = new IntersectionObserver((entries) => {
      entries.forEach(({ target, isIntersecting }) => {
        if (!isIntersecting) return;
        observer.unobserve(target);
        load(target.querySelector("img[data-src]"));
      });
    }, { rootMargin: "320px 0px" });

    visibleImages.forEach((image) => observer.observe(image.closest(".media-shell")));
  }

  function setupFilms() {
    const films = [...document.querySelectorAll(".film-frame video[data-src]")].map((video) => {
      const shell = video.closest(".media-shell");
      const button = shell.querySelector("[data-sound]");
      return {
        video,
        shell,
        frame: video.closest(".film-frame"),
        button,
        label: button.querySelector(".sound-label"),
        inView: false,
        loaded: false,
        failed: false,
      };
    });
    let suspended = false;

    function updateSound({ video, button, label }) {
      const unmuted = !video.muted;
      const action = unmuted ? "Выключить звук" : "Включить звук";
      button.classList.toggle("is-unmuted", unmuted);
      button.setAttribute("aria-pressed", String(unmuted));
      button.title = action;
      if (label) label.textContent = action;
    }

    function allowedToPlay(film) {
      return film.inView && !suspended && !document.hidden && !film.failed;
    }

    function start(video) {
      if (!video.paused) return;
      const play = video.play();
      if (play) play.catch(() => {});
    }

    function sync(film) {
      const { video } = film;
      if (!allowedToPlay(film)) {
        video.pause();
        video.muted = true;
        return;
      }

      if (!film.loaded) {
        film.loaded = true;
        video.muted = true;
        video.preload = "metadata";
        video.src = video.dataset.src;
      }
      start(video);
    }

    function setInView(film, active) {
      if (film.inView === active) return;
      film.inView = active;
      sync(film);
    }

    const frameMap = new Map(films.map((film) => [film.frame, film]));
    const observer = !scrollTrigger && "IntersectionObserver" in window
      ? new IntersectionObserver((entries) => {
        entries.forEach(({ target, intersectionRatio }) => {
          setInView(frameMap.get(target), intersectionRatio >= 0.3);
        });
      }, { threshold: [0, 0.3] })
      : null;

    films.forEach((film) => {
      const { video, shell, button, frame } = film;

      function showVideo() {
        shell.classList.add("has-media");
        button.disabled = false;
      }

      video.addEventListener("loadedmetadata", () => {
        shell.classList.add("has-video-source");
        button.disabled = false;
      }, { once: true });
      video.addEventListener("loadeddata", showVideo, { once: true });
      video.addEventListener("playing", showVideo, { once: true });
      video.addEventListener("error", () => {
        film.failed = true;
        shell.classList.remove("has-media", "has-video-source");
        button.disabled = true;
      });
      video.addEventListener("play", () => {
        if (!allowedToPlay(film)) video.pause();
      });
      video.addEventListener("volumechange", () => updateSound(film));
      button.setAttribute("aria-label", "Звук");
      updateSound(film);
      button.addEventListener("click", () => {
        if (!allowedToPlay(film)) return;
        films.forEach((other) => {
          if (other !== film) other.video.muted = true;
        });
        video.muted = !video.muted;
        updateSound(film);
        start(video);
      });

      if (scrollTrigger) {
        scrollTrigger.create({
          trigger: frame,
          start: "top 79%",
          end: "bottom 23%",
          onToggle: ({ isActive }) => setInView(film, isActive),
          onRefresh: ({ isActive }) => setInView(film, isActive),
        });
      } else if (observer) {
        observer.observe(frame);
      } else {
        onViewportChange(() => {
          const bounds = frame.getBoundingClientRect();
          setInView(film, bounds.top < window.innerHeight * 0.79 && bounds.bottom > window.innerHeight * 0.23);
        });
      }
    });

    document.addEventListener("visibilitychange", () => films.forEach(sync));
    return (shouldSuspend) => {
      suspended = shouldSuspend;
      films.forEach(sync);
    };
  }

  function onViewportChange(update) {
    let request = 0;

    function queueUpdate() {
      if (request) return;
      request = window.requestAnimationFrame(() => {
        request = 0;
        update();
      });
    }

    window.addEventListener("scroll", queueUpdate, { passive: true });
    window.addEventListener("resize", queueUpdate, { passive: true });
    window.addEventListener("pageshow", queueUpdate);
    queueUpdate();
    return queueUpdate;
  }

  function onMotionPreferenceChange(update) {
    if (typeof reducedMotion.addEventListener === "function") {
      reducedMotion.addEventListener("change", update);
    } else {
      reducedMotion.addListener(update);
    }
  }

  function setupStoryLength() {
    const letter = heart.closest(".letter");

    function fit() {
      const origin = heart.createSVGPoint();
      origin.x = 50;
      origin.y = 10;
      const matrix = heart.getScreenCTM();
      if (!matrix) return false;

      // The heart's entrance translates the letter. Use its resting position for the curve.
      const entranceOffset = gsap ? Number(gsap.getProperty(letter, "y")) || 0 : 0;
      const length = Math.round(origin.matrixTransform(matrix).y - storyLayer.getBoundingClientRect().top - entranceOffset);
      if (length <= 0 || storyLayer.style.height === `${length}px`) return false;
      storyLayer.style.height = `${length}px`;
      return true;
    }

    fit();
    if (scrollTrigger) scrollTrigger.addEventListener("refreshInit", fit);
    const update = () => {
      if (fit() && scrollTrigger) scrollTrigger.refresh();
    };
    if ("ResizeObserver" in window) {
      const observer = new ResizeObserver(update);
      [journey, letter, heart].forEach((element) => observer.observe(element));
    } else {
      window.addEventListener("resize", update, { passive: true });
    }
  }

  function setupScrolling() {
    if (!scrollTrigger) {
      const storyLength = story.getTotalLength();
      const symbolLength = finalSymbol.getTotalLength();

      function positionPath(path, length, trigger, start, end) {
        if (reducedMotion.matches) {
          path.style.removeProperty("stroke-dasharray");
          path.style.removeProperty("stroke-dashoffset");
          return;
        }
        const bounds = trigger.getBoundingClientRect();
        const available = document.documentElement.scrollHeight - window.scrollY - window.innerHeight;
        const remaining = Math.min(bounds.bottom - end, available);
        const progress = Math.min(1, Math.max(0, (start - bounds.top) / Math.max(1, start - bounds.top + remaining)));
        path.style.strokeDasharray = length;
        path.style.strokeDashoffset = (1 - progress) * length;
      }

      const update = onViewportChange(() => {
        const height = window.innerHeight;
        memoryCards.forEach((card) => {
          const { top, height: cardHeight } = card.getBoundingClientRect();
          const center = top + cardHeight / 2;
          card.classList.toggle("is-current", center > height * 0.35 && center < height * 0.65);
        });
        if (!reducedMotion.matches) {
          const thaw = Math.min(1, Math.max(0, -hero.getBoundingClientRect().top / (height * 0.66)));
          frost.style.opacity = 1 - thaw;
          hero.style.setProperty("--hero-blur", `${12 * (1 - thaw)}px`);
        } else {
          frost.style.removeProperty("opacity");
          hero.style.removeProperty("--hero-blur");
        }
        positionPath(story, storyLength, storyLayer, height * 0.8, height * 0.68);
        positionPath(finalSymbol, symbolLength, heart, height * 0.7, height * 0.45);
      });
      onMotionPreferenceChange(update);
      return;
    }

    memoryCards.forEach((card) => {
      const highlight = ({ isActive }) => card.classList.toggle("is-current", isActive);
      scrollTrigger.create({
        trigger: card,
        start: "center 65%",
        end: "center 35%",
        onToggle: highlight,
        onRefresh: highlight,
      });
    });

    gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
      function draw(path, trigger, start, end) {
        const length = path.getTotalLength();
        gsap.fromTo(path, { strokeDasharray: length, strokeDashoffset: length }, {
          strokeDashoffset: 0,
          ease: "none",
          scrollTrigger: { trigger, start, end, scrub: true },
        });
      }

      draw(story, storyLayer, "top 80%", "clamp(bottom 68%)");
      draw(finalSymbol, heart, "top 70%", "clamp(bottom 45%)");

      gsap.timeline({
        scrollTrigger: { trigger: hero, start: "top top", end: "bottom 34%", scrub: true },
      }).to(frost, { opacity: 0, ease: "none" }, 0)
        .to(hero, { "--hero-blur": "0px", ease: "none" }, 0);

      const reveals = [...document.querySelectorAll("[data-reveal]")];
      reveals.filter((element) => !hero.contains(element)).forEach((element, index) => {
        const memory = element.classList.contains("memory-motion");
        const rotation = index % 2 === 0 ? 5 : -5;
        gsap.from(element, {
          opacity: 0,
          y: memory ? 34 : 22,
          rotationX: memory ? 6 : 0,
          rotationY: memory ? rotation : 0,
          transformPerspective: 950,
          duration: 0.88,
          ease: "power2.out",
          clearProps: "opacity,transform",
          scrollTrigger: { trigger: element, start: "top 90%", once: true },
        });
      });

      document.querySelectorAll("[data-parallax]").forEach((layer) => {
        gsap.fromTo(layer, { yPercent: -3 }, {
          yPercent: 3,
          ease: "none",
          scrollTrigger: {
            trigger: layer.closest(".media-shell"),
            start: "top bottom",
            end: "bottom top",
            scrub: true,
          },
        });
      });
    });

    if (document.fonts) document.fonts.ready.then(() => scrollTrigger.refresh());
    window.addEventListener("pageshow", () => scrollTrigger.refresh());
  }

  function setupSnow() {
    const canvas = document.querySelector("#snow");
    const context = canvas.getContext("2d");
    if (!context) return;

    function makeSprite(color, mid) {
      const sprite = document.createElement("canvas");
      sprite.width = 36;
      sprite.height = 36;
      const brush = sprite.getContext("2d");
      const halo = brush.createRadialGradient(18, 18, 0, 18, 18, 18);
      halo.addColorStop(0, color);
      halo.addColorStop(0.36, mid);
      halo.addColorStop(1, "transparent");
      brush.fillStyle = halo;
      brush.fillRect(0, 0, 36, 36);
      return sprite;
    }

    const ice = makeSprite("#fffefa", "#d0e6fc99");
    const amber = makeSprite("#ffe8b3", "#ffd07a66");
    const crystal = makeSprite("#f7fcff55", "#d0e6fc33");
    const brush = crystal.getContext("2d");
    brush.strokeStyle = "#eef8ff";
    brush.lineWidth = 1.8;
    brush.translate(18, 18);
    brush.beginPath();
    for (let arm = 0; arm < 6; arm += 1) {
      brush.moveTo(0, 0);
      brush.lineTo(0, -15);
      brush.moveTo(-4, -12);
      brush.lineTo(0, -8);
      brush.lineTo(4, -12);
      brush.rotate(Math.PI / 3);
    }
    brush.stroke();
    const snow = [];
    let width = 0;
    let height = 0;
    let frame = 0;
    let resizeFrame = 0;
    let lastFrame = 0;
    let lastScroll = window.scrollY;
    let velocity = 0;

    function resize() {
      const cssWidth = canvas.clientWidth;
      const cssHeight = canvas.clientHeight;
      const area = Math.max(1, cssWidth * cssHeight);
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(2400000 / area));
      const pixelWidth = Math.round(cssWidth * pixelRatio);
      const pixelHeight = Math.round(cssHeight * pixelRatio);
      if (canvas.width === pixelWidth && canvas.height === pixelHeight && width === cssWidth && height === cssHeight) return;
      width = cssWidth;
      height = cssHeight;
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

      const count = Math.max(28, Math.min(76, Math.round(area / 12500)));
      while (snow.length < count) {
        const depth = Math.random();
        const distant = depth < 0.23;
        const sharp = depth > 0.86;
        snow.push({
          x: Math.random(),
          y: Math.random(),
          diameter: distant ? 12 + Math.random() * 15 : 2 + depth * (sharp ? 10 : 5),
          speed: distant ? 6 + depth * 10 : 10 + depth * 22,
          opacity: distant ? 0.11 + Math.random() * 0.18 : 0.22 + Math.random() * 0.5,
          phase: Math.random() * Math.PI * 2,
          sprite: distant ? amber : sharp ? crystal : ice,
        });
      }
      snow.length = count;
    }

    function render(time) {
      const elapsed = lastFrame ? Math.max(1, Math.min(34, time - lastFrame)) : 16.7;
      lastFrame = time;
      const scroll = window.scrollY;
      const change = scroll - lastScroll;
      lastScroll = scroll;
      velocity = change
        ? velocity * 0.7 + Math.max(-4, Math.min(4, change / elapsed)) * 0.3
        : velocity * Math.pow(0.88, elapsed / 16.7);

      context.clearRect(0, 0, width, height);
      if (width && height) {
        const seconds = elapsed / 1000;
        for (const flake of snow) {
          const drift = Math.sin(time * 0.0008 + flake.phase) * 8 + velocity * 15;
          flake.x += (drift * seconds) / width;
          flake.y += (flake.speed + Math.abs(velocity) * 18) * seconds / height;
          if (flake.y > 1.03) flake.y = -0.03;
          if (flake.x > 1.03) flake.x = -0.03;
          if (flake.x < -0.03) flake.x = 1.03;

          const radius = flake.diameter / 2;
          context.globalAlpha = flake.opacity;
          context.drawImage(flake.sprite, flake.x * width - radius, flake.y * height - radius, flake.diameter, flake.diameter);
        }
      }
      context.globalAlpha = 1;
      frame = window.requestAnimationFrame(render);
    }

    function sync() {
      if (document.hidden || reducedMotion.matches) {
        window.cancelAnimationFrame(frame);
        frame = 0;
        if (reducedMotion.matches) context.clearRect(0, 0, width, height);
        return;
      }
      if (!frame) {
        lastFrame = 0;
        lastScroll = window.scrollY;
        frame = window.requestAnimationFrame(render);
      }
    }

    resize();
    window.addEventListener("resize", () => {
      if (resizeFrame) return;
      resizeFrame = window.requestAnimationFrame(() => {
        resizeFrame = 0;
        resize();
      });
    }, { passive: true });
    document.addEventListener("visibilitychange", sync);
    onMotionPreferenceChange(sync);
    sync();
  }

  function setupSurprise(suspendFilms) {
    const button = document.querySelector("#wish-button");
    const dialog = document.querySelector("#surprise-dialog");
    const closeButton = dialog.querySelector("[data-dialog-close]");
    const dialogCanvas = document.querySelector("#confetti-layer");
    const WISH_ENDPOINT = "https://letteforlobe.abdurahimholbutaev.workers.dev";
    const form = dialog.querySelector("#wish-form");
    const field = form.querySelector("#wish-text");
    const status = form.querySelector("#wish-status");
    const submit = form.querySelector("button");
    const success = dialog.querySelector("#wish-success");
    const title = success.querySelector("h2");
    field.addEventListener("input", () => { status.textContent = ""; });
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (submit.disabled || form.hidden) return;
      const wish = field.value.trim();
      if (!wish || Array.from(wish).length > 2000) {
        status.textContent = wish ? "Сократи желание до 2000 символов." : "Напиши своё желание.";
        field.focus();
        return;
      }
      status.textContent = "";
      submit.disabled = true;
      field.readOnly = true;
      submit.textContent = "Отправляю…";
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 20000);
      try {
        const response = await fetch(WISH_ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ wish }),
          signal: controller.signal,
        });
        if (!response.ok || (await response.json()).ok !== true) throw new Error();
      } catch {
        status.textContent = "Не удалось подтвердить отправку. Попробуй ещё раз.";
        return;
      } finally {
        clearTimeout(timer);
        submit.disabled = false;
        field.readOnly = false;
        submit.textContent = "Отправить желание";
      }
      form.reset();
      form.hidden = true;
      success.hidden = false;
      dialog.setAttribute("aria-labelledby", title.id);
      if (dialog.hasAttribute("open")) {
        title.focus();
        celebrate();
      }
    });
    const nativeDialog = typeof dialog.showModal === "function";
    if (!nativeDialog) dialog.classList.add("dialog-fallback");
    let fire;

    function celebrate() {
      if (reducedMotion.matches || typeof window.confetti !== "function") return;
      if (!fire) {
        fire = dialogCanvas ? window.confetti.create(dialogCanvas, {
          resize: true,
          useWorker: false,
          disableForReducedMotion: true,
        }) : window.confetti;
      }

      const colors = ["#FFD700", "#FFA500", "#FFEAAB", "#E6B459"];
      const defaults = { colors, spread: 63, startVelocity: 37, scalar: 0.93, ticks: 155, gravity: 0.85 };
      fire({ ...defaults, particleCount: 37, angle: 59, origin: { x: 0.12, y: 0.75 } });
      fire({ ...defaults, particleCount: 37, angle: 121, origin: { x: 0.88, y: 0.75 } });
      fire({ ...defaults, particleCount: 23, startVelocity: 28, origin: { x: 0.5, y: 0.56 } });
    }

    function afterClose() {
      if (fire) fire.reset();
      document.documentElement.classList.remove("dialog-open");
      suspendFilms(false);
      button.focus({ preventScroll: true });
    }

    function close() {
      if (nativeDialog) {
        dialog.close();
      } else {
        dialog.removeAttribute("open");
        afterClose();
      }
    }

    button.addEventListener("click", () => {
      if (dialog.hasAttribute("open")) return;
      if (nativeDialog) {
        dialog.showModal();
      } else {
        dialog.setAttribute("open", "");
        dialog.setAttribute("role", "dialog");
        dialog.setAttribute("aria-modal", "true");
        closeButton.focus({ preventScroll: true });
      }
      document.documentElement.classList.add("dialog-open");
      suspendFilms(true);
      if (typeof navigator.vibrate === "function") navigator.vibrate([50, 30, 50]);
      if (form.hidden) {
        title.focus();
        celebrate();
      }
    });

    dialog.addEventListener("close", afterClose);
    dialog.addEventListener("click", (event) => {
      if (event.target !== dialog) return;
      if (!nativeDialog) {
        close();
        return;
      }
      const bounds = dialog.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right ||
          event.clientY < bounds.top || event.clientY > bounds.bottom) close();
    });

    if (!nativeDialog) {
      closeButton.addEventListener("click", (event) => {
        event.preventDefault();
        close();
      });
      dialog.addEventListener("keydown", (event) => {
        if (event.key === "Escape") close();
        if (event.key !== "Tab") return;
        const last = form.hidden ? closeButton : submit.disabled ? field : submit;
        if (event.shiftKey && document.activeElement === closeButton) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          closeButton.focus();
        }
      });
    }
  }

  setupImages();
  const suspendFilms = setupFilms();
  setupStoryLength();
  setupScrolling();
  setupSnow();
  setupSurprise(suspendFilms);
})();
