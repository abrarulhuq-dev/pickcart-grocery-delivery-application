import { motion } from "framer-motion";
import DeliveryJourney from "./DeliveryJourney";
import OrderCard from "./OrderCard";
import Particles from "./Particle";
import LoginForm from "./LoginForm";
import Logo from "../../../components/Global/logo";
import { BRAND } from "../hooks/brandColor";
import { Leaf } from "lucide-react";
import { Link } from "react-router-dom";

export function PickCartLogin() {
  return (
    <main className="relative overflow-hidden" style={{ color: BRAND.text }}>
      {/* Ambient background blobs */}
      <div
        className="absolute -top-40 -left-40 w-[520px] h-[520px] rounded-full opacity-40"
        style={{
          background: `radial-gradient(circle, ${BRAND.green}55, transparent 60%)`,
        }}
      />

      <div
        className="absolute -top-10 -right-20 w-[520px] h-[520px] rounded-full opacity-40"
        style={{
          background: `radial-gradient(circle, ${BRAND.green}55, transparent 60%)`,
        }}
      />
      <div
        className="absolute -bottom-40 right-1/4 w-[600px] h-[600px] rounded-full opacity-40"
        style={{
          background: `radial-gradient(circle, ${BRAND.blue}55, transparent 60%)`,
        }}
      />
      <Particles />

      <div className="relative grid lg:grid-cols-2  layout-x min-h-screen">
        {/* Left — Hero */}
        <section className="hidden lg:flex flex-col justify-between p-10 xl:p-14">
          <Link to="/" className="cursor-pointer max-w-xl mx-auto w-full"> 
          <Logo
            LogoclassName="w-5 h-5"
            
          />
        </Link>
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
                Watch your order journey from warehouse to doorstep every
                checkpoint, in real time.
              </p>
            </motion.div>

            <div className="mt-8 space-y-5">
              <DeliveryJourney />
              <OrderCard />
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
