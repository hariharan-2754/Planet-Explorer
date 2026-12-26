/**
 * G0381: Planet Explorer - Main Game Controller
 * Manages game states, physics, collision detection, scoring, quiz flow, and HUD/UI bindings.
 */
(function (global) {
  'use strict';

  const CANVAS_WIDTH = 1080;
  const CANVAS_HEIGHT = 640;

  const STATES = {
    MENU: 'MENU',
    PLAYING: 'PLAYING',
    SCAN_QUIZ: 'SCAN_QUIZ',
    PAUSED: 'PAUSED',
    LEVEL_COMPLETE: 'LEVEL_COMPLETE',
    GAME_OVER: 'GAME_OVER'
  };

  class PlanetExplorerGame {
    constructor() {
      this.canvas = document.getElementById('gameCanvas');
      this.renderer = new global.GameRenderer(this.canvas, CANVAS_WIDTH, CANVAS_HEIGHT);
      this.sfx = new global.SoundFX();

      this.state = STATES.MENU;
      this.currentLevelId = 1;
      this.totalExpeditionScore = 0;
      this.levelScore = 0;
      this.timeRemaining = 0;
      this.shields = 3;
      this.elapsedTime = 0;

      this.player = {
        x: 130,
        y: 320,
        vx: 0,
        vy: 0,
        angle: 0,
        radius: 20,
        speed: 280,
        isMoving: false,
        invulnTimer: 0,
        scanPulse: 0
      };

      this.planets = [];
      this.dataPods = [];
      this.obstacles = [];
      this.particles = [];
      this.popups = [];
      this.collectedSamples = [];

      this.nearbyPlanet = null;
      this.activeQuizPlanet = null;
      this.quizAttempts = 0;
      this.quizSolved = false;
      this.damageFlash = 0;
      this.shakeTimer = 0;

      this.storageKey = 'g0381_planet_explorer_progress';
      this.progressData = this.loadProgress();

      this.keys = new Set();
      this.touchDirs = { up: false, down: false, left: false, right: false };
      this.activeDpadPointers = new Map();
      this.touchOverride = null;
      this.ignoreSyntheticClickUntil = 0;
      this.toastTimeout = null;
      this.lastFrameTs = 0;

      this.cacheDOM();
      this.bindEvents();
      this.updateMenuProgress();
      this.updateTouchVisibility();
      this.enforceUrlLevelGuard();
      this.loop(0);
    }

    loadProgress() {
      const defaults = {
        discovered: [],
        bestScore: 0,
        unlockedLevels: [1],
        completedLevels: []
      };
      try {
        const raw = localStorage.getItem(this.storageKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          const completed = Array.isArray(parsed.completedLevels)
            ? [...new Set(parsed.completedLevels.map(Number).filter((n) => n >= 1))]
            : [];
          const rawUnlocked = Array.isArray(parsed.unlockedLevels)
            ? [...new Set(parsed.unlockedLevels.map(Number).filter((n) => n >= 1))]
            : [1];

          // Enforce sequential unlock integrity: level N > 1 requires level N-1 completed
          const validUnlocked = [1];
          const allIds = Object.keys(global.GameData.LEVELS).map(Number).sort((a, b) => a - b);
          for (const id of allIds) {
            if (id > 1 && completed.includes(id - 1) && rawUnlocked.includes(id)) {
              validUnlocked.push(id);
            }
          }

          return {
            discovered: Array.isArray(parsed.discovered) ? parsed.discovered : [],
            bestScore: Number(parsed.bestScore) || 0,
            unlockedLevels: validUnlocked,
            completedLevels: completed
          };
        }
      } catch (_) {
        // Safe fallback if storage is unavailable
      }
      return defaults;
    }

    saveProgress() {
      try {
        localStorage.setItem(this.storageKey, JSON.stringify(this.progressData));
      } catch (_) {
        // Ignore storage quota errors
      }
    }

    isLevelUnlocked(levelId) {
      return this.progressData.unlockedLevels.includes(Number(levelId));
    }

    isLevelCompleted(levelId) {
      return this.progressData.completedLevels.includes(Number(levelId));
    }

    recordLevelCompleted(levelId) {
      const id = Number(levelId);
      if (!this.progressData.completedLevels.includes(id)) {
        this.progressData.completedLevels.push(id);
      }
      const nextId = id + 1;
      if (global.GameData.LEVELS[nextId] && !this.progressData.unlockedLevels.includes(nextId)) {
        this.progressData.unlockedLevels.push(nextId);
      }
      this.saveProgress();
    }

    recordDiscovery(planetId) {
      if (!this.progressData.discovered.includes(planetId)) {
        this.progressData.discovered.push(planetId);
        this.saveProgress();
      }
    }

    recordBestScore(score) {
      if (score > this.progressData.bestScore) {
        this.progressData.bestScore = score;
        this.saveProgress();
      }
    }

    showMenuLockMessage(message) {
      const el = this.dom.menuLockNotice;
      if (!el) return;
      el.textContent = message;
      el.classList.remove('hidden');
      clearTimeout(this.lockNoticeTimeout);
      this.lockNoticeTimeout = setTimeout(() => {
        el.classList.add('hidden');
      }, 3200);
    }

    updateMenuProgress() {
      const count = this.progressData.discovered.length;
      if (this.dom.menuDiscovered) {
        this.dom.menuDiscovered.textContent = `${count} / 8`;
      }
      if (this.dom.menuBestScore) {
        this.dom.menuBestScore.textContent = String(this.progressData.bestScore);
      }

      // Update Level 1 card state
      if (this.dom.l1StatusBadge) {
        const l1Done = this.isLevelCompleted(1);
        this.dom.l1StatusBadge.textContent = l1Done ? '✓ COMPLETED' : 'UNLOCKED';
        this.dom.l1StatusBadge.className = `level-status-badge ${l1Done ? 'completed' : 'unlocked'}`;
      }

      // Update Level 2 card lock/unlock state
      if (this.dom.btnSelectL2 && this.dom.l2StatusBadge) {
        const l2Unlocked = this.isLevelUnlocked(2);
        const l2Done = this.isLevelCompleted(2);
        this.dom.btnSelectL2.classList.toggle('locked', !l2Unlocked);
        this.dom.btnSelectL2.setAttribute('aria-disabled', String(!l2Unlocked));

        if (!l2Unlocked) {
          this.dom.l2StatusBadge.textContent = '🔒 LOCKED';
          this.dom.l2StatusBadge.className = 'level-status-badge locked';
          if (this.dom.l2LockHint) {
            this.dom.l2LockHint.textContent = 'Complete the previous level to unlock';
            this.dom.l2LockHint.classList.remove('hidden');
          }
        } else {
          this.dom.l2StatusBadge.textContent = l2Done ? '✓ COMPLETED' : 'UNLOCKED';
          this.dom.l2StatusBadge.className = `level-status-badge ${l2Done ? 'completed' : 'unlocked'}`;
          if (this.dom.l2LockHint) {
            this.dom.l2LockHint.classList.add('hidden');
          }
        }
      }
    }

    enforceUrlLevelGuard() {
      const checkUrl = () => {
        let requested = null;
        const params = new URLSearchParams(window.location.search);
        if (params.has('level')) {
          requested = Number(params.get('level'));
        } else if (window.location.hash) {
          const match = window.location.hash.match(/level[=_-]?(\d+)/i);
          if (match) requested = Number(match[1]);
        }

        if (!requested || !global.GameData.LEVELS[requested]) return;

        if (!this.isLevelUnlocked(requested)) {
          try {
            const cleanUrl = window.location.pathname;
            window.history.replaceState(null, '', cleanUrl);
          } catch (_) {
            // Ignore on restricted file:// histories
          }
          this.returnToMenu();
          this.showMenuLockMessage(`🔒 Level ${requested} is locked! Complete the previous level to unlock.`);
        } else if (this.state === STATES.MENU) {
          this.startLevel(requested);
        }
      };

      checkUrl();
      window.addEventListener('hashchange', checkUrl);
      window.addEventListener('popstate', checkUrl);
    }

    cacheDOM() {
      this.dom = {
        menuScreen: document.getElementById('menuScreen'),
        gameScreen: document.getElementById('gameScreen'),

        btnStartGame: document.getElementById('btnStartGame'),
        btnSelectL1: document.getElementById('btnSelectL1'),
        btnSelectL2: document.getElementById('btnSelectL2'),
        l1StatusBadge: document.getElementById('l1StatusBadge'),
        l2StatusBadge: document.getElementById('l2StatusBadge'),
        l2LockHint: document.getElementById('l2LockHint'),
        menuLockNotice: document.getElementById('menuLockNotice'),
        btnCodex: document.getElementById('btnCodex'),
        btnHowToPlay: document.getElementById('btnHowToPlay'),
        btnGameInfo: document.getElementById('btnGameInfo'),
        btnMenuMute: document.getElementById('btnMenuMute'),
        menuDiscovered: document.getElementById('menuDiscovered'),
        menuBestScore: document.getElementById('menuBestScore'),

        hudLevelName: document.getElementById('hudLevelName'),
        hudScore: document.getElementById('hudScore'),
        hudTimer: document.getElementById('hudTimer'),
        hudShieldChip: document.getElementById('hudShieldChip'),
        hudShields: document.getElementById('hudShields'),
        hudPlanets: document.getElementById('hudPlanets'),
        hudData: document.getElementById('hudData'),
        hudProgressPct: document.getElementById('hudProgressPct'),
        hudProgressBar: document.getElementById('hudProgressBar'),

        btnDataLog: document.getElementById('btnDataLog'),
        btnToggleTouch: document.getElementById('btnToggleTouch'),
        btnGameMute: document.getElementById('btnGameMute'),
        btnPause: document.getElementById('btnPause'),
        btnRestartHud: document.getElementById('btnRestartHud'),

        guidanceText: document.getElementById('guidanceText'),
        btnContextScan: document.getElementById('btnContextScan'),
        toastBanner: document.getElementById('toastBanner'),
        touchControls: document.getElementById('touchControls'),
        btnTouchScan: document.getElementById('btnTouchScan'),

        quizModal: document.getElementById('quizModal'),
        quizPreviewCanvas: document.getElementById('quizPreviewCanvas'),
        quizPlanetType: document.getElementById('quizPlanetType'),
        quizPlanetOrder: document.getElementById('quizPlanetOrder'),
        quizPlanetStats: document.getElementById('quizPlanetStats'),
        quizClueText: document.getElementById('quizClueText'),
        quizChoices: document.getElementById('quizChoices'),
        quizFeedback: document.getElementById('quizFeedback'),
        btnQuizContinue: document.getElementById('btnQuizContinue'),
        btnQuizCancel: document.getElementById('btnQuizCancel'),

        pauseModal: document.getElementById('pauseModal'),
        btnResume: document.getElementById('btnResume'),
        btnPauseRestart: document.getElementById('btnPauseRestart'),
        btnPauseMenu: document.getElementById('btnPauseMenu'),

        victoryModal: document.getElementById('victoryModal'),
        victoryKicker: document.getElementById('victoryKicker'),
        victoryTitle: document.getElementById('victoryTitle'),
        victoryMessage: document.getElementById('victoryMessage'),
        vicScore: document.getElementById('vicScore'),
        vicPlanets: document.getElementById('vicPlanets'),
        vicData: document.getElementById('vicData'),
        vicSamplesList: document.getElementById('vicSamplesList'),
        btnNextLevel: document.getElementById('btnNextLevel'),
        btnPlayAgain: document.getElementById('btnPlayAgain'),
        btnVicMenu: document.getElementById('btnVicMenu'),

        gameOverModal: document.getElementById('gameOverModal'),
        gameOverMessage: document.getElementById('gameOverMessage'),
        goScore: document.getElementById('goScore'),
        goPlanets: document.getElementById('goPlanets'),
        goData: document.getElementById('goData'),
        btnGameOverRestart: document.getElementById('btnGameOverRestart'),
        btnGameOverMenu: document.getElementById('btnGameOverMenu'),

        howToPlayModal: document.getElementById('howToPlayModal'),
        btnCloseHow: document.getElementById('btnCloseHow'),
        gameInfoModal: document.getElementById('gameInfoModal'),
        btnCloseInfo: document.getElementById('btnCloseInfo'),
        codexModal: document.getElementById('codexModal'),
        codexGrid: document.getElementById('codexGrid'),
        btnResetProgress: document.getElementById('btnResetProgress'),
        btnCloseCodex: document.getElementById('btnCloseCodex'),
        dataLogModal: document.getElementById('dataLogModal'),
        inGameSamplesList: document.getElementById('inGameSamplesList'),
        btnCloseDataLog: document.getElementById('btnCloseDataLog')
      };
    }

    bindTap(el, handler) {
      if (!el) return;
      let startPoint = null;

      el.addEventListener('pointerdown', (ev) => {
        if (ev.pointerType === 'mouse' || el.disabled) return;
        startPoint = {
          id: ev.pointerId,
          x: ev.clientX,
          y: ev.clientY
        };
      });

      el.addEventListener('pointercancel', () => {
        startPoint = null;
      });

      el.addEventListener('pointerup', (ev) => {
        if (ev.pointerType === 'mouse' || el.disabled) return;
        if (!startPoint || startPoint.id !== ev.pointerId) return;
        const moved = Math.hypot(ev.clientX - startPoint.x, ev.clientY - startPoint.y);
        startPoint = null;
        if (moved > 14) return;

        const rect = el.getBoundingClientRect();
        const inside =
          ev.clientX >= rect.left - 4 &&
          ev.clientX <= rect.right + 4 &&
          ev.clientY >= rect.top - 4 &&
          ev.clientY <= rect.bottom + 4;
        if (!inside) return;

        this.ignoreSyntheticClickUntil = performance.now() + 450;
        ev.preventDefault();
        handler(ev);
      });

      el.addEventListener('click', (ev) => {
        if (el.disabled) return;
        handler(ev);
      });
    }

    bindEvents() {
      // Suppress trailing synthetic click events right after a touch pointerup
      document.addEventListener(
        'click',
        (ev) => {
          if (ev.detail !== 0 && performance.now() < this.ignoreSyntheticClickUntil) {
            ev.preventDefault();
            ev.stopPropagation();
          }
        },
        true
      );

      // Main Menu
      this.bindTap(this.dom.btnStartGame, () => {
        this.sfx.uiClick();
        this.totalExpeditionScore = 0;
        this.startLevel(1);
      });
      this.bindTap(this.dom.btnSelectL1, () => {
        this.sfx.uiClick();
        this.totalExpeditionScore = 0;
        this.startLevel(1);
      });
      this.bindTap(this.dom.btnSelectL2, () => {
        if (!this.isLevelUnlocked(2)) {
          this.sfx.wrongAnswer();
          this.dom.btnSelectL2.classList.remove('shake');
          void this.dom.btnSelectL2.offsetWidth;
          this.dom.btnSelectL2.classList.add('shake');
          this.showMenuLockMessage('🔒 Complete the previous level to unlock Level 2!');
          return;
        }
        this.sfx.uiClick();
        this.totalExpeditionScore = 0;
        this.startLevel(2);
      });

      this.bindTap(this.dom.btnHowToPlay, () => {
        this.sfx.uiClick();
        this.dom.howToPlayModal.classList.remove('hidden');
      });
      this.bindTap(this.dom.btnCloseHow, () => {
        this.sfx.uiClick();
        this.dom.howToPlayModal.classList.add('hidden');
      });

      this.bindTap(this.dom.btnGameInfo, () => {
        this.sfx.uiClick();
        this.dom.gameInfoModal.classList.remove('hidden');
      });
      this.bindTap(this.dom.btnCloseInfo, () => {
        this.sfx.uiClick();
        this.dom.gameInfoModal.classList.add('hidden');
      });

      this.bindTap(this.dom.btnCodex, () => {
        this.sfx.uiClick();
        this.resetConfirmPending = false;
        if (this.dom.btnResetProgress) {
          this.dom.btnResetProgress.textContent = 'Reset Progress';
        }
        this.openCodexModal();
      });
      this.bindTap(this.dom.btnResetProgress, () => {
        if (!this.resetConfirmPending) {
          this.resetConfirmPending = true;
          this.dom.btnResetProgress.textContent = 'Confirm Reset?';
          this.sfx.uiClick();
          return;
        }
        this.resetConfirmPending = false;
        this.dom.btnResetProgress.textContent = 'Reset Progress';
        this.progressData = { discovered: [], bestScore: 0, unlockedLevels: [1], completedLevels: [] };
        this.saveProgress();
        this.updateMenuProgress();
        this.openCodexModal();
        this.sfx.uiClick();
      });
      this.bindTap(this.dom.btnCloseCodex, () => {
        this.sfx.uiClick();
        this.resetConfirmPending = false;
        this.dom.codexModal.classList.add('hidden');
      });

      // Allow dismissing secondary informational modals by tapping the backdrop
      [
        { modal: this.dom.howToPlayModal, close: () => this.dom.howToPlayModal.classList.add('hidden') },
        { modal: this.dom.gameInfoModal, close: () => this.dom.gameInfoModal.classList.add('hidden') },
        {
          modal: this.dom.codexModal,
          close: () => {
            this.resetConfirmPending = false;
            this.dom.codexModal.classList.add('hidden');
          }
        },
        { modal: this.dom.dataLogModal, close: () => this.closeDataLogModal() }
      ].forEach(({ modal, close }) => {
        if (!modal) return;
        modal.addEventListener('click', (ev) => {
          if (ev.target === modal) {
            this.sfx.uiClick();
            close();
          }
        });
      });

      const handleMuteToggle = () => {
        const muted = this.sfx.toggleMute();
        this.dom.btnMenuMute.textContent = muted ? 'Sound: OFF' : 'Sound: ON';
        this.dom.btnGameMute.textContent = muted ? 'Muted' : 'SFX';
        this.dom.btnMenuMute.classList.toggle('btn-muted', muted);
        this.dom.btnGameMute.classList.toggle('btn-muted', muted);
        if (!muted) this.sfx.uiClick();
      };
      this.bindTap(this.dom.btnMenuMute, handleMuteToggle);
      this.bindTap(this.dom.btnGameMute, handleMuteToggle);

      // HUD Controls
      this.bindTap(this.dom.btnDataLog, () => {
        this.sfx.uiClick();
        this.openDataLogModal();
      });
      this.bindTap(this.dom.btnCloseDataLog, () => {
        this.sfx.uiClick();
        this.closeDataLogModal();
      });
      this.bindTap(this.dom.btnToggleTouch, () => {
        this.sfx.uiClick();
        const currentlyHidden = this.dom.touchControls.classList.contains('hidden');
        this.touchOverride = currentlyHidden;
        this.dom.touchControls.classList.toggle('hidden', !currentlyHidden);
      });
      this.bindTap(this.dom.btnPause, () => {
        this.sfx.uiClick();
        this.togglePause();
      });
      this.bindTap(this.dom.btnRestartHud, () => {
        this.sfx.uiClick();
        this.startLevel(this.currentLevelId);
      });
      this.bindTap(this.dom.btnContextScan, () => this.tryScanNearbyPlanet());

      // Instant touch/pointer response on dedicated mobile SCAN button
      this.dom.btnTouchScan.addEventListener('pointerdown', (ev) => {
        if (ev.pointerType === 'mouse') return;
        ev.preventDefault();
        this.ignoreSyntheticClickUntil = performance.now() + 450;
        this.tryScanNearbyPlanet();
      });
      this.dom.btnTouchScan.addEventListener('click', () => this.tryScanNearbyPlanet());
      this.dom.btnTouchScan.addEventListener('contextmenu', (ev) => ev.preventDefault());

      // Quiz Modal
      this.bindTap(this.dom.btnQuizContinue, () => {
        this.sfx.uiClick();
        this.closeQuizModal();
      });
      this.bindTap(this.dom.btnQuizCancel, () => {
        this.sfx.uiClick();
        this.closeQuizModal();
      });

      // Pause Modal
      this.bindTap(this.dom.btnResume, () => {
        this.sfx.uiClick();
        this.togglePause();
      });
      this.bindTap(this.dom.btnPauseRestart, () => {
        this.sfx.uiClick();
        this.startLevel(this.currentLevelId);
      });
      this.bindTap(this.dom.btnPauseMenu, () => {
        this.sfx.uiClick();
        this.returnToMenu();
      });

      // Victory Modal
      this.bindTap(this.dom.btnNextLevel, () => {
        this.sfx.uiClick();
        this.startLevel(this.currentLevelId + 1, true);
      });
      this.bindTap(this.dom.btnPlayAgain, () => {
        this.sfx.uiClick();
        this.totalExpeditionScore = 0;
        this.startLevel(this.currentLevelId);
      });
      this.bindTap(this.dom.btnVicMenu, () => {
        this.sfx.uiClick();
        this.returnToMenu();
      });

      // Game Over Modal
      this.bindTap(this.dom.btnGameOverRestart, () => {
        this.sfx.uiClick();
        this.startLevel(this.currentLevelId);
      });
      this.bindTap(this.dom.btnGameOverMenu, () => {
        this.sfx.uiClick();
        this.returnToMenu();
      });

      // Canvas tap/click to scan planet if nearby (supports mouse, touch, stylus)
      let canvasDown = null;
      this.canvas.addEventListener('pointerdown', (e) => {
        if (this.state !== STATES.PLAYING) return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        canvasDown = { id: e.pointerId, x: e.clientX, y: e.clientY };
      });
      this.canvas.addEventListener('pointercancel', () => {
        canvasDown = null;
      });
      this.canvas.addEventListener('pointerup', (e) => {
        if (this.state !== STATES.PLAYING) return;
        if (!canvasDown || canvasDown.id !== e.pointerId) return;
        const moved = Math.hypot(e.clientX - canvasDown.x, e.clientY - canvasDown.y);
        canvasDown = null;
        if (moved > 18) return;

        const rect = this.canvas.getBoundingClientRect();
        const cx = (e.clientX - rect.left) * (this.canvas.width / rect.width);
        const cy = (e.clientY - rect.top) * (this.canvas.height / rect.height);

        for (const p of this.planets) {
          const distClick = Math.hypot(cx - p.x, cy - p.y);
          if (distClick <= p.def.radius + 32) {
            if (p.identified) {
              this.showToast(`${p.def.name} already identified!`);
            } else if (this.nearbyPlanet && this.nearbyPlanet.id === p.id) {
              this.tryScanNearbyPlanet();
            } else {
              this.showToast('Fly closer to that planet to lock your scanner!', true);
            }
            return;
          }
        }
      });
      this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

      // Keyboard Controls
      window.addEventListener('keydown', (e) => {
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
          if (this.state === STATES.PLAYING) {
            e.preventDefault();
          }
        }

        if (e.code === 'Escape' || e.code === 'KeyP') {
          if (this.state === STATES.MENU) {
            this.resetConfirmPending = false;
            this.hideAllModals();
            return;
          }
          if (this.state === STATES.PLAYING || this.state === STATES.PAUSED) {
            this.togglePause();
          } else if (this.state === STATES.SCAN_QUIZ && this.quizSolved) {
            this.closeQuizModal();
          }
          return;
        }

        if ((e.code === 'Space' || e.code === 'KeyE') && this.state === STATES.PLAYING) {
          if (!e.repeat) {
            this.tryScanNearbyPlanet();
          }
          return;
        }

        if ((e.code === 'Space' || e.code === 'Enter') && this.state === STATES.SCAN_QUIZ && this.quizSolved) {
          e.preventDefault();
          this.closeQuizModal();
          return;
        }

        if (this.state === STATES.SCAN_QUIZ && !this.quizSolved && ['Digit1', 'Digit2', 'Digit3', 'Digit4'].includes(e.code)) {
          const idx = Number(e.code.replace('Digit', '')) - 1;
          const btn = this.dom.quizChoices.querySelectorAll('.choice-btn')[idx];
          if (btn && !btn.disabled) {
            btn.click();
          }
          return;
        }

        this.keys.add(e.code);
      });

      window.addEventListener('keyup', (e) => {
        this.keys.delete(e.code);
      });

      window.addEventListener('blur', () => {
        this.keys.clear();
        this.clearTouchDirs();
      });

      // On-Screen Touch D-Pad Controls (multi-touch & slide-friendly)
      const dpadEl = document.querySelector('.dpad');
      const dpadButtons = document.querySelectorAll('.dpad-btn');

      const syncDpadFromPointers = () => {
        this.touchDirs.up = false;
        this.touchDirs.down = false;
        this.touchDirs.left = false;
        this.touchDirs.right = false;
        dpadButtons.forEach((b) => b.classList.remove('active'));

        for (const dir of this.activeDpadPointers.values()) {
          if (dir in this.touchDirs) {
            this.touchDirs[dir] = true;
            const match = dpadEl ? dpadEl.querySelector(`.dpad-btn[data-dir="${dir}"]`) : null;
            if (match) match.classList.add('active');
          }
        }
      };

      const resolveDpadDir = (clientX, clientY) => {
        const hit = document.elementFromPoint(clientX, clientY);
        const btn = hit && hit.closest ? hit.closest('.dpad-btn') : null;
        return btn ? btn.dataset.dir : null;
      };

      dpadButtons.forEach((btn) => {
        btn.addEventListener('pointerdown', (ev) => {
          ev.preventDefault();
          this.activeDpadPointers.set(ev.pointerId, btn.dataset.dir);
          syncDpadFromPointers();
        });
        btn.addEventListener('contextmenu', (ev) => ev.preventDefault());
      });

      window.addEventListener('pointermove', (ev) => {
        if (!this.activeDpadPointers.has(ev.pointerId)) return;
        const nextDir = resolveDpadDir(ev.clientX, ev.clientY);
        if (nextDir) {
          this.activeDpadPointers.set(ev.pointerId, nextDir);
        } else {
          this.activeDpadPointers.delete(ev.pointerId);
        }
        syncDpadFromPointers();
      });

      const releaseDpadPointer = (ev) => {
        if (!this.activeDpadPointers.has(ev.pointerId)) return;
        this.activeDpadPointers.delete(ev.pointerId);
        syncDpadFromPointers();
      };
      window.addEventListener('pointerup', releaseDpadPointer);
      window.addEventListener('pointercancel', releaseDpadPointer);

      window.addEventListener('resize', () => this.updateTouchVisibility());
    }

    updateTouchVisibility() {
      if (this.touchOverride !== null) {
        this.dom.touchControls.classList.toggle('hidden', !this.touchOverride);
        return;
      }
      const coarse = typeof window.matchMedia === 'function'
        ? window.matchMedia('(pointer: coarse)').matches
        : false;
      const isTouch = coarse || ('ontouchstart' in window) || window.innerWidth <= 920;
      this.dom.touchControls.classList.toggle('hidden', !isTouch);
    }

    clearTouchDirs() {
      this.activeDpadPointers.clear();
      this.touchDirs.up = false;
      this.touchDirs.down = false;
      this.touchDirs.left = false;
      this.touchDirs.right = false;
      document.querySelectorAll('.dpad-btn.active').forEach((b) => b.classList.remove('active'));
    }

    hideAllModals() {
      this.dom.quizModal.classList.add('hidden');
      this.dom.pauseModal.classList.add('hidden');
      this.dom.victoryModal.classList.add('hidden');
      this.dom.gameOverModal.classList.add('hidden');
      this.dom.howToPlayModal.classList.add('hidden');
      this.dom.gameInfoModal.classList.add('hidden');
      this.dom.codexModal.classList.add('hidden');
      this.dom.dataLogModal.classList.add('hidden');
    }

    returnToMenu() {
      this.hideAllModals();
      this.keys.clear();
      this.clearTouchDirs();
      if (this.toastTimeout) {
        clearTimeout(this.toastTimeout);
        this.toastTimeout = null;
      }
      if (this.dom.toastBanner) {
        this.dom.toastBanner.classList.add('hidden');
      }
      this.state = STATES.MENU;
      this.updateMenuProgress();
      this.dom.gameScreen.classList.remove('active');
      this.dom.menuScreen.classList.add('active');
    }

    openCodexModal() {
      const grid = this.dom.codexGrid;
      grid.innerHTML = '';
      const codexTitle = document.getElementById('codexTitle');
      if (codexTitle) {
        codexTitle.textContent = `Planetary Codex (${this.progressData.discovered.length} / 8 Discovered)`;
      }

      Object.values(global.GameData.PLANETS).forEach((planetDef) => {
        const unlocked = this.progressData.discovered.includes(planetDef.id);
        const card = document.createElement('div');
        card.className = `codex-item${unlocked ? '' : ' locked'}`;

        const mini = document.createElement('canvas');
        mini.width = 96;
        mini.height = 96;
        const mctx = mini.getContext('2d');
        const sprite = this.renderer.getPlanetSprite(planetDef);
        const scale = Math.min(84 / sprite.width, 84 / sprite.height, 1);
        const dw = sprite.width * scale;
        const dh = sprite.height * scale;
        if (!unlocked) mctx.filter = 'brightness(0.45) saturate(0.5)';
        mctx.drawImage(sprite, (mini.width - dw) / 2, (mini.height - dh) / 2, dw, dh);
        mctx.filter = 'none';

        const info = document.createElement('div');
        const h3 = document.createElement('h3');
        h3.textContent = unlocked ? planetDef.name : 'Undiscovered World';
        const badge = document.createElement('span');
        badge.className = `codex-badge${unlocked ? '' : ' locked'}`;
        badge.textContent = unlocked ? planetDef.order : 'LOCKED';
        h3.appendChild(badge);

        const p = document.createElement('p');
        p.textContent = unlocked
          ? `${planetDef.type} (${planetDef.stats}). ${planetDef.fact}`
          : `Clue: ${planetDef.clue}`;

        info.appendChild(h3);
        info.appendChild(p);
        card.appendChild(mini);
        card.appendChild(info);
        grid.appendChild(card);
      });

      this.dom.codexModal.classList.remove('hidden');
    }

    openDataLogModal() {
      if (this.state !== STATES.PLAYING) return;
      this.state = STATES.PAUSED;
      const list = this.dom.inGameSamplesList;
      list.innerHTML = '';

      if (this.collectedSamples.length === 0) {
        const li = document.createElement('li');
        li.textContent = 'No scientific data collected yet. Scan planets and pick up glowing Data Pods!';
        list.appendChild(li);
      } else {
        this.collectedSamples.forEach((entry) => {
          const li = document.createElement('li');
          li.textContent = entry;
          list.appendChild(li);
        });
      }

      this.dom.dataLogModal.classList.remove('hidden');
    }

    closeDataLogModal() {
      this.dom.dataLogModal.classList.add('hidden');
      if (this.state === STATES.PAUSED) {
        this.state = STATES.PLAYING;
      }
    }

    startLevel(levelId, carryScore = false) {
      const targetId = Number(levelId);
      const level = global.GameData.LEVELS[targetId];
      if (!level) return false;

      if (!this.isLevelUnlocked(targetId)) {
        this.sfx.wrongAnswer();
        this.returnToMenu();
        this.showMenuLockMessage(`🔒 Level ${targetId} is locked! Complete the previous level to unlock.`);
        return false;
      }

      this.hideAllModals();
      this.keys.clear();
      this.clearTouchDirs();

      this.currentLevelId = targetId;
      if (!carryScore) {
        this.levelScore = 0;
      } else {
        this.levelScore = this.totalExpeditionScore;
      }

      this.timeRemaining = level.timeLimit;
      this.shields = level.maxShields;
      this.nearbyPlanet = null;
      this.activeQuizPlanet = null;
      this.particles = [];
      this.popups = [];
      this.collectedSamples = [];

      // Reset player
      this.player.x = level.playerStart.x;
      this.player.y = level.playerStart.y;
      this.player.vx = 0;
      this.player.vy = 0;
      this.player.angle = 0;
      this.player.speed = levelId === 2 ? 295 : 275;
      this.player.isMoving = false;
      this.player.invulnTimer = 0;
      this.player.scanPulse = 0;

      // Instantiate planets
      this.planets = level.planets.map((item) => ({
        id: item.id,
        x: item.x,
        y: item.y,
        def: global.GameData.PLANETS[item.id],
        identified: false
      }));

      // Instantiate data pods
      this.dataPods = level.dataPods.map((pod) => ({
        id: pod.id,
        x: pod.x,
        y: pod.y,
        label: pod.label,
        collected: false
      }));

      // Instantiate obstacles (Level 2)
      this.obstacles = level.obstacles.map((obs) => ({
        type: obs.type,
        x: obs.x,
        y: obs.y,
        vx: obs.vx,
        vy: obs.vy,
        radius: obs.radius,
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: obs.rotSpeed,
        patrol: obs.patrol ? { ...obs.patrol } : null
      }));

      // Show game screen
      this.dom.menuScreen.classList.remove('active');
      this.dom.gameScreen.classList.add('active');
      this.dom.guidanceText.textContent = level.instructions;
      this.dom.btnContextScan.classList.add('hidden');
      this.dom.toastBanner.classList.add('hidden');

      this.state = STATES.PLAYING;
      this.updateHUD();
      if (this.canvas && typeof this.canvas.focus === 'function') {
        this.canvas.focus({ preventScroll: true });
      }
    }

    togglePause() {
      if (this.state === STATES.PLAYING) {
        this.state = STATES.PAUSED;
        this.dom.pauseModal.classList.remove('hidden');
      } else if (this.state === STATES.PAUSED) {
        this.state = STATES.PLAYING;
        this.dom.pauseModal.classList.add('hidden');
      }
    }

    showToast(message, isWarn = false) {
      const el = this.dom.toastBanner;
      el.textContent = message;
      el.classList.remove('hidden', 'toast-warn');
      if (isWarn) el.classList.add('toast-warn');

      if (this.toastTimeout) {
        clearTimeout(this.toastTimeout);
      }
      this.toastTimeout = setTimeout(() => {
        el.classList.add('hidden');
      }, 2600);
    }

    spawnParticles(x, y, color, count = 14) {
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const spd = 45 + Math.random() * 110;
        this.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: 2 + Math.random() * 2.5,
          color,
          life: 0.55 + Math.random() * 0.3,
          maxLife: 0.85
        });
      }
    }

    spawnPopup(x, y, text, color = '#34d399') {
      this.popups.push({
        x,
        y,
        text,
        color,
        life: 1.05,
        maxLife: 1.05
      });
    }

    tryScanNearbyPlanet() {
      if (this.state !== STATES.PLAYING) return;
      this.player.scanPulse = 1;
      this.sfx.scanStart();

      if (!this.nearbyPlanet) {
        this.showToast('No unidentified planet within scanner range. Fly closer!', true);
        return;
      }

      this.openQuizModal(this.nearbyPlanet);
    }

    openQuizModal(planetObj) {
      this.state = STATES.SCAN_QUIZ;
      this.activeQuizPlanet = planetObj;
      this.quizAttempts = 0;
      this.quizSolved = false;
      this.keys.clear();
      this.clearTouchDirs();

      const def = planetObj.def;
      this.dom.quizPlanetType.textContent = def.type;
      this.dom.quizPlanetOrder.textContent = def.order;
      if (this.dom.quizPlanetStats) {
        this.dom.quizPlanetStats.textContent = def.stats || '';
      }
      this.dom.quizClueText.textContent = def.clue;
      this.dom.quizFeedback.classList.add('hidden');
      this.dom.quizFeedback.classList.remove('feedback-ok', 'feedback-err');
      this.dom.btnQuizContinue.classList.add('hidden');
      this.dom.btnQuizCancel.classList.remove('hidden');

      // Draw planet preview inside modal
      const pCanvas = this.dom.quizPreviewCanvas;
      const pCtx = pCanvas.getContext('2d');
      pCtx.clearRect(0, 0, pCanvas.width, pCanvas.height);
      const sprite = this.renderer.getPlanetSprite(def);
      const scale = Math.min(118 / sprite.width, 118 / sprite.height, 1.35);
      const drawW = sprite.width * scale;
      const drawH = sprite.height * scale;
      pCtx.drawImage(
        sprite,
        (pCanvas.width - drawW) / 2,
        (pCanvas.height - drawH) / 2,
        drawW,
        drawH
      );

      // Shuffle choices
      const shuffled = [...def.choices].sort(() => Math.random() - 0.5);
      this.dom.quizChoices.innerHTML = '';
      shuffled.forEach((choiceName) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'choice-btn';
        btn.textContent = choiceName;
        this.bindTap(btn, () => this.handleQuizAnswer(choiceName, btn));
        this.dom.quizChoices.appendChild(btn);
      });

      this.dom.quizModal.classList.remove('hidden');
    }

    handleQuizAnswer(selectedName, btnEl) {
      if (this.quizSolved || !this.activeQuizPlanet) return;
      const def = this.activeQuizPlanet.def;

      if (selectedName === def.name) {
        this.quizSolved = true;
        this.activeQuizPlanet.identified = true;
        btnEl.classList.add('choice-correct');
        this.dom.quizChoices.querySelectorAll('.choice-btn').forEach((b) => {
          b.disabled = true;
        });

        const points = this.quizAttempts === 0 ? 150 : 100;
        this.levelScore += points;
        this.collectedSamples.push(`${def.name}: ${def.dataSample}`);
        this.recordDiscovery(def.id);
        this.updateMenuProgress();

        this.sfx.correctAnswer();
        this.dom.quizFeedback.classList.remove('hidden', 'feedback-err');
        this.dom.quizFeedback.classList.add('feedback-ok');
        this.dom.quizFeedback.innerHTML = `<strong>Correct! (+${points} pts)</strong> ${def.fact}`;

        this.dom.btnQuizContinue.classList.remove('hidden');
        this.dom.btnQuizCancel.classList.add('hidden');

        this.spawnParticles(this.activeQuizPlanet.x, this.activeQuizPlanet.y, '#34d399', 20);
        this.spawnPopup(this.activeQuizPlanet.x, this.activeQuizPlanet.y - 36, `+${points} ${def.name.toUpperCase()}`, '#6ee7b7');
        this.updateHUD();
      } else {
        this.quizAttempts += 1;
        btnEl.classList.add('choice-wrong');
        btnEl.disabled = true;
        this.sfx.wrongAnswer();

        this.dom.quizFeedback.classList.remove('hidden', 'feedback-ok');
        this.dom.quizFeedback.classList.add('feedback-err');
        this.dom.quizFeedback.innerHTML = `<strong>Not quite!</strong> Re-check the scanner clue: <em>${def.clue}</em>`;
      }
    }

    closeQuizModal() {
      this.dom.quizModal.classList.add('hidden');
      const solvedNow = this.quizSolved;
      const lastPlanetName = this.activeQuizPlanet ? this.activeQuizPlanet.def.name : '';
      this.activeQuizPlanet = null;
      this.state = STATES.PLAYING;

      if (solvedNow) {
        this.showToast(`Logged ${lastPlanetName} telemetry!`);
        this.checkLevelCompletion();
      }
    }

    checkLevelCompletion() {
      const allPlanetsDone = this.planets.every((p) => p.identified);
      const allPodsDone = this.dataPods.every((d) => d.collected);

      if (allPlanetsDone && allPodsDone) {
        this.triggerLevelComplete();
      }
    }

    triggerLevelComplete() {
      this.state = STATES.LEVEL_COMPLETE;
      this.sfx.levelComplete();

      const totalPlanets = this.planets.length;
      const totalPods = this.dataPods.length;
      const nextLevelId = this.currentLevelId + 1;
      const hasNextLevel = Boolean(global.GameData.LEVELS[nextLevelId]);

      this.recordLevelCompleted(this.currentLevelId);

      if (this.currentLevelId === 1) {
        this.totalExpeditionScore = this.levelScore;
        this.dom.victoryKicker.textContent = 'LEVEL 1 COMPLETED!';
        this.dom.victoryTitle.textContent = 'Level Completed!';
        this.dom.victoryMessage.textContent =
          'Great job! You identified all Inner Solar System planets and gathered every data pod. Level 2: Challenge Mode is now unlocked!';
      } else {
        const timeBonus = Math.ceil(this.timeRemaining) * 5;
        const shieldBonus = this.shields * 50;
        this.levelScore += timeBonus + shieldBonus;
        this.totalExpeditionScore = this.levelScore;

        this.dom.victoryKicker.textContent = `LEVEL ${this.currentLevelId} COMPLETED!`;
        this.dom.victoryTitle.textContent = 'Level Completed!';
        this.dom.victoryMessage.textContent =
          `Outstanding piloting! You survived the hazard field with a +${timeBonus} time bonus and +${shieldBonus} shield bonus.`;
      }

      if (hasNextLevel) {
        this.dom.btnNextLevel.textContent = `Next Level (Level ${nextLevelId})`;
        this.dom.btnNextLevel.classList.remove('hidden');
      } else {
        this.dom.btnNextLevel.classList.add('hidden');
      }

      this.dom.vicScore.textContent = String(this.levelScore);
      this.dom.vicPlanets.textContent = `${totalPlanets} / ${totalPlanets}`;
      this.dom.vicData.textContent = `${totalPods} / ${totalPods}`;
      this.recordBestScore(this.levelScore);
      this.updateMenuProgress();

      this.dom.vicSamplesList.innerHTML = '';
      this.collectedSamples.forEach((entry) => {
        const li = document.createElement('li');
        li.textContent = entry;
        this.dom.vicSamplesList.appendChild(li);
      });

      this.updateHUD();
      this.dom.victoryModal.classList.remove('hidden');
    }

    triggerGameOver(reason) {
      this.state = STATES.GAME_OVER;
      this.sfx.gameOver();

      const identifiedCount = this.planets.filter((p) => p.identified).length;
      const collectedCount = this.dataPods.filter((d) => d.collected).length;

      this.dom.gameOverMessage.textContent = reason;
      this.dom.goScore.textContent = String(this.levelScore);
      this.dom.goPlanets.textContent = `${identifiedCount} / ${this.planets.length}`;
      this.dom.goData.textContent = `${collectedCount} / ${this.dataPods.length}`;

      this.dom.gameOverModal.classList.remove('hidden');
    }

    updateHUD() {
      const level = global.GameData.LEVELS[this.currentLevelId];
      const identifiedCount = this.planets.filter((p) => p.identified).length;
      const collectedCount = this.dataPods.filter((d) => d.collected).length;
      const totalObjectives = this.planets.length + this.dataPods.length;
      const doneObjectives = identifiedCount + collectedCount;
      const pct = totalObjectives > 0 ? Math.round((doneObjectives / totalObjectives) * 100) : 0;

      this.dom.hudLevelName.textContent = level.name;
      this.dom.hudScore.textContent = String(this.levelScore);
      this.dom.hudPlanets.textContent = `${identifiedCount} / ${this.planets.length}`;
      this.dom.hudData.textContent = `${collectedCount} / ${this.dataPods.length}`;
      this.dom.hudProgressPct.textContent = `${pct}%`;
      this.dom.hudProgressBar.style.width = `${pct}%`;

      if (level.timeLimit === 0) {
        this.dom.hudTimer.textContent = '∞ TRAINING';
        this.dom.hudTimer.classList.remove('hud-timer-danger');
        this.dom.hudShieldChip.classList.add('hidden');
      } else {
        const secs = Math.max(0, Math.ceil(this.timeRemaining));
        const mins = Math.floor(secs / 60);
        const rem = secs % 60;
        this.dom.hudTimer.textContent = `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
        this.dom.hudTimer.classList.toggle('hud-timer-danger', secs <= 15);

        this.dom.hudShieldChip.classList.remove('hidden');
        this.dom.hudShields.textContent = '♥'.repeat(this.shields) + '♡'.repeat(Math.max(0, level.maxShields - this.shields));
      }
    }

    update(dt) {
      this.elapsedTime += dt;
      this.renderer.updateBackground(dt);

      // Always animate particles & popups nicely
      this.updateEffects(dt);

      if (this.state !== STATES.PLAYING) return;

      const level = global.GameData.LEVELS[this.currentLevelId];

      // Countdown timer in Level 2
      if (level.timeLimit > 0) {
        this.timeRemaining -= dt;
        if (this.timeRemaining <= 0) {
          this.timeRemaining = 0;
          this.updateHUD();
          this.triggerGameOver('Time expired! Complete your scans and data collection faster next run.');
          return;
        }
      }

      // Player Movement
      let dx = 0;
      let dy = 0;
      if (this.keys.has('ArrowLeft') || this.keys.has('KeyA') || this.touchDirs.left) dx -= 1;
      if (this.keys.has('ArrowRight') || this.keys.has('KeyD') || this.touchDirs.right) dx += 1;
      if (this.keys.has('ArrowUp') || this.keys.has('KeyW') || this.touchDirs.up) dy -= 1;
      if (this.keys.has('ArrowDown') || this.keys.has('KeyS') || this.touchDirs.down) dy += 1;

      if (dx !== 0 || dy !== 0) {
        const len = Math.hypot(dx, dy);
        dx /= len;
        dy /= len;
        this.player.x += dx * this.player.speed * dt;
        this.player.y += dy * this.player.speed * dt;
        const targetAngle = Math.atan2(dy, dx);
        const diff = Math.atan2(Math.sin(targetAngle - this.player.angle), Math.cos(targetAngle - this.player.angle));
        this.player.angle += diff * Math.min(1, dt * 14);
        this.player.isMoving = true;

        if (Math.random() < 0.45 && this.particles.length < 140) {
          const tailX = this.player.x - Math.cos(this.player.angle) * 20;
          const tailY = this.player.y - Math.sin(this.player.angle) * 20;
          this.particles.push({
            x: tailX + (Math.random() - 0.5) * 6,
            y: tailY + (Math.random() - 0.5) * 6,
            vx: -Math.cos(this.player.angle) * 35 + (Math.random() - 0.5) * 16,
            vy: -Math.sin(this.player.angle) * 35 + (Math.random() - 0.5) * 16,
            size: 1.8 + Math.random() * 1.4,
            color: '#38bdf8',
            life: 0.25,
            maxLife: 0.25
          });
        }
      } else {
        this.player.isMoving = false;
      }

      // Keep explorer inside space arena bounds
      const margin = 28;
      this.player.x = Math.max(margin, Math.min(CANVAS_WIDTH - margin, this.player.x));
      this.player.y = Math.max(margin, Math.min(CANVAS_HEIGHT - margin, this.player.y));

      if (this.player.invulnTimer > 0) {
        this.player.invulnTimer = Math.max(0, this.player.invulnTimer - dt);
      }
      if (this.player.scanPulse > 0) {
        this.player.scanPulse = Math.max(0, this.player.scanPulse - dt * 2.2);
      }

      // Update Moving Obstacles (Level 2)
      for (const obs of this.obstacles) {
        obs.x += obs.vx * dt;
        obs.y += obs.vy * dt;
        obs.rotation += obs.rotSpeed * dt;

        if (obs.patrol) {
          if (obs.y <= obs.patrol.minY) {
            obs.y = obs.patrol.minY;
            obs.vy = Math.abs(obs.vy);
          } else if (obs.y >= obs.patrol.maxY) {
            obs.y = obs.patrol.maxY;
            obs.vy = -Math.abs(obs.vy);
          }
        } else {
          const bound = obs.radius + 14;
          if (obs.x <= bound) {
            obs.x = bound;
            obs.vx = Math.abs(obs.vx);
          } else if (obs.x >= CANVAS_WIDTH - bound) {
            obs.x = CANVAS_WIDTH - bound;
            obs.vx = -Math.abs(obs.vx);
          }
          if (obs.y <= bound) {
            obs.y = bound;
            obs.vy = Math.abs(obs.vy);
          } else if (obs.y >= CANVAS_HEIGHT - bound) {
            obs.y = CANVAS_HEIGHT - bound;
            obs.vy = -Math.abs(obs.vy);
          }
        }

        // Player-Obstacle Collision Detection
        if (this.player.invulnTimer <= 0) {
          const dist = Math.hypot(this.player.x - obs.x, this.player.y - obs.y);
          if (dist < this.player.radius + obs.radius * 0.85) {
            this.handleObstacleHit(obs);
            if (this.state !== STATES.PLAYING) return;
          }
        }
      }

      // Data Pod Collection Collision
      for (const pod of this.dataPods) {
        if (pod.collected) continue;
        const dist = Math.hypot(this.player.x - pod.x, this.player.y - pod.y);
        if (dist < this.player.radius + 22) {
          pod.collected = true;
          this.levelScore += 75;
          this.collectedSamples.push(`Data Pod: ${pod.label}`);
          this.sfx.collectData();
          this.spawnParticles(pod.x, pod.y, '#34d399', 16);
          this.spawnPopup(pod.x, pod.y - 18, '+75 DATA', '#34d399');
          this.showToast(`Collected ${pod.label}! (+75 pts)`);
          this.updateHUD();
          this.checkLevelCompletion();
          if (this.state !== STATES.PLAYING) return;
        }
      }

      // Nearby Unidentified Planet Check
      let closest = null;
      let closestDist = Infinity;
      for (const p of this.planets) {
        if (p.identified) continue;
        const dist = Math.hypot(this.player.x - p.x, this.player.y - p.y);
        const scanRange = p.def.radius + 85;
        if (dist <= scanRange && dist < closestDist) {
          closest = p;
          closestDist = dist;
        }
      }

      this.nearbyPlanet = closest;
      if (this.nearbyPlanet) {
        this.dom.btnContextScan.classList.remove('hidden');
        this.dom.guidanceText.textContent = 'Scanner locked! Press SPACE, click the planet, or tap SCAN to identify it.';
      } else {
        this.dom.btnContextScan.classList.add('hidden');
        this.dom.guidanceText.textContent = level.instructions;
      }

      this.updateHUD();
    }

    handleObstacleHit(obs) {
      this.shields -= 1;
      this.player.invulnTimer = 1.6;
      this.levelScore = Math.max(0, this.levelScore - 25);

      // Gentle knockback away from hazard
      const nx = this.player.x - obs.x;
      const ny = this.player.y - obs.y;
      const len = Math.hypot(nx, ny) || 1;
      this.player.x = Math.max(28, Math.min(CANVAS_WIDTH - 28, this.player.x + (nx / len) * 32));
      this.player.y = Math.max(28, Math.min(CANVAS_HEIGHT - 28, this.player.y + (ny / len) * 32));

      this.sfx.hitObstacle();
      this.damageFlash = 1;
      this.shakeTimer = 0.28;
      this.spawnParticles(this.player.x, this.player.y, '#fb7185', 18);
      this.spawnPopup(this.player.x, this.player.y - 24, 'SHIELD -1', '#fb7185');
      this.updateHUD();

      if (this.shields <= 0) {
        this.triggerGameOver('Hull shields depleted! Avoid moving asteroids and patrol drones.');
      } else {
        this.showToast(`Hazard impact! ${this.shields} shield${this.shields === 1 ? '' : 's'} remaining.`, true);
      }
    }

    updateEffects(dt) {
      if (this.damageFlash > 0) {
        this.damageFlash = Math.max(0, this.damageFlash - dt * 2.5);
      }
      if (this.shakeTimer > 0) {
        this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      }

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.life -= dt;
        if (pt.life <= 0) this.particles.splice(i, 1);
      }

      for (let i = this.popups.length - 1; i >= 0; i--) {
        const pop = this.popups[i];
        pop.y -= 28 * dt;
        pop.life -= dt;
        if (pop.life <= 0) this.popups.splice(i, 1);
      }
    }

    render() {
      const ctx = this.renderer.ctx;
      ctx.save();
      if (this.shakeTimer > 0) {
        const mag = this.shakeTimer * 22;
        ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
      }

      this.renderer.clearAndDrawBackground(this.elapsedTime, this.currentLevelId);

      if (this.state !== STATES.MENU) {
        const nearbyId = this.nearbyPlanet ? this.nearbyPlanet.id : null;
        this.renderer.drawPlanets(this.planets, nearbyId, this.elapsedTime);
        this.renderer.drawDataPods(this.dataPods, this.elapsedTime);
        this.renderer.drawObstacles(this.obstacles, this.elapsedTime);
        this.renderer.drawPlayer(this.player, this.elapsedTime);
        this.renderer.drawParticlesAndPopups(this.particles, this.popups);
        this.renderer.drawDamageFlash(this.damageFlash);
      }

      ctx.restore();
    }

    loop(ts) {
      const rawDt = (ts - this.lastFrameTs) / 1000;
      this.lastFrameTs = ts;
      const dt = Math.min(0.05, Math.max(0, rawDt));

      this.update(dt);
      this.render();

      global.requestAnimationFrame((nextTs) => this.loop(nextTs));
    }
  }

  function bootGame() {
    if (!global.planetExplorerGame) {
      global.planetExplorerGame = new PlanetExplorerGame();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootGame);
  } else {
    bootGame();
  }
})(window);
