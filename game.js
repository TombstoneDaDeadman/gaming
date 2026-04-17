/*
README / HOW TO PLAY
--------------------
Controls:
- Hold Mouse Button or Space: charge cast power.
- Release Mouse Button or Space: cast the bobber.
- Hold R: reel in a hooked fish.
- Press P or Escape: pause/resume.
- Click the on-screen Play Again button after the timer ends.

Goal:
Catch as many fish as possible before the round timer expires. Cast into the water,
wait for a fish to bite near the bobber, then hold R to reel it back to the boat.
Big fish are worth more points but resist more and are easier to lose.
*/

const CONFIG = {
  roundTimeSeconds: 60,
  fishSpawnRate: 1.35,
  maxFish: 14,
  hookRadius: 28,
  reelSpeed: 215,
  castChargeRate: 62,
  maxCastPower: 100,
  bobberWaterDepth: { min: 96, max: 270 },
  biteCheckRadius: 38,
  biteDelayRange: [0.22, 0.85],
  scoring: {
    small: 10,
    medium: 25,
    big: 55,
  },
  escapeRules: {
    slackTimeLimit: 3.4,
    maxTension: 100,
    tensionBuild: 34,
    tensionRelease: 28,
    tooHighPenalty: 30,
  },
  fishTypes: {
    small: { speed: [95, 145], size: [14, 18], resistance: 0.75, pull: 28, color: '#f59e0b' },
    medium: { speed: [65, 100], size: [20, 28], resistance: 1.05, pull: 42, color: '#22c55e' },
    big: { speed: [40, 68], size: [30, 40], resistance: 1.45, pull: 60, color: '#ef4444' },
  },
};

class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.pointerDown = false;
    this.reelDown = false;
    this.pausePressed = false;
    this.justReleasedCast = false;
    this.justPressedPause = false;
    this.bind();
  }

  bind() {
    window.addEventListener('keydown', (event) => {
      const key = event.key.toLowerCase();
      if (key === ' ' && !event.repeat) {
        event.preventDefault();
        this.pointerDown = true;
      }
      if (key === 'r') {
        this.reelDown = true;
      }
      if ((key === 'p' || key === 'escape') && !event.repeat) {
        this.justPressedPause = true;
      }
    });

    window.addEventListener('keyup', (event) => {
      const key = event.key.toLowerCase();
      if (key === ' ') {
        event.preventDefault();
        if (this.pointerDown) {
          this.justReleasedCast = true;
        }
        this.pointerDown = false;
      }
      if (key === 'r') {
        this.reelDown = false;
      }
    });

    const press = (event) => {
      if (event.button !== undefined && event.button !== 0) return;
      this.pointerDown = true;
    };
    const release = () => {
      if (this.pointerDown) {
        this.justReleasedCast = true;
      }
      this.pointerDown = false;
    };

    this.canvas.addEventListener('mousedown', press);
    window.addEventListener('mouseup', release);
    this.canvas.addEventListener('touchstart', (event) => {
      event.preventDefault();
      this.pointerDown = true;
    }, { passive: false });
    window.addEventListener('touchend', () => {
      if (this.pointerDown) this.justReleasedCast = true;
      this.pointerDown = false;
    });
  }

  consumeCastRelease() {
    const released = this.justReleasedCast;
    this.justReleasedCast = false;
    return released;
  }

  consumePauseToggle() {
    const pressed = this.justPressedPause;
    this.justPressedPause = false;
    return pressed;
  }
}

class AudioController {
  constructor() {
    this.context = null;
  }

  ensureContext() {
    if (!this.context) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.context = new AudioCtx();
      }
    }
    if (this.context?.state === 'suspended') {
      this.context.resume();
    }
  }

  beep(frequency, duration, type = 'sine', gainValue = 0.02) {
    this.ensureContext();
    if (!this.context) return;
    const now = this.context.currentTime;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, now);
    gain.gain.setValueAtTime(gainValue, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.context.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  catchFish() {
    this.beep(660, 0.18, 'triangle', 0.04);
    this.beep(880, 0.22, 'triangle', 0.03);
  }

  escapeFish() {
    this.beep(220, 0.28, 'sawtooth', 0.035);
  }
}

