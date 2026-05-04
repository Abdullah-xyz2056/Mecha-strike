import { GameState, Player, Platform, Enemy, Coin, Projectile, Particle, PowerUp } from './types';

export const GRAVITY = 0.5;
export const JUMP_FORCE = -16;
export const MOVE_SPEED = 6;
export const FRICTION = 0.8;
export const CANVAS_WIDTH = 800;
export const CANVAS_HEIGHT = 600;

export const createInitialState = (): GameState => ({
  player: {
    id: 'player',
    x: 100,
    y: 400,
    width: 40,
    height: 60,
    vx: 0,
    vy: 0,
    health: 100,
    maxHealth: 100,
    type: 'player',
    lives: 3,
    coins: 0,
    level: 1,
    exp: 0,
    nextLevelExp: 100,
    isJumping: false,
    canShoot: true,
    lastShotTime: 0,
    facing: 'right',
    invulnerable: false,
    invulnerableTime: 0,
    lastLevelUpTime: 0,
    activePowerUps: {
      shield: 0,
      rapidFire: 0,
      highJump: 0,
    },
  },
  enemies: [],
  projectiles: [],
  coins: [],
  powerUps: [],
  particles: [],
  platforms: [],
  currentLevel: 1,
  isGameOver: false,
  isPaused: false,
  hasStarted: false,
  score: 0,
  camera: { x: 0, y: 0 },
});

export const generateLevel = (level: number): Platform[] => {
  const platforms: Platform[] = [
    { x: 0, y: 550, width: 2000, height: 50, type: 'normal' }, // Ground
    { x: 300, y: 400, width: 200, height: 20, type: 'normal' },
    { x: 600, y: 300, width: 200, height: 20, type: 'normal' },
    { x: 900, y: 400, width: 200, height: 20, type: 'normal' },
    { x: 1200, y: 250, width: 300, height: 20, type: 'normal' },
    { x: 1600, y: 400, width: 200, height: 20, type: 'normal' },
  ];

  if (level > 1) {
    platforms.push({ x: 400, y: 200, width: 100, height: 20, type: 'normal' });
    platforms.push({ x: 800, y: 150, width: 150, height: 20, type: 'normal' });
  }

  return platforms;
};

export const spawnEnemies = (level: number): Enemy[] => {
  const enemies: Enemy[] = [];
  for (let i = 0; i < 5 + level * 2; i++) {
    enemies.push({
      id: `enemy-${i}`,
      x: 500 + i * 300,
      y: 100,
      width: 40,
      height: 40,
      vx: -2,
      vy: 0,
      health: 50,
      maxHealth: 50,
      type: 'enemy',
      enemyType: 'scout',
      behavior: 'patrol',
      damage: 10,
    });
  }
  return enemies;
};

export const spawnCoins = (platforms: Platform[]): Coin[] => {
  const coins: Coin[] = [];
  platforms.forEach((p, idx) => {
    if (idx === 0) return; // Skip ground
    if (Math.random() > 0.3) {
      coins.push({
        id: `coin-${idx}`,
        x: p.x + p.width / 2 - 10,
        y: p.y - 40,
        width: 20,
        height: 20,
        vx: 0,
        vy: 0,
        health: 1,
        maxHealth: 1,
        type: 'coin',
        value: 10,
      });
    }
  });
  return coins;
};

export const spawnPowerUps = (platforms: Platform[]): PowerUp[] => {
  const powerUps: PowerUp[] = [];
  const types: ('shield' | 'rapidFire' | 'highJump')[] = ['shield', 'rapidFire', 'highJump'];
  
  platforms.forEach((p, idx) => {
    if (idx === 0) return; // Skip ground
    if (Math.random() < 0.2) {
      const type = types[Math.floor(Math.random() * types.length)];
      powerUps.push({
        id: `powerup-${idx}`,
        x: p.x + p.width / 2 - 15,
        y: p.y - 80,
        width: 30,
        height: 30,
        vx: 0,
        vy: 0,
        health: 1,
        maxHealth: 1,
        type: 'particle', // Using particle for rendering tag
        powerUpType: type,
        duration: 10000, // 10 seconds
      });
    }
  });
  return powerUps;
};
