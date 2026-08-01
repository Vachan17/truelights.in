import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

// Debounce utility for performance optimization
const debounce = (func, timeout = 300) => {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => { func.apply(this, args); }, timeout);
  };
};

// Fallback data in case data.json fetching is blocked (e.g. CORS policy under file:// protocol)
const defaultData = {
  marquee: [
    "CANDID STORIES",
    "UNFILTERED EMOTIONS",
    "TIMELESS MOMENTS",
    "DESTINATION WEDDINGS",
    "TRUE LIGHTS.IN"
  ],
  batches: [
    { id: "batch1", name: "Featured Works — 04 Stories" }
  ],
  panels: [
    { idx: "01", title: "Coastal Wedding Rituals", exif: "Traditional Ceremonies · Candid Moments", batch: "batch1", batchLabel: "FEATURED 01", img: "public/photo5.jpg", leakDelay: "0s", leakDuration: "10s" },
    { idx: "02", title: "Sunset Pre-Wedding", exif: "Outdoor Portraits · Golden Hour", batch: "batch1", batchLabel: "FEATURED 02", img: "public/photo8.jpg", leakDelay: "2.4s", leakDuration: "11.5s" },
    { idx: "03", title: "Sacred Muhurtham", exif: "Sacred Rituals · Fine Art", batch: "batch1", batchLabel: "FEATURED 03", img: "public/photo10.jpg", leakDelay: "5.1s", leakDuration: "9s" },
    { idx: "04", title: "Bridal Heritage", exif: "Bridal Elegance · Portraiture", batch: "batch1", batchLabel: "FEATURED 04", img: "public/photo11.jpg", leakDelay: "1.8s", leakDuration: "12s" }
  ]
};

// Asynchronously load data from data.json
async function loadData() {
  try {
    const response = await fetch('data.json');
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    return await response.json();
  } catch (error) {
    console.warn('Could not load data.json directly (likely CORS policy under file:// protocol). Using fallback local data.', error);
    return defaultData;
  }
}

// Render dynamic photo cards with Light Leak & Film Grain effects
function renderPanels(panels) {
  const track = document.getElementById('workTrack');
  if (!track) return;
  track.innerHTML = '';
  
  panels.forEach((panel) => {
    const article = document.createElement('article');
    article.className = 'photo-card panel';
    article.dataset.idx = panel.idx;
    article.dataset.batch = panel.batch || 'batch1';
    
    article.innerHTML = `
      <div class="panel__num">${panel.idx}</div>
      <img src="${panel.img}" alt="${panel.title}" loading="lazy" />
      <div class="film-grain"></div>
      <div class="light-leak" style="--leak-delay: ${panel.leakDelay || '0s'}; animation-duration: ${panel.leakDuration || '10s'};"></div>
      <div class="card-caption">
        <span class="batch-badge">${panel.batchLabel || 'BATCH 01'}</span>
        <div class="caption-title">${panel.title}</div>
        <div class="caption-exif">${panel.exif}</div>
      </div>
    `;
    track.appendChild(article);
  });
}

// Render marquee
function renderMarquee(marqueeArray) {
  const tracks = document.querySelectorAll('.marquee__track');
  if (!tracks.length) return;
  const text = marqueeArray.map(item => `${item} <em>—</em>`).join(' ');
  tracks.forEach(track => {
    track.innerHTML = `
      <span>${text}</span>
      <span>${text}</span>
    `;
  });
}