class Boat {
  constructor(game) {
    this.game = game;
    this.x = game.width * 0.38;
    this.y = game.surfaceY - 14;
    this.rodTip = { x: this.x + 54, y: this.y - 46 };
  }

  update(time) {
    const bob = Math.sin(time * 2.1) * 2;
    this.y = this.game.surfaceY - 14 + bob;
    this.rodTip.x = this.x + 54;
    this.rodTip.y = this.y - 46;
  }

  draw(ctx, time) {
    const sway = Math.sin(time * 2.6) * 0.04;
    ctx.save();
    ctx.translate(this.x, this.y);

    ctx.fillStyle = '#8b5a2b';
    ctx.beginPath();
    ctx.moveTo(-58, 4);
    ctx.lineTo(54, 4);
    ctx.lineTo(36, 24);
    ctx.lineTo(-42, 24);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#c08457';
    ctx.fillRect(-22, -8, 42, 12);

    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.arc(2, -26, 11, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(2, -16);
    ctx.lineTo(-10, 2);
    ctx.moveTo(2, -12);
    ctx.lineTo(18, 0);
    ctx.moveTo(0, 0);
    ctx.lineTo(8, 20);
    ctx.moveTo(0, 0);
    ctx.lineTo(-12, 18);
    ctx.stroke();

    ctx.save();
    ctx.translate(18, -8);
    ctx.rotate(-0.55 + sway);
    ctx.strokeStyle = '#3f3f46';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-2, 0);
    ctx.quadraticCurveTo(34, -44, 84, -30);
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }
}

class Fish {
  constructor(game, type) {
    this.game = game;
    this.type = type;
    const settings = CONFIG.fishTypes[type];
    this.size = randomRange(...settings.size);
    this.baseSpeed = randomRange(...settings.speed);
    this.speed = this.baseSpeed;
    this.resistance = settings.resistance;
    this.pullStrength = settings.pull;
    this.color = settings.color;
    this.direction = Math.random() < 0.5 ? 1 : -1;
    this.x = this.direction === 1 ? -this.size * 3 : game.width + this.size * 3;
    this.baseY = randomRange(game.surfaceY + 85, game.height - 55);
    this.y = this.baseY;
    this.phase = Math.random() * Math.PI * 2;
    this.amplitude = randomRange(8, 18);
    this.tailPhase = Math.random() * Math.PI * 2;
    this.hooked = false;
    this.pendingHook = false;
    this.hookTimer = 0;
    this.dead = false;
  }

  update(dt, bobber) {
    if (this.dead) return;
    if (this.hooked) {
      this.followBobber(dt, bobber);
      return;
    }

    this.x += this.direction * this.speed * dt;
    this.phase += dt * 2.4;
    this.tailPhase += dt * 12;
    this.y = this.baseY + Math.sin(this.phase) * this.amplitude;

    const outLeft = this.direction === -1 && this.x < -this.size * 4;
    const outRight = this.direction === 1 && this.x > this.game.width + this.size * 4;
    if (outLeft || outRight) {
      this.dead = true;
    }

    if (bobber.state === 'water' && !this.pendingHook) {
      const distance = Math.hypot(this.x - bobber.x, this.y - bobber.hookY());
      if (distance < CONFIG.biteCheckRadius && Math.random() < 0.7) {
        this.pendingHook = true;
        this.hookTimer = randomRange(...CONFIG.biteDelayRange);
      }
    }

    if (this.pendingHook) {
      this.hookTimer -= dt;
      const distance = Math.hypot(this.x - bobber.x, this.y - bobber.hookY());
      if (distance > CONFIG.biteCheckRadius * 1.45) {
        this.pendingHook = false;
      } else if (this.hookTimer <= 0) {
        if (distance <= CONFIG.hookRadius) {
          this.hooked = true;
          this.pendingHook = false;
          this.game.onFishHooked(this);
        } else {
          this.pendingHook = false;
        }
      }
    }
  }

