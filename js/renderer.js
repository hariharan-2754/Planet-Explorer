/**
 * GameRenderer - Handles all 2D HTML5 Canvas rendering for G0381: Planet Explorer.
 * Combines SVG sprites with layered procedural planetary graphics and space particles.
 */
(function (global) {
  'use strict';

  class GameRenderer {
    constructor(canvas, width, height) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.width = width;
      this.height = height;

      this.sprites = {};
      this.planetCache = new Map();
      this.stars = this.createStarfield(130);
      this.dust = this.createCosmicDust(28);
      this.loadSprites();
    }

    loadSprites() {
      const manifest = {
        craft: 'assets/sprites/explorer-craft.svg',
        pod: 'assets/sprites/data-pod.svg',
        asteroid: 'assets/sprites/asteroid.svg',
        drone: 'assets/sprites/blocker-drone.svg'
      };

      Object.entries(manifest).forEach(([key, src]) => {
        const img = new Image();
        img.loaded = false;
        img.onload = () => {
          img.loaded = true;
        };
        img.src = src;
        this.sprites[key] = img;
      });
    }

    createStarfield(count) {
      const stars = [];
      for (let i = 0; i < count; i++) {
        stars.push({
          x: Math.random() * this.width,
          y: Math.random() * this.height,
          r: Math.random() * 1.8 + 0.5,
          alpha: Math.random() * 0.65 + 0.25,
          twinkleSpeed: Math.random() * 2.2 + 0.8,
          phase: Math.random() * Math.PI * 2,
          speed: (Math.random() * 8 + 3)
        });
      }
      return stars;
    }

    createCosmicDust(count) {
      const hues = ['rgba(56, 189, 248, 0.14)', 'rgba(129, 140, 248, 0.12)', 'rgba(52, 211, 153, 0.10)'];
      const dust = [];
      for (let i = 0; i < count; i++) {
        dust.push({
          x: Math.random() * this.width,
          y: Math.random() * this.height,
          r: Math.random() * 3 + 1.5,
          vx: (Math.random() - 0.5) * 14,
          vy: (Math.random() - 0.5) * 10,
          color: hues[i % hues.length]
        });
      }
      return dust;
    }

    updateBackground(dt) {
      for (const s of this.stars) {
        s.x -= s.speed * dt;
        if (s.x < -4) {
          s.x = this.width + 4;
          s.y = Math.random() * this.height;
        }
      }
      for (const d of this.dust) {
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        if (d.x < -10) d.x = this.width + 10;
        if (d.x > this.width + 10) d.x = -10;
        if (d.y < -10) d.y = this.height + 10;
        if (d.y > this.height + 10) d.y = -10;
      }
    }

    clearAndDrawBackground(timeSec, levelId) {
      const ctx = this.ctx;

      // Deep space gradient
      const bg = ctx.createLinearGradient(0, 0, this.width, this.height);
      if (levelId === 2) {
        bg.addColorStop(0, '#050816');
        bg.addColorStop(0.55, '#0b1128');
        bg.addColorStop(1, '#120b24');
      } else {
        bg.addColorStop(0, '#040918');
        bg.addColorStop(0.55, '#0a1633');
        bg.addColorStop(1, '#071024');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, this.width, this.height);

      // Soft galaxy nebula glow blobs
      this.drawNebulaBlob(this.width * 0.22, this.height * 0.28, 260, levelId === 2 ? 'rgba(139, 92, 246, 0.11)' : 'rgba(14, 165, 233, 0.11)');
      this.drawNebulaBlob(this.width * 0.78, this.height * 0.72, 290, levelId === 2 ? 'rgba(244, 63, 94, 0.08)' : 'rgba(16, 185, 129, 0.09)');
      this.drawNebulaBlob(this.width * 0.55, this.height * 0.2, 210, 'rgba(56, 189, 248, 0.07)');

      // Subtle coordinate grid for sci-fi space map feel
      ctx.save();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.045)';
      ctx.lineWidth = 1;
      for (let x = 90; x < this.width; x += 90) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, this.height);
        ctx.stroke();
      }
      for (let y = 80; y < this.height; y += 80) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(this.width, y);
        ctx.stroke();
      }
      ctx.restore();

      // Twinkling stars
      for (const s of this.stars) {
        const pulse = 0.55 + 0.45 * Math.sin(timeSec * s.twinkleSpeed + s.phase);
        ctx.fillStyle = `rgba(226, 232, 240, ${(s.alpha * pulse).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Drifting cosmic dust
      for (const d of this.dust) {
        ctx.fillStyle = d.color;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    drawNebulaBlob(x, y, r, color) {
      const ctx = this.ctx;
      const g = ctx.createRadialGradient(x, y, 10, x, y, r);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    /**
     * Pre-renders each planet sprite to an offscreen canvas for crisp, smooth 60fps performance.
     */
    getPlanetSprite(planetDef) {
      if (this.planetCache.has(planetDef.id)) {
        return this.planetCache.get(planetDef.id);
      }

      const r = planetDef.radius;
      const pad = planetDef.hasRings ? r * 1.35 : r * 0.65;
      const size = Math.ceil((r + pad) * 2);
      const off = document.createElement('canvas');
      off.width = size;
      off.height = size;
      const octx = off.getContext('2d');
      const cx = size / 2;
      const cy = size / 2;

      // Outer atmospheric glow
      const glow = octx.createRadialGradient(cx, cy, r * 0.75, cx, cy, r + pad * 0.7);
      glow.addColorStop(0, planetDef.colors.glow);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      octx.fillStyle = glow;
      octx.beginPath();
      octx.arc(cx, cy, r + pad * 0.7, 0, Math.PI * 2);
      octx.fill();

      // Back half of rings (behind planet)
      if (planetDef.hasRings) {
        this.drawRingHalf(octx, cx, cy, r, planetDef.ringTilt, planetDef.colors.ring, true);
      }

      // Planet sphere clipped
      octx.save();
      octx.beginPath();
      octx.arc(cx, cy, r, 0, Math.PI * 2);
      octx.clip();

      const sphereGrad = octx.createRadialGradient(cx - r * 0.35, cy - r * 0.35, r * 0.12, cx, cy, r * 1.15);
      sphereGrad.addColorStop(0, planetDef.colors.highlight);
      sphereGrad.addColorStop(0.55, planetDef.colors.base);
      sphereGrad.addColorStop(1, planetDef.colors.shadow);
      octx.fillStyle = sphereGrad;
      octx.fillRect(cx - r, cy - r, r * 2, r * 2);

      // Unique recognizable surface features per planet
      this.drawPlanetDetails(octx, cx, cy, r, planetDef);

      // Subtle rim shadow for 3D depth
      const rim = octx.createRadialGradient(cx - r * 0.25, cy - r * 0.25, r * 0.5, cx, cy, r);
      rim.addColorStop(0, 'rgba(255,255,255,0)');
      rim.addColorStop(1, 'rgba(2, 6, 23, 0.42)');
      octx.fillStyle = rim;
      octx.fillRect(cx - r, cy - r, r * 2, r * 2);

      octx.restore();

      // Crisp planet outline
      octx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      octx.lineWidth = 1.5;
      octx.beginPath();
      octx.arc(cx, cy, r, 0, Math.PI * 2);
      octx.stroke();

      // Front half of rings (in front of planet)
      if (planetDef.hasRings) {
        this.drawRingHalf(octx, cx, cy, r, planetDef.ringTilt, planetDef.colors.ring, false);
      }

      this.planetCache.set(planetDef.id, off);
      return off;
    }

    drawRingHalf(ctx, cx, cy, r, tilt, ringColor, isBack) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(tilt || -0.35);
      ctx.beginPath();
      if (isBack) {
        ctx.rect(-r * 2.2, -r * 2.2, r * 4.4, r * 2.2);
      } else {
        ctx.rect(-r * 2.2, 0, r * 4.4, r * 2.2);
      }
      ctx.clip();

      ctx.strokeStyle = ringColor;
      ctx.lineWidth = r * 0.22;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.85, r * 0.52, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = r * 0.08;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.52, r * 0.41, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();
    }

    drawPlanetDetails(ctx, cx, cy, r, planet) {
      switch (planet.id) {
        case 'mercury': {
          const craters = [
            [-0.35, -0.2, 0.18],
            [0.28, 0.18, 0.22],
            [-0.1, 0.36, 0.14],
            [0.32, -0.32, 0.12]
          ];
          craters.forEach(([ox, oy, sr]) => {
            ctx.fillStyle = 'rgba(55, 65, 81, 0.65)';
            ctx.beginPath();
            ctx.arc(cx + ox * r, cy + oy * r, sr * r, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = 'rgba(229, 231, 235, 0.3)';
            ctx.lineWidth = 1;
            ctx.stroke();
          });
          break;
        }
        case 'venus': {
          ctx.strokeStyle = 'rgba(254, 240, 138, 0.45)';
          ctx.lineWidth = r * 0.16;
          ctx.lineCap = 'round';
          [-0.4, 0, 0.42].forEach((oy, idx) => {
            ctx.beginPath();
            ctx.moveTo(cx - r * 0.9, cy + oy * r);
            ctx.quadraticCurveTo(cx, cy + (oy + (idx % 2 === 0 ? 0.16 : -0.16)) * r, cx + r * 0.9, cy + oy * r);
            ctx.stroke();
          });
          break;
        }
        case 'earth': {
          // Continents
          ctx.fillStyle = planet.colors.detail;
          ctx.beginPath();
          ctx.ellipse(cx - r * 0.28, cy - r * 0.15, r * 0.32, r * 0.24, 0.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.ellipse(cx + r * 0.3, cy + r * 0.18, r * 0.28, r * 0.32, -0.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.ellipse(cx + r * 0.12, cy - r * 0.42, r * 0.22, r * 0.12, 0.2, 0, Math.PI * 2);
          ctx.fill();
          // White cloud wisps
          ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
          ctx.beginPath();
          ctx.ellipse(cx - r * 0.1, cy + r * 0.32, r * 0.45, r * 0.09, -0.15, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.ellipse(cx + r * 0.15, cy - r * 0.12, r * 0.4, r * 0.08, 0.1, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case 'mars': {
          // Polar ice cap
          ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
          ctx.beginPath();
          ctx.ellipse(cx, cy - r * 0.86, r * 0.34, r * 0.14, 0, 0, Math.PI * 2);
          ctx.fill();
          // Basaltic dark plains
          ctx.fillStyle = 'rgba(127, 29, 29, 0.5)';
          ctx.beginPath();
          ctx.ellipse(cx - r * 0.22, cy + r * 0.12, r * 0.36, r * 0.2, 0.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(cx + r * 0.3, cy - r * 0.22, r * 0.14, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case 'jupiter': {
          const bands = [
            [-0.55, 0.16, 'rgba(254, 215, 170, 0.55)'],
            [-0.25, 0.18, 'rgba(146, 64, 14, 0.55)'],
            [0.05, 0.2, 'rgba(254, 243, 199, 0.5)'],
            [0.36, 0.18, 'rgba(180, 83, 9, 0.55)'],
            [0.64, 0.14, 'rgba(253, 186, 116, 0.45)']
          ];
          bands.forEach(([oy, h, col]) => {
            ctx.fillStyle = col;
            ctx.fillRect(cx - r, cy + oy * r, r * 2, h * r);
          });
          // Great Red Spot
          ctx.fillStyle = planet.colors.spot;
          ctx.beginPath();
          ctx.ellipse(cx + r * 0.28, cy + r * 0.24, r * 0.24, r * 0.14, -0.1, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(254, 215, 170, 0.65)';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          break;
        }
        case 'saturn': {
          [-0.45, -0.12, 0.22, 0.52].forEach((oy, idx) => {
            ctx.fillStyle = idx % 2 === 0 ? 'rgba(254, 249, 195, 0.4)' : 'rgba(161, 98, 7, 0.32)';
            ctx.fillRect(cx - r, cy + oy * r, r * 2, r * 0.16);
          });
          break;
        }
        case 'uranus': {
          ctx.fillStyle = 'rgba(207, 250, 254, 0.35)';
          ctx.fillRect(cx - r * 0.2, cy - r, r * 0.24, r * 2);
          break;
        }
        case 'neptune': {
          ctx.strokeStyle = 'rgba(147, 197, 253, 0.48)';
          ctx.lineWidth = r * 0.12;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(cx - r * 0.7, cy - r * 0.25);
          ctx.lineTo(cx + r * 0.65, cy - r * 0.15);
          ctx.stroke();
          ctx.fillStyle = 'rgba(30, 27, 75, 0.55)';
          ctx.beginPath();
          ctx.ellipse(cx - r * 0.2, cy + r * 0.22, r * 0.24, r * 0.14, 0, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        default:
          break;
      }
    }

    drawPlanets(planets, nearbyPlanetId, timeSec) {
      const ctx = this.ctx;
      for (const p of planets) {
        const sprite = this.getPlanetSprite(p.def);
        const bobY = Math.sin(timeSec * 1.4 + p.x * 0.01) * 3;
        const drawX = p.x - sprite.width / 2;
        const drawY = p.y + bobY - sprite.height / 2;

        // Faint scanner range boundary for unidentified planets
        if (!p.identified && p.id !== nearbyPlanetId) {
          ctx.save();
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
          ctx.lineWidth = 1.25;
          ctx.setLineDash([4, 8]);
          ctx.beginPath();
          ctx.arc(p.x, p.y + bobY, p.def.radius + 85, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Proximity scan target ring & prompt
        if (!p.identified && p.id === nearbyPlanetId) {
          const pulse = 1 + 0.08 * Math.sin(timeSec * 6);
          ctx.save();
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 2.5;
          ctx.setLineDash([8, 6]);
          ctx.beginPath();
          ctx.arc(p.x, p.y + bobY, (p.def.radius + 22) * pulse, 0, Math.PI * 2);
          ctx.stroke();

          ctx.setLineDash([]);
          const tag = 'SCAN [SPACE]';
          ctx.font = '700 11px system-ui, -apple-system, sans-serif';
          ctx.textAlign = 'center';
          const tw = ctx.measureText(tag).width + 14;
          const ty = p.y + bobY - p.def.radius - 26;
          ctx.fillStyle = 'rgba(14, 165, 233, 0.92)';
          this.roundRect(ctx, p.x - tw / 2, ty - 11, tw, 18, 9);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.fillText(tag, p.x, ty + 2);
          ctx.restore();
        } else if (p.identified) {
          ctx.save();
          ctx.strokeStyle = 'rgba(52, 211, 153, 0.65)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(p.x, p.y + bobY, p.def.radius + 10, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        ctx.drawImage(sprite, drawX, drawY);

        // Label below planet
        ctx.save();
        ctx.font = '600 13px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        const label = p.identified ? `✓ ${p.def.name}` : 'Unidentified Planet';
        const labelY = p.y + bobY + p.def.radius + (p.def.hasRings ? 28 : 22);
        const metrics = ctx.measureText(label);
        const padX = 9;
        ctx.fillStyle = p.identified ? 'rgba(6, 78, 59, 0.82)' : 'rgba(15, 23, 42, 0.78)';
        this.roundRect(ctx, p.x - metrics.width / 2 - padX, labelY - 12, metrics.width + padX * 2, 20, 10);
        ctx.fill();
        ctx.strokeStyle = p.identified ? 'rgba(52, 211, 153, 0.65)' : 'rgba(148, 163, 184, 0.35)';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.fillStyle = p.identified ? '#a7f3d0' : '#cbd5e1';
        ctx.fillText(label, p.x, labelY + 2);
        ctx.restore();
      }
    }

    drawDataPods(pods, timeSec) {
      const ctx = this.ctx;
      const sprite = this.sprites.pod;

      for (const pod of pods) {
        if (pod.collected) continue;
        const bob = Math.sin(timeSec * 3.2 + pod.x * 0.02) * 4;
        const py = pod.y + bob;

        // Soft pulsing beacon halo
        const haloR = 24 + Math.sin(timeSec * 4 + pod.y) * 3;
        const g = ctx.createRadialGradient(pod.x, py, 3, pod.x, py, haloR);
        g.addColorStop(0, 'rgba(52, 211, 153, 0.45)');
        g.addColorStop(1, 'rgba(52, 211, 153, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(pod.x, py, haloR, 0, Math.PI * 2);
        ctx.fill();

        // Outer telemetry ping ring
        const pingPhase = (timeSec * 0.9 + pod.x * 0.01) % 1;
        ctx.save();
        ctx.strokeStyle = `rgba(52, 211, 153, ${(0.55 * (1 - pingPhase)).toFixed(2)})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(pod.x, py, 16 + pingPhase * 18, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        if (sprite && sprite.loaded) {
          ctx.save();
          ctx.translate(pod.x, py);
          ctx.rotate(Math.sin(timeSec * 1.5 + pod.x) * 0.18);
          ctx.drawImage(sprite, -20, -20, 40, 40);
          ctx.restore();
        } else {
          ctx.fillStyle = '#34d399';
          ctx.beginPath();
          ctx.arc(pod.x, py, 12, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    drawObstacles(obstacles, timeSec) {
      const ctx = this.ctx;
      for (const obs of obstacles) {
        if (obs.patrol) {
          ctx.save();
          ctx.strokeStyle = 'rgba(244, 63, 94, 0.22)';
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 8]);
          ctx.beginPath();
          ctx.moveTo(obs.x, obs.patrol.minY);
          ctx.lineTo(obs.x, obs.patrol.maxY);
          ctx.stroke();
          ctx.restore();
        }

        ctx.save();
        ctx.translate(obs.x, obs.y);

        if (obs.type === 'drone') {
          // Danger aura
          const pulse = 0.25 + 0.15 * Math.sin(timeSec * 7);
          ctx.fillStyle = `rgba(244, 63, 94, ${pulse.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(0, 0, obs.radius + 9, 0, Math.PI * 2);
          ctx.fill();

          ctx.rotate(obs.rotation);
          const sprite = this.sprites.drone;
          if (sprite && sprite.loaded) {
            const size = obs.radius * 2.35;
            ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
          } else {
            ctx.fillStyle = '#f43f5e';
            ctx.beginPath();
            ctx.arc(0, 0, obs.radius, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          ctx.rotate(obs.rotation);
          const sprite = this.sprites.asteroid;
          if (sprite && sprite.loaded) {
            const size = obs.radius * 2.25;
            ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
          } else {
            ctx.fillStyle = '#64748b';
            ctx.beginPath();
            ctx.arc(0, 0, obs.radius, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }
    }

    drawPlayer(player, timeSec) {
      const ctx = this.ctx;
      const sprite = this.sprites.craft;

      // Invulnerability blink after collision
      if (player.invulnTimer > 0 && Math.floor(timeSec * 14) % 2 === 0) {
        ctx.save();
        ctx.globalAlpha = 0.45;
      } else {
        ctx.save();
      }

      // Active scan wave animation
      if (player.scanPulse > 0) {
        const progress = 1 - player.scanPulse;
        const ringR = 25 + progress * 105;
        ctx.strokeStyle = `rgba(56, 189, 248, ${(player.scanPulse * 0.85).toFixed(2)})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(player.x, player.y, ringR, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.translate(player.x, player.y);
      ctx.rotate(player.angle);

      // Animated thruster flame when moving
      if (player.isMoving) {
        const flameLen = 14 + Math.sin(timeSec * 38) * 5;
        const grad = ctx.createLinearGradient(-16, 0, -16 - flameLen, 0);
        grad.addColorStop(0, '#bae6fd');
        grad.addColorStop(0.45, '#38bdf8');
        grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(-16, -6);
        ctx.lineTo(-18 - flameLen, 0);
        ctx.lineTo(-16, 6);
        ctx.closePath();
        ctx.fill();
      }

      if (sprite && sprite.loaded) {
        ctx.drawImage(sprite, -28, -28, 56, 56);
      } else {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(22, 0);
        ctx.lineTo(-16, -14);
        ctx.lineTo(-10, 0);
        ctx.lineTo(-16, 14);
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore();
    }

    drawParticlesAndPopups(particles, popups) {
      const ctx = this.ctx;
      for (const pt of particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      for (const pop of popups) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
        ctx.font = '700 15px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#020617';
        ctx.fillText(pop.text, pop.x + 1, pop.y + 1);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
        ctx.restore();
      }
    }

    drawDamageFlash(intensity) {
      if (intensity <= 0) return;
      const ctx = this.ctx;
      ctx.save();
      const grad = ctx.createRadialGradient(
        this.width / 2,
        this.height / 2,
        this.height * 0.25,
        this.width / 2,
        this.height / 2,
        this.width * 0.65
      );
      grad.addColorStop(0, 'rgba(244, 63, 94, 0)');
      grad.addColorStop(1, `rgba(244, 63, 94, ${(intensity * 0.42).toFixed(3)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.restore();
    }

    roundRect(ctx, x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    }
  }

  global.GameRenderer = GameRenderer;
})(window);
