import { assets } from "../../assets/assets";
import { motion } from "framer-motion";
import { Bike, Leaf } from "lucide-react";

const messages = [
  "Preparing your order",
  "Packing fresh groceries",
  "Finding your rider",
  "On the way",
];

export default function GlobalLoader() {

  return (
    <>
      {/* <div className="fixed top-0 left-0 w-full h-full bg-white z-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-10 w-10 border-l-4 border-r-4 border-l-app-primary border-r-app-secondary">
          <img src={assets.logo_icon} alt="logo" className="w-10 h-10" />
        </div>
      </div> */}

      <div className="flex min-h-[200px] flex-col items-center justify-center">
        <div className="relative h-20 w-32 overflow-hidden">
          {/* Ground / road */}
          <motion.div
            className="absolute bottom-3 left-2 right-2 h-px bg-emerald-200"
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 1, 1, 0] }}
            transition={{
              duration: 3.6,
              repeat: Infinity,
              times: [0, 0.15, 0.8, 1],
            }}
          />

          {/* Leaf */}
          <motion.div
            className="absolute left-7 top-3"
            initial={{
              opacity: 0,
              x: -20,
              y: 15,
              rotate: -35,
              scale: 0.5,
            }}
            animate={{
              opacity: [0, 1, 1, 0],
              x: [-20, 0, 12, 35],
              y: [15, 0, -4, -18],
              rotate: [-35, 0, 25, 60],
              scale: [0.5, 1, 1.05, 0.35],
            }}
            transition={{
              duration: 1.5,
              ease: "easeInOut",
              times: [0, 0.2, 0.65, 1],
              repeat: Infinity,
              repeatDelay: 2.1,
            }}
          >
            <Leaf size={40} strokeWidth={1.6} className="text-emerald-500" />
          </motion.div>

          {/* Small particles */}
          {[0, 1, 2].map((i) => (
            <motion.span
              key={i}
              className="absolute h-1.5 w-1.5 rounded-full bg-emerald-300"
              style={{
                left: `${32 + i * 10}px`,
                top: `${30 + i * 5}px`,
              }}
              initial={{ opacity: 0, scale: 0 }}
              animate={{
                opacity: [0, 1, 0],
                x: [0, 8 + i * 4],
                y: [0, -8 - i * 3],
                scale: [0, 1, 0],
              }}
              transition={{
                duration: 0.8,
                delay: 0.4 + i * 0.12,
                repeat: Infinity,
                repeatDelay: 2.8,
              }}
            />
          ))}

          {/* Bike */}
          <motion.div
            className="absolute top-5"
            initial={{
              opacity: 0,
              x: 80,
              scale: 0.85,
            }}
            animate={{
              opacity: [0, 0, 1, 1, 0],
              x: [80, 80, 45, -15, -45],
              scale: [0.85, 0.85, 1, 1, 0.9],
            }}
            transition={{
              duration: 3.6,
              ease: "easeInOut",
              times: [0, 0.35, 0.45, 0.78, 1],
              repeat: Infinity,
            }}
          >
            <Bike size={50} strokeWidth={1.7} className="text-emerald-600" />

            {/* Motion trail */}
            <motion.div
              className="absolute right-full top-1/2 mr-2 h-px w-8 bg-gradient-to-l from-emerald-300 to-transparent"
              animate={{
                opacity: [0, 1, 0],
                scaleX: [0.3, 1, 0.3],
              }}
              transition={{
                duration: 0.6,
                repeat: Infinity,
              }}
            />
          </motion.div>
        </div>


        {/* Loading text */}
        <motion.div
          className="mt-2 text-sm font-medium tracking-wide text-emerald-700"
          animate={{ opacity: [0.5, 1, 0.5] }}
          transition={{
            duration: 1.5,
            repeat: Infinity,
          }}
        >
          Delivering freshness
        </motion.div>
      </div>
    </>
  );
}
