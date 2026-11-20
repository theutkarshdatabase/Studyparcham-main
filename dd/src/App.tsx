import { useEffect, useRef, useState } from "react";
import { ChevronRight, Hexagon } from "lucide-react";

const VIDEO_URL =
  "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260729_102822_0e6c87e8-c141-4744-bf32-ad30db296371.mp4";

const PORTRAIT_URL =
  "https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20260728_050334_5b076e26-0ce7-4898-b432-d764190e448f.png&w=1280&q=85";

function Reveal({
  children,
  delay = 0,
  className = "",
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15 }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`will-change-transform transition-all duration-700 ease-out ${
        visible ? "translate-y-0 opacity-100" : "translate-y-8 opacity-0"
      } ${className}`}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </div>
  );
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource,
  width: number,
  height: number,
  sourceWidth: number,
  sourceHeight: number
) {
  const scale = Math.max(width / sourceWidth, height / sourceHeight);
  const dw = sourceWidth * scale;
  const dh = sourceHeight * scale;
  const dx = (width - dw) / 2;
  const dy = (height - dh) / 2;

  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(source, dx, dy, dw, dh);
}

function ScrollVideo() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const visibleVideoRef = useRef<HTMLVideoElement>(null);
  const [videoReady, setVideoReady] = useState(false);
  const [cacheReady, setCacheReady] = useState(false);

  const framesRef = useRef<ImageBitmap[]>([]);
  const durationRef = useRef(0);
  const targetRef = useRef(0);
  const smoothRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const lastSeekRef = useRef(-1);

  useEffect(() => {
    const video = visibleVideoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    let disposed = false;
    const ctx = canvas.getContext("2d", { alpha: false });

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(window.innerWidth * dpr));
      canvas.height = Math.max(1, Math.round(window.innerHeight * dpr));
      canvas.style.width = "100%";
      canvas.style.height = "100%";

      if (ctx && video.videoWidth && video.videoHeight) {
        drawCover(
          ctx,
          video,
          canvas.width,
          canvas.height,
          video.videoWidth,
          video.videoHeight
        );
      }
    };

    const updateProgress = () => {
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      targetRef.current = Math.min(
        1,
        Math.max(0, window.scrollY / maxScroll)
      );
    };

    const drawFrame = () => {
      if (disposed || !ctx) return;

      smoothRef.current +=
        (targetRef.current - smoothRef.current) * 0.12;

      const p = smoothRef.current;

      if (cacheReady && framesRef.current.length) {
        const index = Math.min(
          framesRef.current.length - 1,
          Math.max(0, Math.round(p * (framesRef.current.length - 1)))
        );
        const frame = framesRef.current[index];
        if (frame) {
          drawCover(
            ctx,
            frame,
            canvas.width,
            canvas.height,
            frame.width,
            frame.height
          );
        }
      } else if (
        videoReady &&
        Number.isFinite(durationRef.current) &&
        durationRef.current > 0
      ) {
        const targetTime = p * Math.max(0, durationRef.current - 0.05);
        if (Math.abs(targetTime - lastSeekRef.current) > 0.04) {
          lastSeekRef.current = targetTime;
          try {
            video.currentTime = targetTime;
          } catch {
            // Some browsers can reject a seek during an active decode.
          }
        }
        if (video.readyState >= 2 && video.videoWidth) {
          drawCover(
            ctx,
            video,
            canvas.width,
            canvas.height,
            video.videoWidth,
            video.videoHeight
          );
        }
      }

      rafRef.current = requestAnimationFrame(drawFrame);
    };

    const onLoadedData = () => {
      durationRef.current = video.duration || 0;
      setVideoReady(true);
      resize();

      // Yield after the visible video has decoded before starting the
      // offscreen frame-cache pass.
      window.setTimeout(() => {
        if (!disposed) void buildCache();
      }, 300);
    };

    const buildCache = async () => {
      if (!video.duration || video.readyState < 2) return;

      const offscreen = document.createElement("video");
      offscreen.muted = true;
      offscreen.playsInline = true;
      offscreen.preload = "auto";
      offscreen.crossOrigin = "anonymous";
      offscreen.src = VIDEO_URL;

      try {
        await new Promise<void>((resolve, reject) => {
          const done = () => resolve();
          const fail = () => reject(new Error("offscreen video failed"));
          if (offscreen.readyState >= 2) done();
          else {
            offscreen.addEventListener("loadeddata", done, { once: true });
            offscreen.addEventListener("error", fail, { once: true });
          }
          offscreen.load();
        });

        if (disposed) return;

        const duration = offscreen.duration || video.duration || 0;
        const count = Math.min(
          90,
          Math.max(24, Math.floor(duration * 12))
        );

        const ratio = Math.min(1, 960 / offscreen.videoWidth);
        const width = Math.max(
          1,
          Math.round(offscreen.videoWidth * ratio)
        );
        const height = Math.max(
          1,
          Math.round(offscreen.videoHeight * ratio)
        );

        const frames: ImageBitmap[] = [];

        for (let i = 0; i < count; i++) {
          if (disposed) break;

          const t =
            count === 1
              ? 0
              : (i / (count - 1)) * Math.max(0, duration - 0.05);

          await new Promise<void>((resolve) => {
            const onSeeked = () => resolve();
            offscreen.addEventListener("seeked", onSeeked, { once: true });
            try {
              offscreen.currentTime = t;
            } catch {
              resolve();
            }
          });

          if (offscreen.readyState < 2) continue;

          const bitmap = await createImageBitmap(offscreen, {
            resizeWidth: width,
            resizeHeight: height,
            resizeQuality: "medium",
          });
          frames.push(bitmap);
        }

        if (!disposed && frames.length >= 2) {
          framesRef.current = frames;
          setCacheReady(true);
        } else {
          frames.forEach((f) => f.close());
        }
      } catch {
        // The visible-video seeking fallback remains active.
      } finally {
        offscreen.removeAttribute("src");
        offscreen.load();
      }
    };

    video.addEventListener("loadeddata", onLoadedData);
    window.addEventListener("resize", resize);
    window.addEventListener("scroll", updateProgress, { passive: true });

    updateProgress();
    resize();
    rafRef.current = requestAnimationFrame(drawFrame);
    video.load();

    return () => {
      disposed = true;
      video.removeEventListener("loadeddata", onLoadedData);
      window.removeEventListener("resize", resize);
      window.removeEventListener("scroll", updateProgress);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      framesRef.current.forEach((frame) => frame.close());
      framesRef.current = [];
    };
  }, [cacheReady, videoReady]);

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#0a0a0a]">
      <img
        src="/hero-poster.jpg"
        alt=""
        aria-hidden="true"
        className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${
          videoReady ? "opacity-0" : "opacity-100"
        }`}
        onError={(e) => {
          e.currentTarget.style.display = "none";
        }}
      />

      <video
        ref={visibleVideoRef}
        src={VIDEO_URL}
        muted
        playsInline
        preload="auto"
        className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${
          videoReady && !cacheReady ? "opacity-100" : "opacity-0"
        }`}
      />

      <canvas
        ref={canvasRef}
        className={`absolute inset-0 h-full w-full transition-opacity duration-500 ${
          cacheReady ? "opacity-100" : "opacity-0"
        }`}
      />
    </div>
  );
}

