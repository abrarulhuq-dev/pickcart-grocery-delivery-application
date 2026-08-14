import { motion } from "framer-motion";
import { BRAND } from "../hooks/brandColor";

export default function Particles() {
  const dots = Array.from({ length: 14 });
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      {dots.map((_, i) => {
        const size = 4 + ((i * 7) % 8);
        const left = (i * 37) % 100;
        const delay = (i % 5) * 0.6;
        const dur = 7 + (i % 4);
        return (
          <motion.span
            key={i}
            className="absolute rounded-full"
            style={{
              left: `${left}%`,
              bottom: -20,
              width: size,
              height: size,
              background:
                i % 2 === 0
                  ? `${BRAND.primary}55`
                  : `${BRAND.secondary}40`,
              filter: "blur(0.5px)",
            }}
            animate={{ y: [-20, -600], opacity: [0, 1, 0] }}
            transition={{ duration: dur, repeat: Infinity, delay, ease: "linear" }}
          />
        );
      })}
    </div>
  );
}