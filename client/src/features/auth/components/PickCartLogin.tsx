import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ShoppingCart,
  Package,
  Bike,
  Home,
  MapPin,
  Clock,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Leaf,
} from "lucide-react";
import DeliveryJourney from "./DeliveryJourney";

// const STEPS = [
//   { id: 0, label: "Picked", icon: ShoppingCart },
//   { id: 1, label: "Packed", icon: Package },
//   { id: 2, label: "Out for Delivery", icon: Bike },
//   { id: 3, label: "Delivered", icon: Home },
// ];

const BRAND = {
  green: "#22C55E",
  blue: "#2563EB",
  bg: "#F8FAFC",
  text: "#0F172A",
};

// function DeliveryJourney() {
//   const [active, setActive] = useState(2);

//   useEffect(() => {
//     const t = setInterval(() => {
//       setActive((a) => (a + 1) % STEPS.length);
//     }, 3500);
//     return () => clearInterval(t);
//   }, []);

//   // Progress percentage along the route (0..1)
//   const progress = active / (STEPS.length - 1);

//   return (
//     <div className="relative w-full rounded-[24px] bg-white/70 backdrop-blur-xl border border-white/60 shadow-[0_20px_60px_-20px_rgba(15,23,42,0.15)] p-8">
//       {/* Header */}
//       <div className="flex items-center justify-between mb-8">
//         <div>
//           <p className="text-xs font-semibold tracking-widest text-[#22C55E] uppercase">
//             Live Tracking
//           </p>
//           <h3 className="text-xl font-bold text-[#0F172A] mt-1">
//             Your order, every step of the way
//           </h3>
//         </div>
//         <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#22C55E]/10 border border-[#22C55E]/20">
//           <span className="relative flex h-2 w-2">
//             <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#22C55E] opacity-75" />
//             <span className="relative inline-flex h-2 w-2 rounded-full bg-[#22C55E]" />
//           </span>
//           <span className="text-xs font-semibold text-[#16a34a]">Live</span>
//         </div>
//       </div>

//       {/* Journey track */}
//       <div className="relative h-32">
//         {/* Base line */}
//         <div className="absolute left-6 right-6 top-1/2 -translate-y-1/2 h-1.5 rounded-full bg-slate-200/80 overflow-hidden">
//           <motion.div
//             className="h-full rounded-full"
//             style={{
//               background: `linear-gradient(90deg, ${BRAND.green} 0%, ${BRAND.blue} 100%)`,
//             }}
//             initial={{ width: "0%" }}
//             animate={{ width: `${progress * 100}%` }}
//             transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
//           />
//         </div>

//         {/* Moving bike with floating pin */}
//         <div
//           className="absolute top-12 z-20"
//           style={{ left: "1.5rem", right: "1.5rem" }}
//         >
//           <motion.div
//             className="relative"
//             animate={{ left: `${progress * 100}%` }}
//             initial={{ left: "0%" }}
//             transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
//             style={{ position: "absolute", top: 0, transform: "translate(-50%, -50%)" }}
//           >
//             {/* Floating pin */}
//             <motion.div
//               className="absolute -top-10 left-1/2 -translate-x-1/2"
//               animate={{ y: [0, -4, 0] }}
//               transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
//             >
//               <div className="relative">
//                 <div className="px-2.5 py-1 rounded-lg bg-[#0F172A] text-white text-[10px] font-semibold whitespace-nowrap shadow-lg">
//                   <MapPin className="inline w-3 h-3 mr-0.5 -mt-0.5" />
//                   Rider
//                 </div>
//                 <div className="absolute left-1/2 -translate-x-1/2 -bottom-1 w-2 h-2 rotate-45 bg-[#0F172A]" />
//               </div>
//             </motion.div>

//             {/* Motion blur trail */}
//             <motion.div
//               className="absolute top-1/2 right-full -translate-y-1/2 h-3 w-10 rounded-full"
//               style={{
//                 background:
//                   "linear-gradient(90deg, transparent 0%, rgba(37,99,235,0.35) 100%)",
//                 filter: "blur(6px)",
//               }}
//               animate={{ opacity: [0.3, 0.7, 0.3] }}
//               transition={{ duration: 1.2, repeat: Infinity }}
//             />

//             {/* Bike chip */}
//             <motion.div
//               className="relative grid place-items-center w-12 h-12 rounded-full bg-gradient-to-br from-[#2563EB] to-[#1d4ed8] shadow-[0_10px_30px_-5px_rgba(37,99,235,0.6)] ring-4 ring-white"
//               animate={{ rotate: [0, -3, 0, 3, 0] }}
//               transition={{ duration: 0.8, repeat: Infinity }}
//             >
//               <Bike className="w-6 h-6 text-white" strokeWidth={2.5} />
//             </motion.div>
//           </motion.div>
//         </div>