function Navbar() {
  const links = [
    <span key="projects">
      Projects <sup className="font-mono text-[10px] text-white/60">6</sup>
    </span>,
    "About",
    "Blog",
    "Contact",
  ];

  return (
    <nav className="fixed left-0 right-0 top-0 z-50 border-b border-white/15 bg-black/5 backdrop-blur-[2px]">
      <div className="flex min-h-16 items-center justify-between px-5 sm:min-h-[72px] sm:px-8 md:px-12">
        <Reveal delay={0}>
          <a
            href="#top"
            className="flex items-center gap-2 text-lg font-medium tracking-tight text-white sm:text-xl"
          >
            <Hexagon size={24} strokeWidth={1.5} />
            <span>novaai</span>
          </a>
        </Reveal>

        <div className="hidden items-center gap-8 md:flex lg:gap-10">
          {links.map((link, i) => (
            <Reveal key={i} delay={100 + i * 100}>
              <a
                href="#"
                className="text-sm text-white/85 transition-colors duration-300 hover:text-white"
              >
                {link}
              </a>
            </Reveal>
          ))}
        </div>

        <Reveal delay={500}>
          <a
            href="#consultation"
            className="rounded-md border border-white/20 bg-white/15 px-4 py-2 text-xs text-white backdrop-blur-md transition-colors duration-300 hover:bg-white/25 sm:px-5 sm:text-sm"
          >
            Get Free Consultation
          </a>
        </Reveal>
      </div>
    </nav>
  );
}

