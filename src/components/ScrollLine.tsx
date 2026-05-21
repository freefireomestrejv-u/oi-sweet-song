import { useEffect, useState } from "react";

export function ScrollLine() {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight > 0) {
        setProgress(Math.min(scrollTop / docHeight, 1));
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div className="absolute left-1/2 -translate-x-1/2 top-[680px] sm:top-[750px] bottom-0 w-[2px] z-[1] pointer-events-none">
      {/* Track (faint) */}
      <div className="absolute inset-0 bg-white/[0.03] rounded-full" />

      {/* Filled portion */}
      <div
        className="absolute top-0 left-0 w-full rounded-full bg-gradient-to-b from-white/20 via-white/10 to-white/5 origin-top transition-none"
        style={{ height: `${progress * 100}%` }}
      />

      {/* Glow tip */}
      <div
        className="absolute left-1/2 -translate-x-1/2 w-3 h-3 rounded-full bg-white/30 blur-[6px] transition-none"
        style={{ top: `calc(${progress * 100}% - 6px)` }}
      />
      <div
        className="absolute left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-white/60 transition-none"
        style={{ top: `calc(${progress * 100}% - 3px)` }}
      />
    </div>
  );
}
