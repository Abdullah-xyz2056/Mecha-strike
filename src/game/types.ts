export interface Point {
  x: number;
  y: number;
}

export interface Entity {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  vx: number;
  vy: number;
  health: number;
  maxHealth: number;
  type: 'player' | 'enemy' | 'projectile' | 'coin' | 'particle';
}

export interface Player extends Entity {
  type: 'player';
  lives: number;
  coins: number;
  level: number;
  exp: number;
  nextLevelExp: number;
  isJumping: boolean;
  canShoot: boolean;
  lastShotTime: number;
  facing: 'left' | 'right';
  invulnerable: boolean;
  invulnerableTime: number;
  lastLevelUpTime: number;
  activePowerUps: {
    shield: number;
    rapidFire: number;
    highJump: number;
  };
}

export interface Enemy extends Entity {
  type: 'enemy';
  enemyType: 'scout' | 'warrior' | 'boss';
  behavior: 'patrol' | 'chase';
  damage: number;
}

export interface Projectile extends Entity {
  type: 'projectile';
  owner: 'player' | 'enemy';
  damage: number;
}

export interface Coin extends Entity {
  type: 'coin';
  value: number;
}

export interface Particle extends Entity {
  type: 'particle';
  color: string;
  life: number;
  maxLife: number;
  size: number;
}

export interface PowerUp extends Entity {
  type: 'particle'; // Reusing particle type for rendering or adding new one
  powerUpType: 'shield' | 'rapidFire' | 'highJump';
  duration: number;
}

export interface GameState {
  player: Player;
  enemies: Enemy[];
  projectiles: Projectile[];
  coins: Coin[];
  powerUps: PowerUp[];
  particles: Particle[];
  platforms: Platform[];
  currentLevel: number;
  isGameOver: boolean;
  isPaused: boolean;
  hasStarted: boolean;
  score: number;
  camera: { x: number; y: number };
}

export interface Platform {
  x: number;
  y: number;
  width: number;
  height: number;
  type: 'normal' | 'moving' | 'hazard';
}