  followBobber(dt, bobber) {
    const targetX = bobber.x;
    const targetY = bobber.y + 18;
    const pull = Math.min(1, dt * (3.5 - (this.resistance - 0.7)));
    this.x += (targetX - this.x) * pull;
    this.y += (targetY - this.y) * pull;
    this.tailPhase += dt * 16;
  }

  draw(ctx) {
    if (this.dead) return;
    const facing = this.direction === 1 ? 1 : -1;
    const tailSwing = Math.sin(this.tailPhase) * this.size * 0.26;

    ctx.save();
    ctx.translate(this.x, this.y);
    if (facing === 1) ctx.scale(-1, 1);

    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.ellipse(0, 0, this.size, this.size * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(this.size * 0.8, 0);
    ctx.lineTo(this.size * 1.35, -this.size * 0.45 + tailSwing * 0.12);
    ctx.lineTo(this.size * 1.35, this.size * 0.45 - tailSwing * 0.12);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.ellipse(-this.size * 0.2, -this.size * 0.14, this.size * 0.42, this.size * 0.18, -0.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-this.size * 0.48, -this.size * 0.1, Math.max(2, this.size * 0.1), 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

class Bobber {
  constructor(game) {
    this.game = game;
    this.reset();
  }

  reset() {
    this.state = 'ready';
    this.x = this.game.boat.rodTip.x;
    this.y = this.game.boat.rodTip.y;
    this.startX = this.x;
    this.startY = this.y;
    this.targetX = this.x;
    this.targetY = this.y;
    this.flight = 0;
    this.flightDuration = 0.7;
    this.depthOffset = 0;
    this.castPower = 0;
    this.hookedFish = null;
    this.tension = 0;
    this.slackTimer = 0;
  }

  canChargeCast() {
    return this.state === 'ready' || this.state === 'water';
  }

  beginCast(powerPercent) {
    this.castPower = powerPercent;
    this.state = 'casting';
    this.hookedFish = null;
    this.tension = 0;
    this.slackTimer = 0;
    this.startX = this.game.boat.rodTip.x;
    this.startY = this.game.boat.rodTip.y;
    const distance = lerp(120, 430, powerPercent / 100);
    this.targetX = clamp(this.startX + distance, 110, this.game.width - 80);
    const depth = lerp(CONFIG.bobberWaterDepth.min, CONFIG.bobberWaterDepth.max, 0.15 + (powerPercent / 100) * 0.85);
    this.targetY = this.game.surfaceY + depth;
    this.flight = 0;
    this.flightDuration = lerp(0.45, 0.95, powerPercent / 100);
  }

  attachFish(fish) {
    this.hookedFish = fish;
    this.state = 'hooked';
    this.tension = 18;
    this.slackTimer = 0;
  }

  update(dt, time, input) {
    if (this.state === 'ready') {
      this.x = this.game.boat.rodTip.x;
      this.y = this.game.boat.rodTip.y;
      return;
    }

    if (this.state === 'casting') {
      this.flight += dt;
      const t = clamp(this.flight / this.flightDuration, 0, 1);
      const arc = Math.sin(t * Math.PI) * 90;
      this.x = lerp(this.startX, this.targetX, easeOutCubic(t));
      this.y = lerp(this.startY, this.targetY, t) - arc;
      if (t >= 1) {
        this.state = 'water';
      }
      return;
    }

    if (this.state === 'water') {
      this.y = this.targetY + Math.sin(time * 3.6) * 4;
      if (input.reelDown) {
        this.retractWithoutFish(dt);
      }
      return;
    }

    if (this.state === 'hooked' && this.hookedFish) {
      this.updateHooked(dt, time, input);
    }
  }

  retractWithoutFish(dt) {
    this.targetY -= dt * 150;
    this.x += (this.game.boat.rodTip.x - this.x) * dt * 1.25;
    if (this.targetY <= this.game.surfaceY + 20) {
      this.state = 'ready';
      this.targetY = this.game.boat.rodTip.y;
      this.x = this.game.boat.rodTip.x;
      this.y = this.game.boat.rodTip.y;
    }
  }

  updateHooked(dt, time, input) {
    const fish = this.hookedFish;
    const rod = this.game.boat.rodTip;
    const toRodX = rod.x - this.x;
    const toRodY = rod.y - this.y;
    const distance = Math.hypot(toRodX, toRodY);
    const reelFactor = input.reelDown ? CONFIG.reelSpeed / fish.resistance : 0;
    const fishPull = fish.pullStrength;
    const towardX = distance > 0 ? toRodX / distance : 0;
    const towardY = distance > 0 ? toRodY / distance : 0;

    if (input.reelDown) {
      this.x += towardX * reelFactor * dt;
      this.y += towardY * reelFactor * dt;
      this.tension += dt * (CONFIG.escapeRules.tensionBuild + fishPull * 0.28);
    } else {
      this.x += Math.sin(time * 8) * dt * 12;
      this.y += Math.sin(time * 4.2) * dt * 8;
      this.tension -= dt * CONFIG.escapeRules.tensionRelease;
      this.slackTimer += dt;
    }

    this.x -= towardX * fishPull * dt * 0.3;
    this.y += (Math.sin(time * 7 + fish.pullStrength) * 12 + fishPull * 0.18) * dt;
    this.tension -= dt * 10;

    if (this.tension > CONFIG.escapeRules.maxTension) {
      this.slackTimer += dt * 0.7;
      this.tension += dt * CONFIG.escapeRules.tooHighPenalty;
    }

    this.tension = clamp(this.tension, 0, CONFIG.escapeRules.maxTension + 35);

    if (distance < 42) {
      this.game.catchFish(fish);
      this.reset();
      return;
    }

    if (this.slackTimer >= CONFIG.escapeRules.slackTimeLimit || this.tension >= CONFIG.escapeRules.maxTension + 15) {
      this.game.escapeFish(fish);
      this.hookedFish = null;
      this.state = 'water';
      this.tension = 0;
      this.slackTimer = 0;
      fish.hooked = false;
      fish.pendingHook = false;
      fish.direction *= -1;
      fish.speed = fish.baseSpeed * 1.15;
    }
  }

  hookY() {
    return this.y + 14;
  }

  draw(ctx, rodTip, time) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.78)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(rodTip.x, rodTip.y);
    ctx.lineTo(this.x, this.y);
    ctx.stroke();

    if (this.state !== 'ready') {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(this.x, this.y, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(this.x, this.y - 3, 9, Math.PI, 0);
      ctx.fill();

      ctx.strokeStyle = '#dbeafe';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(this.x, this.y + 8);
      ctx.lineTo(this.x, this.hookY());
      ctx.stroke();

      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.beginPath();
      ctx.arc(this.x, this.y + 2, 14 + Math.sin(time * 5) * 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

class UI {
  constructor(game) {
    this.game = game;
  }

  draw(ctx) {
    const game = this.game;
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.56)';
    roundRect(ctx, 18, 16, 170, 88, 14);
    ctx.fill();
    roundRect(ctx, game.width - 186, 16, 168, 88, 14);
    ctx.fill();
    roundRect(ctx, game.width * 0.5 - 110, 16, 220, 64, 14);
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 28px Arial';
    ctx.fillText(`Score: ${game.score}`, 30, 50);
    ctx.font = 'bold 22px Arial';
    ctx.fillText(`Fish: ${game.fishCaught}`, 30, 82);

    ctx.font = 'bold 30px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(`Time: ${Math.ceil(game.timeRemaining)}`, game.width - 100, 58);

    ctx.font = '18px Arial';
    ctx.fillText(game.paused ? 'Paused' : 'Catch before time ends!', game.width * 0.5, 56);
    ctx.textAlign = 'left';

    ctx.font = '16px Arial';
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.fillText('Hold mouse / Space to cast • Hold R to reel • P / Esc to pause', 20, game.height - 20);

    if (game.chargePower > 0 && game.bobber.canChargeCast() && !game.gameOver) {
      this.drawPowerMeter(ctx, game.chargePower);
    }

    if (game.bobber.state === 'hooked') {
      this.drawTensionMeter(ctx, game.bobber.tension);
    }

    for (const feedback of game.feedbacks) {
      ctx.save();
      ctx.globalAlpha = feedback.alpha;
      ctx.fillStyle = feedback.color;
      ctx.font = 'bold 24px Arial';
      ctx.textAlign = 'center';
      ctx.fillText(feedback.text, feedback.x, feedback.y);
      ctx.restore();
    }

    if (game.gameOver) {
      this.drawGameOver(ctx);
    }

    ctx.restore();
  }

  drawPowerMeter(ctx, power) {
    const width = 220;
    const x = this.game.width * 0.5 - width / 2;
    const y = this.game.height - 62;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    roundRect(ctx, x, y, width, 18, 9);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    roundRect(ctx, x + 3, y + 3, (width - 6) * (power / 100), 12, 6);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.font = '14px Arial';
    ctx.fillText(`Cast Power ${Math.round(power)}%`, x, y - 8);
  }

  drawTensionMeter(ctx, tension) {
    const width = 180;
    const x = this.game.width - 220;
    const y = 116;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    roundRect(ctx, x, y, width, 18, 9);
    ctx.fill();
    const ratio = clamp(tension / CONFIG.escapeRules.maxTension, 0, 1);
    ctx.fillStyle = ratio > 0.72 ? '#ef4444' : '#facc15';
    roundRect(ctx, x + 3, y + 3, (width - 6) * ratio, 12, 6);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.font = '14px Arial';
    ctx.fillText('Line Tension', x, y - 8);
  }

  drawGameOver(ctx) {
    const game = this.game;
    const box = { x: game.width * 0.5 - 180, y: game.height * 0.5 - 120, w: 360, h: 240 };
    ctx.fillStyle = 'rgba(2, 6, 23, 0.88)';
    roundRect(ctx, box.x, box.y, box.w, box.h, 18);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.font = 'bold 34px Arial';
    ctx.fillText('Round Over', game.width * 0.5, box.y + 52);
    ctx.font = '22px Arial';
    ctx.fillText(`Fish Collected: ${game.fishCaught}`, game.width * 0.5, box.y + 98);
    ctx.fillText(`Score: ${game.score}`, game.width * 0.5, box.y + 132);
    ctx.fillText(`Best Score: ${game.bestScore}`, game.width * 0.5, box.y + 166);

    game.playAgainButton = {
      x: game.width * 0.5 - 78,
      y: box.y + 186,
      w: 156,
      h: 38,
    };

    ctx.fillStyle = '#38bdf8';
    roundRect(ctx, game.playAgainButton.x, game.playAgainButton.y, game.playAgainButton.w, game.playAgainButton.h, 10);
    ctx.fill();
    ctx.fillStyle = '#082f49';
    ctx.font = 'bold 20px Arial';
    ctx.fillText('Play Again', game.width * 0.5, game.playAgainButton.y + 26);
    ctx.textAlign = 'left';
  }
}

class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = canvas.width;
    this.height = canvas.height;
    this.surfaceY = 190;
    this.input = new Input(canvas);
    this.audio = new AudioController();
    this.boat = new Boat(this);
    this.bobber = new Bobber(this);
    this.ui = new UI(this);
    this.lastTime = 0;
    this.accumulator = 0;
    this.fixedStep = 1 / 120;
    this.playAgainButton = null;
    this.bestScore = Number(localStorage.getItem('fishingPrototypeBestScore') || 0);
    this.attachCanvasEvents();
    this.reset();
  }

  reset() {
    this.timeRemaining = CONFIG.roundTimeSeconds;
    this.score = 0;
    this.fishCaught = 0;
    this.fishes = [];
    this.feedbacks = [];
    this.bubbles = [];
    this.chargePower = 0;
    this.spawnTimer = 0.1;
    this.paused = false;
    this.gameOver = false;
    this.elapsed = 0;
    this.playAgainButton = null;
    this.bobber.reset();
    this.seedBubbles();
  }

  seedBubbles() {
    for (let i = 0; i < 28; i += 1) {
      this.bubbles.push(this.createBubble(true));
    }
  }

  createBubble(initial = false) {
    return {
      x: Math.random() * this.width,
      y: initial ? randomRange(this.surfaceY + 10, this.height + 40) : this.height + randomRange(10, 70),
      radius: randomRange(1, 3.4),
      speed: randomRange(18, 42),
      drift: randomRange(-8, 8),
      alpha: randomRange(0.15, 0.4),
    };
  }

  attachCanvasEvents() {
    this.canvas.addEventListener('click', (event) => {
      if (!this.gameOver || !this.playAgainButton) return;
      const rect = this.canvas.getBoundingClientRect();
      const scaleX = this.canvas.width / rect.width;
      const scaleY = this.canvas.height / rect.height;
      const x = (event.clientX - rect.left) * scaleX;
      const y = (event.clientY - rect.top) * scaleY;
      const button = this.playAgainButton;
      if (x >= button.x && x <= button.x + button.w && y >= button.y && y <= button.y + button.h) {
        this.reset();
      }
    });
  }

  onFishHooked(fish) {
    if (this.bobber.state === 'hooked') return;
    for (const other of this.fishes) {
      if (other !== fish) {
        other.pendingHook = false;
      }
    }
    this.bobber.attachFish(fish);
    this.addFeedback('Hooked!', fish.x, fish.y - 20, '#fde68a');
  }

  catchFish(fish) {
    fish.dead = true;
    this.score += CONFIG.scoring[fish.type];
    this.fishCaught += 1;
    this.addFeedback(`Caught +${CONFIG.scoring[fish.type]}`, this.boat.x + 40, this.boat.y - 60, '#86efac');
    this.audio.catchFish();
  }

  escapeFish(fish) {
    this.addFeedback('Escaped!', fish.x, fish.y - 24, '#fca5a5');
    this.audio.escapeFish();
  }

  addFeedback(text, x, y, color) {
    this.feedbacks.push({ text, x, y, color, life: 1.2, alpha: 1 });
  }

  spawnFish() {
    const roll = Math.random();
    const type = roll < 0.48 ? 'small' : roll < 0.82 ? 'medium' : 'big';
    this.fishes.push(new Fish(this, type));
  }

  update(dt) {
    if (this.input.consumePauseToggle() && !this.gameOver) {
      this.paused = !this.paused;
    }
    if (this.paused) return;

    this.elapsed += dt;
    this.boat.update(this.elapsed);

    if (this.gameOver) {
      return;
    }

    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.timeRemaining <= 0) {
      this.endRound();
      return;
    }

    if (this.input.pointerDown && this.bobber.canChargeCast()) {
      this.chargePower = clamp(this.chargePower + CONFIG.castChargeRate * dt, 0, CONFIG.maxCastPower);
    }

    if (this.input.consumeCastRelease() && this.bobber.canChargeCast()) {
      const power = Math.max(15, this.chargePower || 18);
      this.bobber.beginCast(power);
      this.chargePower = 0;
    }

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.fishes.length < CONFIG.maxFish) {
      this.spawnTimer = CONFIG.fishSpawnRate * randomRange(0.72, 1.22);
      this.spawnFish();
    }

    this.bobber.update(dt, this.elapsed, this.input);
    for (const fish of this.fishes) {
      fish.update(dt, this.bobber);
    }
    this.fishes = this.fishes.filter((fish) => !fish.dead);

    for (const bubble of this.bubbles) {
      bubble.y -= bubble.speed * dt;
      bubble.x += Math.sin(this.elapsed + bubble.y * 0.03) * dt * bubble.drift;
      if (bubble.y < this.surfaceY + 4) {
        Object.assign(bubble, this.createBubble());
      }
    }

    for (const feedback of this.feedbacks) {
      feedback.life -= dt;
      feedback.y -= dt * 24;
      feedback.alpha = clamp(feedback.life / 1.2, 0, 1);
    }
    this.feedbacks = this.feedbacks.filter((feedback) => feedback.life > 0);
  }

  endRound() {
    this.gameOver = true;
    this.paused = false;
    this.chargePower = 0;
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      localStorage.setItem('fishingPrototypeBestScore', String(this.bestScore));
    }
  }

  drawBackground() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    const skyGradient = ctx.createLinearGradient(0, 0, 0, this.surfaceY);
    skyGradient.addColorStop(0, '#8ed6ff');
    skyGradient.addColorStop(1, '#dff4ff');
    ctx.fillStyle = skyGradient;
    ctx.fillRect(0, 0, this.width, this.surfaceY);

    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.arc(810, 84, 34, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    this.drawCloud(144, 72, 0.9);
    this.drawCloud(328, 108, 1.15);
    this.drawCloud(708, 130, 1.05);

    const waterGradient = ctx.createLinearGradient(0, this.surfaceY, 0, this.height);
    waterGradient.addColorStop(0, '#2563eb');
    waterGradient.addColorStop(1, '#082f49');
    ctx.fillStyle = waterGradient;
    ctx.fillRect(0, this.surfaceY, this.width, this.height - this.surfaceY);

    ctx.fillStyle = 'rgba(7, 89, 133, 0.25)';
    ctx.fillRect(0, this.surfaceY, this.width, this.height - this.surfaceY);

    this.drawWaves();
    this.drawBubbles();
  }

  drawCloud(x, y, scale) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, Math.PI * 2);
    ctx.arc(24, -10, 24, 0, Math.PI * 2);
    ctx.arc(54, 0, 20, 0, Math.PI * 2);
    ctx.arc(28, 10, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawWaves() {
    const ctx = this.ctx;
    const time = this.elapsed;
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = 0; x <= this.width; x += 14) {
      const y = this.surfaceY + Math.sin(x * 0.025 + time * 2.2) * 4 + Math.sin(x * 0.04 + time * 1.4) * 2;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  drawBubbles() {
    const ctx = this.ctx;
    for (const bubble of this.bubbles) {
      ctx.fillStyle = `rgba(191, 219, 254, ${bubble.alpha})`;
      ctx.beginPath();
      ctx.arc(bubble.x, bubble.y, bubble.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  draw() {
    this.drawBackground();
    for (const fish of this.fishes) {
      fish.draw(this.ctx);
    }
    this.boat.draw(this.ctx, this.elapsed);
    this.bobber.draw(this.ctx, this.boat.rodTip, this.elapsed);
    this.ui.draw(this.ctx);
  }

  frame = (timestamp) => {
    if (!this.lastTime) this.lastTime = timestamp;
    let delta = (timestamp - this.lastTime) / 1000;
    this.lastTime = timestamp;
    delta = Math.min(delta, 0.1);
    this.accumulator += delta;

    while (this.accumulator >= this.fixedStep) {
      this.update(this.fixedStep);
      this.accumulator -= this.fixedStep;
    }

    this.draw();
    requestAnimationFrame(this.frame);
  };

  start() {
    requestAnimationFrame(this.frame);
  }
}

function randomRange(min, max) {
  return min + Math.random() * (max - min);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function roundRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

const canvas = document.getElementById('gameCanvas');
const game = new Game(canvas);
game.start();
