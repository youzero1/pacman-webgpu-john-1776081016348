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
    this.direction = { x: 0, y: 0 };
    this.desiredDirection = { x: 0, y: 0 };
    this.speed = 120; // pixels per second
    this.animFrame = 0;
  }

  setDesiredDirection(dx: number, dy: number) {
    this.desiredDirection = { x: dx, y: dy };
  }

  update(delta: number, maze: number[][]) {
    const dt = delta / 1000;
    this.animFrame += delta * 0.15;

    // Try to switch to desired direction if it's passable
    if (
      (this.desiredDirection.x !== 0 || this.desiredDirection.y !== 0) &&
      (this.desiredDirection.x !== this.direction.x || this.desiredDirection.y !== this.direction.y)
    ) {
      if (this.canTurn(this.desiredDirection, maze)) {
        this.direction = { ...this.desiredDirection };
      }
    }

    // Move in current direction if possible
    if (this.direction.x !== 0 || this.direction.y !== 0) {
      const newX = this.x + this.direction.x * this.speed * dt;
      const newY = this.y + this.direction.y * this.speed * dt;

      if (this.isFreeAt(newX, newY, maze)) {
        this.x = newX;
        this.y = newY;
      } else {
        // Snap to nearest grid center so we don't get stuck mid-cell
        this.snapToGrid(this.direction);
      }
    }
  }

  // canTurn: we can switch directions only when we are close enough to a grid center
  private canTurn(dir: { x: number; y: number }, maze: number[][]): boolean {
    // Find nearest grid center
    const col = Math.round(this.x / CELL_SIZE);
    const row = Math.round(this.y / CELL_SIZE);
    const centerX = col * CELL_SIZE;
    const centerY = row * CELL_SIZE;

    // Allow turning only within a tolerance of the center
    const tolerance = CELL_SIZE * 0.45;
    if (Math.abs(this.x - centerX) > tolerance || Math.abs(this.y - centerY) > tolerance) {
      return false;
    }

    // Check if the target cell in the desired direction is free
    const targetCol = col + dir.x;
    const targetRow = row + dir.y;
    if (targetRow < 0 || targetRow >= ROWS || targetCol < 0 || targetCol >= COLS) {
      // Tunnel rows — allow
      return true;
    }
    return maze[targetRow][targetCol] !== 1;
  }

  private isFreeAt(x: number, y: number, maze: number[][]): boolean {
    const margin = CELL_SIZE * 0.4;
    const checkPoints = [
      { x: x - margin, y: y - margin },
      { x: x + margin, y: y - margin },
      { x: x - margin, y: y + margin },
      { x: x + margin, y: y + margin },
    ];
    for (const pt of checkPoints) {
      // Handle horizontal tunnel wrap
      const px = ((pt.x % (COLS * CELL_SIZE)) + COLS * CELL_SIZE) % (COLS * CELL_SIZE);
      const col = Math.floor(px / CELL_SIZE);
      const row = Math.floor(pt.y / CELL_SIZE);
      if (row < 0 || row >= ROWS) return false;
      if (col < 0 || col >= COLS) return false;
      if (maze[row][col] === 1) return false;
    }
    return true;
  }

  private snapToGrid(dir: { x: number; y: number }) {
    if (dir.x !== 0) {
      // Moving horizontally — snap Y to nearest row center
      const row = Math.round(this.y / CELL_SIZE);
      this.y = row * CELL_SIZE;
    } else if (dir.y !== 0) {
      // Moving vertically — snap X to nearest col center
      const col = Math.round(this.x / CELL_SIZE);
      this.x = col * CELL_SIZE;
    }
  }
}
