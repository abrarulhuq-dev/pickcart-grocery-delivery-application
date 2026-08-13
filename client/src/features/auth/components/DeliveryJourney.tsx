import { Bike, Home, MapPin, Package, ShoppingCart } from "lucide-react";
import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

const STEPS = [
  { id: 0, label: "Picked", icon: ShoppingCart },
  { id: 1, label: "Packed", icon: Package },
  { id: 2, label: "Out for Delivery", icon: Bike },
  { id: 3, label: "Delivered", icon: Home },
];

const BRAND = {
  green: "#22C55E",
  blue: "#2563EB",
  bg: "#F8FAFC",
  text: "#0F172A",
};



const TRANSITION = {
  duration: 1.2,
  ease: [0.22, 1, 0.36, 1],
};

const PIN_TRANSITION = {
  duration: 1.6,
  repeat: Infinity,
  ease: "easeInOut",
};

const TRAIL_TRANSITION = {
  duration: 1.2,
  repeat: Infinity,
};

const PIN_SIZE = {
  width: 16,
  height: 16,
};

export default function DeliveryJourney() {
  const [active, setActive] = useState(2);

  useEffect(() => {
    const t = setInterval(() => {
      setActive((a) => (a + 1) % STEPS.length);
    }, 3500);
    return () => clearInterval(t);
  }, []);

  // Progress percentage along the route (0..1)
  const progress = active / (STEPS.length - 1);

  return (
    <div className="relative w-full rounded-3xl bg-white/70 backdrop-blur-xl border border-white/60 shadow-[0_20px_60px_-20px_rgba(15,23,42,0.15)] p-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <p className="text-xs font-semibold tracking-widest text-[#22C55E] uppercase">
            Live Tracking
          </p>
          <h3 className="text-xl font-bold text-app-green mt-1">
            Your order, every step of the way
          </h3>
        </div>
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#22C55E]/10 border border-[#22C55E]/20">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#22C55E] opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-[#22C55E]" />
          </span>
          <span className="text-xs font-semibold text-[#16a34a]">Live</span>
        </div>
      </div>

      {/* Journey track */}
      <div className="relative h-32">
        {/* Base line */}
        <div className="absolute left-6 right-6 top-1/2 -translate-y-1/2 h-1.5 rounded-full bg-slate-200/80 overflow-hidden">
          <motion.div
            className="h-full rounded-full"
            style={{
              background: `linear-gradient(90deg, ${BRAND.green} 0%, ${BRAND.blue} 100%)`,
            }}
            initial={{ width: "0%" }}
            animate={{ width: `${progress * 100}%` }}
            transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
          />
        </div>

        {/* Moving bike with floating pin */}
        <div
          className="absolute top-12 z-20"
          style={{ left: "1.5rem", right: "1.5rem" }}
        >
          <motion.div
            className="relative"
            animate={{ left: `${progress * 100}%` }}
            initial={{ left: "0%" }}
            transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
            style={{
              position: "absolute",
              top: 0,
              transform: "translate(-50%, -50%)",
            }}
          >
            {/* Floating pin */}
            <motion.div
              className="absolute -top-10 left-1/2 -translate-x-1/2"
              animate={{ y: [0, -4, 0] }}
              transition={{
                duration: 1.6,
                repeat: Infinity,
                ease: "easeInOut",
              }}
            >
              <div className="relative">
                <div className="px-2.5 py-1 rounded-lg bg-[#0F172A] text-white text-[10px] font-semibold whitespace-nowrap shadow-lg">
                  <MapPin className="inline w-3 h-3 mr-0.5 -mt-0.5" />
                  Rider
                </div>
                <div className="absolute left-1/2 -translate-x-1/2 -bottom-1 w-2 h-2 rotate-45 bg-[#0F172A]" />
              </div>
            </motion.div>

            {/* Motion blur trail */}
            <motion.div
              className="absolute top-1/2 right-full -translate-y-1/2 h-3 w-10 rounded-full"
              style={{
                background:
                  "linear-gradient(90deg, transparent 0%, rgba(37,99,235,0.35) 100%)",
                filter: "blur(6px)",
              }}
              animate={{ opacity: [0.3, 0.7, 0.3] }}
              transition={{ duration: 1.2, repeat: Infinity }}
            />

            {/* Bike chip */}
            <motion.div
              className="relative grid place-items-center w-12 h-12 rounded-full bg-gradient-to-br from-[#2563EB] to-[#1d4ed8] shadow-[0_10px_30px_-5px_rgba(37,99,235,0.6)] ring-4 ring-white"
              animate={{ rotate: [0, -3, 0, 3, 0] }}
              transition={{ duration: 0.8, repeat: Infinity }}
            >
              <Bike className="w-6 h-6 text-white" strokeWidth={2.5} />
            </motion.div>
          </motion.div>
        </div>

        {/* Checkpoints */}
        <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 flex justify-between px-0">
          {STEPS.map((step, i) => {
            const Icon = step.icon;
            const done = i < active;
            const current = i === active;
            return (
              <div
                key={step.id}
                className="flex flex-col items-center gap-3 w-12"
              >
                <motion.div
                  className="relative grid place-items-center w-12 h-12 rounded-full border-2 bg-white"
                  animate={{
                    borderColor: done || current ? BRAND.green : "#e2e8f0",
                    boxShadow: current
                      ? `0 0 0 6px ${BRAND.green}25`
                      : done
                        ? `0 6px 16px -4px ${BRAND.green}55`
                        : "0 2px 6px -2px rgba(15,23,42,0.08)",
                  }}
                  transition={{ duration: 0.5 }}
                >
                  {current && (
                    <motion.span
                      className="absolute inset-0 rounded-full"
                      style={{ background: BRAND.green }}
                      animate={{ opacity: [0.25, 0, 0.25], scale: [1, 1.4, 1] }}
                      transition={{ duration: 1.8, repeat: Infinity }}
                    />
                  )}
                  <Icon
                    className="relative w-5 h-5"
                    style={{ color: done || current ? BRAND.green : "#94a3b8" }}
                    strokeWidth={2.4}
                  />
                </motion.div>
                <span
                  className="text-[11px] font-semibold text-center whitespace-nowrap"
                  style={{ color: done || current ? BRAND.text : "#94a3b8" }}
                >
                  {step.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