function ServiceList() {
  const services = [
    "/ AI AUTOMATION",
    "/ AI INTEGRATION",
    "/ AI AGENT DEVELOPMENT",
  ];

  return (
    <div className="flex flex-col gap-2">
      {services.map((service, i) => (
        <Reveal key={service} delay={150 + i * 120}>
          <div className="font-mono text-xs uppercase tracking-[0.15em] text-white/90 drop-shadow-md">
            {service}
          </div>
        </Reveal>
      ))}
    </div>
  );
}

function ContactCard() {
  return (
    <Reveal delay={420}>
      <div className="flex items-center gap-4 rounded-xl bg-white/15 p-3 backdrop-blur-md">
        <img
          src={PORTRAIT_URL}
          alt="Mitha, co-founder of NovaAI"
          className="h-24 w-20 rounded-lg object-cover"
        />
        <div className="flex flex-col gap-1.5 pr-2">
          <div className="text-sm font-medium text-white">
            Talk with Mitha
          </div>
          <div className="font-mono text-[10px] uppercase tracking-[0.15em] text-white/60">
            Co-founder of NovaAI
          </div>
          <a
            href="#consultation"
            className="mt-1.5 inline-flex w-fit items-center gap-1 rounded-full bg-white px-4 py-2 text-xs font-medium text-black transition-colors duration-300 hover:bg-white/85"
          >
            Book 15-mins call
            <ChevronRight size={14} />
          </a>
        </div>
      </div>
    </Reveal>
  );
}

function SectionOne() {
  return (
    <section
      id="top"
      className="flex min-h-screen flex-col justify-between px-5 pb-12 pt-24 sm:min-h-[100svh] sm:px-8 sm:pb-12 sm:pt-28 md:px-12 md:pb-16"
    >
      <div className="flex flex-col gap-8 sm:flex-row sm:justify-between">
        <ServiceList />

        <Reveal delay={300} className="max-w-xs sm:text-right">
          <p className="text-lg leading-relaxed text-white drop-shadow-md sm:text-xl">
            We design automation that brings clarity, precision, and efficiency
            to the way your company operates.
          </p>
        </Reveal>
      </div>

      <div className="flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
        <div>
          <Reveal delay={150}>
            <div className="mb-5 w-fit border-l-2 border-white bg-white/15 px-3 py-1.5 backdrop-blur-md">
              <span className="font-mono text-[11px] uppercase tracking-[0.15em] text-white">
                We Automate 100+ Businesses
              </span>
            </div>
          </Reveal>

          <Reveal delay={280}>
            <h1 className="max-w-3xl text-5xl font-normal leading-[1.05] tracking-tight text-white drop-shadow-lg sm:text-6xl lg:text-7xl">
              Clear. Precise.
              <br />
              Automated.
            </h1>
          </Reveal>
        </div>

        <ContactCard />
      </div>
    </section>
  );
}

const capabilities = [
  {
    index: "01",
    title: "Real-time vision",
    body: "Reads context as it happens and surfaces what matters before you ask.",
  },
  {
    index: "02",
    title: "Layered insight",
    body: "Moves from rough outline to sharp output without losing the thread.",
  },
  {
    index: "03",
    title: "Adaptive speed",
    body: "Learns your cadence and tightens every pass as you work.",
  },
];

