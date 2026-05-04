import React, { useEffect, useRef, useState } from 'react';
import { GameState, Player, Platform, Enemy, Coin, Projectile, Particle, PowerUp } from './types';
import { createInitialState, generateLevel, spawnEnemies, spawnCoins, spawnPowerUps, GRAVITY, JUMP_FORCE, MOVE_SPEED, FRICTION, CANVAS_WIDTH, CANVAS_HEIGHT } from './engine';
import { Heart, Zap, Coins, Shield, Trophy, Play, RotateCcw, Flame, ArrowUpCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export const GameCanvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [gameState, setGameState] = useState<GameState>(createInitialState());
  const [keys, setKeys] = useState<{ [key: string]: boolean }>({});
  const requestRef = useRef<number>(0);

  // Initialize level
  useEffect(() => {
    const platforms = generateLevel(1);
    const enemies = spawnEnemies(1);
    const coins = spawnCoins(platforms);
    const powerUps = spawnPowerUps(platforms);
    setGameState(prev => ({
      ...prev,
      platforms,
      enemies,
      coins,
      powerUps,
    }));
  }, []);

  // Input handling
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => setKeys(prev => ({ ...prev, [e.code]: true }));
    const handleKeyUp = (e: KeyboardEvent) => setKeys(prev => ({ ...prev, [e.code]: false }));
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  const update = () => {
    setGameState(prev => {
      if (prev.isGameOver || prev.isPaused || !prev.hasStarted) return prev;

      const next = { ...prev };
      // Deep clone player to avoid direct mutation
      next.player = { ...prev.player };
      const { player } = next;

      // Player Movement
      if (keys['ArrowLeft'] || keys['KeyA']) {
        player.vx = -MOVE_SPEED;
        player.facing = 'left';
      } else if (keys['ArrowRight'] || keys['KeyD']) {
        player.vx = MOVE_SPEED;
        player.facing = 'right';
      } else {
        player.vx *= FRICTION;
      }

      // Jump Logic
      const jumpPressed = keys['ArrowUp'] || keys['KeyW'] || keys['Space'];
      if (jumpPressed && !player.isJumping) {
        const jumpMultiplier = player.activePowerUps.highJump > 0 ? 1.4 : 1;
        player.vy = JUMP_FORCE * jumpMultiplier;
        player.isJumping = true;
      }
      
      // Variable jump height: if button released while moving up, slow down
      if (!jumpPressed && player.vy < 0) {
        player.vy *= 0.5;
      }

      // Shooting
      const now = Date.now();
      if (keys['KeyF'] || keys['Enter']) {
        const fireDelay = player.activePowerUps.rapidFire > 0 ? 100 : 250;
        if (player.canShoot && now - player.lastShotTime > fireDelay) {
          next.projectiles.push({
            id: `proj-${now}`,
            x: player.facing === 'right' ? player.x + player.width : player.x - 10,
            y: player.y + player.height / 2 - 5,
            width: 15,
            height: 5,
            vx: player.facing === 'right' ? 10 : -10,
            vy: 0,
            health: 1,
            maxHealth: 1,
            type: 'projectile',
            owner: 'player',
            damage: 25,
          });
          player.lastShotTime = now;
        }
      }

      // Apply Physics
      player.vy += GRAVITY;
      
      // Horizontal Movement & Collision
      player.x += player.vx;
      next.platforms.forEach(p => {
        if (
          player.x < p.x + p.width &&
          player.x + player.width > p.x &&
          player.y < p.y + p.height &&
          player.y + player.height > p.y
        ) {
          if (player.vx > 0) {
            player.x = p.x - player.width;
          } else if (player.vx < 0) {
            player.x = p.x + p.width;
          }
          player.vx = 0;
        }
      });

      // Vertical Movement & Collision
      player.y += player.vy;
      player.isJumping = true;
      next.platforms.forEach(p => {
        if (
          player.x < p.x + p.width &&
          player.x + player.width > p.x &&
          player.y < p.y + p.height &&
          player.y + player.height > p.y
        ) {
          if (player.vy > 0) {
            player.y = p.y - player.height;
            player.vy = 0;
            player.isJumping = false;
          } else if (player.vy < 0) {
            player.y = p.y + p.height;
            player.vy = 0;
          }
        }
      });

      // World bounds
      if (player.x < 0) player.x = 0;
      if (player.y > 1000) { // Fell off
        player.health = 0;
      }

      // Projectiles update
      next.projectiles = next.projectiles.filter(p => {
        p.x += p.vx;
        p.y += p.vy;

        // Hit enemies
        if (p.owner === 'player') {
          let hit = false;
          next.enemies.forEach(e => {
            if (
              p.x < e.x + e.width &&
              p.x + p.width > e.x &&
              p.y < e.y + e.height &&
              p.y + p.height > e.y
            ) {
              e.health -= p.damage;
              hit = true;
              // Add hit particles
              for (let i = 0; i < 5; i++) {
                next.particles.push({
                  id: `p-${Date.now()}-${i}`,
                  x: p.x,
                  y: p.y,
                  width: 4,
                  height: 4,
                  vx: (Math.random() - 0.5) * 10,
                  vy: (Math.random() - 0.5) * 10,
                  health: 1,
                  maxHealth: 1,
                  type: 'particle',
                  color: '#00ffff',
                  life: 20,
                  maxLife: 20,
                  size: 4,
                });
              }
            }
          });
          if (hit) return false;
        }

        return p.x > next.camera.x - 100 && p.x < next.camera.x + CANVAS_WIDTH + 100;
      });

      // Enemies update
      next.enemies = next.enemies.filter(e => {
        if (e.health <= 0) {
          next.score += 50;
          next.player.exp += 20;
          // Level up check
          if (player.exp >= player.nextLevelExp) {
            player.level++;
            player.exp -= player.nextLevelExp;
            player.nextLevelExp = Math.floor(player.nextLevelExp * 1.5);
            player.maxHealth += 20;
            player.health = player.maxHealth;
            player.lastLevelUpTime = Date.now();
          }
          return false;
        }

        // Simple AI
        e.x += e.vx;
        
        // Patrol logic
        let onPlatform = false;
        next.platforms.forEach(p => {
          if (e.x + e.width > p.x && e.x < p.x + p.width && e.y + e.height === p.y) {
            onPlatform = true;
          }
        });
        
        // Reverse at edges or walls
        if (e.x < 0 || e.x > 2000) e.vx *= -1;

        // Player collision
        if (
          !player.invulnerable &&
          player.x < e.x + e.width &&
          player.x + player.width > e.x &&
          player.y < e.y + e.height &&
          player.y + player.height > e.y
        ) {
          if (player.activePowerUps.shield > 0) {
            // Shield absorbs damage
            player.activePowerUps.shield -= 2000; // Reduce shield duration on hit
            if (player.activePowerUps.shield < 0) player.activePowerUps.shield = 0;
            player.invulnerable = true;
            player.invulnerableTime = Date.now();
            // Knockback enemy
            e.vx *= -1;
            e.health -= 10;
          } else {
            player.health -= e.damage;
            player.invulnerable = true;
            player.invulnerableTime = Date.now();
            player.vx = player.x < e.x ? -10 : 10;
            player.vy = -5;
          }
        }

        return true;
      });

      // Coins update
      next.coins = next.coins.filter(c => {
        if (
          player.x < c.x + c.width &&
          player.x + player.width > c.x &&
          player.y < c.y + c.height &&
          player.y + player.height > c.y
        ) {
          player.coins++;
          player.exp += 15; // Added EXP gain from coins
          next.score += 100;
          
          // Level up check for coins too
          if (player.exp >= player.nextLevelExp) {
            player.level++;
            player.exp -= player.nextLevelExp;
            player.nextLevelExp = Math.floor(player.nextLevelExp * 1.5);
            player.maxHealth += 20;
            player.health = player.maxHealth;
            player.lastLevelUpTime = Date.now();
          }
          
          return false;
        }
        return true;
      });

      // Particles update
      next.particles = next.particles.filter(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.life--;
        return p.life > 0;
      });

      // PowerUps update
      next.powerUps = next.powerUps.filter(p => {
        if (
          player.x < p.x + p.width &&
          player.x + player.width > p.x &&
          player.y < p.y + p.height &&
          player.y + player.height > p.y
        ) {
          player.activePowerUps[p.powerUpType] = p.duration;
          next.score += 200;
          return false;
        }
        return true;
      });

      // Update active power-ups timers
      const deltaTime = 16.67; // Approx for 60fps
      player.activePowerUps.shield = Math.max(0, player.activePowerUps.shield - deltaTime);
      player.activePowerUps.rapidFire = Math.max(0, player.activePowerUps.rapidFire - deltaTime);
      player.activePowerUps.highJump = Math.max(0, player.activePowerUps.highJump - deltaTime);

      // Invulnerability check
      if (player.invulnerable && Date.now() - player.invulnerableTime > 1000) {
        player.invulnerable = false;
      }

      // Death check
      if (player.health <= 0) {
        player.lives--;
        if (player.lives <= 0) {
          next.isGameOver = true;
        } else {
          player.health = player.maxHealth;
          player.x = 100;
          player.y = 400;
          player.vx = 0;
          player.vy = 0;
          player.invulnerable = true;
          player.invulnerableTime = Date.now();
        }
      }

      // Camera follow
      next.camera.x = player.x - CANVAS_WIDTH / 2 + player.width / 2;
      if (next.camera.x < 0) next.camera.x = 0;

      // Win condition - reach end of level
      if (player.x > 1900) {
        next.currentLevel++;
        next.platforms = generateLevel(next.currentLevel);
        next.enemies = spawnEnemies(next.currentLevel);
        next.coins = spawnCoins(next.platforms);
        next.powerUps = spawnPowerUps(next.platforms);
        player.x = 100;
        player.y = 400;
      }

      return next;
    });
    requestRef.current = requestAnimationFrame(update);
  };

  useEffect(() => {
    requestRef.current = requestAnimationFrame(update);
    return () => cancelAnimationFrame(requestRef.current);
  }, [keys]);

  // Rendering
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const draw = () => {
      ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      
      const { camera, player, platforms, enemies, projectiles, coins, particles, powerUps } = gameState;

      // Background
      const gradient = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
      gradient.addColorStop(0, '#0a0a1a');
      gradient.addColorStop(1, '#1a1a2a');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      // Stars/Grid
      ctx.strokeStyle = 'rgba(0, 255, 255, 0.1)';
      ctx.lineWidth = 1;
      const gridSize = 50;
      const offsetX = -camera.x % gridSize;
      for (let x = offsetX; x < CANVAS_WIDTH; x += gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, CANVAS_HEIGHT);
        ctx.stroke();
      }

      ctx.save();
      ctx.translate(-camera.x, -camera.y);

      // Platforms
      platforms.forEach(p => {
        ctx.fillStyle = '#2a2a3a';
        ctx.fillRect(p.x, p.y, p.width, p.height);
        ctx.strokeStyle = '#00ffff';
        ctx.lineWidth = 2;
        ctx.strokeRect(p.x, p.y, p.width, p.height);
        
        // Glow
        ctx.shadowBlur = 10;
        ctx.shadowColor = '#00ffff';
        ctx.strokeRect(p.x, p.y, p.width, p.height);
        ctx.shadowBlur = 0;
      });

      // Coins
      coins.forEach(c => {
        ctx.fillStyle = '#ffd700';
        ctx.beginPath();
        ctx.arc(c.x + c.width / 2, c.y + c.height / 2, c.width / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 15;
        ctx.shadowColor = '#ffd700';
        ctx.stroke();
        ctx.shadowBlur = 0;
      });

      // PowerUps
      powerUps.forEach(p => {
        let color = '#ffffff';
        if (p.powerUpType === 'shield') color = '#4ade80';
        if (p.powerUpType === 'rapidFire') color = '#f87171';
        if (p.powerUpType === 'highJump') color = '#60a5fa';

        ctx.fillStyle = color;
        ctx.fillRect(p.x, p.y, p.width, p.height);
        ctx.strokeStyle = '#fff';
        ctx.strokeRect(p.x, p.y, p.width, p.height);
        
        ctx.shadowBlur = 15;
        ctx.shadowColor = color;
        ctx.strokeRect(p.x, p.y, p.width, p.height);
        ctx.shadowBlur = 0;
      });

      // Projectiles
      projectiles.forEach(p => {
        ctx.fillStyle = p.owner === 'player' ? '#00ffff' : '#ff00ff';
        ctx.fillRect(p.x, p.y, p.width, p.height);
        ctx.shadowBlur = 10;
        ctx.shadowColor = ctx.fillStyle as string;
        ctx.fillRect(p.x, p.y, p.width, p.height);
        ctx.shadowBlur = 0;
      });

      // Particles
      particles.forEach(p => {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.life / p.maxLife;
        ctx.fillRect(p.x, p.y, p.size, p.size);
        ctx.globalAlpha = 1;
      });

      // Enemies
      enemies.forEach(e => {
        ctx.fillStyle = '#ff4444';
        // Alien body
        ctx.beginPath();
        ctx.ellipse(e.x + e.width / 2, e.y + e.height / 2, e.width / 2, e.height / 2, 0, 0, Math.PI * 2);
        ctx.fill();
        // Eyes
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(e.x + e.width * 0.3, e.y + e.height * 0.4, 4, 0, Math.PI * 2);
        ctx.arc(e.x + e.width * 0.7, e.y + e.height * 0.4, 4, 0, Math.PI * 2);
        ctx.fill();
        
        // Health bar
        ctx.fillStyle = '#333';
        ctx.fillRect(e.x, e.y - 10, e.width, 4);
        ctx.fillStyle = '#ff4444';
        ctx.fillRect(e.x, e.y - 10, (e.health / e.maxHealth) * e.width, 4);
      });

      // Player (Mecha)
      if (!player.invulnerable || Math.floor(Date.now() / 100) % 2 === 0) {
        // Shield effect
        if (player.activePowerUps.shield > 0) {
          ctx.strokeStyle = '#4ade80';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(player.x + player.width / 2, player.y + player.height / 2, player.height * 0.7, 0, Math.PI * 2);
          ctx.stroke();
          ctx.lineWidth = 1;
        }

        ctx.fillStyle = '#00ffff';
        // Body
        ctx.fillRect(player.x + 5, player.y + 10, player.width - 10, player.height - 20);
        // Head
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(player.x + 10, player.y, player.width - 20, 15);
        // Visor
        ctx.fillStyle = '#00ffff';
        ctx.fillRect(player.x + 12, player.y + 5, player.width - 24, 5);
        // Legs
        ctx.fillStyle = '#008888';
        ctx.fillRect(player.x + 5, player.y + player.height - 10, 10, 10);
        ctx.fillRect(player.x + player.width - 15, player.y + player.height - 10, 10, 10);
        
        // Weapon
        ctx.fillStyle = '#aaaaaa';
        if (player.facing === 'right') {
          ctx.fillRect(player.x + player.width - 5, player.y + 25, 15, 8);
        } else {
          ctx.fillRect(player.x - 10, player.y + 25, 15, 8);
        }
      }

      ctx.restore();
    };

    const renderLoop = () => {
      draw();
      requestAnimationFrame(renderLoop);
    };
    const animationId = requestAnimationFrame(renderLoop);
    return () => cancelAnimationFrame(animationId);
  }, [gameState]);

  const restartGame = () => {
    const initialState = createInitialState();
    const platforms = generateLevel(1);
    const enemies = spawnEnemies(1);
    const coins = spawnCoins(platforms);
    const powerUps = spawnPowerUps(platforms);
    setGameState({
      ...initialState,
      platforms,
      enemies,
      coins,
      powerUps,
      hasStarted: true,
    });
  };

  const startGame = () => {
    setGameState(prev => ({ ...prev, hasStarted: true }));
  };

  return (
    <div className="relative w-full h-screen flex items-center justify-center bg-black overflow-hidden font-sans">
      <canvas
        ref={canvasRef}
        width={CANVAS_WIDTH}
        height={CANVAS_HEIGHT}
        className="rounded-xl shadow-2xl shadow-cyan-500/20 border border-white/10"
      />

      {/* UI Overlay */}
      {gameState.hasStarted && (
        <div className="game-ui absolute inset-0 flex flex-col p-8 pointer-events-none">
          {/* Top Bar */}
          <div className="flex justify-between items-start w-full max-w-4xl mx-auto">
            <div className="flex flex-col gap-4">
              {/* Health & Energy */}
              <div className="bg-black/60 backdrop-blur-md border border-white/10 p-4 rounded-2xl flex flex-col gap-3 min-w-[240px]">
                <div className="flex items-center gap-3">
                  <Heart className="w-5 h-5 text-rose-500 fill-rose-500" />
                  <div className="flex-1 h-3 bg-white/10 rounded-full overflow-hidden">
                    <motion.div
                      className="h-full bg-rose-500"
                      initial={{ width: '100%' }}
                      animate={{ width: `${(gameState.player.health / gameState.player.maxHealth) * 100}%` }}
                    />
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Zap className="w-5 h-5 text-cyan-400 fill-cyan-400" />
                  <div className="flex-1 h-3 bg-white/10 rounded-full overflow-hidden">
                    <motion.div
                      className="h-full bg-cyan-400"
                      initial={{ width: '0%' }}
                      animate={{ width: `${(gameState.player.exp / gameState.player.nextLevelExp) * 100}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Stats */}
              <div className="flex gap-3">
                <div className="bg-black/60 backdrop-blur-md border border-white/10 px-4 py-2 rounded-xl flex items-center gap-2">
                  <Coins className="w-4 h-4 text-amber-400" />
                  <span className="text-amber-400 font-mono font-bold">{gameState.player.coins}</span>
                </div>
                <div className="bg-black/60 backdrop-blur-md border border-white/10 px-4 py-2 rounded-xl flex items-center gap-2">
                  <Shield className="w-4 h-4 text-cyan-400" />
                  <span className="text-cyan-400 font-mono font-bold">LV.{gameState.player.level}</span>
                </div>
                <div className="bg-black/60 backdrop-blur-md border border-white/10 px-4 py-2 rounded-xl flex items-center gap-2">
                  <Heart className="w-4 h-4 text-rose-500" />
                  <span className="text-rose-500 font-mono font-bold">x{gameState.player.lives}</span>
                </div>
              </div>

              {/* Active Power-ups */}
              <div className="flex gap-2">
                {gameState.player.activePowerUps.shield > 0 && (
                  <motion.div 
                    initial={{ scale: 0 }} animate={{ scale: 1 }}
                    className="bg-green-500/20 border border-green-500/50 px-3 py-1 rounded-full flex items-center gap-2 text-green-400 text-[10px] font-bold uppercase"
                  >
                    <Shield className="w-3 h-3" /> Shield
                  </motion.div>
                )}
                {gameState.player.activePowerUps.rapidFire > 0 && (
                  <motion.div 
                    initial={{ scale: 0 }} animate={{ scale: 1 }}
                    className="bg-red-500/20 border border-red-500/50 px-3 py-1 rounded-full flex items-center gap-2 text-red-400 text-[10px] font-bold uppercase"
                  >
                    <Flame className="w-3 h-3" /> Rapid Fire
                  </motion.div>
                )}
                {gameState.player.activePowerUps.highJump > 0 && (
                  <motion.div 
                    initial={{ scale: 0 }} animate={{ scale: 1 }}
                    className="bg-blue-500/20 border border-blue-500/50 px-3 py-1 rounded-full flex items-center gap-2 text-blue-400 text-[10px] font-bold uppercase"
                  >
                    <ArrowUpCircle className="w-3 h-3" /> High Jump
                  </motion.div>
                )}
              </div>
            </div>

            <div className="flex flex-col items-end gap-2">
              <div className="bg-black/60 backdrop-blur-md border border-white/10 px-6 py-3 rounded-2xl">
                <div className="text-[10px] uppercase tracking-widest text-white/40 mb-1">Current Score</div>
                <div className="text-3xl font-bold font-mono text-white tracking-tighter">
                  {gameState.score.toLocaleString().padStart(8, '0')}
                </div>
              </div>
              <div className="bg-cyan-500/10 border border-cyan-500/20 px-4 py-1 rounded-full text-cyan-400 text-xs font-medium uppercase tracking-widest">
                Sector {gameState.currentLevel}
              </div>
            </div>
          </div>

          {/* Controls Hint */}
          <div className="mt-auto flex justify-center gap-8 text-white/30 text-[10px] uppercase tracking-[0.2em] font-medium">
            <div className="flex items-center gap-2">
              <span className="px-2 py-1 border border-white/20 rounded bg-white/5 text-white/60">WASD / ARROWS</span>
              <span>MOVE & JUMP</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-1 border border-white/20 rounded bg-white/5 text-white/60">F / ENTER</span>
              <span>FIRE LASER</span>
            </div>
          </div>
        </div>
      )}

      {/* Start Screen */}
      <AnimatePresence>
        {!gameState.hasStarted && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xl"
          >
            <div className="text-center max-w-2xl w-full px-8">
              <motion.div
                initial={{ scale: 0.9, y: 20 }}
                animate={{ scale: 1, y: 0 }}
                className="mb-12"
              >
                <div className="inline-block px-4 py-1 bg-cyan-500/10 border border-cyan-500/30 rounded-full text-cyan-400 text-xs font-bold uppercase tracking-[0.3em] mb-6">
                  Deep Space Operations
                </div>
                <h1 className="text-8xl font-black text-white mb-4 tracking-tighter uppercase italic leading-none">
                  Mecha <span className="text-cyan-400">Strike</span>
                </h1>
                <p className="text-white/40 uppercase tracking-[0.4em] text-sm">Alien Invasion Protocol</p>
              </motion.div>

              <div className="grid grid-cols-3 gap-4 mb-12">
                <div className="bg-white/5 border border-white/10 p-6 rounded-2xl">
                  <Shield className="w-8 h-8 text-cyan-400 mx-auto mb-3" />
                  <div className="text-[10px] uppercase tracking-widest text-white/40">Armor</div>
                  <div className="text-lg font-bold text-white">Reinforced</div>
                </div>
                <div className="bg-white/5 border border-white/10 p-6 rounded-2xl">
                  <Zap className="w-8 h-8 text-amber-400 mx-auto mb-3" />
                  <div className="text-[10px] uppercase tracking-widest text-white/40">Weapon</div>
                  <div className="text-lg font-bold text-white">Plasma Rail</div>
                </div>
                <div className="bg-white/5 border border-white/10 p-6 rounded-2xl">
                  <Trophy className="w-8 h-8 text-rose-500 mx-auto mb-3" />
                  <div className="text-[10px] uppercase tracking-widest text-white/40">Mission</div>
                  <div className="text-lg font-bold text-white">Sector 01</div>
                </div>
              </div>

              <button
                onClick={startGame}
                className="group relative w-full py-6 bg-white text-black font-black text-xl rounded-2xl transition-all hover:scale-[1.02] active:scale-[0.98] pointer-events-auto overflow-hidden"
              >
                <div className="absolute inset-0 bg-cyan-400 translate-y-full group-hover:translate-y-0 transition-transform duration-300" />
                <span className="relative z-10 flex items-center justify-center gap-3 uppercase italic tracking-widest">
                  Initialize Mecha <Play className="w-6 h-6 fill-current" />
                </span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Game Over / Start Screen */}
      <AnimatePresence>
        {gameState.isGameOver && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-xl"
          >
            <div className="text-center max-w-md w-full px-8">
              <motion.div
                initial={{ scale: 0.9, y: 20 }}
                animate={{ scale: 1, y: 0 }}
                className="mb-8"
              >
                <Trophy className="w-20 h-20 text-cyan-400 mx-auto mb-6" />
                <h1 className="text-6xl font-bold text-white mb-2 tracking-tighter uppercase italic">Mission Failed</h1>
                <p className="text-white/40 uppercase tracking-widest text-sm">The alien forces have overwhelmed you</p>
              </motion.div>

              <div className="bg-white/5 border border-white/10 rounded-2xl p-6 mb-8">
                <div className="flex justify-between items-center mb-4">
                  <span className="text-white/40 uppercase text-xs tracking-widest">Final Score</span>
                  <span className="text-2xl font-mono font-bold text-cyan-400">{gameState.score.toLocaleString()}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-white/40 uppercase text-xs tracking-widest">Sectors Cleared</span>
                  <span className="text-2xl font-mono font-bold text-white">{gameState.currentLevel - 1}</span>
                </div>
              </div>

              <button
                onClick={restartGame}
                className="w-full py-4 bg-cyan-500 hover:bg-cyan-400 text-black font-bold rounded-xl transition-all flex items-center justify-center gap-3 group pointer-events-auto"
              >
                <RotateCcw className="w-5 h-5 group-hover:rotate-180 transition-transform duration-500" />
                REBOOT MECHA
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Level Up Notification */}
      <AnimatePresence>
        {Date.now() - gameState.player.lastLevelUpTime < 3000 && (
          <motion.div
            initial={{ opacity: 0, scale: 0.5, y: 50 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.5, y: -50 }}
            className="absolute bottom-32 left-1/2 -translate-x-1/2 bg-cyan-500 text-black px-8 py-3 rounded-2xl font-black uppercase tracking-[0.2em] text-lg shadow-[0_0_30px_rgba(6,182,212,0.5)] z-40"
          >
            System Upgraded: Level {gameState.player.level}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