//         {/* Checkpoints */}
//         <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 flex justify-between px-0">
//           {STEPS.map((step, i) => {
//             const Icon = step.icon;
//             const done = i < active;
//             const current = i === active;
//             return (
//               <div key={step.id} className="flex flex-col items-center gap-3 w-12">
//                 <motion.div
//                   className="relative grid place-items-center w-12 h-12 rounded-full border-2 bg-white"
//                   animate={{
//                     borderColor: done || current ? BRAND.green : "#e2e8f0",
//                     boxShadow: current
//                       ? `0 0 0 6px ${BRAND.green}25`
//                       : done
//                         ? `0 6px 16px -4px ${BRAND.green}55`
//                         : "0 2px 6px -2px rgba(15,23,42,0.08)",
//                   }}
//                   transition={{ duration: 0.5 }}
//                 >
//                   {current && (
//                     <motion.span
//                       className="absolute inset-0 rounded-full"
//                       style={{ background: BRAND.green }}
//                       animate={{ opacity: [0.25, 0, 0.25], scale: [1, 1.4, 1] }}
//                       transition={{ duration: 1.8, repeat: Infinity }}
//                     />
//                   )}
//                   <Icon
//                     className="relative w-5 h-5"
//                     style={{ color: done || current ? BRAND.green : "#94a3b8" }}
//                     strokeWidth={2.4}
//                   />
//                 </motion.div>
//                 <span
//                   className="text-[11px] font-semibold text-center whitespace-nowrap"
//                   style={{ color: done || current ? BRAND.text : "#94a3b8" }}
//                 >
//                   {step.label}
//                 </span>
//               </div>
//             );
//           })}
//         </div>
//       </div>
//     </div>
//   );
// }

function LiveCard() {
  return (
    <motion.div
      className="relative rounded-[24px] bg-white/60 backdrop-blur-xl border border-white/70 shadow-[0_25px_60px_-20px_rgba(15,23,42,0.2)] p-6 overflow-hidden"
      animate={{ y: [0, -6, 0] }}
      transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
    >
      {/* Glow */}
      <div
        className="absolute -top-20 -right-20 w-48 h-48 rounded-full opacity-30"
        style={{ background: `radial-gradient(circle, ${BRAND.blue}, transparent 70%)` }}
      />
      <div className="flex items-start justify-between gap-4 relative">
        <div>
          <p className="text-[11px] font-semibold tracking-widest text-slate-500 uppercase">
            Order
          </p>
          <h4 className="text-lg font-bold text-[#0F172A] mt-0.5">#PC-2485</h4>
        </div>
        <span className="px-3 py-1.5 rounded-full text-[11px] font-bold text-white bg-gradient-to-r from-[#2563EB] to-[#1d4ed8] shadow-lg shadow-blue-500/30">
          Out for Delivery
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3 mt-5 relative">
        <div className="rounded-2xl bg-white/70 border border-white/80 p-3.5">
          <div className="flex items-center gap-2 text-slate-500">
            <MapPin className="w-3.5 h-3.5" />
            <span className="text-[10px] font-semibold uppercase tracking-wider">
              Distance
            </span>
          </div>
          <p className="text-base font-bold text-[#0F172A] mt-1">2.3 km away</p>
        </div>
        <div className="rounded-2xl bg-white/70 border border-white/80 p-3.5">
          <div className="flex items-center gap-2 text-slate-500">
            <Clock className="w-3.5 h-3.5" />
            <span className="text-[10px] font-semibold uppercase tracking-wider">
              ETA
            </span>
          </div>
          <p className="text-base font-bold text-[#0F172A] mt-1">12 mins</p>
        </div>
      </div>
    </motion.div>
  );
}

