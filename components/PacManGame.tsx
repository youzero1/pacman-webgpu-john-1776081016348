'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { GameEngine } from '../lib/GameEngine';
import { CELL_SIZE, COLS, ROWS } from '../lib/maze';

export default function PacManGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameEngineRef = useRef<GameEngine | null>(null);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [gameState, setGameState] = useState<'idle' | 'playing' | 'paused' | 'gameover' | 'win'>('idle');
  const [level, setLevel] = useState(1);
  const [webgpuSupported, setWebgpuSupported] = useState(false);
  const [webgpuStatus, setWebgpuStatus] = useState('Checking WebGPU...');

  useEffect(() => {
    const checkWebGPU = async () => {
      if (typeof navigator !== 'undefined' && 'gpu' in navigator) {
        try {
          const adapter = await (navigator as Navigator & { gpu: { requestAdapter: () => Promise<unknown> } }).gpu.requestAdapter();
          if (adapter) {
            setWebgpuSupported(true);
            setWebgpuStatus('WebGPU: Supported ✓');
          } else {
            setWebgpuStatus('WebGPU: No adapter found');
          }
        } catch {
          setWebgpuStatus('WebGPU: Not available');
        }
      } else {
        setWebgpuStatus('WebGPU: Not supported in this browser');
      }
    };
    checkWebGPU();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new GameEngine(canvas, {
      onScoreChange: (s: number) => setScore(s),
      onLivesChange: (l: number) => setLives(l),
      onStateChange: (st: 'idle' | 'playing' | 'paused' | 'gameover' | 'win') => setGameState(st),
      onLevelChange: (lv: number) => setLevel(lv),
    });
    gameEngineRef.current = engine;

    return () => {
      engine.destroy();
    };
  }, []);

  const handleStart = useCallback(() => {
    if (gameEngineRef.current) {
      gameEngineRef.current.startGame();
    }
  }, []);

  const handlePause = useCallback(() => {
    if (gameEngineRef.current) {
      gameEngineRef.current.togglePause();
    }
  }, []);

  const handleRestart = useCallback(() => {
    if (gameEngineRef.current) {
      gameEngineRef.current.restartGame();
    }
  }, []);

  // On-screen D-pad handler for mobile / mouse users
  const handleDpad = useCallback((dir: 'up' | 'down' | 'left' | 'right') => {
    const engine = gameEngineRef.current;
    if (!engine) return;
    const map = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
    const d = map[dir];
    // Access private method via cast — easier to expose a public setter
    (engine as unknown as { directionQueue: { x: number; y: number } }).directionQueue = d;
  }, []);

  const canvasWidth  = COLS * CELL_SIZE; // 560
  const canvasHeight = ROWS * CELL_SIZE; // 620

  return (
    <div className="flex flex-col items-center gap-4">
      <h1
        className="text-4xl font-bold text-yellow-400 tracking-widest"
        style={{ fontFamily: 'Arial Black, sans-serif', textShadow: '0 0 20px #ffcc00' }}
      >
        PAC-MAN
      </h1>

      <div className="flex gap-8 text-white text-lg">
        <span>SCORE: <span className="text-yellow-400 font-bold">{score}</span></span>
        <span>LEVEL: <span className="text-cyan-400 font-bold">{level}</span></span>
        <span>LIVES: <span className="text-red-400 font-bold">{lives}</span></span>
      </div>

      <div
        className="relative"
        style={{
          border: '2px solid #1a1aff',
          borderRadius: '4px',
          boxShadow: '0 0 20px #1a1aff, inset 0 0 20px rgba(0,0,255,0.1)',
        }}
      >
        <canvas
          ref={canvasRef}
          width={canvasWidth}
          height={canvasHeight}
          style={{ display: 'block', background: '#000' }}
          // Make canvas focusable and capture key events directly too
          tabIndex={0}
        />

        {gameState === 'idle' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black bg-opacity-80">
            <p className="text-yellow-400 text-2xl font-bold mb-2 animate-pulse">Press START to Play</p>
            <p className="text-gray-400 text-sm mb-6">Use Arrow Keys or WASD to move</p>
            <button
              onClick={handleStart}
              className="px-8 py-3 bg-yellow-400 text-black font-bold text-xl rounded-lg hover:bg-yellow-300 transition-colors"
            >
              START GAME
            </button>
          </div>
        )}

        {gameState === 'gameover' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black bg-opacity-85">
            <p className="text-red-500 text-4xl font-bold mb-2" style={{ textShadow: '0 0 10px red' }}>GAME OVER</p>
            <p className="text-white text-xl mb-6">Final Score: <span className="text-yellow-400">{score}</span></p>
            <button
              onClick={handleRestart}
              className="px-8 py-3 bg-yellow-400 text-black font-bold text-xl rounded-lg hover:bg-yellow-300 transition-colors"
            >
              PLAY AGAIN
            </button>
          </div>
        )}

        {gameState === 'win' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black bg-opacity-85">
            <p
              className="text-yellow-400 text-4xl font-bold mb-2 animate-bounce"
              style={{ textShadow: '0 0 10px gold' }}
            >
              YOU WIN!
            </p>
            <p className="text-white text-xl mb-6">Score: <span className="text-yellow-400">{score}</span></p>
            <button
              onClick={handleRestart}
              className="px-8 py-3 bg-yellow-400 text-black font-bold text-xl rounded-lg hover:bg-yellow-300 transition-colors"
            >
              NEXT LEVEL
            </button>
          </div>
        )}

        {gameState === 'paused' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black bg-opacity-70">
            <p className="text-cyan-400 text-4xl font-bold animate-pulse">PAUSED</p>
          </div>
        )}
      </div>

      {/* Buttons */}
      <div className="flex gap-4">
        {gameState === 'playing' && (
          <button
            onClick={handlePause}
            className="px-6 py-2 bg-blue-600 text-white font-bold rounded-lg hover:bg-blue-500 transition-colors"
          >
            PAUSE
          </button>
        )}
        {gameState === 'paused' && (
          <button
            onClick={handlePause}
            className="px-6 py-2 bg-green-600 text-white font-bold rounded-lg hover:bg-green-500 transition-colors"
          >
            RESUME
          </button>
        )}
        {(gameState === 'playing' || gameState === 'paused') && (
          <button
            onClick={handleRestart}
            className="px-6 py-2 bg-red-600 text-white font-bold rounded-lg hover:bg-red-500 transition-colors"
          >
            RESTART
          </button>
        )}
      </div>

      {/* On-screen D-pad */}
      {(gameState === 'playing' || gameState === 'paused') && (
        <div className="grid grid-rows-3 grid-cols-3 gap-1 mt-2" style={{ width: 120 }}>
          <div />
          <button
            onPointerDown={() => handleDpad('up')}
            className="flex items-center justify-center bg-gray-700 hover:bg-gray-600 active:bg-gray-500 text-white rounded text-xl h-10 w-10 select-none"
          >▲</button>
          <div />
          <button
            onPointerDown={() => handleDpad('left')}
            className="flex items-center justify-center bg-gray-700 hover:bg-gray-600 active:bg-gray-500 text-white rounded text-xl h-10 w-10 select-none"
          >◀</button>
          <div className="h-10 w-10 bg-gray-800 rounded" />
          <button
            onPointerDown={() => handleDpad('right')}
            className="flex items-center justify-center bg-gray-700 hover:bg-gray-600 active:bg-gray-500 text-white rounded text-xl h-10 w-10 select-none"
          >▶</button>
          <div />
          <button
            onPointerDown={() => handleDpad('down')}
            className="flex items-center justify-center bg-gray-700 hover:bg-gray-600 active:bg-gray-500 text-white rounded text-xl h-10 w-10 select-none"
          >▼</button>
          <div />
        </div>
      )}

      <div className="text-xs text-gray-500 mt-2">
        <span className={webgpuSupported ? 'text-green-400' : 'text-orange-400'}>{webgpuStatus}</span>
        <span className="ml-4 text-gray-600">Canvas 2D rendering active</span>
      </div>

      <div className="text-xs text-gray-600 text-center">
        <p>Arrow Keys / WASD: Move | P: Pause | R: Restart</p>
      </div>
    </div>
  );
}
