const TAU = Math.PI * 2;

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = 800;
    this.height = 450;
    this.time = 0;
    this.lanePosition = 1;
    this.sceneryOffset = 0;
    this.particles = [];
    this.lastMugs = 0;
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.resize();
  }

  reset() {
    this.time = 0;
    this.lanePosition = 1;
    this.sceneryOffset = 0;
    this.particles = [];
    this.lastMugs = 0;
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(1, rect.width || 800);
    this.height = Math.max(1, rect.height || 450);
    this.canvas.width = Math.round(this.width * ratio);
    this.canvas.height = Math.round(this.height * ratio);
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.ctx.imageSmoothingEnabled = true;
  }

  project(lane, z, height = 0) {
    const safeZ = Math.max(-2, z);
    const scale = 1 / (1 + Math.max(0, safeZ) * 0.085);
    const horizon = this.height * 0.27;
    const bottom = this.height * 0.9;
    return {
      x: this.width * 0.5 + (lane - 1) * this.width * 0.235 * scale,
      y: horizon + (bottom - horizon) * scale - height * this.height * 0.12 * scale,
      scale,
    };
  }

  render(state, dt) {
    const step = Math.min(Math.max(dt, 0), 0.05);
    this.time += step;
    if (state.status === 'running') {
      this.sceneryOffset = (this.sceneryOffset + state.speed * step) % 16;
    }
    if (state.elapsed === 0) {
      this.lanePosition = state.lane;
    } else {
      this.lanePosition += (state.lane - this.lanePosition) * Math.min(1, step * 13);
    }

    if (state.mugs < this.lastMugs) {
      this.particles = [];
    } else if (state.mugs > this.lastMugs && !this.reducedMotion) {
      this.spawnCollectParticles(state, state.mugs - this.lastMugs);
    }
    this.lastMugs = state.mugs;

    this.drawSky();
    this.drawGround();
    this.drawScenery();
    const entities = state.entities
      .filter((entity) => entity.z > -2.5)
      .sort((a, b) => b.z - a.z);
    for (const entity of entities) {
      if (entity.type === 'barrel') {
        this.drawBarrel(entity);
      } else {
        this.drawMug(entity);
      }
    }
    this.drawPlayer(state);
    this.drawParticles(step);
    this.drawSpeedEffects(state);
  }

  drawSky() {
    const ctx = this.ctx;
    const horizon = this.height * 0.31;
    const sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, '#69bce8');
    sky.addColorStop(1, '#dff4fb');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, this.width, horizon + 2);

    ctx.fillStyle = 'rgba(255,244,188,.85)';
    ctx.beginPath();
    ctx.arc(this.width * 0.17, this.height * 0.13, this.height * 0.055, 0, TAU);
    ctx.fill();

    this.drawCloud(this.width * 0.28, this.height * 0.12, this.width * 0.09);
    this.drawCloud(this.width * 0.62, this.height * 0.08, this.width * 0.07);
    this.drawCloud(this.width * 0.88, this.height * 0.18, this.width * 0.08);

    ctx.fillStyle = '#8ebd9a';
    ctx.beginPath();
    ctx.moveTo(0, horizon);
    for (let x = 0; x <= this.width; x += this.width / 12) {
      ctx.lineTo(x, horizon - this.height * (0.035 + 0.025 * Math.sin(x * 0.013)));
    }
    ctx.lineTo(this.width, horizon + 20);
    ctx.lineTo(0, horizon + 20);
    ctx.closePath();
    ctx.fill();

    this.drawFerrisWheel(this.width * 0.79, this.height * 0.22, Math.min(this.width, this.height) * 0.115);
    this.drawTent(this.width * 0.12, horizon + 4, this.height * 0.12, '#f7f3e8', '#1267b3');
    this.drawTent(this.width * 0.28, horizon + 5, this.height * 0.09, '#fff7df', '#2c7fc2');
    this.drawTent(this.width * 0.52, horizon + 4, this.height * 0.1, '#f7f3e8', '#1267b3');
    this.drawTent(this.width * 0.93, horizon + 5, this.height * 0.085, '#fff7df', '#2c7fc2');
  }

  drawCloud(x, y, size) {
    const ctx = this.ctx;
    const drift = this.reducedMotion ? 0 : Math.sin(this.time * 0.08 + x) * size * 0.08;
    ctx.fillStyle = 'rgba(255,255,255,.72)';
    ctx.beginPath();
    ctx.ellipse(x + drift, y, size * 0.55, size * 0.18, 0, 0, TAU);
    ctx.ellipse(x - size * 0.22 + drift, y - size * 0.1, size * 0.25, size * 0.22, 0, 0, TAU);
    ctx.ellipse(x + size * 0.12 + drift, y - size * 0.14, size * 0.3, size * 0.26, 0, 0, TAU);
    ctx.fill();
  }

  drawFerrisWheel(x, y, radius) {
    const ctx = this.ctx;
    ctx.save();
    ctx.strokeStyle = 'rgba(45,91,120,.65)';
    ctx.lineWidth = Math.max(1, radius * 0.035);
    ctx.beginPath();
    ctx.moveTo(x - radius * 0.55, y + radius * 1.55);
    ctx.lineTo(x, y);
    ctx.lineTo(x + radius * 0.55, y + radius * 1.55);
    ctx.stroke();
    ctx.translate(x, y);
    ctx.rotate(this.reducedMotion ? 0 : this.time * 0.08);
    ctx.strokeStyle = '#f7f3e8';
    ctx.lineWidth = Math.max(1.5, radius * 0.045);
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, TAU);
    ctx.stroke();
    for (let index = 0; index < 10; index += 1) {
      const angle = index * TAU / 10;
      const cabinX = Math.cos(angle) * radius;
      const cabinY = Math.sin(angle) * radius;
      ctx.strokeStyle = 'rgba(247,243,232,.75)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(cabinX, cabinY);
      ctx.stroke();
      ctx.fillStyle = index % 2 === 0 ? '#1267b3' : '#ffd45e';
      ctx.fillRect(cabinX - radius * 0.09, cabinY - radius * 0.02, radius * 0.18, radius * 0.14);
    }
    ctx.fillStyle = '#f7f3e8';
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.09, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  drawTent(x, baseY, size, primary, secondary) {
    const ctx = this.ctx;
    const width = size * 1.45;
    const height = size * 0.72;
    ctx.save();
    ctx.translate(x, baseY);
    ctx.fillStyle = primary;
    ctx.fillRect(-width * 0.42, -height * 0.55, width * 0.84, height * 0.55);
    for (let index = 0; index < 6; index += 1) {
      const left = -width * 0.5 + index * width / 6;
      ctx.fillStyle = index % 2 === 0 ? secondary : primary;
      ctx.beginPath();
      ctx.moveTo(0, -height * 1.25);
      ctx.lineTo(left, -height * 0.52);
      ctx.lineTo(left + width / 6, -height * 0.52);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = secondary;
    ctx.fillRect(-width * 0.42, -height * 0.55, width * 0.08, height * 0.55);
    ctx.fillRect(width * 0.34, -height * 0.55, width * 0.08, height * 0.55);
    ctx.fillStyle = '#704c35';
    ctx.fillRect(-width * 0.09, -height * 0.34, width * 0.18, height * 0.34);
    ctx.strokeStyle = '#6b5140';
    ctx.lineWidth = Math.max(1, size * 0.018);
    ctx.beginPath();
    ctx.moveTo(0, -height * 1.25);
    ctx.lineTo(0, -height * 1.55);
    ctx.stroke();
    ctx.fillStyle = '#ffd45e';
    ctx.beginPath();
    ctx.moveTo(0, -height * 1.55);
    ctx.lineTo(width * 0.18, -height * 1.47);
    ctx.lineTo(0, -height * 1.39);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  drawGround() {
    const ctx = this.ctx;
    const horizon = this.height * 0.29;
    const grass = ctx.createLinearGradient(0, horizon, 0, this.height);
    grass.addColorStop(0, '#80ad72');
    grass.addColorStop(1, '#3f7749');
    ctx.fillStyle = grass;
    ctx.fillRect(0, horizon, this.width, this.height - horizon);

    const bottom = this.height * 0.98;
    const center = this.width * 0.5;
    ctx.fillStyle = '#d9c18f';
    ctx.beginPath();
    ctx.moveTo(center - this.width * 0.055, horizon);
    ctx.lineTo(center + this.width * 0.055, horizon);
    ctx.lineTo(center + this.width * 0.39, bottom);
    ctx.lineTo(center - this.width * 0.39, bottom);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(255,248,222,.75)';
    ctx.lineWidth = Math.max(2, this.width * 0.004);
    ctx.beginPath();
    ctx.moveTo(center - this.width * 0.055, horizon);
    ctx.lineTo(center - this.width * 0.39, bottom);
    ctx.moveTo(center + this.width * 0.055, horizon);
    ctx.lineTo(center + this.width * 0.39, bottom);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,.58)';
    ctx.lineWidth = Math.max(1, this.width * 0.002);
    for (const lane of [0.5, 1.5]) {
      for (let index = 0; index < 11; index += 1) {
        const z = 3 + index * 8 - this.sceneryOffset % 8;
        if (z < 0) {
          continue;
        }
        const start = this.project(lane, z);
        const end = this.project(lane, z + 3.2);
        ctx.beginPath();
        ctx.moveTo(start.x, start.y);
        ctx.lineTo(end.x, end.y);
        ctx.stroke();
      }
    }
  }

  drawScenery() {
    for (let index = 0; index < 7; index += 1) {
      const z = 9 + index * 16 - this.sceneryOffset;
      if (z < 2 || z > 82) {
        continue;
      }
      const left = index % 2 === 0;
      const point = this.project(left ? -0.82 : 2.82, z);
      const size = Math.min(this.width, this.height) * 0.18 * point.scale;
      if (index % 4 === 0) {
        this.drawTent(point.x, point.y, size, '#fff8e8', '#1267b3');
      } else if (index % 4 === 2) {
        this.drawFlag(point.x, point.y, size * 0.85);
      } else {
        this.drawTree(point.x, point.y, size * 0.72);
      }
    }
  }

  drawTree(x, baseY, size) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, baseY);
    ctx.fillStyle = '#70513a';
    ctx.fillRect(-size * 0.05, -size * 0.45, size * 0.1, size * 0.45);
    ctx.fillStyle = '#2f6d46';
    ctx.beginPath();
    ctx.arc(0, -size * 0.65, size * 0.28, 0, TAU);
    ctx.arc(-size * 0.2, -size * 0.52, size * 0.22, 0, TAU);
    ctx.arc(size * 0.2, -size * 0.52, size * 0.22, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.13)';
    ctx.beginPath();
    ctx.arc(-size * 0.08, -size * 0.75, size * 0.13, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  drawFlag(x, baseY, size) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, baseY);
    ctx.strokeStyle = '#f4e7ca';
    ctx.lineWidth = Math.max(1, size * 0.035);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -size);
    ctx.stroke();
    ctx.fillStyle = '#f7f3e8';
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.lineTo(size * 0.55, -size * 0.87);
    ctx.lineTo(0, -size * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1267b3';
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.86);
    ctx.lineTo(size * 0.34, -size * 0.8);
    ctx.lineTo(0, -size * 0.73);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  drawBarrel(entity) {
    const ctx = this.ctx;
    const point = this.project(entity.lane, entity.z);
    const size = this.width * 0.115 * point.scale;
    if (size < 2) {
      return;
    }
    ctx.save();
    ctx.translate(point.x, point.y);
    ctx.rotate(this.reducedMotion ? 0 : Math.sin(this.time * 5 + entity.id) * 0.025);
    ctx.fillStyle = 'rgba(32,45,37,.22)';
    ctx.beginPath();
    ctx.ellipse(0, 2, size * 0.43, size * 0.11, 0, 0, TAU);
    ctx.fill();

    const wood = ctx.createLinearGradient(-size * 0.4, 0, size * 0.4, 0);
    wood.addColorStop(0, '#70401f');
    wood.addColorStop(0.45, '#b97437');
    wood.addColorStop(0.72, '#ce8d49');
    wood.addColorStop(1, '#67391e');
    ctx.fillStyle = wood;
    ctx.beginPath();
    ctx.moveTo(-size * 0.34, -size * 0.8);
    ctx.quadraticCurveTo(-size * 0.48, -size * 0.4, -size * 0.34, 0);
    ctx.quadraticCurveTo(0, size * 0.12, size * 0.34, 0);
    ctx.quadraticCurveTo(size * 0.48, -size * 0.4, size * 0.34, -size * 0.8);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(78,42,23,.55)';
    ctx.lineWidth = Math.max(1, size * 0.018);
    for (const offset of [-0.19, 0, 0.19]) {
      ctx.beginPath();
      ctx.moveTo(size * offset, -size * 0.76);
      ctx.quadraticCurveTo(size * offset * 1.35, -size * 0.38, size * offset, -size * 0.02);
      ctx.stroke();
    }

    ctx.fillStyle = '#3e4a4d';
    for (const y of [-0.67, -0.18]) {
      ctx.fillRect(-size * 0.41, size * y, size * 0.82, size * 0.075);
      ctx.fillStyle = '#718084';
      ctx.fillRect(-size * 0.4, size * y, size * 0.8, size * 0.018);
      ctx.fillStyle = '#3e4a4d';
    }

    ctx.fillStyle = '#a96632';
    ctx.beginPath();
    ctx.ellipse(0, -size * 0.8, size * 0.34, size * 0.11, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#5f381f';
    ctx.lineWidth = Math.max(1, size * 0.025);
    ctx.stroke();

    ctx.fillStyle = '#f7e8c7';
    ctx.beginPath();
    ctx.arc(0, -size * 0.42, size * 0.17, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#1267b3';
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.53);
    ctx.lineTo(size * 0.1, -size * 0.42);
    ctx.lineTo(0, -size * 0.31);
    ctx.lineTo(-size * 0.1, -size * 0.42);
    ctx.closePath();
    ctx.fill();
    if (size > 42) {
      ctx.fillStyle = '#fff';
      ctx.font = `900 ${size * 0.09}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('BIER', 0, -size * 0.39);
    }
    ctx.restore();
  }

  drawMug(entity) {
    const ctx = this.ctx;
    const bob = this.reducedMotion ? 0 : Math.sin(this.time * 5 + entity.id) * 0.08;
    const point = this.project(entity.lane, entity.z, 0.38 + bob);
    const size = this.width * 0.085 * point.scale;
    if (size < 2) {
      return;
    }
    ctx.save();
    ctx.translate(point.x, point.y);
    ctx.shadowColor = 'rgba(255,221,92,.85)';
    ctx.shadowBlur = size * 0.35;
    ctx.strokeStyle = '#f4fbff';
    ctx.lineWidth = Math.max(1, size * 0.07);
    ctx.beginPath();
    ctx.arc(size * 0.34, -size * 0.38, size * 0.22, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
    ctx.shadowBlur = 0;

    const beer = ctx.createLinearGradient(0, -size * 0.8, 0, 0);
    beer.addColorStop(0, '#ffe58b');
    beer.addColorStop(1, '#e9a82e');
    ctx.fillStyle = beer;
    ctx.beginPath();
    ctx.moveTo(-size * 0.3, -size * 0.75);
    ctx.lineTo(size * 0.3, -size * 0.75);
    ctx.lineTo(size * 0.24, 0);
    ctx.quadraticCurveTo(0, size * 0.08, -size * 0.24, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.9)';
    ctx.lineWidth = Math.max(1, size * 0.045);
    ctx.stroke();

    ctx.fillStyle = '#fffdf2';
    ctx.beginPath();
    ctx.arc(-size * 0.2, -size * 0.77, size * 0.16, 0, TAU);
    ctx.arc(0, -size * 0.84, size * 0.19, 0, TAU);
    ctx.arc(size * 0.2, -size * 0.77, size * 0.16, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.fillRect(-size * 0.18, -size * 0.62, size * 0.055, size * 0.45);
    ctx.fillStyle = '#1267b3';
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.52);
    ctx.lineTo(size * 0.11, -size * 0.38);
    ctx.lineTo(0, -size * 0.24);
    ctx.lineTo(-size * 0.11, -size * 0.38);
    ctx.closePath();
    ctx.fill();

    if (!this.reducedMotion) {
      ctx.strokeStyle = '#fff4b0';
      ctx.lineWidth = Math.max(1, size * 0.035);
      const sparkle = size * (0.55 + Math.sin(this.time * 6 + entity.id) * 0.08);
      ctx.beginPath();
      ctx.moveTo(-sparkle, -size * 0.9);
      ctx.lineTo(-sparkle, -size * 0.55);
      ctx.moveTo(-sparkle * 1.18, -size * 0.72);
      ctx.lineTo(-sparkle * 0.82, -size * 0.72);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawPlayer(state) {
    const ctx = this.ctx;
    const ground = this.project(this.lanePosition, 0);
    const point = this.project(this.lanePosition, 0, state.jumpHeight);
    const size = Math.min(this.width * 0.14, this.height * 0.23);
    const running = state.status === 'running';
    const phase = running && !this.reducedMotion ? Math.sin(this.time * 15) : 0;

    ctx.fillStyle = `rgba(25,42,35,${0.25 - Math.min(state.jumpHeight, 2) * 0.07})`;
    ctx.beginPath();
    ctx.ellipse(ground.x, ground.y + 3, size * 0.32, size * 0.09, 0, 0, TAU);
    ctx.fill();

    ctx.save();
    ctx.translate(point.x, point.y);
    ctx.rotate((state.lane - this.lanePosition) * -0.13);

    ctx.strokeStyle = '#f0c39d';
    ctx.lineWidth = size * 0.1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-size * 0.2, -size * 0.55);
    ctx.lineTo(-size * (0.32 + phase * 0.06), -size * 0.28);
    ctx.moveTo(size * 0.2, -size * 0.55);
    ctx.lineTo(size * (0.32 - phase * 0.06), -size * 0.3);
    ctx.stroke();

    ctx.strokeStyle = '#3b302b';
    ctx.lineWidth = size * 0.12;
    ctx.beginPath();
    ctx.moveTo(-size * 0.12, -size * 0.3);
    ctx.lineTo(-size * (0.13 + phase * 0.09), -size * 0.03);
    ctx.moveTo(size * 0.12, -size * 0.3);
    ctx.lineTo(size * (0.13 - phase * 0.09), -size * 0.03);
    ctx.stroke();
    ctx.strokeStyle = '#1f2c33';
    ctx.lineWidth = size * 0.09;
    ctx.beginPath();
    ctx.moveTo(-size * (0.13 + phase * 0.09), -size * 0.04);
    ctx.lineTo(-size * (0.22 + phase * 0.09), -size * 0.02);
    ctx.moveTo(size * (0.13 - phase * 0.09), -size * 0.04);
    ctx.lineTo(size * (0.22 - phase * 0.09), -size * 0.02);
    ctx.stroke();

    ctx.fillStyle = '#f7f3e8';
    ctx.beginPath();
    ctx.moveTo(-size * 0.25, -size * 0.72);
    ctx.quadraticCurveTo(0, -size * 0.82, size * 0.25, -size * 0.72);
    ctx.lineTo(size * 0.2, -size * 0.38);
    ctx.lineTo(-size * 0.2, -size * 0.38);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1267b3';
    ctx.fillRect(-size * 0.25, -size * 0.62, size * 0.5, size * 0.1);
    ctx.fillStyle = '#68462f';
    ctx.beginPath();
    ctx.moveTo(-size * 0.21, -size * 0.43);
    ctx.lineTo(size * 0.21, -size * 0.43);
    ctx.lineTo(size * 0.18, -size * 0.25);
    ctx.lineTo(-size * 0.18, -size * 0.25);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#68462f';
    ctx.lineWidth = size * 0.045;
    ctx.beginPath();
    ctx.moveTo(-size * 0.15, -size * 0.72);
    ctx.lineTo(-size * 0.1, -size * 0.4);
    ctx.moveTo(size * 0.15, -size * 0.72);
    ctx.lineTo(size * 0.1, -size * 0.4);
    ctx.stroke();

    ctx.fillStyle = '#efbe96';
    ctx.beginPath();
    ctx.arc(0, -size * 0.9, size * 0.18, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#5a3a29';
    ctx.beginPath();
    ctx.arc(0, -size * 0.94, size * 0.18, Math.PI, TAU);
    ctx.fill();

    ctx.fillStyle = '#1267b3';
    ctx.beginPath();
    ctx.ellipse(0, -size * 1.04, size * 0.24, size * 0.08, 0, 0, TAU);
    ctx.fill();
    ctx.fillRect(-size * 0.16, -size * 1.18, size * 0.32, size * 0.15);
    ctx.fillStyle = '#f7f3e8';
    ctx.beginPath();
    ctx.moveTo(0, -size * 1.15);
    ctx.lineTo(size * 0.07, -size * 1.07);
    ctx.lineTo(0, -size * 0.99);
    ctx.lineTo(-size * 0.07, -size * 1.07);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#f7f3e8';
    ctx.lineWidth = size * 0.035;
    ctx.beginPath();
    ctx.moveTo(size * 0.13, -size * 1.16);
    ctx.quadraticCurveTo(size * 0.34, -size * 1.35, size * 0.28, -size * 1.08);
    ctx.stroke();
    ctx.restore();
  }

  spawnCollectParticles(state, amount) {
    const point = this.project(this.lanePosition, 0, state.jumpHeight + 0.5);
    const colors = ['#ffd45e', '#ffffff', '#4a9bdd', '#fff0b0'];
    const count = Math.min(30, amount * 10);
    for (let index = 0; index < count; index += 1) {
      const angle = Math.random() * TAU;
      const speed = 45 + Math.random() * 100;
      this.particles.push({
        x: point.x,
        y: point.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 45,
        life: 0.65 + Math.random() * 0.35,
        color: colors[index % colors.length],
        size: 2 + Math.random() * 4,
      });
    }
  }

  drawParticles(dt) {
    const ctx = this.ctx;
    this.particles = this.particles.filter((particle) => particle.life > 0);
    for (const particle of this.particles) {
      particle.life -= dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 190 * dt;
      ctx.globalAlpha = Math.max(0, particle.life);
      ctx.fillStyle = particle.color;
      ctx.save();
      ctx.translate(particle.x, particle.y);
      ctx.rotate(particle.life * 5);
      ctx.fillRect(-particle.size / 2, -particle.size / 2, particle.size, particle.size * 1.8);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  drawSpeedEffects(state) {
    if (state.status !== 'running' || state.speed < 20 || this.reducedMotion) {
      return;
    }
    const ctx = this.ctx;
    const alpha = (state.speed - 20) / 35;
    ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
    ctx.lineWidth = 2;
    for (let index = 0; index < 9; index += 1) {
      const side = index % 2 === 0 ? -1 : 1;
      const x = this.width * 0.5 + side * this.width * (0.34 + (index % 3) * 0.06);
      const y = this.height * (0.42 + (index % 5) * 0.09);
      const length = 18 + (index % 4) * 9;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + side * length * 0.25, y + length);
      ctx.stroke();
    }
  }
}
