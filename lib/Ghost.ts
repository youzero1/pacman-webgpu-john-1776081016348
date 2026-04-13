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
  private scatterTimer: number = 0;
  private scatterDuration: number = 7000;
  private chaseDuration: number = 20000;
  private inHouse: boolean;
  private houseTimer: number;
  private houseDelay: number;
  // Sub-pixel accumulator for smooth movement
  private accumulator: number = 0;

  constructor(x: number, y: number, color: string, name: string, maze: number[][]) {
    this.x = x;
    this.y = y;
    this.color = color;
    this.name = name;
    this.maze = maze;
    this.direction = { x: 0, y: -1 };
    this.mode = 'scatter';
    this.speed = 80; // pixels per second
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
        // Teleport to just above ghost house exit
        this.x = 13.5 * CELL_SIZE;
        this.y = 11 * CELL_SIZE + CELL_SIZE / 2;
        this.direction = { x: 0, y: -1 };
      } else {
        // Bounce in house
        this.y += Math.sin(this.houseTimer * 0.003) * 0.5;
        return;
      }
    }

    if (this.mode === 'eaten') {
      this.speed = 160;
      // Return to ghost house by moving toward home
      const homeX = 13.5 * CELL_SIZE;
      const homeY = 14 * CELL_SIZE + CELL_SIZE / 2;
      const dx = homeX - this.x;
      const dy = homeY - this.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < 4) {
        this.x = homeX;
        this.y = homeY;
        this.mode = 'scatter';
        this.speed = 80;
        this.direction = { x: 0, y: -1 };
        return;
      }
      this.x += (dx / dist) * this.speed * (delta / 1000);
      this.y += (dy / dist) * this.speed * (delta / 1000);
      return;
    }

    // Speed based on mode
    if (this.mode === 'frightened') {
      this.speed = 50;
    } else {
      this.speed = 80;
    }

    // Mode switching (scatter <-> chase)
    if (this.mode === 'scatter' || this.mode === 'chase') {
      this.scatterTimer += delta;
      if (this.mode === 'scatter' && this.scatterTimer > this.scatterDuration) {
        this.mode = 'chase';
        this.scatterTimer = 0;
      } else if (this.mode === 'chase' && this.scatterTimer > this.chaseDuration) {
        this.mode = 'scatter';
        this.scatterTimer = 0;
      }
    }

    // Accumulate movement distance
    this.accumulator += this.speed * (delta / 1000);

    // Move one cell at a time when accumulator >= CELL_SIZE
    while (this.accumulator >= CELL_SIZE) {
      this.accumulator -= CELL_SIZE;
      this.moveOneCell(pacX, pacY);
    }
  }

  private moveOneCell(pacX: number, pacY: number) {
    // Current grid position (ghosts are always snapped to grid in this model)
    const col = Math.round(this.x / CELL_SIZE);
    const row = Math.round(this.y / CELL_SIZE);

    // Choose direction at this cell
    const nextDir = this.chooseDirection(row, col, pacX, pacY);
    this.direction = nextDir;

    const newCol = col + nextDir.x;
    const newRow = row + nextDir.y;

    // Handle tunnel wrap
    if (newRow >= 0 && newRow < ROWS) {
      if (newCol < 0) {
        this.x = (COLS - 1) * CELL_SIZE;
        this.y = newRow * CELL_SIZE;
        return;
      }
      if (newCol >= COLS) {
        this.x = 0;
        this.y = newRow * CELL_SIZE;
        return;
      }
    }

    // Safety: don't move into a wall
    if (
      newRow >= 0 && newRow < ROWS &&
      newCol >= 0 && newCol < COLS &&
      this.maze[newRow][newCol] !== 1
    ) {
      this.x = newCol * CELL_SIZE;
      this.y = newRow * CELL_SIZE;
    }
    // If we can't move (shouldn't happen if chooseDirection is correct), stay put
  }

  private chooseDirection(row: number, col: number, pacX: number, pacY: number): { x: number; y: number } {
    const directions = [
      { x: 0, y: -1 },
      { x: 0, y: 1 },
      { x: -1, y: 0 },
      { x: 1, y: 0 },
    ];

    // Ghosts cannot reverse direction (unless it's the only option)
    const opposite = { x: -this.direction.x, y: -this.direction.y };

    const available = directions.filter(d => {
      // Exclude reverse
      if (d.x === opposite.x && d.y === opposite.y) return false;

      const nr = row + d.y;
      const nc = col + d.x;

      // Allow tunnel exits
      if (nr >= 0 && nr < ROWS && (nc < 0 || nc >= COLS)) return true;

      if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) return false;

      // Ghosts cannot pass through walls or the ghost door (cell type 4)
      // except when in 'eaten' mode (handled separately)
      const cell = this.maze[nr][nc];
      return cell !== 1 && cell !== 4;
    });

    // If no available directions, allow reverse
    if (available.length === 0) {
      // Try reverse
      const nr = row + opposite.y;
      const nc = col + opposite.x;
      if (
        nr >= 0 && nr < ROWS &&
        nc >= 0 && nc < COLS &&
        this.maze[nr][nc] !== 1
      ) {
        return opposite;
      }
      // Truly stuck — don't move
      return { x: 0, y: 0 };
    }

    if (this.mode === 'frightened') {
      return available[Math.floor(Math.random() * available.length)];
    }

    // Target position
    let targetX = pacX;
    let targetY = pacY;

    if (this.mode === 'scatter') {
      switch (this.name) {
        case 'blinky': targetX = COLS * CELL_SIZE; targetY = 0; break;
        case 'pinky':  targetX = 0;                targetY = 0; break;
        case 'inky':   targetX = COLS * CELL_SIZE; targetY = ROWS * CELL_SIZE; break;
        case 'clyde':  targetX = 0;                targetY = ROWS * CELL_SIZE; break;
      }
    }

    // Choose direction closest to target
    let bestDir = available[0];
    let bestDist = Infinity;
    for (const d of available) {
      const nx = (col + d.x) * CELL_SIZE;
      const ny = (row + d.y) * CELL_SIZE;
      const dist = (nx - targetX) ** 2 + (ny - targetY) ** 2;
      if (dist < bestDist) {
        bestDist = dist;
        bestDir = d;
      }
    }
    return bestDir;
  }
}
