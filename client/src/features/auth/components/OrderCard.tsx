import { motion } from "framer-motion";
import { BRAND } from '../hooks/brandColor';
import { Clock, MapPin } from 'lucide-react';



export default function OrderCard() {
  return (
    <motion.div
      className="relative rounded-3xl bg-white/60 backdrop-blur-xl border border-white/70 shadow-[0_25px_60px_-20px_rgba(15,23,42,0.2)] p-6 overflow-hidden"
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
        <span className="px-3 py-1.5 rounded-full text-[11px] font-bold text-white bg-linear-to-r from-[#2563EB] to-[#1d4ed8] shadow-lg shadow-blue-500/30">
          Out for Delivery
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3 mt-5 relative">
        <div className="rounded-2xl bg-white/70 border border-app-border p-3.5">
          <div className="flex items-center gap-2 text-slate-500">
            <MapPin className="w-3.5 h-3.5" />
            <span className="text-[10px] font-semibold uppercase tracking-wider">
              Distance
            </span>
          </div>
          <p className="text-base font-bold text-[#0F172A] mt-1">2.3 km away</p>
        </div>
        <div className="rounded-2xl bg-white/70 border border-app-border p-3.5">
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