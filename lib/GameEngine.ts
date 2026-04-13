import { MAZE_LAYOUT, CELL_SIZE, COLS, ROWS } from './maze';
import { Pacman } from './Pacman';
import { Ghost } from './Ghost';

export type GameState = 'idle' | 'playing' | 'paused' | 'gameover' | 'win';

export interface GameCallbacks {
  onScoreChange: (score: number) => void;
  onLivesChange: (lives: number) => void;
  onStateChange: (state: GameState) => void;
  onLevelChange: (level: number) => void;
}

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: GameCallbacks;
  private animationId: number = 0;
  private state: GameState = 'idle';
  private score: number = 0;
  private lives: number = 3;
  private level: number = 1;
  private dots: { x: number; y: number; eaten: boolean; isPower: boolean }[] = [];
  private pacman: Pacman;
  private ghosts: Ghost[] = [];
  private lastTime: number = 0;
  private frightenedTimer: number = 0;
  private frightenedDuration: number = 8000;
  private ghostEatenScore: number = 200;
  private keyState: { [key: string]: boolean } = {};
  private directionQueue: { x: number; y: number } | null = null;
  private maze: number[][];
  private totalDots: number = 0;
  private dotsEaten: number = 0;
  private flashTimer: number = 0;
  private readyTimer: number = 0;
  private isReady: boolean = false;

  constructor(canvas: HTMLCanvasElement, callbacks: GameCallbacks) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not get 2D context');
    this.ctx = ctx;
    this.callbacks = callbacks;
    this.maze = MAZE_LAYOUT.map(row => [...row]);
    this.pacman = new Pacman(13.5 * CELL_SIZE, 23 * CELL_SIZE + CELL_SIZE / 2);
    this.initDots();
    this.initGhosts();
    this.setupKeyListeners();
    this.drawIdleScreen();
  }

  private initDots() {
    this.dots = [];
    this.totalDots = 0;
    this.dotsEaten = 0;
    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        if (this.maze[row][col] === 2) {
          this.dots.push({ x: col * CELL_SIZE + CELL_SIZE / 2, y: row * CELL_SIZE + CELL_SIZE / 2, eaten: false, isPower: false });
          this.totalDots++;
        } else if (this.maze[row][col] === 3) {
          this.dots.push({ x: col * CELL_SIZE + CELL_SIZE / 2, y: row * CELL_SIZE + CELL_SIZE / 2, eaten: false, isPower: true });
          this.totalDots++;
        }
      }
    }
  }

  private initGhosts() {
    const ghostConfigs = [
      { x: 13.5 * CELL_SIZE, y: 11 * CELL_SIZE + CELL_SIZE / 2, color: '#FF0000', name: 'blinky' },
      { x: 11.5 * CELL_SIZE, y: 14 * CELL_SIZE + CELL_SIZE / 2, color: '#FFB8FF', name: 'pinky' },
      { x: 13.5 * CELL_SIZE, y: 14 * CELL_SIZE + CELL_SIZE / 2, color: '#00FFFF', name: 'inky' },
      { x: 15.5 * CELL_SIZE, y: 14 * CELL_SIZE + CELL_SIZE / 2, color: '#FFB852', name: 'clyde' },
    ];
    this.ghosts = ghostConfigs.map(cfg => new Ghost(cfg.x, cfg.y, cfg.color, cfg.name, this.maze));
  }

  private setupKeyListeners() {
    const handleKeyDown = (e: KeyboardEvent) => {
      this.keyState[e.key] = true;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd', 'W', 'A', 'S', 'D'].includes(e.key)) {
        e.preventDefault();
        const dir = this.keyToDir(e.key);
        if (dir) this.directionQueue = dir;
      }
      if (e.key === 'p' || e.key === 'P') {
        if (this.state === 'playing' || this.state === 'paused') this.togglePause();
      }
      if (e.key === 'r' || e.key === 'R') {
        if (this.state !== 'idle') this.restartGame();
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      this.keyState[e.key] = false;
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    (this as unknown as { _keyDown: (e: KeyboardEvent) => void })._keyDown = handleKeyDown;
    (this as unknown as { _keyUp: (e: KeyboardEvent) => void })._keyUp = handleKeyUp;
  }

  private keyToDir(key: string): { x: number; y: number } | null {
    switch (key) {
      case 'ArrowUp': case 'w': case 'W': return { x: 0, y: -1 };
      case 'ArrowDown': case 's': case 'S': return { x: 0, y: 1 };
      case 'ArrowLeft': case 'a': case 'A': return { x: -1, y: 0 };
      case 'ArrowRight': case 'd': case 'D': return { x: 1, y: 0 };
      default: return null;
    }
  }

  startGame() {
    this.state = 'playing';
    this.isReady = true;
    this.readyTimer = 2000;
    this.callbacks.onStateChange(this.state);
    this.lastTime = performance.now();
    this.loop(this.lastTime);
  }

  togglePause() {
    if (this.state === 'playing') {
      this.state = 'paused';
      cancelAnimationFrame(this.animationId);
    } else if (this.state === 'paused') {
      this.state = 'playing';
      this.lastTime = performance.now();
      this.loop(this.lastTime);
    }
    this.callbacks.onStateChange(this.state);
  }

  restartGame() {
    cancelAnimationFrame(this.animationId);
    this.score = 0;
    this.lives = 3;
    this.level = 1;
    this.frightenedTimer = 0;
    this.directionQueue = null;
    this.ghostEatenScore = 200;
    this.callbacks.onScoreChange(0);
    this.callbacks.onLivesChange(3);
    this.callbacks.onLevelChange(1);
    this.maze = MAZE_LAYOUT.map(row => [...row]);
    this.pacman = new Pacman(13.5 * CELL_SIZE, 23 * CELL_SIZE + CELL_SIZE / 2);
    this.initDots();
    this.initGhosts();
    this.state = 'playing';
    this.isReady = true;
    this.readyTimer = 2000;
    this.callbacks.onStateChange(this.state);
    this.lastTime = performance.now();
    this.loop(this.lastTime);
  }

  private loop(timestamp: number) {
    const delta = Math.min(timestamp - this.lastTime, 50);
    this.lastTime = timestamp;
    this.update(delta);
    this.render();
    if (this.state === 'playing') {
      this.animationId = requestAnimationFrame((t) => this.loop(t));
    }
  }

  private update(delta: number) {
    if (this.isReady) {
      this.readyTimer -= delta;
      if (this.readyTimer <= 0) this.isReady = false;
      return;
    }

    if (this.frightenedTimer > 0) {
      this.frightenedTimer -= delta;
      if (this.frightenedTimer <= 0) {
        this.frightenedTimer = 0;
        this.ghosts.forEach(g => { if (g.mode === 'frightened') g.mode = 'chase'; });
      }
    }

    if (this.directionQueue) {
      this.pacman.setDesiredDirection(this.directionQueue.x, this.directionQueue.y);
    }

    this.pacman.update(delta, this.maze);

    // Wrap around tunnel
    if (this.pacman.x < 0) this.pacman.x = COLS * CELL_SIZE;
    if (this.pacman.x > COLS * CELL_SIZE) this.pacman.x = 0;

    // Check dot collisions
    for (const dot of this.dots) {
      if (dot.eaten) continue;
      const dx = this.pacman.x - dot.x;
      const dy = this.pacman.y - dot.y;
      if (Math.sqrt(dx * dx + dy * dy) < CELL_SIZE * 0.6) {
        dot.eaten = true;
        this.dotsEaten++;
        if (dot.isPower) {
          this.score += 50;
          this.frightenedTimer = this.frightenedDuration;
          this.ghostEatenScore = 200;
          this.ghosts.forEach(g => {
            if (g.mode !== 'eaten') {
              g.mode = 'frightened';
              g.direction = { x: -g.direction.x, y: -g.direction.y };
            }
          });
        } else {
          this.score += 10;
        }
        this.callbacks.onScoreChange(this.score);

        if (this.dotsEaten >= this.totalDots) {
          this.state = 'win';
          cancelAnimationFrame(this.animationId);
          this.callbacks.onStateChange(this.state);
          return;
        }
      }
    }

    // Update ghosts
    this.ghosts.forEach(ghost => {
      ghost.update(delta, this.maze, this.pacman.x, this.pacman.y);
      // Wrap
      if (ghost.x < 0) ghost.x = COLS * CELL_SIZE;
      if (ghost.x > COLS * CELL_SIZE) ghost.x = 0;
    });

    // Check ghost collisions
    for (const ghost of this.ghosts) {
      const dx = this.pacman.x - ghost.x;
      const dy = this.pacman.y - ghost.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < CELL_SIZE * 0.8) {
        if (ghost.mode === 'frightened') {
          ghost.mode = 'eaten';
          this.score += this.ghostEatenScore;
          this.ghostEatenScore *= 2;
          this.callbacks.onScoreChange(this.score);
        } else if (ghost.mode === 'chase' || ghost.mode === 'scatter') {
          this.lives--;
          this.callbacks.onLivesChange(this.lives);
          if (this.lives <= 0) {
            this.state = 'gameover';
            cancelAnimationFrame(this.animationId);
            this.callbacks.onStateChange(this.state);
            return;
          } else {
            this.resetPositions();
          }
        }
      }
    }

    this.flashTimer += delta;
  }

  private resetPositions() {
    this.pacman = new Pacman(13.5 * CELL_SIZE, 23 * CELL_SIZE + CELL_SIZE / 2);
    this.directionQueue = null;
    this.isReady = true;
    this.readyTimer = 2000;
    this.initGhosts();
    this.frightenedTimer = 0;
  }

  private render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    this.drawMaze();
    this.drawDots();
    this.drawGhosts();
    this.drawPacman();

    if (this.isReady) {
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      ctx.fillStyle = '#FFD700';
      ctx.font = 'bold 28px Arial';
      ctx.textAlign = 'center';
      ctx.fillText('READY!', this.canvas.width / 2, this.canvas.height / 2);
    }
  }

  private drawIdleScreen() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.drawMaze();
    this.drawDots();
  }

  private drawMaze() {
    const ctx = this.ctx;
    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        const cell = MAZE_LAYOUT[row][col];
        if (cell === 1) {
          const x = col * CELL_SIZE;
          const y = row * CELL_SIZE;
          // Draw wall with gradient
          ctx.fillStyle = '#1a1aff';
          ctx.fillRect(x, y, CELL_SIZE, CELL_SIZE);
          // Inner wall
          ctx.fillStyle = '#0000aa';
          ctx.fillRect(x + 1, y + 1, CELL_SIZE - 2, CELL_SIZE - 2);
          // Blue glow on edges
          ctx.strokeStyle = '#4444ff';
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 0.5, y + 0.5, CELL_SIZE - 1, CELL_SIZE - 1);
        } else if (cell === 4) {
          // Ghost house door
          ctx.fillStyle = '#FFB8FF';
          ctx.fillRect(col * CELL_SIZE, row * CELL_SIZE + CELL_SIZE * 0.4, CELL_SIZE, CELL_SIZE * 0.2);
        }
      }
    }
  }

  private drawDots() {
    const ctx = this.ctx;
    const flash = Math.sin(this.flashTimer * 0.005) > 0;
    for (const dot of this.dots) {
      if (dot.eaten) continue;
      if (dot.isPower) {
        if (!flash) continue;
        const gradient = ctx.createRadialGradient(dot.x, dot.y, 0, dot.x, dot.y, 7);
        gradient.addColorStop(0, '#ffffff');
        gradient.addColorStop(0.5, '#ffcc00');
        gradient.addColorStop(1, 'rgba(255,200,0,0)');
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(dot.x, dot.y, 7, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#ffcc99';
        ctx.beginPath();
        ctx.arc(dot.x, dot.y, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private drawPacman() {
    const ctx = this.ctx;
    const p = this.pacman;
    const mouthAngle = Math.abs(Math.sin(p.animFrame * 0.2)) * 0.4;
    let rotation = 0;
    if (p.direction.x === 1) rotation = 0;
    else if (p.direction.x === -1) rotation = Math.PI;
    else if (p.direction.y === -1) rotation = -Math.PI / 2;
    else if (p.direction.y === 1) rotation = Math.PI / 2;

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(rotation);

    // Pacman body
    const gradient = ctx.createRadialGradient(-2, -2, 1, 0, 0, CELL_SIZE * 0.48);
    gradient.addColorStop(0, '#ffffa0');
    gradient.addColorStop(0.6, '#ffcc00');
    gradient.addColorStop(1, '#cc8800');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, CELL_SIZE * 0.48, mouthAngle, Math.PI * 2 - mouthAngle);
    ctx.closePath();
    ctx.fill();

    // Eye
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.arc(CELL_SIZE * 0.1, -CELL_SIZE * 0.25, CELL_SIZE * 0.07, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawGhosts() {
    const ctx = this.ctx;
    for (const ghost of this.ghosts) {
      this.drawGhost(ctx, ghost);
    }
  }

  private drawGhost(ctx: CanvasRenderingContext2D, ghost: Ghost) {
    const x = ghost.x;
    const y = ghost.y;
    const r = CELL_SIZE * 0.45;
    const flash = Math.sin(this.flashTimer * 0.01) > 0;

    let bodyColor = ghost.color;
    let eyeColor = '#fff';
    let pupilColor = '#00f';

    if (ghost.mode === 'frightened') {
      if (this.frightenedTimer < 2000 && flash) {
        bodyColor = '#ffffff';
      } else {
        bodyColor = '#2121de';
      }
      eyeColor = '#ff0000';
      pupilColor = '#ff0000';
    } else if (ghost.mode === 'eaten') {
      // Draw only eyes
      ctx.save();
      ctx.translate(x, y);
      this.drawGhostEyes(ctx, r, '#fff', '#00f');
      ctx.restore();
      return;
    }

    ctx.save();
    ctx.translate(x, y);

    // Ghost body
    const gradient = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 0, 0, 0, r * 1.2);
    gradient.addColorStop(0, this.lightenColor(bodyColor, 40));
    gradient.addColorStop(1, bodyColor);
    ctx.fillStyle = gradient;

    ctx.beginPath();
    ctx.arc(0, -r * 0.1, r, Math.PI, 0);
    // Skirt
    const skirtSegments = 4;
    const skirtWidth = (r * 2) / skirtSegments;
    const baseY = r * 0.9;
    ctx.lineTo(r, baseY);
    for (let i = 0; i < skirtSegments; i++) {
      const bx1 = r - i * skirtWidth;
      const bx2 = r - (i + 0.5) * skirtWidth;
      const bx3 = r - (i + 1) * skirtWidth;
      ctx.quadraticCurveTo(bx1, baseY, bx2, baseY + r * 0.3);
      ctx.quadraticCurveTo(bx3, baseY, bx3, baseY);
    }
    ctx.closePath();
    ctx.fill();

    this.drawGhostEyes(ctx, r, eyeColor, pupilColor);

    ctx.restore();
  }

  private drawGhostEyes(ctx: CanvasRenderingContext2D, r: number, eyeColor: string, pupilColor: string) {
    const eyeRadius = r * 0.28;
    const pupilRadius = r * 0.15;
    // Left eye
    ctx.fillStyle = eyeColor;
    ctx.beginPath();
    ctx.arc(-r * 0.35, -r * 0.2, eyeRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pupilColor;
    ctx.beginPath();
    ctx.arc(-r * 0.35 + 2, -r * 0.2 + 2, pupilRadius, 0, Math.PI * 2);
    ctx.fill();
    // Right eye
    ctx.fillStyle = eyeColor;
    ctx.beginPath();
    ctx.arc(r * 0.35, -r * 0.2, eyeRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pupilColor;
    ctx.beginPath();
    ctx.arc(r * 0.35 + 2, -r * 0.2 + 2, pupilRadius, 0, Math.PI * 2);
    ctx.fill();
  }

  private lightenColor(hex: string, amount: number): string {
    const num = parseInt(hex.replace('#', ''), 16);
    const r = Math.min(255, (num >> 16) + amount);
    const g = Math.min(255, ((num >> 8) & 0xff) + amount);
    const b = Math.min(255, (num & 0xff) + amount);
    return `rgb(${r},${g},${b})`;
  }

  destroy() {
    cancelAnimationFrame(this.animationId);
    const self = this as unknown as { _keyDown: (e: KeyboardEvent) => void; _keyUp: (e: KeyboardEvent) => void };
    if (self._keyDown) window.removeEventListener('keydown', self._keyDown);
    if (self._keyUp) window.removeEventListener('keyup', self._keyUp);
  }
}