function Particles() {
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
                  ? `${BRAND.green}55`
                  : `${BRAND.blue}40`,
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

function LoginForm() {
  const [show, setShow] = useState(false);
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      className="w-full max-w-md rounded-[24px] bg-white/70 backdrop-blur-2xl border border-white/80 shadow-[0_30px_80px_-30px_rgba(15,23,42,0.25)] p-8 sm:p-10"
    >
      <div className="flex items-center gap-2 mb-8 lg:hidden">
        <div className="grid place-items-center w-10 h-10 rounded-xl bg-gradient-to-br from-[#22C55E] to-[#16a34a] shadow-lg shadow-green-500/30">
          <Leaf className="w-5 h-5 text-white" />
        </div>
        <span className="text-xl font-bold tracking-tight text-[#0F172A]">PickCart</span>
      </div>

      <h1 className="text-3xl sm:text-[34px] font-bold tracking-tight text-[#0F172A] leading-tight">
        Welcome Back
      </h1>
      <p className="text-sm text-slate-500 mt-2">
        Sign in to track your fresh deliveries in real time.
      </p>

      <form
        className="mt-8 space-y-4"
        onSubmit={(e) => e.preventDefault()}
      >
        <div>
          <label className="text-xs font-semibold text-slate-700">Email</label>
          <div className="relative mt-1.5">
            <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="email"
              placeholder="you@pickcart.com"
              className="w-full h-12 pl-11 pr-4 rounded-2xl bg-white/80 border border-slate-200 text-sm text-[#0F172A] placeholder:text-slate-400 outline-none transition focus:border-[#22C55E] focus:ring-4 focus:ring-[#22C55E]/15"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-slate-700">Password</label>
            <a className="text-xs font-semibold text-[#2563EB] hover:underline" href="#">
              Forgot Password?
            </a>
          </div>
          <div className="relative mt-1.5">
            <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type={show ? "text" : "password"}
              placeholder="••••••••"
              className="w-full h-12 pl-11 pr-11 rounded-2xl bg-white/80 border border-slate-200 text-sm text-[#0F172A] placeholder:text-slate-400 outline-none transition focus:border-[#22C55E] focus:ring-4 focus:ring-[#22C55E]/15"
            />
            <button
              type="button"
              onClick={() => setShow((s) => !s)}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
            >
              {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <motion.button
          whileHover={{ scale: 1.01 }}
          whileTap={{ scale: 0.985 }}
          type="submit"
          className="relative w-full h-12 rounded-2xl text-white font-semibold text-sm overflow-hidden group"
          style={{
            background: `linear-gradient(135deg, ${BRAND.green} 0%, #16a34a 50%, ${BRAND.blue} 130%)`,
            boxShadow: `0 14px 30px -10px ${BRAND.green}80`,
          }}
        >
          <span className="relative flex items-center justify-center gap-2">
            Track &amp; Login
            <Bike className="w-4 h-4" />
          </span>
          <span className="absolute inset-0 bg-white/20 translate-x-[-120%] group-hover:translate-x-[120%] transition-transform duration-700" />
        </motion.button>
      </form>

      <div className="relative my-6 flex items-center">
        <div className="flex-1 h-px bg-slate-200" />
        <span className="px-3 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
          or
        </span>
        <div className="flex-1 h-px bg-slate-200" />
      </div>

      <button
        type="button"
        className="w-full h-12 rounded-2xl bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 transition flex items-center justify-center gap-3 text-sm font-semibold text-[#0F172A]"
      >
        <GoogleIcon />
        Continue with Google
      </button>

      <p className="text-center text-sm text-slate-500 mt-6">
        New to PickCart?{" "}
        <a className="font-semibold text-[#22C55E] hover:underline" href="#">
          Create Account
        </a>
      </p>
    </motion.div>
  );
}

function GoogleIcon() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 24 24">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.1A6.99 6.99 0 0 1 5.47 12c0-.73.13-1.44.36-2.1V7.07H2.18A11 11 0 0 0 1 12c0 1.77.42 3.45 1.18 4.93l3.66-2.83z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.83C6.71 7.31 9.14 5.38 12 5.38z"
      />
    </svg>
  );
}

export function PickCartLogin() {
  return (
    <main
      className="relative min-h-screen w-full overflow-hidden"
      style={{ backgroundColor: BRAND.bg, color: BRAND.text }}
    >
      {/* Ambient background blobs */}
      <div
        className="absolute -top-40 -left-40 w-[520px] h-[520px] rounded-full opacity-40"
        style={{ background: `radial-gradient(circle, ${BRAND.green}55, transparent 60%)` }}
      />
      <div
        className="absolute -bottom-40 right-1/3 w-[600px] h-[600px] rounded-full opacity-30"
        style={{ background: `radial-gradient(circle, ${BRAND.blue}55, transparent 60%)` }}
      />
      <Particles />

      <div className="relative grid lg:grid-cols-2 min-h-screen">
        {/* Left — Hero */}
        <section className="hidden lg:flex flex-col justify-between p-10 xl:p-14">
          <header className="flex items-center gap-2.5">
            <div className="grid place-items-center w-11 h-11 rounded-2xl bg-gradient-to-br from-[#22C55E] to-[#16a34a] shadow-lg shadow-green-500/30">
              <Leaf className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-lg font-bold tracking-tight">PickCart</p>
              <p className="text-[11px] text-slate-500 -mt-0.5">
                Pick Fresh. Track Live. Receive Fast.
              </p>
            </div>
          </header>

          <div className="flex-1 flex flex-col justify-center max-w-xl mx-auto w-full py-12">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7 }}
            >
              <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/70 backdrop-blur border border-white/80 text-[11px] font-semibold text-slate-700">
                <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E]" />
                Real-time delivery tracking
              </span>
              <h2 className="mt-5 text-[40px] xl:text-5xl font-bold tracking-tight leading-[1.05] text-[#0F172A]">
                Fresh groceries,{" "}
                <span
                  className="bg-clip-text text-transparent"
                  style={{
                    backgroundImage: `linear-gradient(120deg, ${BRAND.green}, ${BRAND.blue})`,
                  }}
                >
                  delivered live
                </span>{" "}
                to your door.
              </h2>
              <p className="mt-4 text-slate-500 text-[15px] leading-relaxed max-w-md">
                Watch your order journey from warehouse to doorstep — every checkpoint, in real time.
              </p>
            </motion.div>

            <div className="mt-8 space-y-5">
              <DeliveryJourney />
              <LiveCard />
            </div>
          </div>

         
        </section>

        {/* Right — Login */}
        <section className="flex items-center justify-center p-6 sm:p-10 lg:p-14">
          <LoginForm />
        </section>
      </div>
    </main>
  );
}

export default PickCartLogin;