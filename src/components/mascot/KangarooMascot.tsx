import { useEffect, useId, useRef } from 'react';
import { useTranslation } from 'react-i18next';

const EYE_LEFT = { x: 129, y: 148 };
const EYE_RIGHT = { x: 191, y: 148 };
const MAX_PUPIL_OFFSET = 4.2;
const MAX_HEAD_TILT_DEG = 3;
const IDLE_RETURN_MS = 3000;

interface KangarooMascotProps {
  className?: string;
}

export function KangarooMascot({ className = '' }: KangarooMascotProps) {
  const { t } = useTranslation();
  const rawId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const id = (name: string) => `km-${rawId}-${name}`;

  const svgRef = useRef<SVGSVGElement | null>(null);
  const breatheRef = useRef<SVGGElement | null>(null);
  const headRef = useRef<SVGGElement | null>(null);
  const earLeftRef = useRef<SVGGElement | null>(null);
  const earRightRef = useRef<SVGGElement | null>(null);
  const pupilLeftRef = useRef<SVGGElement | null>(null);
  const pupilRightRef = useRef<SVGGElement | null>(null);
  const lidLeftRef = useRef<SVGRectElement | null>(null);
  const lidRightRef = useRef<SVGRectElement | null>(null);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || typeof window === 'undefined') return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reducedMotion = motionQuery.matches;

    let isVisible = true;
    let isDocHidden = document.hidden;
    let rafId: number | null = null;

    // Cached bounding rect updated on pointer/resize/scroll to avoid layout thrash in rAF.
    let cachedRect: DOMRect | null = null;
    const refreshRect = () => {
      cachedRect = svg.getBoundingClientRect();
    };
    refreshRect();

    // Eye & head targets vs smoothed current values.
    let targetLx = 0;
    let targetLy = 0;
    let targetRx = 0;
    let targetRy = 0;
    let targetTilt = 0;
    let targetHeadX = 0;
    let targetHeadY = 0;

    let curLx = 0;
    let curLy = 0;
    let curRx = 0;
    let curRy = 0;
    let curTilt = 0;
    let curHeadX = 0;
    let curHeadY = 0;

    let lastInputAt = 0;

    // Blink & ear twitch schedules (timestamps in ms).
    const nowInit = performance.now();
    let nextBlinkAt = nowInit + 2600 + Math.random() * 2200;
    let blinkStartAt = -1;
    const BLINK_DURATION = 160;

    let nextTwitchAt = nowInit + 4800 + Math.random() * 3500;
    let twitchStartAt = -1;
    let twitchSide: 'left' | 'right' = 'right';
    const TWITCH_DURATION = 260;

    const applyPupilsAndHead = (
      lx: number,
      ly: number,
      rx: number,
      ry: number,
      tilt: number,
      hx: number,
      hy: number,
    ) => {
      if (pupilLeftRef.current) {
        pupilLeftRef.current.setAttribute(
          'transform',
          `translate(${lx.toFixed(2)} ${ly.toFixed(2)})`,
        );
      }
      if (pupilRightRef.current) {
        pupilRightRef.current.setAttribute(
          'transform',
          `translate(${rx.toFixed(2)} ${ry.toFixed(2)})`,
        );
      }
      if (headRef.current) {
        headRef.current.setAttribute(
          'transform',
          `translate(${hx.toFixed(2)} ${hy.toFixed(2)}) rotate(${tilt.toFixed(2)} 160 205)`,
        );
      }
    };

    const computeEyeVector = (
      svgX: number,
      svgY: number,
      eye: { x: number; y: number },
    ) => {
      const dx = svgX - eye.x;
      const dy = svgY - eye.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 0.001) return { x: 0, y: 0 };
      const scale = Math.min(1, dist / 68) * MAX_PUPIL_OFFSET;
      return { x: (dx / dist) * scale, y: (dy / dist) * scale };
    };

    const handlePointerPosition = (clientX: number, clientY: number) => {
      if (!cachedRect || cachedRect.width === 0 || cachedRect.height === 0) {
        refreshRect();
      }
      if (!cachedRect || cachedRect.width === 0 || cachedRect.height === 0) {
        return;
      }

      const svgX = ((clientX - cachedRect.left) / cachedRect.width) * 320;
      const svgY = ((clientY - cachedRect.top) / cachedRect.height) * 320;

      const leftVec = computeEyeVector(svgX, svgY, EYE_LEFT);
      const rightVec = computeEyeVector(svgX, svgY, EYE_RIGHT);

      targetLx = leftVec.x;
      targetLy = leftVec.y;
      targetRx = rightVec.x;
      targetRy = rightVec.y;

      const normX = Math.max(-1, Math.min(1, (svgX - 160) / 220));
      const normY = Math.max(-1, Math.min(1, (svgY - 155) / 220));
      targetTilt = normX * MAX_HEAD_TILT_DEG;
      targetHeadX = normX * 2.2;
      targetHeadY = normY * 1.6;
      lastInputAt = performance.now();

      if (reducedMotion) {
        // Direct eye tracking with no smoothing or idle animation.
        curLx = targetLx;
        curLy = targetLy;
        curRx = targetRx;
        curRy = targetRy;
        applyPupilsAndHead(curLx, curLy, curRx, curRy, 0, 0, 0);
        return;
      }

      startLoop();
    };

    const stopLoop = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const resetIdleTransforms = () => {
      if (breatheRef.current) {
        breatheRef.current.removeAttribute('transform');
      }
      if (lidLeftRef.current) {
        lidLeftRef.current.setAttribute('transform', 'translate(0 0) scale(1 0)');
        lidLeftRef.current.setAttribute('opacity', '0');
      }
      if (lidRightRef.current) {
        lidRightRef.current.setAttribute('transform', 'translate(0 0) scale(1 0)');
        lidRightRef.current.setAttribute('opacity', '0');
      }
      if (earLeftRef.current) earLeftRef.current.removeAttribute('transform');
      if (earRightRef.current) earRightRef.current.removeAttribute('transform');
    };

    const tick = (now: number) => {
      if (isDocHidden || !isVisible || reducedMotion) {
        rafId = null;
        return;
      }

      // Return eyes and head to center after ~3s of inactivity.
      if (lastInputAt > 0 && now - lastInputAt > IDLE_RETURN_MS) {
        targetLx = 0;
        targetLy = 0;
        targetRx = 0;
        targetRy = 0;
        targetTilt = 0;
        targetHeadX = 0;
        targetHeadY = 0;
      }

      const lerp = 0.16;
      curLx += (targetLx - curLx) * lerp;
      curLy += (targetLy - curLy) * lerp;
      curRx += (targetRx - curRx) * lerp;
      curRy += (targetRy - curRy) * lerp;
      curTilt += (targetTilt - curTilt) * 0.12;
      curHeadX += (targetHeadX - curHeadX) * 0.12;
      curHeadY += (targetHeadY - curHeadY) * 0.12;

      applyPupilsAndHead(
        curLx,
        curLy,
        curRx,
        curRy,
        curTilt,
        curHeadX,
        curHeadY,
      );

      // Gentle idle breathing (~1.5% scale, 3.8s cycle).
      if (breatheRef.current) {
        const wave = (Math.sin((now / 3800) * Math.PI * 2) + 1) * 0.5;
        const s = 1 + wave * 0.015;
        breatheRef.current.setAttribute(
          'transform',
          `translate(160 310) scale(${s.toFixed(4)}) translate(-160 -310)`,
        );
      }

      // Natural periodic blink.
      if (blinkStartAt < 0 && now >= nextBlinkAt) {
        blinkStartAt = now;
      }
      if (blinkStartAt >= 0) {
        const elapsed = now - blinkStartAt;
        if (elapsed >= BLINK_DURATION) {
          blinkStartAt = -1;
          nextBlinkAt = now + 3200 + Math.random() * 2600;
          if (lidLeftRef.current) {
            lidLeftRef.current.setAttribute('opacity', '0');
          }
          if (lidRightRef.current) {
            lidRightRef.current.setAttribute('opacity', '0');
          }
        } else {
          const phase = elapsed / BLINK_DURATION;
          const amount = phase < 0.5 ? phase * 2 : (1 - phase) * 2;
          const sy = Math.max(0.01, amount);
          const tx = `translate(0 129) scale(1 ${sy.toFixed(3)}) translate(0 -129)`;
          if (lidLeftRef.current) {
            lidLeftRef.current.setAttribute('transform', tx);
            lidLeftRef.current.setAttribute('opacity', '1');
          }
          if (lidRightRef.current) {
            lidRightRef.current.setAttribute('transform', tx);
            lidRightRef.current.setAttribute('opacity', '1');
          }
        }
      }

      // Occasional cute ear twitch.
      if (twitchStartAt < 0 && now >= nextTwitchAt) {
        twitchStartAt = now;
        twitchSide = Math.random() < 0.5 ? 'left' : 'right';
      }
      if (twitchStartAt >= 0) {
        const elapsed = now - twitchStartAt;
        const targetEar =
          twitchSide === 'left' ? earLeftRef.current : earRightRef.current;
        if (elapsed >= TWITCH_DURATION) {
          twitchStartAt = -1;
          nextTwitchAt = now + 5500 + Math.random() * 4000;
          if (targetEar) targetEar.removeAttribute('transform');
        } else if (targetEar) {
          const angle =
            Math.sin((elapsed / TWITCH_DURATION) * Math.PI * 2) *
            (twitchSide === 'left' ? -6 : 6);
          const pivotX = twitchSide === 'left' ? 132 : 188;
          targetEar.setAttribute(
            'transform',
            `rotate(${angle.toFixed(2)} ${pivotX} 118)`,
          );
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (rafId !== null || isDocHidden || !isVisible || reducedMotion) return;
      rafId = window.requestAnimationFrame(tick);
    };

    const onPointerMove = (event: PointerEvent) => {
      handlePointerPosition(event.clientX, event.clientY);
    };

    const onTouchMove = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (touch) {
        handlePointerPosition(touch.clientX, touch.clientY);
      }
    };

    const onVisibilityChange = () => {
      isDocHidden = document.hidden;
      if (isDocHidden) {
        stopLoop();
      } else {
        refreshRect();
        startLoop();
      }
    };

    const onMotionChange = (event: MediaQueryListEvent) => {
      reducedMotion = event.matches;
      if (reducedMotion) {
        stopLoop();
        resetIdleTransforms();
        applyPupilsAndHead(curLx, curLy, curRx, curRy, 0, 0, 0);
      } else {
        startLoop();
      }
    };

    const observer =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              const entry = entries[0];
              isVisible = Boolean(entry?.isIntersecting);
              if (isVisible) {
                refreshRect();
                startLoop();
              } else {
                stopLoop();
              }
            },
            { threshold: 0.05 },
          )
        : null;

    observer?.observe(svg);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('touchstart', onTouchMove, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('resize', refreshRect, { passive: true });
    window.addEventListener('scroll', refreshRect, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);
    motionQuery.addEventListener('change', onMotionChange);

    if (!reducedMotion) {
      startLoop();
    }

    return () => {
      stopLoop();
      observer?.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('touchstart', onTouchMove);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('resize', refreshRect);
      window.removeEventListener('scroll', refreshRect);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      motionQuery.removeEventListener('change', onMotionChange);
    };
  }, []);

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 320 320"
      role="img"
      aria-label={t('home.mascotAriaLabel')}
      className={['block h-auto w-full select-none', className]
        .filter(Boolean)
        .join(' ')}
    >
      <defs>
        <radialGradient
          id={id('furHead')}
          cx="48%"
          cy="30%"
          r="66%"
          fx="46%"
          fy="22%"
        >
          <stop offset="0%" stopColor="#f5cb97" />
          <stop offset="44%" stopColor="#dd9b58" />
          <stop offset="82%" stopColor="#bb7134" />
          <stop offset="100%" stopColor="#92501e" />
        </radialGradient>
        <radialGradient id={id('foreheadGlow')} cx="50%" cy="25%" r="55%">
          <stop offset="0%" stopColor="#fff6e6" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#fff6e6" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('furCheek')} cx="50%" cy="42%" r="56%">
          <stop offset="0%" stopColor="#f2c085" />
          <stop offset="70%" stopColor="#d38c49" />
          <stop offset="100%" stopColor="#ae662a" />
        </radialGradient>
        <radialGradient id={id('blushGrad')} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#e87468" stopOpacity="0.42" />
          <stop offset="100%" stopColor="#e87468" stopOpacity="0" />
        </radialGradient>
        <linearGradient
          id={id('furEarL')}
          x1="15%"
          y1="0%"
          x2="82%"
          y2="100%"
        >
          <stop offset="0%" stopColor="#9b5622" />
          <stop offset="20%" stopColor="#db9753" />
          <stop offset="74%" stopColor="#c67d3d" />
          <stop offset="100%" stopColor="#a25c26" />
        </linearGradient>
        <linearGradient
          id={id('furEarR')}
          x1="85%"
          y1="0%"
          x2="18%"
          y2="100%"
        >
          <stop offset="0%" stopColor="#9b5622" />
          <stop offset="20%" stopColor="#db9753" />
          <stop offset="74%" stopColor="#c67d3d" />
          <stop offset="100%" stopColor="#a25c26" />
        </linearGradient>
        <linearGradient
          id={id('innerEar')}
          x1="50%"
          y1="8%"
          x2="50%"
          y2="95%"
        >
          <stop offset="0%" stopColor="#f0bfa0" />
          <stop offset="48%" stopColor="#fde8d6" />
          <stop offset="100%" stopColor="#e3a783" />
        </linearGradient>
        <radialGradient id={id('furBody')} cx="50%" cy="20%" r="74%">
          <stop offset="0%" stopColor="#e9af6f" />
          <stop offset="56%" stopColor="#c77f3f" />
          <stop offset="100%" stopColor="#8b4b1b" />
        </radialGradient>
        <radialGradient id={id('furPaw')} cx="45%" cy="30%" r="65%">
          <stop offset="0%" stopColor="#f1bf84" />
          <stop offset="65%" stopColor="#cf8644" />
          <stop offset="100%" stopColor="#9c5823" />
        </radialGradient>
        <radialGradient id={id('creamChest')} cx="50%" cy="28%" r="68%">
          <stop offset="0%" stopColor="#fffbf4" />
          <stop offset="65%" stopColor="#f6e4ca" />
          <stop offset="100%" stopColor="#dec098" />
        </radialGradient>
        <radialGradient id={id('muzzleGrad')} cx="50%" cy="28%" r="68%">
          <stop offset="0%" stopColor="#fffbf5" />
          <stop offset="56%" stopColor="#f9ead5" />
          <stop offset="88%" stopColor="#e5c7a0" />
          <stop offset="100%" stopColor="#cfa678" />
        </radialGradient>
        <radialGradient id={id('irisGrad')} cx="46%" cy="36%" r="62%">
          <stop offset="0%" stopColor="#985828" />
          <stop offset="45%" stopColor="#522910" />
          <stop offset="84%" stopColor="#241005" />
          <stop offset="100%" stopColor="#140802" />
        </radialGradient>
        <radialGradient id={id('irisGlow')} cx="50%" cy="82%" r="48%">
          <stop offset="0%" stopColor="#e2964a" stopOpacity="0.8" />
          <stop offset="100%" stopColor="#e2964a" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('noseGrad')} cx="44%" cy="28%" r="66%">
          <stop offset="0%" stopColor="#5e3e30" />
          <stop offset="52%" stopColor="#2c1912" />
          <stop offset="100%" stopColor="#150b07" />
        </radialGradient>
        <radialGradient id={id('chinShadow')} cx="50%" cy="35%" r="55%">
          <stop offset="0%" stopColor="#572609" stopOpacity="0.42" />
          <stop offset="100%" stopColor="#572609" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('eyeSocketShadow')} cx="50%" cy="54%" r="54%">
          <stop offset="0%" stopColor="#87481a" stopOpacity="0.26" />
          <stop offset="100%" stopColor="#87481a" stopOpacity="0" />
        </radialGradient>
        <clipPath id={id('eyeClipL')}>
          <ellipse cx="129" cy="148" rx="17.5" ry="17.5" />
        </clipPath>
        <clipPath id={id('eyeClipR')}>
          <ellipse cx="191" cy="148" rx="17.5" ry="17.5" />
        </clipPath>
      </defs>

      <g ref={breatheRef}>
        {/* Shoulders, Chest & Tucked Kangaroo Paws */}
        <g>
          <path
            d="M84 298 C88 250 116 228 160 228 C204 228 232 250 236 298 C214 309 188 313 160 313 C132 313 106 309 84 298 Z"
            fill={`url(#${id('furBody')})`}
          />
          <path
            d="M90 288 C94 256 112 238 134 233"
            fill="none"
            stroke="#fff3df"
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.28"
          />
          <path
            d="M230 288 C226 256 208 238 186 233"
            fill="none"
            stroke="#fff3df"
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.28"
          />
          <path
            d="M122 304 C124 264 139 246 160 246 C181 246 196 264 198 304 C186 309 173 312 160 312 C147 312 134 309 122 304 Z"
            fill={`url(#${id('creamChest')})`}
          />
          <ellipse
            cx="160"
            cy="252"
            rx="44"
            ry="11"
            fill={`url(#${id('chinShadow')})`}
          />
          <g>
            <path
              d="M104 295 C104 275 120 269 130 279 C138 287 134 303 122 305 C111 306 104 301 104 295 Z"
              fill={`url(#${id('furPaw')})`}
            />
            <path
              d="M114 291 C116 296 119 300 121 302 M121 287 C124 292 126 297 127 300"
              fill="none"
              stroke="#8f4e1f"
              strokeWidth="1.5"
              strokeLinecap="round"
              opacity="0.55"
            />
            <path
              d="M216 295 C216 275 200 269 190 279 C182 287 186 303 198 305 C209 306 216 301 216 295 Z"
              fill={`url(#${id('furPaw')})`}
            />
            <path
              d="M206 291 C204 296 201 300 199 302 M199 287 C196 292 194 297 193 300"
              fill="none"
              stroke="#8f4e1f"
              strokeWidth="1.5"
              strokeLinecap="round"
              opacity="0.55"
            />
          </g>
        </g>

        {/* Brand Red Kora Scarf (theme-token driven) */}
        <g>
          <path
            d="M174 246 C184 256 188 270 185 289 C178 292 170 291 165 286 C167 272 165 258 161 248 Z"
            fill="#572609"
            opacity="0.18"
          />
          <path
            d="M176 240 C187 249 193 264 190 284 C183 289 173 288 168 282 C170 268 168 254 163 243 Z"
            fill="var(--accent-active)"
          />
          <path
            d="M178 240 C186 249 190 263 187 280 C182 284 176 283 172 279 C174 267 172 254 167 243 Z"
            fill="var(--accent)"
          />
          <path
            d="M108 228 C126 244 194 244 212 228 C218 238 214 251 201 257 C177 265 143 265 119 257 C106 251 102 238 108 228 Z"
            fill="var(--accent)"
          />
          <path
            d="M114 234 C134 247 186 247 206 234"
            fill="none"
            stroke="#ffffff"
            strokeWidth="2.4"
            strokeLinecap="round"
            opacity="0.28"
          />
          <path
            d="M116 251 C141 261 179 261 204 251"
            fill="none"
            stroke="var(--accent-active)"
            strokeWidth="3.2"
            strokeLinecap="round"
            opacity="0.58"
          />
          <ellipse cx="176" cy="247" rx="12.5" ry="9.5" fill="var(--accent)" />
          <ellipse
            cx="176"
            cy="249"
            rx="10.5"
            ry="6.5"
            fill="var(--accent-active)"
            opacity="0.35"
          />
          <path
            d="M169 243 C173 240 180 240 183 243"
            fill="none"
            stroke="#ffffff"
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.35"
          />
          <ellipse
            cx="160"
            cy="237"
            rx="28"
            ry="6"
            fill={`url(#${id('chinShadow')})`}
          />
        </g>

        {/* Head Group (subtle parallax tilt toward pointer) */}
        <g ref={headRef}>
          {/* Left Kangaroo Ear */}
          <g ref={earLeftRef}>
            <path
              d="M132 118 C96 90 54 44 68 23 C81 6 121 34 146 98 Z"
              fill={`url(#${id('furEarL')})`}
            />
            <path
              d="M126 107 C97 83 68 48 77 33 C85 21 114 45 135 95 Z"
              fill={`url(#${id('innerEar')})`}
            />
            <path
              d="M78 36 C76 49 92 75 116 99"
              fill="none"
              stroke="#ffffff"
              strokeWidth="1.6"
              strokeLinecap="round"
              opacity="0.35"
            />
          </g>

          {/* Right Kangaroo Ear */}
          <g ref={earRightRef}>
            <path
              d="M188 118 C224 90 266 44 252 23 C239 6 199 34 174 98 Z"
              fill={`url(#${id('furEarR')})`}
            />
            <path
              d="M194 107 C223 83 252 48 243 33 C235 21 206 45 185 95 Z"
              fill={`url(#${id('innerEar')})`}
            />
            <path
              d="M242 36 C244 49 228 75 204 99"
              fill="none"
              stroke="#ffffff"
              strokeWidth="1.6"
              strokeLinecap="round"
              opacity="0.35"
            />
          </g>

          {/* Cranium & Cheeks */}
          <path
            d="M160 85 C202 85 225 112 227 147 C233 166 230 189 213 205 C197 221 179 232 160 232 C141 232 123 221 107 205 C90 189 87 166 93 147 C95 112 118 85 160 85 Z"
            fill={`url(#${id('furHead')})`}
          />
          <ellipse
            cx="160"
            cy="108"
            rx="46"
            ry="22"
            fill={`url(#${id('foreheadGlow')})`}
          />
          <ellipse
            cx="114"
            cy="178"
            rx="22"
            ry="18"
            fill={`url(#${id('furCheek')})`}
            opacity="0.5"
          />
          <ellipse
            cx="206"
            cy="178"
            rx="22"
            ry="18"
            fill={`url(#${id('furCheek')})`}
            opacity="0.5"
          />
          <path
            d="M148 88 C151 74 160 74 162 84 C167 76 175 80 170 89 Z"
            fill="#edb97c"
          />

          {/* Cream Muzzle */}
          <path
            d="M160 154 C185 154 200 171 196 196 C192 215 178 228 160 228 C142 228 128 215 124 196 C120 171 135 154 160 154 Z"
            fill={`url(#${id('muzzleGrad')})`}
          />

          {/* Rosy Cheek Blushes */}
          <ellipse
            cx="108"
            cy="180"
            rx="16"
            ry="10"
            fill={`url(#${id('blushGrad')})`}
          />
          <ellipse
            cx="212"
            cy="180"
            rx="16"
            ry="10"
            fill={`url(#${id('blushGrad')})`}
          />

          {/* Soft Eye-Socket Shading */}
          <ellipse
            cx="129"
            cy="150"
            rx="22"
            ry="21"
            fill={`url(#${id('eyeSocketShadow')})`}
          />
          <ellipse
            cx="191"
            cy="150"
            rx="22"
            ry="21"
            fill={`url(#${id('eyeSocketShadow')})`}
          />

          {/* Left Eye */}
          <g>
            <ellipse cx="129" cy="148" rx="17.5" ry="17.5" fill="#ffffff" />
            <g clipPath={`url(#${id('eyeClipL')})`}>
              <g ref={pupilLeftRef}>
                <circle
                  cx="130"
                  cy="149"
                  r="13.2"
                  fill={`url(#${id('irisGrad')})`}
                />
                <circle
                  cx="130"
                  cy="149"
                  r="12"
                  fill={`url(#${id('irisGlow')})`}
                />
                <circle cx="130" cy="149" r="7.2" fill="#120703" />
                <circle cx="135" cy="142.5" r="4.5" fill="#ffffff" />
                <circle
                  cx="124.5"
                  cy="154"
                  r="2"
                  fill="#ffffff"
                  opacity="0.9"
                />
              </g>
              <rect
                ref={lidLeftRef}
                x="110"
                y="129"
                width="38"
                height="38"
                fill="#d4914e"
                opacity="0"
              />
            </g>
            <path
              d="M109 144 C113 128 144 128 147 145"
              fill="none"
              stroke="#3c1d0b"
              strokeWidth="3.4"
              strokeLinecap="round"
            />
            <path
              d="M114 159 C121 165 137 165 144 159"
              fill="none"
              stroke="#9e5a27"
              strokeWidth="1.3"
              strokeLinecap="round"
              opacity="0.55"
            />
          </g>

          {/* Right Eye */}
          <g>
            <ellipse cx="191" cy="148" rx="17.5" ry="17.5" fill="#ffffff" />
            <g clipPath={`url(#${id('eyeClipR')})`}>
              <g ref={pupilRightRef}>
                <circle
                  cx="190"
                  cy="149"
                  r="13.2"
                  fill={`url(#${id('irisGrad')})`}
                />
                <circle
                  cx="190"
                  cy="149"
                  r="12"
                  fill={`url(#${id('irisGlow')})`}
                />
                <circle cx="190" cy="149" r="7.2" fill="#120703" />
                <circle cx="195" cy="142.5" r="4.5" fill="#ffffff" />
                <circle
                  cx="184.5"
                  cy="154"
                  r="2"
                  fill="#ffffff"
                  opacity="0.9"
                />
              </g>
              <rect
                ref={lidRightRef}
                x="172"
                y="129"
                width="38"
                height="38"
                fill="#d4914e"
                opacity="0"
              />
            </g>
            <path
              d="M173 145 C176 128 207 128 211 144"
              fill="none"
              stroke="#3c1d0b"
              strokeWidth="3.4"
              strokeLinecap="round"
            />
            <path
              d="M176 159 C183 165 199 165 206 159"
              fill="none"
              stroke="#9e5a27"
              strokeWidth="1.3"
              strokeLinecap="round"
              opacity="0.55"
            />
          </g>

          {/* Eyebrows */}
          <path
            d="M115 123 C123 118 134 118 141 122"
            fill="none"
            stroke="#7d4219"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <path
            d="M179 122 C186 118 197 118 205 123"
            fill="none"
            stroke="#7d4219"
            strokeWidth="2.6"
            strokeLinecap="round"
          />

          {/* Nose & Smile */}
          <path
            d="M147 180 C147 172.5 173 172.5 173 180 C173 187.5 165.5 192.5 160 192.5 C154.5 192.5 147 187.5 147 180 Z"
            fill={`url(#${id('noseGrad')})`}
          />
          <ellipse
            cx="157"
            cy="177.2"
            rx="4.6"
            ry="1.9"
            fill="#ffffff"
            opacity="0.45"
          />
          <path
            d="M160 192.5 L160 200.5"
            stroke="#5a3118"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M147 201.5 C151 208 158 208 160 201.5 C162 208 169 208 173 201.5"
            fill="none"
            stroke="#5a3118"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <ellipse
            cx="160"
            cy="217"
            rx="11"
            ry="4"
            fill="#ffffff"
            opacity="0.35"
          />
        </g>
      </g>
    </svg>
  );
}
