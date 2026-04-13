import { CELL_SIZE, COLS, ROWS } from './maze';

export type GhostMode = 'chase' | 'scatter' | 'frightened' | 'eaten';

export class Ghost {
  x: number;
  y: number;
  color: string;
  name: string;
  direction: { x: number; y: number };
  mode: GhostMode;
  speed: number;
  private maze: number[][];
  private moveTimer: number = 0;
  private scatterTimer: number = 0;
  private scatterDuration: number = 7000;
  private chaseDuration: number = 20000;
  private inHouse: boolean;
  private houseTimer: number;
  private houseDelay: number;

  constructor(x: number, y: number, color: string, name: string, maze: number[][]) {
    this.x = x;
    this.y = y;
    this.color = color;
    this.name = name;
    this.maze = maze;
    this.direction = { x: 0, y: -1 };
    this.mode = 'scatter';
    this.speed = 100;
    this.inHouse = name !== 'blinky';
    this.houseDelay = name === 'pinky' ? 2000 : name === 'inky' ? 4000 : name === 'clyde' ? 6000 : 0;
    this.houseTimer = 0;
  }

  update(delta: number, maze: number[][], pacX: number, pacY: number) {
    this.maze = maze;

    if (this.inHouse) {
      this.houseTimer += delta;
      if (this.houseTimer >= this.houseDelay) {
        this.inHouse = false;
        // Move to exit
        this.x = 13.5 * CELL_SIZE;
        this.y = 11 * CELL_SIZE + CELL_SIZE / 2;
      } else {
        // Bounce in house
        this.y += (Math.sin(this.houseTimer * 0.003) * 0.5);
        return;
      }
    }

    if (this.mode === 'eaten') {
      this.speed = 200;
      // Return to ghost house
      const homeX = 13.5 * CELL_SIZE;
      const homeY = 14 * CELL_SIZE + CELL_SIZE / 2;
      const dx = homeX - this.x;
      const dy = homeY - this.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < 5) {
        this.mode = 'scatter';
        this.speed = 100;
        return;
      }
      this.x += (dx / dist) * this.speed * (delta / 1000);
      this.y += (dy / dist) * this.speed * (delta / 1000);
      return;
    }

    if (this.mode === 'frightened') {
      this.speed = 60;
    } else {
      this.speed = 100;
    }

    this.scatterTimer += delta;
    if (this.mode === 'scatter' && this.scatterTimer > this.scatterDuration) {
      this.mode = 'chase';
      this.scatterTimer = 0;
    } else if (this.mode === 'chase' && this.scatterTimer > this.chaseDuration) {
      this.mode = 'scatter';
      this.scatterTimer = 0;
    }

    this.moveTimer += delta;
    const moveInterval = 1000 / (this.speed / CELL_SIZE);
    if (this.moveTimer < moveInterval) return;
    this.moveTimer -= moveInterval;

    // Choose next direction at intersections
    const col = Math.round(this.x / CELL_SIZE);
    const row = Math.round(this.y / CELL_SIZE);

    // Snap to grid center
    const snapX = col * CELL_SIZE;
    const snapY = row * CELL_SIZE;
    const distFromCenter = Math.abs(this.x - snapX) + Math.abs(this.y - snapY);

    if (distFromCenter < 4) {
      this.x = snapX;
      this.y = snapY;
      const nextDir = this.chooseDirection(row, col, pacX, pacY);
      this.direction = nextDir;
    }

    const nx = this.x + this.direction.x * CELL_SIZE;
    const ny = this.y + this.direction.y * CELL_SIZE;
    const nc = Math.round(nx / CELL_SIZE);
    const nr = Math.round(ny / CELL_SIZE);

    if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && maze[nr][nc] !== 1) {
      this.x += this.direction.x * (this.speed * (moveInterval / 1000));
      this.y += this.direction.y * (this.speed * (moveInterval / 1000));
    } else {
      const fallback = this.chooseDirection(row, col, pacX, pacY);
      this.direction = fallback;
    }
  }

  private chooseDirection(row: number, col: number, pacX: number, pacY: number): { x: number; y: number } {
    const directions = [
      { x: 0, y: -1 },
      { x: 0, y: 1 },
      { x: -1, y: 0 },
      { x: 1, y: 0 },
    ];

    // Exclude reverse direction (unless no other option)
    const opposite = { x: -this.direction.x, y: -this.direction.y };
    const available = directions.filter(d => {
      if (d.x === opposite.x && d.y === opposite.y) return false;
      const nr = row + d.y;
      const nc = col + d.x;
      if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) return true; // tunnel
      return this.maze[nr][nc] !== 1 && this.maze[nr][nc] !== 4;
    });

    if (available.length === 0) return opposite;

    if (this.mode === 'frightened') {
      return available[Math.floor(Math.random() * available.length)];
    }

    // Target position
    let targetX = pacX;
    let targetY = pacY;

    if (this.mode === 'scatter') {
      // Each ghost has a corner
      switch (this.name) {
        case 'blinky': targetX = COLS * CELL_SIZE; targetY = 0; break;
        case 'pinky': targetX = 0; targetY = 0; break;
        case 'inky': targetX = COLS * CELL_SIZE; targetY = ROWS * CELL_SIZE; break;
        case 'clyde': targetX = 0; targetY = ROWS * CELL_SIZE; break;
      }
    }

    // Choose direction closest to target
    let bestDir = available[0];
    let bestDist = Infinity;
    for (const d of available) {
      const nx = (col + d.x) * CELL_SIZE;
      const ny = (row + d.y) * CELL_SIZE;
      const dist = Math.sqrt((nx - targetX) ** 2 + (ny - targetY) ** 2);
      if (dist < bestDist) {
        bestDist = dist;
        bestDir = d;
      }
    }
    return bestDir;
  }
}