// ---------------- 3D Hero GLB Model Background Renderer ----------------
function init3DHero() {
  const canvas = document.getElementById('hero3d');
  if (!canvas) return;

  const heroSection = document.getElementById('hero');
  if (!heroSection) return;

  const scene = new THREE.Scene();

  const fov = 45;
  const aspect = heroSection.clientWidth / heroSection.clientHeight;
  const camera = new THREE.PerspectiveCamera(fov, aspect, 0.1, 100);
  camera.position.set(0, 0, 5);

  const renderer = new THREE.WebGLRenderer({
    canvas: canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance'
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(heroSection.clientWidth, heroSection.clientHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.35;

  // Environment Map for PBR Surface Reflections
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  pmremGenerator.compileEquirectangularShader();
  const envScene = new THREE.Scene();
  const envLight1 = new THREE.PointLight(0x9d4edd, 12, 25);
  envLight1.position.set(5, 5, 5);
  envScene.add(envLight1);
  const envLight2 = new THREE.PointLight(0x00f5d4, 12, 25);
  envLight2.position.set(-5, -5, -5);
  envScene.add(envLight2);
  const envLight3 = new THREE.PointLight(0xffaa5a, 10, 25);
  envLight3.position.set(0, 5, -5);
  envScene.add(envLight3);
  const envRt = pmremGenerator.fromScene(envScene);
  scene.environment = envRt.texture;

  // Atmospheric Crystalline Lighting System
  const ambientLight = new THREE.AmbientLight(0x281240, 2.5);
  scene.add(ambientLight);

  const keyLight = new THREE.DirectionalLight(0xffaa5a, 3.2);
  keyLight.position.set(5, 5, 4);
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0xa06cd5, 2.5);
  fillLight.position.set(-5, -2, -2);
  scene.add(fillLight);

  const rimLight = new THREE.PointLight(0x00f5d4, 4.0, 12);
  rimLight.position.set(3, -3, 3);
  scene.add(rimLight);

  const backLight = new THREE.PointLight(0xf72585, 3.5, 10);
  backLight.position.set(-2, 3, -4);
  scene.add(backLight);

  const crystalGroup = new THREE.Group();
  scene.add(crystalGroup);

  let loadedModel = null;
  let baseScale = 1;

  const loader = new GLTFLoader();
  const modelPaths = ['public/Untitled.glb', 'Untitled.glb', 'public/untitled.glb', 'untitled.glb'];

  function loadModel(pathIndex = 0) {
    if (pathIndex >= modelPaths.length) {
      console.warn('Could not load 3D crystal model from provided paths.');
      return;
    }

    loader.load(
      modelPaths[pathIndex],
      (gltf) => {
        const model = gltf.scene;

        // Filter out ONLY the environment FogVolume box
        const toRemove = [];
        model.traverse((child) => {
          const name = (child.name || '').toLowerCase();
          const matName = (child.material && child.material.name ? child.material.name : '').toLowerCase();
          if (name === 'fogvolume' || matName === 'fog') {
            toRemove.push(child);
          }
        });

        toRemove.forEach((child) => {
          if (child.parent) {
            child.parent.remove(child);
          } else {
            child.visible = false;
          }
        });

        // Preserve original textures & materials from GLTF
        model.traverse((child) => {
          if (child.isMesh && child.material) {
            if (Array.isArray(child.material)) {
              child.material.forEach(m => {
                if ('envMapIntensity' in m) m.envMapIntensity = 1.5;
                m.needsUpdate = true;
              });
            } else {
              if ('envMapIntensity' in child.material) child.material.envMapIntensity = 1.5;
              child.material.needsUpdate = true;
            }
          }
        });

        const box = new THREE.Box3().setFromObject(model);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());

        model.position.sub(center);

        const maxDim = Math.max(size.x, size.y, size.z);
        baseScale = maxDim > 0 ? (2.6 / maxDim) : 1;
        
        const isMobile = window.innerWidth < 768;
        const finalScale = isMobile ? baseScale * 0.7 : baseScale;

        crystalGroup.scale.set(finalScale, finalScale, finalScale);
        crystalGroup.add(model);
        loadedModel = model;

        canvas.classList.add('is-loaded');
      },
      undefined,
      (err) => {
        console.warn(`Failed loading model at ${modelPaths[pathIndex]}, trying next...`, err);
        loadModel(pathIndex + 1);
      }
    );
  }

  loadModel(0);

  let targetRotationX = 0;
  let targetRotationY = 0;
  let currentRotationX = 0;
  let currentRotationY = 0;

  heroSection.addEventListener('mousemove', (e) => {
    const rect = heroSection.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;

    targetRotationY = x * 0.7;
    targetRotationX = y * 0.4;
  });

  let scrollY = window.scrollY;
  window.addEventListener('scroll', () => {
    scrollY = window.scrollY;
  });

  const clock = new THREE.Clock();

  function animate() {
    requestAnimationFrame(animate);

    const elapsedTime = clock.getElapsedTime();

    if (crystalGroup) {
      crystalGroup.position.y = Math.sin(elapsedTime * 1.1) * 0.12;
      crystalGroup.position.x = Math.cos(elapsedTime * 0.7) * 0.06;
    }

    if (loadedModel) {
      currentRotationX += (targetRotationX - currentRotationX) * 0.05;
      currentRotationY += (targetRotationY - currentRotationY) * 0.05;

      const baseRotationY = elapsedTime * 0.22 + (scrollY * 0.0015);
      const baseRotationX = Math.sin(elapsedTime * 0.12) * 0.1 + (scrollY * 0.001);

      loadedModel.rotation.y = baseRotationY + currentRotationY;
      loadedModel.rotation.x = baseRotationX + currentRotationX;
      loadedModel.rotation.z = Math.sin(elapsedTime * 0.18) * 0.06;
    }

    renderer.render(scene, camera);
  }

  animate();

  window.addEventListener('resize', debounce(() => {
    if (!heroSection) return;
    const w = heroSection.clientWidth;
    const h = heroSection.clientHeight;

    camera.aspect = w / h;
    camera.updateProjectionMatrix();

    renderer.setSize(w, h);

    if (crystalGroup) {
      const isMobile = window.innerWidth < 768;
      const targetScale = isMobile ? baseScale * 0.7 : baseScale;
      crystalGroup.scale.set(targetScale, targetScale, targetScale);
    }
  }, 250));
}

// Main application initialization
function initApp(data) {
  init3DHero();

  const hasGSAP = (typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined');
  if (hasGSAP) {
    if (typeof ScrollToPlugin !== 'undefined') {
      gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);
    } else {
      gsap.registerPlugin(ScrollTrigger);
    }
  }
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------------- Moving Ambient Glow Circles GSAP ----------------
  if (hasGSAP && !reduceMotion) {
    gsap.to('.hero__glow-1', {
      x: 'random(-100, 100)',
      y: 'random(-80, 80)',
      duration: 'random(12, 18)',
      repeat: -1,
      yoyo: true,
      ease: 'sine.inOut',
      repeatRefresh: true
    });

    gsap.to('.hero__glow-2', {
      x: 'random(-120, 120)',
      y: 'random(-90, 90)',
      duration: 'random(14, 20)',
      repeat: -1,
      yoyo: true,
      ease: 'sine.inOut',
      repeatRefresh: true
    });
  }

  // ---------------- Split-letter hero title ----------------
  const heroTitle = document.getElementById('heroTitle');
  if (heroTitle) {
    const words = ['True', 'Lights.'];
    heroTitle.innerHTML = words.map(w => {
      const chars = w.split('').map(c => {
        if (c === 'i') {
          return `<span class="ch" id="i-glyph" style="display:inline-block;">${c}</span>`;
        }
        return `<span class="ch">${c}</span>`;
      }).join('');
      return `<span class="word">${chars}</span>`;
    }).join(' ');
    heroTitle.querySelector('.word:last-child').style.color = 'var(--accent)';
    heroTitle.querySelector('.word:last-child').classList.add('is-em');
    heroTitle.querySelectorAll('.word.is-em .ch').forEach(c => c.style.fontStyle = 'italic');
  }

  // ---------------- Homing Light Effect ----------------
  const hero = document.getElementById('hero');
  const dot = document.getElementById('light-dot');
  const glow = document.getElementById('ambient-glow');
  const iSpan = document.getElementById('i-glyph');

  if (hero && dot && glow && iSpan) {
    let heroRect = hero.getBoundingClientRect();

    // Lock initial width of 'i' glyph and swap with dotless 'ı'
    const iRectInit = iSpan.getBoundingClientRect();
    const iWidthInit = iRectInit.width;
    if (iWidthInit > 0) {
      iSpan.style.width = `${iWidthInit}px`;
      iSpan.style.textAlign = 'center';
    }
    iSpan.textContent = 'ı';

    function getIPosition() {
      if (!iSpan || !hero) return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
      const hr = hero.getBoundingClientRect();
      const ir = iSpan.getBoundingClientRect();
      return {
        x: ir.left - hr.left + ir.width * 0.52,
        y: ir.top - hr.top + ir.height * 0.22
      };
    }

    let home = getIPosition();
    let curX = home.x, curY = home.y;
    let targetX = home.x, targetY = home.y;
    let lastMoveTime = 0;
    let isInitialReveal = false;
    let currentGlowFactor = 1.0; // 1 = maximum bloom at home, 0 = compact & dim while moving
    const IDLE_DELAY = 750;

    window.addEventListener('resize', () => {
      heroRect = hero.getBoundingClientRect();
      home = getIPosition();
    });

    hero.addEventListener('mousemove', (e) => {
      heroRect = hero.getBoundingClientRect();
      targetX = e.clientX - heroRect.left;
      targetY = e.clientY - heroRect.top;
      lastMoveTime = Date.now();
    });

    function tick() {
      const idle = Date.now() - lastMoveTime > IDLE_DELAY;
      if (idle) {
        home = getIPosition();
        targetX = home.x;
        targetY = home.y;
      }

      const ease = idle ? 0.05 : 0.18;
      curX += (targetX - curX) * ease;
      curY += (targetY - curY) * ease;

      // Distance to home 'i' position
      const distToHome = Math.hypot(curX - home.x, curY - home.y);
      // Target glow factor: 1.0 when idle and near home (< 25px), 0.0 when actively moving cursor
      const targetGlowFactor = (idle && distToHome < 25) ? 1.0 : 0.0;
      currentGlowFactor += (targetGlowFactor - currentGlowFactor) * 0.08;

      dot.style.left = `${curX}px`;
      dot.style.top = `${curY}px`;
      glow.style.left = `${curX}px`;
      glow.style.top = `${curY}px`;

      if (isInitialReveal) {
        // Dot scale: 0.48 when moving -> 1.0 when home
        // Dot opacity: 0.35 when moving -> 1.0 when home
        // Ambient scale: 0.35 when moving -> 1.0 when home
        // Ambient opacity: 0.20 when moving -> 1.0 when home
        const dotScale = 0.48 + currentGlowFactor * 0.52;
        const dotOpacity = 0.35 + currentGlowFactor * 0.65;
        const ambientScale = 0.35 + currentGlowFactor * 0.65;
        const ambientOpacity = 0.20 + currentGlowFactor * 0.80;

        dot.style.transform = `translate(-50%, -50%) scale(${dotScale})`;
        dot.style.opacity = dotOpacity;
        glow.style.transform = `translate(-50%, -50%) scale(${ambientScale})`;
        glow.style.opacity = ambientOpacity;
      }

      requestAnimationFrame(tick);
    }

    setTimeout(() => {
      home = getIPosition();
      curX = home.x;
      curY = home.y;
      targetX = home.x;
      targetY = home.y;
      isInitialReveal = true;
    }, 750);

    tick();
  }

  // ---------------- Text Reveal Animation Setup ----------------
  let splitInstances = [];
  function setTextRevealAnimations() {
    if (!hasGSAP) return;
    
    splitInstances.forEach(inst => inst.revert());
    splitInstances = [];
    
    document.querySelectorAll('.text-reveal').forEach(text => {
      const splitText = new SplitType(text, { types: 'lines' });
      splitInstances.push(splitText);

      splitText.lines.forEach(line => {
        const lineWrapper = document.createElement('div');
        lineWrapper.className = 'line-wrapper';
        text.appendChild(lineWrapper);
        lineWrapper.appendChild(line);
        line.classList.add('line');
      });

      const delayVal = text.id === 'heroSub' ? 0.65 : 0;
      gsap.to(splitText.lines, {
        y: 0,
        duration: 0.85,
        ease: "power2.out",
        stagger: 0.12,
        delay: delayVal,
        scrollTrigger: {
          trigger: text,
          start: 'top bottom',
          toggleActions: 'play reset play reset'
        }
      });
    });
  }

  window.addEventListener('resize', debounce(() => {
    setTextRevealAnimations();
  }, 400));

  // ---------------- Loader ----------------
  const loader = document.getElementById('loader');
  const loaderMark = document.getElementById('loaderMark');
  if (loader && loaderMark) {
    loaderMark.innerHTML = 'True Lights'.split('').map(c => `<span class="ch">${c === ' ' ? '&nbsp;' : c}</span>`).join('');

    requestAnimationFrame(() => {
      loader.classList.add('is-ready');
      setTimeout(() => {
        loader.classList.add('is-done');
        document.body.classList.remove('is-loading');
        document.body.classList.add('is-ready');
        
        setTextRevealAnimations();
        
        if (heroTitle) {
          const chars = heroTitle.querySelectorAll('.ch');
          if (hasGSAP) {
            gsap.to(chars, { opacity: 1, y: 0, duration: 0.8, stagger: 0.03, ease: 'power3.out', delay: 0.1 });
          } else {
            chars.forEach((c, i) => {
              setTimeout(() => {
                c.style.transition = 'opacity 0.5s ease, transform 0.5s ease';
                c.style.opacity = 1;
                c.style.transform = 'translateY(0)';
              }, 100 + i * 30);
            });
          }
        }
      }, 1500);
    });
  }

  // ---------------- Hero subtle parallax ----------------
  const heroInner = document.querySelector('.hero__inner');
  if (heroInner) {
    window.addEventListener('scroll', () => {
      heroInner.style.transform = `translateY(${window.scrollY * 0.18}px)`;
    });
  }

  // ---------------- Horizontal Gallery Scroll & Batch Filtering ----------------
  const workTrack = document.getElementById('workTrack');
  const workPin = document.getElementById('workPin');
  const prevBtn = document.getElementById('scrollPrev');
  const nextBtn = document.getElementById('scrollNext');
  const progressBar = document.getElementById('workProgressBar');
  const progressLabel = document.getElementById('workProgressLabel');
  const filterBtns = document.querySelectorAll('.batch-btn');

  let workScrollTriggerInstance = null;

  function updateProgress() {
    if (!workTrack) return;
    const visibleCards = Array.from(workTrack.querySelectorAll('.photo-card:not(.is-hidden)'));
    const totalVisible = visibleCards.length;
    if (totalVisible === 0) return;

    let maxScroll = workTrack.scrollWidth - workTrack.clientWidth;
    let currentScroll = workTrack.scrollLeft;

    if (hasGSAP && workScrollTriggerInstance && workScrollTriggerInstance.progress !== undefined) {
      const progress = workScrollTriggerInstance.progress;
      if (progressBar) progressBar.style.width = `${Math.max(8, progress * 100)}%`;
      const activeIndex = Math.min(totalVisible, Math.floor(progress * totalVisible) + 1);
      if (progressLabel) progressLabel.textContent = `${String(activeIndex).padStart(2, '0')} / ${String(totalVisible).padStart(2, '0')}`;
    } else {
      const ratio = maxScroll > 0 ? currentScroll / maxScroll : 0;
      if (progressBar) progressBar.style.width = `${Math.max(8, Math.min(100, ratio * 100))}%`;
      const activeIndex = Math.min(totalVisible, Math.floor(ratio * totalVisible) + 1);
      if (progressLabel) progressLabel.textContent = `${String(activeIndex).padStart(2, '0')} / ${String(totalVisible).padStart(2, '0')}`;
    }
  }

  function initWorkScroll() {
    if (!workTrack || !workPin) return;

    if (hasGSAP && !reduceMotion) {
      function getScrollDistance() {
        return Math.max(0, workTrack.scrollWidth - window.innerWidth + 140);
      }

      if (workScrollTriggerInstance) {
        workScrollTriggerInstance.kill();
      }

      const tween = gsap.to(workTrack, {
        x: () => -getScrollDistance(),
        ease: 'none',
        scrollTrigger: {
          trigger: '.work-wrap',
          start: 'top top',
          end: () => `+=${getScrollDistance()}`,
          pin: true,
          scrub: 0.8,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            if (progressBar) progressBar.style.width = `${Math.max(8, self.progress * 100)}%`;
            const visibleCards = workTrack.querySelectorAll('.photo-card:not(.is-hidden)');
            const total = visibleCards.length;
            const idx = Math.min(total, Math.floor(self.progress * total) + 1);
            if (progressLabel) progressLabel.textContent = `${String(idx).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
          }
        }
      });

      workScrollTriggerInstance = tween.scrollTrigger;
    } else {
      workPin.classList.add('no-js');
      workTrack.addEventListener('scroll', updateProgress);
    }
  }

  // Arrow button horizontal navigation
  if (prevBtn && workTrack) {
    prevBtn.addEventListener('click', () => {
      const cardWidth = workTrack.querySelector('.photo-card')?.clientWidth || 320;
      if (hasGSAP && workScrollTriggerInstance) {
        const scrollDist = Math.max(1, workTrack.scrollWidth - window.innerWidth + 140);
        const step = (cardWidth + 35) / scrollDist;
        const targetProgress = Math.max(0, workScrollTriggerInstance.progress - step);
        if (typeof gsap.to === 'function') {
          gsap.to(window, { scrollTo: workScrollTriggerInstance.start + targetProgress * scrollDist, duration: 0.5 });
        }
      } else {
        workTrack.scrollBy({ left: -(cardWidth + 35), behavior: 'smooth' });
      }
    });
  }

  if (nextBtn && workTrack) {
    nextBtn.addEventListener('click', () => {
      const cardWidth = workTrack.querySelector('.photo-card')?.clientWidth || 320;
      if (hasGSAP && workScrollTriggerInstance) {
        const scrollDist = Math.max(1, workTrack.scrollWidth - window.innerWidth + 140);
        const step = (cardWidth + 35) / scrollDist;
        const targetProgress = Math.min(1, workScrollTriggerInstance.progress + step);
        if (typeof gsap.to === 'function') {
          gsap.to(window, { scrollTo: workScrollTriggerInstance.start + targetProgress * scrollDist, duration: 0.5 });
        }
      } else {
        workTrack.scrollBy({ left: cardWidth + 35, behavior: 'smooth' });
      }
    });
  }

  // Horizontal mouse wheel scrolling inside track
  if (workTrack) {
    workTrack.addEventListener('wheel', (e) => {
      if (e.deltaY !== 0 && !hasGSAP) {
        e.preventDefault();
        workTrack.scrollLeft += e.deltaY;
      }
    }, { passive: false });

    // Touch & Drag to scroll horizontally
    let isDown = false;
    let startX, scrollLeft;
    workTrack.addEventListener('mousedown', (e) => {
      isDown = true;
      startX = e.pageX - workTrack.offsetLeft;
      scrollLeft = workTrack.scrollLeft;
    });
    workTrack.addEventListener('mouseleave', () => { isDown = false; });
    workTrack.addEventListener('mouseup', () => { isDown = false; });
    workTrack.addEventListener('mousemove', (e) => {
      if (!isDown || hasGSAP) return;
      e.preventDefault();
      const x = e.pageX - workTrack.offsetLeft;
      const walk = (x - startX) * 2;
      workTrack.scrollLeft = scrollLeft - walk;
    });
  }

  // Batch Filter Buttons Listener
  if (filterBtns.length && workTrack) {
    filterBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        filterBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');

        const selectedBatch = btn.dataset.batch;
        const cards = workTrack.querySelectorAll('.photo-card');

        cards.forEach(card => {
          if (selectedBatch === 'all' || card.dataset.batch === selectedBatch) {
            card.classList.remove('is-hidden');
          } else {
            card.classList.add('is-hidden');
          }
        });

        if (hasGSAP && ScrollTrigger) {
          gsap.set(workTrack, { x: 0 });
          ScrollTrigger.refresh();
          initWorkScroll();
        } else {
          workTrack.scrollLeft = 0;
          updateProgress();
        }
      });
    });
  }

  initWorkScroll();

  // ---------------- Card hover glow follows cursor ----------------
  document.querySelectorAll('.panel').forEach(panel => {
    panel.addEventListener('mousemove', (e) => {
      const r = panel.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * 100;
      const y = ((e.clientY - r.top) / r.height) * 100;
      panel.style.setProperty('--gx', `${x}%`);
      panel.style.setProperty('--gy', `${y}%`);
    });
  });

  // ---------------- Magnetic CTA button ----------------
  const magneticCta = document.getElementById('magneticCta');
  if (magneticCta) {
    magneticCta.addEventListener('mousemove', (e) => {
      const r = magneticCta.getBoundingClientRect();
      const relX = e.clientX - r.left - r.width / 2;
      const relY = e.clientY - r.top - r.height / 2;
      if (hasGSAP) {
        gsap.to(magneticCta, { x: relX * 0.3, y: relY * 0.3, duration: 0.4, ease: 'power3.out' });
      } else {
        magneticCta.style.transform = `translate(${relX * 0.3}px, ${relY * 0.3}px)`;
      }
    });
    magneticCta.addEventListener('mouseleave', () => {
      if (hasGSAP) {
        gsap.to(magneticCta, { x: 0, y: 0, duration: 0.6, ease: 'elastic.out(1,0.4)' });
      } else {
        magneticCta.style.transform = 'translate(0,0)';
      }
    });
  }

  // ---------------- Scroll reveal observer ----------------
  const io = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.15 });
  
  document.querySelectorAll('.reveal').forEach(el => io.observe(el));
}

// =========================================================================
// WebGL Wave Shader Animation (Stage & Mesh)
// =========================================================================
class Stage {
  constructor() {
    this.canvas = document.getElementById("webgl-canvas");
    if (!this.canvas) return;

    this.container = this.canvas.parentElement || document.body;

    this.renderParam = {
      clearColor: 0x080d0a,
      width: this.container.clientWidth || window.innerWidth,
      height: this.container.clientHeight || window.innerHeight
    };

    this.cameraParam = {
      left: -1,
      right: 1,
      top: 1,
      bottom: 1,
      near: 0,
      far: -1
    };

    this.scene = null;
    this.camera = null;
    this.renderer = null;

    this.isInitialized = false;
  }

  init() {
    if (!this.canvas) return;
    this._setScene();
    this._setRender();
    this._setCamera();

    this.isInitialized = true;
  }

  _setScene() {
    this.scene = new THREE.Scene();
  }

  _setRender() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      alpha: true,
      antialias: true
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setClearColor(new THREE.Color(this.renderParam.clearColor), 1);
    this.renderer.setSize(this.renderParam.width, this.renderParam.height, false);
  }

  _setCamera() {
    if (!this.isInitialized) {
      this.camera = new THREE.OrthographicCamera(
        this.cameraParam.left,
        this.cameraParam.right,
        this.cameraParam.top,
        this.cameraParam.bottom,
        this.cameraParam.near,
        this.cameraParam.far
      );
    }
    
    const windowWidth = this.container.clientWidth || window.innerWidth;
    const windowHeight = this.container.clientHeight || window.innerHeight;

    this.camera.aspect = windowWidth / (windowHeight || 1);
    this.camera.updateProjectionMatrix();

    if (this.renderer) {
      this.renderer.setSize(windowWidth, windowHeight, false);
    }
  }

  _render() {
    if (this.renderer && this.scene && this.camera) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  onResize() {
    if (!this.container) return;
    this._setCamera();
  }

  onRaf() {
    this._render();
  }
}

class Mesh {
  constructor(stage) {
    this.stage = stage;
    this.canvas = document.getElementById("webgl-canvas");
    if (!this.canvas) return;

    const width = this.canvas.clientWidth || window.innerWidth;
    const height = this.canvas.clientHeight || window.innerHeight;
    const pixelRatio = Math.min(window.devicePixelRatio, 2);

    this.uniforms = {
      resolution: { type: "v2", value: new THREE.Vector2(width * pixelRatio, height * pixelRatio) },
      time: { type: "f", value: 0.0 },
      xScale: { type: "f", value: 1.0 },
      yScale: { type: "f", value: 0.5 },
      distortion: { type: "f", value: 0.050 }
    };

    this.mesh = null;
    
    this.xScale = 1.0;
    this.yScale = 0.5;
    this.distortion = 0.050;
  }

  init() {
    if (!this.canvas) return;
    this._setMesh();
  }

  _setMesh() {
    const position = [
      -1.0, -1.0, 0.0,
       1.0, -1.0, 0.0,
      -1.0,  1.0, 0.0,
       1.0, -1.0, 0.0,
      -1.0,  1.0, 0.0,
       1.0,  1.0, 0.0
    ];

    const positions = new THREE.BufferAttribute(new Float32Array(position), 3);

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", positions);

    const vertEl = document.getElementById("js-vertex-shader");
    const fragEl = document.getElementById("js-fragment-shader");

    if (!vertEl || !fragEl) return;

    const material = new THREE.RawShaderMaterial({
      vertexShader: vertEl.textContent,
      fragmentShader: fragEl.textContent,
      uniforms: this.uniforms,
      side: THREE.DoubleSide
    });

    this.mesh = new THREE.Mesh(geometry, material);

    if (this.stage && this.stage.scene) {
      this.stage.scene.add(this.mesh);
    }
  }
  
  _diffuse() {
    if (typeof gsap !== 'undefined' && this.mesh && this.mesh.material && this.mesh.material.uniforms) {
      gsap.to(this.mesh.material.uniforms.xScale, {
        value: 2,
        duration: 0.1,
        ease: 'power2.inOut',
        repeat: -1,
        yoyo: true
      });
      gsap.to(this.mesh.material.uniforms.yScale, {
        value: 1,
        duration: 0.1,
        ease: 'power2.inOut',
        repeat: -1,
        yoyo: true
      });
    }
  }
  
  _render() {
    if (this.uniforms && this.uniforms.time) {
      this.uniforms.time.value += 0.01;
    }
  }

  _setGui() {
    if (typeof dat === 'undefined') return;
    const parameter = {
      xScale: this.xScale,
      yScale: this.yScale,
      distortion: this.distortion
    };
    const gui = new dat.GUI();
    gui.add(parameter, "xScale", 0.00, 5.00, 0.01).onChange((value) => {
      if (this.mesh && this.mesh.material) this.mesh.material.uniforms.xScale.value = value;
    });
    gui.add(parameter, "yScale", 0.00, 1.00, 0.01).onChange((value) => {
      if (this.mesh && this.mesh.material) this.mesh.material.uniforms.yScale.value = value;
    });
    gui.add(parameter, "distortion", 0.001, 0.100, 0.001).onChange((value) => {
      if (this.mesh && this.mesh.material) this.mesh.material.uniforms.distortion.value = value;
    });
  }

  onResize() {
    if (!this.canvas || !this.uniforms || !this.uniforms.resolution) return;
    const width = this.canvas.clientWidth || window.innerWidth;
    const height = this.canvas.clientHeight || window.innerHeight;
    const pixelRatio = Math.min(window.devicePixelRatio, 2);
    this.uniforms.resolution.value.set(width * pixelRatio, height * pixelRatio);
  }

  onRaf() {
    this._render();
  }
}

function initWebGLWaveAnimation() {
  const canvas = document.getElementById("webgl-canvas");
  if (!canvas) return;

  const stage = new Stage();
  stage.init();

  const mesh = new Mesh(stage);
  mesh.init();

  window.addEventListener("resize", () => {
    stage.onResize();
    mesh.onResize();
  });
  
  window.addEventListener("load", () => {
    setTimeout(() => {
      mesh._diffuse();
    }, 1000);
  });

  const _raf = () => {
    window.requestAnimationFrame(() => {
      stage.onRaf();
      mesh.onRaf();
      _raf();
    });
  };

  _raf();
}

function initContactLogoAnimation() {
  const contactSec = document.getElementById('contact');
  const logoBox = document.querySelector('.strip-logo-box');
  const centerStrip = document.querySelector('.contact-center-strip');
  if (!contactSec || !logoBox || !centerStrip) return;

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        document.body.classList.add('is-contact-active');
        logoBox.classList.add('is-visible');

        if (typeof gsap !== 'undefined') {
          // 1. Green line animates rising from bottom
          gsap.fromTo(centerStrip,
            { scaleY: 0, transformOrigin: 'bottom center' },
            { scaleY: 1, duration: 0.75, ease: 'power3.out' }
          );

          // 2. Top nav logo moves up out of view
          gsap.to('nav .brand-logo-img', {
            y: -50, opacity: 0, duration: 0.5, ease: 'power2.in'
          });

          // 3. Footer logo moves down out of view
          gsap.to('.footer-grid__logo .brand-logo-img', {
            y: 50, opacity: 0, duration: 0.5, ease: 'power2.in'
          });

          // 4. Center logo scales gently into view
          gsap.fromTo(logoBox,
            { scale: 0.5, opacity: 0, y: 30 },
            { scale: 1, opacity: 1, y: 0, duration: 0.9, delay: 0.35, ease: 'back.out(1.8)' }
          );
        }
      } else {
        document.body.classList.remove('is-contact-active');
        logoBox.classList.remove('is-visible');

        if (typeof gsap !== 'undefined') {
          gsap.to('nav .brand-logo-img', {
            y: 0, opacity: 1, duration: 0.5, ease: 'power2.out'
          });

          gsap.to('.footer-grid__logo .brand-logo-img', {
            y: 0, opacity: 1, duration: 0.5, ease: 'power2.out'
          });
        }
      }
    });
  }, { threshold: 0.25 });

  observer.observe(contactSec);
}

document.addEventListener('DOMContentLoaded', async () => {
  const data = await loadData();
  
  // Render components dynamically
  renderPanels(data.panels);
  renderMarquee(data.marquee);
  
  // Initialize features and animations
  initApp(data);

  // Initialize WebGL wave shader background animation
  initWebGLWaveAnimation();

  // Initialize Contact section logo strip animation
  initContactLogoAnimation();
});
