"use client";

import CoinPng from "@web/public/images/coin.png";
import { useCallback, useEffect, useRef } from "react";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  scale: number;
  rotation: number;
  rotationSpeed: number;
  type: "coin" | "spark" | "text";
  text?: string;
  color?: string;
}

interface AnimationData {
  amount?: number;
  checkpoint?: number;
  position?: { x: number; y: number };
  positions?: { x: number; y: number }[];
}

const PROGRESS_ANIMATION_DURATION = 2000; // 2 seconds
const CHECKPOINT_ANIMATION_DURATION = 3000; // 3 seconds

export const useProgressAnimations = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number | undefined>(undefined);
  const particlesRef = useRef<Particle[]>([]);
  const coinImageRef = useRef<HTMLImageElement | undefined>(undefined);
  const startTimeRef = useRef<number>(0);
  const animationTypeRef = useRef<"progress" | "checkpoint" | "finale" | null>(
    null,
  );
  const animationDataRef = useRef<AnimationData | null>(null);
  const staggerTimeoutRefs = useRef<NodeJS.Timeout[]>([]);

  // Preload coin image
  useEffect(() => {
    const img = new Image();
    img.src = CoinPng.src;
    img.onload = () => {
      coinImageRef.current = img;
    };
  }, []);

  const createProgressParticles = useCallback(
    (
      amount: number,
      canvas: HTMLCanvasElement,
      position?: { x: number; y: number },
    ) => {
      const particles: Particle[] = [];
      const centerX = position?.x ?? canvas.width / 2;
      const centerY = position?.y ?? canvas.height / 2;

      // Create floating coins
      for (let i = 0; i < Math.min(amount / 10, 8); i++) {
        particles.push({
          x: centerX + (Math.random() - 0.5) * 100,
          y: centerY + (Math.random() - 0.5) * 50,
          vx: (Math.random() - 0.5) * 2,
          vy: -Math.random() * 3 - 1,
          life: 0,
          maxLife: PROGRESS_ANIMATION_DURATION * 0.8,
          scale: 0.3 + Math.random() * 0.2,
          rotation: 0,
          rotationSpeed: (Math.random() - 0.5) * 0.1,
          type: "coin",
        });
      }

      // Create progress text
      particles.push({
        x: centerX,
        y: centerY - 20,
        vx: 0,
        vy: -0.3,
        life: 0,
        maxLife: PROGRESS_ANIMATION_DURATION,
        scale: 1,
        rotation: 0,
        rotationSpeed: 0,
        type: "text",
        text: `+${amount}`,
        color: "#FFD700",
      });

      return particles;
    },
    [],
  );

  const createCheckpointParticles = useCallback(
    (
      checkpoint: number,
      canvas: HTMLCanvasElement,
      position?: { x: number; y: number },
    ) => {
      const particles: Particle[] = [];
      const centerX = position?.x ?? canvas.width / 2;
      const centerY = position?.y ?? canvas.height / 2;

      // Create explosion of coins
      for (let i = 0; i < 20; i++) {
        const angle = (i / 20) * Math.PI * 2;
        const speed = 3 + Math.random() * 4;
        particles.push({
          x: centerX,
          y: centerY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0,
          maxLife: CHECKPOINT_ANIMATION_DURATION * 0.7,
          scale: 0.2 + Math.random() * 0.3,
          rotation: 0,
          rotationSpeed: (Math.random() - 0.5) * 0.2,
          type: "coin",
        });
      }

      // Create sparkle effects
      for (let i = 0; i < 15; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 2 + Math.random() * 3;
        particles.push({
          x: centerX + (Math.random() - 0.5) * 60,
          y: centerY + (Math.random() - 0.5) * 60,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0,
          maxLife: CHECKPOINT_ANIMATION_DURATION * 0.5,
          scale: 0.5 + Math.random() * 0.5,
          rotation: 0,
          rotationSpeed: 0,
          type: "spark",
          color: `hsl(${45 + Math.random() * 30}, 100%, ${60 + Math.random() * 30}%)`,
        });
      }

      // Create checkpoint achievement text
      particles.push({
        x: centerX,
        y: centerY - 40,
        vx: 0,
        vy: -0.2,
        life: 0,
        maxLife: CHECKPOINT_ANIMATION_DURATION,
        scale: 1.2,
        rotation: 0,
        rotationSpeed: 0,
        type: "text",
        text: `${checkpoint} Goal!`,
        color: "#FFD700",
      });

      return particles;
    },
    [],
  );

  const createFinaleParticles = useCallback(
    (
      canvas: HTMLCanvasElement,
      checkpointPositions: { x: number; y: number }[],
    ) => {
      const particles: Particle[] = [];

      // Create massive explosion from each checkpoint position
      checkpointPositions.forEach((pos) => {
        // Large explosion of coins
        for (let i = 0; i < 30; i++) {
          const angle = (i / 30) * Math.PI * 2;
          const speed = 4 + Math.random() * 6;
          particles.push({
            x: pos.x,
            y: pos.y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: 0,
            maxLife: CHECKPOINT_ANIMATION_DURATION * 1.2,
            scale: 0.3 + Math.random() * 0.4,
            rotation: 0,
            rotationSpeed: (Math.random() - 0.5) * 0.3,
            type: "coin",
          });
        }

        // Intense sparkle effects
        for (let i = 0; i < 25; i++) {
          const angle = Math.random() * Math.PI * 2;
          const speed = 3 + Math.random() * 5;
          particles.push({
            x: pos.x + (Math.random() - 0.5) * 80,
            y: pos.y + (Math.random() - 0.5) * 80,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: 0,
            maxLife: CHECKPOINT_ANIMATION_DURATION * 0.8,
            scale: 0.6 + Math.random() * 0.8,
            rotation: 0,
            rotationSpeed: 0,
            type: "spark",
            color: `hsl(${45 + Math.random() * 30}, 100%, ${70 + Math.random() * 30}%)`,
          });
        }
      });

      // Add finale celebration text
      particles.push({
        x: canvas.width / 2,
        y: canvas.height / 2 - 20,
        vx: 0,
        vy: -0.1,
        life: 0,
        maxLife: CHECKPOINT_ANIMATION_DURATION * 1.5,
        scale: 2,
        rotation: 0,
        rotationSpeed: 0,
        type: "text",
        text: "ALL GOALS COMPLETE!",
        color: "#FFD700",
      });

      return particles;
    },
    [],
  );

  const updateParticles = useCallback((deltaTime: number) => {
    particlesRef.current = particlesRef.current.filter((particle) => {
      particle.life += deltaTime;

      // Update position
      particle.x += particle.vx;
      particle.y += particle.vy;

      // Apply gravity to coins
      if (particle.type === "coin") {
        particle.vy += 0.02;
      }

      // Update rotation
      particle.rotation += particle.rotationSpeed;

      // Update scale based on life
      const lifeRatio = particle.life / particle.maxLife;
      if (particle.type === "text") {
        // Text scaling animation
        if (lifeRatio < 0.2) {
          particle.scale = 1.2 + (lifeRatio / 0.2) * 0.3; // Scale up
        } else if (lifeRatio > 0.8) {
          particle.scale = 1.5 * (1 - (lifeRatio - 0.8) / 0.2); // Scale down
        } else {
          particle.scale = 1.5;
        }
      }

      return particle.life < particle.maxLife;
    });
  }, []);

  const renderParticles = useCallback((ctx: CanvasRenderingContext2D) => {
    particlesRef.current.forEach((particle) => {
      const lifeRatio = particle.life / particle.maxLife;
      const alpha =
        particle.type === "text"
          ? lifeRatio < 0.8
            ? 1
            : 1 - (lifeRatio - 0.8) / 0.2
          : 1 - lifeRatio;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(particle.x, particle.y);
      ctx.rotate(particle.rotation);
      ctx.scale(particle.scale, particle.scale);

      if (particle.type === "coin" && coinImageRef.current) {
        const size = 24;
        ctx.drawImage(coinImageRef.current, -size / 2, -size / 2, size, size);
      } else if (particle.type === "spark") {
        ctx.fillStyle = particle.color || "#FFD700";
        ctx.beginPath();
        ctx.arc(0, 0, 3, 0, Math.PI * 2);
        ctx.fill();
      } else if (particle.type === "text" && particle.text) {
        ctx.fillStyle = particle.color || "#FFD700";
        ctx.font = "bold 16px var(--font-rubik), Rubik, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(particle.text, 0, 0);

        // Add glow effect
        ctx.shadowColor = particle.color || "#FFD700";
        ctx.shadowBlur = 10;
        ctx.fillText(particle.text, 0, 0);
      }

      ctx.restore();
    });
  }, []);

  const animate = useCallback(
    (timestamp: number) => {
      if (!startTimeRef.current) startTimeRef.current = timestamp;
      const deltaTime = timestamp - startTimeRef.current;
      startTimeRef.current = timestamp;

      const canvas = canvasRef.current;
      if (!canvas) return;

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      // Clear canvas
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Update and render particles
      updateParticles(deltaTime);
      renderParticles(ctx);

      // Continue animation if particles exist
      if (particlesRef.current.length > 0) {
        animationRef.current = requestAnimationFrame(animate);
      } else {
        animationTypeRef.current = null;
      }
    },
    [updateParticles, renderParticles],
  );

  const triggerProgressAnimation = useCallback(
    (amount: number, checkpointPosition?: number) => {
      try {
        const canvas = canvasRef.current;
        if (!canvas || animationTypeRef.current) return;

        let position: { x: number; y: number } | undefined;
        if (checkpointPosition !== undefined) {
          // Convert percentage to pixel position
          position = {
            x: (checkpointPosition / 100) * canvas.width,
            y: canvas.height / 2,
          };
        }

        animationTypeRef.current = "progress";
        animationDataRef.current = { amount, position };
        particlesRef.current = createProgressParticles(
          amount,
          canvas,
          position,
        );
        startTimeRef.current = 0;

        if (animationRef.current) {
          cancelAnimationFrame(animationRef.current);
        }
        animationRef.current = requestAnimationFrame(animate);
      } catch (error) {
        console.error("Progress animation failed:", error);
        // Graceful degradation - animation fails silently
      }
    },
    [createProgressParticles, animate],
  );

  const triggerCheckpointAnimation = useCallback(
    (checkpoint: number, checkpointPosition?: number) => {
      try {
        const canvas = canvasRef.current;
        if (!canvas) return;

        let position: { x: number; y: number } | undefined;
        if (checkpointPosition !== undefined) {
          // Convert percentage to pixel position
          position = {
            x: (checkpointPosition / 100) * canvas.width,
            y: canvas.height / 2,
          };
        }

        // Allow checkpoint animation to override progress animation
        if (animationRef.current) {
          cancelAnimationFrame(animationRef.current);
        }

        animationTypeRef.current = "checkpoint";
        animationDataRef.current = { checkpoint, position };
        particlesRef.current = createCheckpointParticles(
          checkpoint,
          canvas,
          position,
        );
        startTimeRef.current = 0;

        animationRef.current = requestAnimationFrame(animate);
      } catch (error) {
        console.error("Checkpoint animation failed:", error);
        // Graceful degradation - animation fails silently
      }
    },
    [createCheckpointParticles, animate],
  );

  const triggerFinaleAnimation = useCallback(
    (checkpointPositions: number[]) => {
      try {
        const canvas = canvasRef.current;
        if (!canvas) return;

        // Clear any existing timeouts
        staggerTimeoutRefs.current.forEach((timeout) => {
          clearTimeout(timeout);
        });
        staggerTimeoutRefs.current = [];

        // Cancel current animation
        if (animationRef.current) {
          cancelAnimationFrame(animationRef.current);
        }

        // Convert percentage positions to pixel positions
        const positions = checkpointPositions.map((pos) => ({
          x: (pos / 100) * canvas.width,
          y: canvas.height / 2,
        }));

        // Start staggered finale effect
        animationTypeRef.current = "finale";
        animationDataRef.current = { positions };

        // Create initial particles (will be added to by staggered effects)
        particlesRef.current = [];
        startTimeRef.current = 0;

        // Stagger the checkpoint explosions with 150ms delays
        positions.forEach((pos, index) => {
          const timeout = setTimeout(() => {
            const checkpointParticles = createCheckpointParticles(
              [100, 500, 1000][index] || 1000,
              canvas,
              pos,
            );
            particlesRef.current.push(...checkpointParticles);

            // Start animation on first checkpoint
            if (index === 0) {
              animationRef.current = requestAnimationFrame(animate);
            }
          }, index * 150);

          staggerTimeoutRefs.current.push(timeout);
        });

        // Add finale particles after all checkpoints have exploded
        const finaleTimeout = setTimeout(
          () => {
            const finaleParticles = createFinaleParticles(canvas, positions);
            particlesRef.current.push(...finaleParticles);
          },
          positions.length * 150 + 500,
        );

        staggerTimeoutRefs.current.push(finaleTimeout);
      } catch (error) {
        console.error("Finale animation failed:", error);
        // Graceful degradation - animation fails silently
      }
    },
    [createCheckpointParticles, createFinaleParticles, animate],
  );

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
      staggerTimeoutRefs.current.forEach((timeout) => {
        clearTimeout(timeout);
      });
    };
  }, []);

  return {
    canvasRef,
    triggerProgressAnimation,
    triggerCheckpointAnimation,
    triggerFinaleAnimation,
  };
};

interface ProgressAnimationCanvasProps {
  className?: string;
}

export const ProgressAnimationCanvas: React.FC<
  ProgressAnimationCanvasProps
> = ({ className = "" }) => {
  const { canvasRef } = useProgressAnimations();
  const containerRef = useRef<HTMLDivElement>(null);

  // Set canvas size to match container
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const resizeCanvas = () => {
      const rect = container.getBoundingClientRect();
      canvas.width = rect.width;
      canvas.height = rect.height;
    };

    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);
    return () => window.removeEventListener("resize", resizeCanvas);
  }, [canvasRef]);

  return (
    <div
      ref={containerRef}
      className={`absolute inset-0 pointer-events-none ${className}`}
    >
      <canvas
        ref={canvasRef}
        className="w-full h-full"
        style={{ imageRendering: "auto" }}
      />
    </div>
  );
};

export default ProgressAnimationCanvas;
