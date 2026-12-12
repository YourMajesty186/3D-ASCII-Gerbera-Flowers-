import { useEffect, useRef, useState } from "react";
import { content, music, colors } from "./content";
import { createGarden } from "./garden3d";
import "./index.css";

const LAST = 5;
const REBOX_DURATION = 3.15; // seconds for bouquet -> open box -> walls close -> lid shuts
const DRAG_THRESHOLD = 8;    // px before a hold becomes a spin instead of a tap
const TAU = Math.PI * 2;
const TYPE_SPEED_MS = 62;    // letter typewriter speed (higher = slower)

// Animation speed multiplier for Steps 1-3 (where The Sha La Das plays)
// Lower = slower (1 = normal speed, 0.5 = half speed)
const STEP_SPEED = {
  1: 0.55, // Gift box open + stems grow + gerberas bloom
  2: 0.45, // Falling petals + bouquet wrap
  3: 0.55, // Floating mini-letters drifting up
};

function wrapAngle(a) {
  return ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
}

export default function App() {
  const gardenRef = useRef(null);
  const letterClipRef = useRef(null);
  const letterCardRef = useRef(null);
  const stepRef = useRef(0);
  const startRef = useRef(performance.now());
  const doneRef = useRef(false); // true = show finished state (used by Previous)
  const reboxRef = useRef({ active: false, start: 0 });
  const canSpinRef = useRef(false);
  const enteredRef = useRef(false);
  const dragRef = useRef({
    down: false,
    dragging: false,
    moved: false,
    pointerId: null,
    startX: 0,
    lastX: 0,
    angle: 0,
  });

  const [step, setStep] = useState(0);
  const [reboxing, setReboxing] = useState(false);
  const [ready, setReady] = useState(false);
  const [entered, setEntered] = useState(false);
  const [muted, setMuted] = useState(false);
  const [typed, setTyped] = useState(0);
  const audioRef = useRef({ el: null, src: null, timers: new Map(), pool: new Map() });
  const mutedRef = useRef(false);
  const fullLetter = content.letter.join("\n\n");

  const enterGift = () => {
    if (enteredRef.current) return;
    enteredRef.current = true;
    setEntered(true);
    playMusic(0);
  };

  const go = (n, finished = false) => {
    const next = Math.max(0, Math.min(LAST, n));
    reboxRef.current.active = false;
    setReboxing(false);

    // Release any active hold and let the bouquet ease smoothly back to center
    const d = dragRef.current;
    d.down = false;
    d.dragging = false;
    d.pointerId = null;
    d.angle = wrapAngle(d.angle);

    stepRef.current = next;
    doneRef.current = finished;
    startRef.current = performance.now();
    setStep(next);

    // Keep full text visible while sliding back into the envelope in Step 5
    if (next === 4) setTyped(finished ? fullLetter.length : 0);
    else if (next === 5) setTyped(fullLetter.length);
    else setTyped(0);
    playMusic(next);
  };

  const startRebox = () => {
    if (reboxRef.current.active) return;
    resetMusicPool();
    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    if (reducedMotion) {
      go(0);
      return;
    }
    const d = dragRef.current;
    d.down = false;
    d.dragging = false;
    d.pointerId = null;
    d.angle = wrapAngle(d.angle);

    reboxRef.current = { active: true, start: performance.now() };
    setReboxing(true);
    playMusic(0);
  };

  function clearFade(el) {
    const timers = audioRef.current.timers;
    if (timers.has(el)) {
      clearInterval(timers.get(el));
      timers.delete(el);
    }
  }

  function resetMusicPool() {
    const a = audioRef.current;
    a.pool.forEach((el) => {
      if (el !== a.el) {
        clearFade(el);
        el.pause();
      }
    });
    a.pool.clear();
  }

  function fade(el, to, done) {
    clearFade(el);
    let v = el.volume;
    if (Math.abs(v - to) < 0.04) {
      el.volume = to;
      done && done();
      return;
    }
    const next = Math.max(0, Math.min(1, v + (to > v ? 0.03 : -0.03)));
    el.volume = next;
    // Fallback for read-only volume (e.g. iOS Safari) so old tracks stop cleanly without overlapping
    if (Math.abs(el.volume - v) < 0.001) {
      done && done();
      return;
    }
    v = el.volume;
    let steps = 0;
    const id = setInterval(() => {
      v = Math.max(0, Math.min(1, v + (to > v ? 0.03 : -0.03)));
      el.volume = v;
      if (Math.abs(v - to) < 0.04 || ++steps >= 40) {
        el.volume = to;
        clearFade(el);
        done && done();
      }
    }, 60);
    audioRef.current.timers.set(el, id);
  }

  function playMusic(i) {
    const a = audioRef.current;
    const src = music[i];
    if (src === a.src) return;
    const old = a.el;
    if (old) fade(old, 0, () => old.pause());
    a.src = src;
    a.el = null;
    if (!src) return;

    // Remember & resume playback position for Track 2 <-> Track 3 only (Track 1 always starts fresh)
    const resumable = src !== music[0];
    let el = resumable ? a.pool.get(src) : null;
    if (el) {
      clearFade(el);
    } else {
      el = new Audio(encodeURI(src));
      el.loop = true;
      el.volume = 0;
      if (resumable) a.pool.set(src, el);
    }

    el.muted = mutedRef.current;
    if (el.paused) el.volume = 0;
    a.el = el;

    if (el.paused) {
      el.play()
        .then(() => {
          if (audioRef.current.el === el) fade(el, mutedRef.current ? 0 : 0.7);
          else el.pause();
        })
        .catch(() => {});
    } else {
      fade(el, mutedRef.current ? 0 : 0.7);
    }
  }

  useEffect(() => {
    mutedRef.current = muted;
    const a = audioRef.current;
    if (muted) {
      a.timers.forEach((id) => clearInterval(id));
      a.timers.clear();
      a.pool.forEach((el) => {
        el.muted = true;
        if (el !== a.el) el.pause();
      });
    }
    const el = a.el;
    if (el) {
      clearFade(el);
      el.muted = muted;
      el.volume = muted ? 0 : 0.7;
      if (!muted && el.paused) el.play().catch(() => {});
    }
  }, [muted]);

  // Clean up audio on unmount (prevents duplicate audio in dev StrictMode)
  useEffect(() => {
    return () => {
      const a = audioRef.current;
      a.timers.forEach((id) => clearInterval(id));
      a.timers.clear();
      if (a.el) a.el.pause();
      a.pool.forEach((el) => el.pause());
      a.pool.clear();
      a.el = null;
      a.src = null;
    };
  }, []);

  // Brief font/canvas ready gate so ASCII never flashes in a fallback font on first load
  useEffect(() => {
    let alive = true;
    const finish = () => alive && setReady(true);
    const fallback = setTimeout(finish, 650);
    if (document.fonts?.ready) {
      document.fonts.ready.then(finish);
    } else {
      finish();
    }
    return () => {
      alive = false;
      clearTimeout(fallback);
    };
  }, []);

  // Start typing smoothly as the letter paper finishes sliding out of the 3D envelope (Step 4)
  useEffect(() => {
    if (step !== 4 || doneRef.current) return;
    let typeId = null;
    const delayId = setTimeout(() => {
      typeId = setInterval(() => setTyped((n) => Math.min(n + 1, fullLetter.length)), TYPE_SPEED_MS);
    }, 2050);
    return () => {
      clearTimeout(delayId);
      if (typeId) clearInterval(typeId);
    };
  }, [step, fullLetter.length]);

  // Auto-scroll the letter box to follow newly typed lines (pauses if she scrolls up to re-read)
  useEffect(() => {
    const card = letterCardRef.current;
    if (!card || step !== 4) return;
    if (typed === 0 || doneRef.current) {
      card.scrollTop = 0;
      return;
    }
    const distanceFromBottom = card.scrollHeight - card.scrollTop - card.clientHeight;
    if (distanceFromBottom < 110) {
      card.scrollTop = card.scrollHeight;
    }
  }, [typed, step]);

  // Full-window 3D ASCII render loop + live 3D-envelope-to-DOM letter sync + gentle spin spring-back
  useEffect(() => {
    const gc = gardenRef.current;
    let raf;
    let lastFrame = performance.now();
    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const quality = window.innerWidth < 420 || (navigator.hardwareConcurrency || 8) <= 4 ? 0.6 : 1;
    const garden = createGarden(colors, quality);

    const onEnvelopeFrame = (env) => {
      const clip = letterClipRef.current;
      const card = letterCardRef.current;
      if (!clip || !card) return;
      if (!env || !env.visible) {
        clip.style.visibility = "hidden";
        clip.style.pointerEvents = "none";
        return;
      }
      clip.style.visibility = "visible";
      clip.style.pointerEvents = stepRef.current === 4 && env.paperT > 0.65 ? "auto" : "none";
      clip.style.height = `${Math.max(120, Math.round(env.slotY))}px`;

      const t = env.paperT;
      const targetW = Math.min(window.innerWidth * 0.88, 440);
      const startScale = Math.min(1, Math.max(0.55, env.slotW / targetW));
      const scaleX = startScale + (1 - startScale) * t;
      const slideY = (1 - t) * 106;
      card.style.opacity = `${Math.min(1, t * 2.8)}`;
      card.style.transform = `translate3d(0, ${slideY.toFixed(2)}%, 0) scaleX(${scaleX.toFixed(4)})`;
    };

    const frame = (now) => {
      const dt = Math.min(0.08, Math.max(0, (now - lastFrame) / 1000));
      lastFrame = now;

      // Gentle spring-back toward front-facing (0 rad) whenever not actively held
      const d = dragRef.current;
      if (!d.dragging && d.angle !== 0) {
        const speed = reboxRef.current.active ? 6.5 : 3.2;
        d.angle *= Math.exp(-speed * dt);
        if (Math.abs(d.angle) < 0.0008) d.angle = 0;
      }

      // Advance re-boxing timeline and hand off seamlessly to Step 0 when closed
      let reboxTime = -1;
      if (reboxRef.current.active) {
        reboxTime = (now - reboxRef.current.start) / 1000;
        if (reboxTime >= REBOX_DURATION) {
          reboxRef.current.active = false;
          setReboxing(false);
          d.angle = 0;
          stepRef.current = 0;
          doneRef.current = false;
          startRef.current = now;
          setStep(0);
          setTyped(0);
          reboxTime = -1;
        }
      }

      const speed = STEP_SPEED[stepRef.current] ?? 1;
      const time = ((now - startRef.current) / 1000) * speed;
      const info = garden.draw(gc, {
        step: stepRef.current,
        time,
        finished: doneRef.current,
        reducedMotion,
        onEnvelopeFrame,
        bouquetSpin: d.angle,
        reboxTime,
      });

      const canSpin = !reboxRef.current.active && Boolean(info?.canSpin);
      canSpinRef.current = canSpin;
      gc.classList.toggle("can-spin", canSpin);
      gc.classList.toggle("is-spinning", canSpin && d.dragging);

      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      garden.dispose();
    };
  }, []);

  // Pointer handlers: hold & drag horizontally to spin 360°; quick tap advances the stage
  const onPointerDown = (e) => {
    if (!enteredRef.current || reboxRef.current.active) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const d = dragRef.current;
    d.down = true;
    d.dragging = false;
    d.moved = false;
    d.pointerId = e.pointerId;
    d.startX = e.clientX;
    d.lastX = e.clientX;
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const onPointerMove = (e) => {
    const d = dragRef.current;
    if (!d.down || d.pointerId !== e.pointerId || !canSpinRef.current) return;
    const dx = e.clientX - d.lastX;
    d.lastX = e.clientX;
    if (!d.moved && Math.abs(e.clientX - d.startX) >= DRAG_THRESHOLD) {
      d.moved = true;
      d.dragging = true;
    }
    if (d.dragging) {
      const span = Math.min(window.innerWidth, 460);
      d.angle += (dx / span) * TAU * 1.05;
    }
  };

  const finishPointer = (e, allowTap) => {
    const d = dragRef.current;
    if (!d.down || d.pointerId !== e.pointerId) return;
    const wasMoved = d.moved;
    d.down = false;
    d.dragging = false;
    d.moved = false;
    d.pointerId = null;
    // Wrap to shortest path back to front so a ~360° spin finishes forward instead of unwinding backward
    d.angle = wrapAngle(d.angle);
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (allowTap && !wasMoved && !reboxRef.current.active && stepRef.current < LAST) {
      go(stepRef.current + 1);
    }
  };

  return (
    <main className={`stage${ready ? " is-ready" : ""}`}>
      {!ready && <div className="loader" aria-live="polite">Preparing your gift...</div>}
      {ready && (
        <div
          className={`intro${entered ? " is-hidden" : ""}`}
          onClick={enterGift}
          aria-hidden={entered}
        >
          <div className="intro-inner">
            <p className="intro-title">A little gift for you</p>
            <button type="button" className="primary" onClick={enterGift}>
              Tap to open
            </button>
          </div>
        </div>
      )}
      <button className="mute" onClick={() => setMuted(!muted)}>{muted ? "Sound off" : "Sound on"}</button>
      <canvas
        ref={gardenRef}
        className="garden"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(e) => finishPointer(e, true)}
        onPointerCancel={(e) => finishPointer(e, false)}
        aria-label="Animated 3D ASCII gerbera gift"
      />
      {(step === 4 || step === 5) && !reboxing && (
        <div ref={letterClipRef} className="letter-clip">
          <article ref={letterCardRef} className="letter">
            <p>{fullLetter.slice(0, typed)}</p>
          </article>
        </div>
      )}
      {entered && !reboxing && (
        <>
          <p className="prompt">{content.prompts[step]}</p>
          <nav className="nav">
            <button disabled={step === 0} onClick={() => go(step - 1, true)}>Previous</button>
            {step === LAST ? (
              <button className="primary" onClick={startRebox}>Watch again</button>
            ) : (
              <button className="primary" onClick={() => go(step + 1)}>Next</button>
            )}
          </nav>
        </>
      )}
    </main>
  );
}