function CapabilityPanel() {
  return (
    <div className="w-full max-w-md rounded-2xl border border-white/15 bg-white/10 px-5 backdrop-blur-md sm:px-6">
      {capabilities.map((item, i) => (
        <Reveal key={item.index} delay={300 + i * 110}>
          <div
            className={`flex gap-5 py-5 ${
              i < capabilities.length - 1 ? "border-b border-white/15" : ""
            }`}
          >
            <div className="pt-0.5 font-mono text-[11px] tracking-[0.15em] text-white/55">
              {item.index}
            </div>

            <div className="min-w-0">
              <div className="group flex items-center gap-2">
                <span className="text-base font-medium text-white sm:text-lg">
                  {item.title}
                </span>
                <ChevronRight
                  size={16}
                  className="text-white/40 transition-all duration-300 group-hover:translate-x-0.5 group-hover:text-white"
                />
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-white/70">
                {item.body}
              </p>
            </div>
          </div>
        </Reveal>
      ))}
    </div>
  );
}

function SectionTwo() {
  return (
    <section
      id="consultation"
      className="flex min-h-screen flex-col justify-between px-5 pb-12 pt-24 sm:min-h-[100svh] sm:px-8 sm:pb-12 sm:pt-28 md:px-12 md:pb-16"
    >
      <div className="flex flex-col gap-8 sm:flex-row sm:items-start sm:justify-between">
        <Reveal delay={120}>
          <div className="w-fit border-l-2 border-white bg-white/15 px-3 py-1.5 backdrop-blur-md">
            <span className="font-mono text-[11px] uppercase tracking-[0.15em] text-white">
              Insight On Demand
            </span>
          </div>
        </Reveal>

        <Reveal delay={220} className="max-w-sm sm:text-right">
          <p className="text-lg leading-relaxed text-white drop-shadow-md sm:text-xl">
            Our AI doesn't just respond — it interprets, sharpens, and
            delivers the signal you need.
          </p>
        </Reveal>
      </div>

      <div className="flex flex-1 flex-col justify-end gap-12 md:flex-row md:items-end md:justify-between md:gap-16">
        <div className="max-w-xl">
          <Reveal delay={180}>
            <h2 className="text-5xl font-normal leading-[1.05] tracking-tight text-white drop-shadow-lg sm:text-6xl lg:text-7xl">
              Learn to see
              <br />
              brilliantly.
            </h2>
          </Reveal>

          <Reveal delay={320}>
            <p className="mt-6 max-w-md text-sm text-white/80 drop-shadow-md sm:text-base">
              From the first sketch to the final render, Nova turns raw intent
              into decisions your team can act on — quietly, precisely, at
              speed.
            </p>
          </Reveal>

          <Reveal delay={420}>
            <div className="mt-8 flex flex-wrap gap-3">
              <a
                href="#demo"
                className="inline-flex items-center gap-1 rounded-full bg-white px-5 py-2.5 text-xs font-medium text-black transition-colors duration-300 hover:bg-white/85 sm:text-sm"
              >
                Run the demo
                <ChevronRight size={14} />
              </a>

              <a
                href="#consultation"
                className="rounded-full border border-white/25 bg-white/10 px-5 py-2.5 text-xs text-white backdrop-blur-md transition-colors duration-300 hover:bg-white/20 sm:text-sm"
              >
                Free consultation
              </a>
            </div>
          </Reveal>
        </div>

        <CapabilityPanel />
      </div>
    </section>
  );
}

export default function App() {
  return (
    <div className="relative min-h-screen bg-[#0a0a0a] text-white">
      <ScrollVideo />

      <div className="relative z-10">
        <Navbar />

        <main>
          <SectionOne />

          <div className="h-[80vh]" aria-hidden="true" />

          <SectionTwo />
        </main>
      </div>
    </div>
  );
}