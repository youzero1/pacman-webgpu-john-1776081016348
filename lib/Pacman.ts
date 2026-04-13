import { CELL_SIZE, COLS, ROWS } from './maze';

export class Pacman {
  x: number;
  y: number;
  direction: { x: number; y: number };
  desiredDirection: { x: number; y: number };
  speed: number;
  animFrame: number;

  constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
    this.direction = { x: 1, y: 0 };
    this.desiredDirection = { x: 1, y: 0 };
    this.speed = 120; // pixels per second
    this.animFrame = 0;
  }

  setDesiredDirection(dx: number, dy: number) {
    this.desiredDirection = { x: dx, y: dy };
  }

  update(delta: number, maze: number[][]) {
    const dt = delta / 1000;
    this.animFrame += delta * 0.15;

    // Try desired direction first
    if (this.desiredDirection.x !== this.direction.x || this.desiredDirection.y !== this.direction.y) {
      if (this.canMove(this.desiredDirection, maze)) {
        this.direction = { ...this.desiredDirection };
      }
    }

    // Move in current direction
    if (this.canMove(this.direction, maze)) {
      this.x += this.direction.x * this.speed * dt;
      this.y += this.direction.y * this.speed * dt;
    } else {
      // Snap to grid
      this.snapToGrid();
    }
  }

  private canMove(dir: { x: number; y: number }, maze: number[][]): boolean {
    const nextX = this.x + dir.x * this.speed * 0.05;
    const nextY = this.y + dir.y * this.speed * 0.05;
    return this.isFreeAt(nextX, nextY, maze);
  }

  private isFreeAt(x: number, y: number, maze: number[][]): boolean {
    const margin = CELL_SIZE * 0.45;
    const checkPoints = [
      { x: x - margin, y: y - margin },
      { x: x + margin, y: y - margin },
      { x: x - margin, y: y + margin },
      { x: x + margin, y: y + margin },
    ];
    for (const pt of checkPoints) {
      const col = Math.floor(pt.x / CELL_SIZE);
      const row = Math.floor(pt.y / CELL_SIZE);
      if (row < 0 || row >= ROWS || col < 0 || col >= COLS) {
        // Allow tunnel
        if (row >= 0 && row < ROWS) continue;
        return false;
      }
      if (maze[row][col] === 1) return false;
    }
    return true;
  }

  private snapToGrid() {
    const col = Math.round(this.x / CELL_SIZE);
    const row = Math.round(this.y / CELL_SIZE);
    if (this.direction.x !== 0) {
      this.y = row * CELL_SIZE;
    } else if (this.direction.y !== 0) {
      this.x = col * CELL_SIZE;
    }
  }
}
