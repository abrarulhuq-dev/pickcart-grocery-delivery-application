import { ArrowRightIcon, LeafIcon } from "lucide-react";
import { assets } from "../../../assets/assets";
import { Link } from "react-router-dom";

export default function Hero() {
  return (
    <section className="relative overflow-hidden min-h-135 mb-10 rounded-3xl flex items-center">
      <img
        src={assets.hero_bg}
        alt="hero_banner"
        className="absolute inset-0 object-cover w-full h-full"
        loading="lazy"
      />

      <div className="absolute inset-0 bg-linear-to-r from-app-primary-dark via-app-primary-dark/30 to-transparent"/>

      <div className="relative max-w-7xl mx-auto layout-x py-20 w-full">
        <div className="max-w-2xl xl:pl-10">
            <span className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-orange-300 bg-orange-300/10 rounded-full mb-5">
            <LeafIcon className="w-3 h-3" /> Farm-Fresh & Fast Delivery
            </span>

            <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl text-white leading-tight mb-5">
                Fresh Groceries Delivered <span className="text-orange-300"> in Minutes</span>

            </h1>

            <p className="text-base text-white/80 leading-relaxed mb-8 max-w-lg">
                Shop fresh fruits, vegetables, dairy, bakery, beverages, and daily essentials with fast delivery and unbeatable prices.
            </p>

            <div className="flex items-center gap-3">
                <Link
                to="/products"
                className="text-white bg-orange-400 hover:bg-orange-500 font-semibold rounded-full text-sm px-7 py-3 text-center flex items-center gap-2 active:scale-[0.98]"
                >
                Shop Now
                <ArrowRightIcon className="w-4 h-4" />
                </Link>

                <Link
                to="/products"
                className="text-white bg-white/10 hover:bg-white/20 font-semibold rounded-full transition-all border border-white/20 px-7 py-3 text-sm"
                >   
               Browse Categories
                </Link>
            </div>

        </div>

      </div>
    </section>
  );
}
