import { appPromoBannerData, assets } from "../../../assets/assets";

export default function AppPromoBanner() {
  return (
    <section className="max-w-7xl mx-auto layout-x py-5 my-14 bg-app-primary-dark rounded-2xl">
      <div className="flex flex-col md:flex-row items-center justify-between gap-8 xl:px-10">
        {/* Left side content */}
        <div className="text-center md:text-left">
          <h2 className="font-serif text-3xl sm:text-4xl text-white mb-3">
            {appPromoBannerData.title}
          </h2>
          <p className="text-white/70 mb-6 max-w-md">
            {appPromoBannerData.description}
          </p>
          <div className="flex flex-wrap gap-3 justify-center md:justify-start">
            <button className="px-6 py-3 bg-white text-app-primary font-semibold rounded-xl hover:bg-white/80">
              App Store
            </button>
            <button className="px-6 py-3 bg-white/10 text-white font-semibold rounded-xl hover:bg-white/20 border border-white/20">
              Google Play
            </button>
          </div>
        </div>

        {/* Right side image */}
        <img
          src={assets.deivery_boy}
          alt="App Promo Banner"
          className="max-w-60 sm:max-w-full max-h-40 sm:max-h-90 xl:pr-10"
          loading="lazy"
        />
      </div>
    </section>
  );
}
