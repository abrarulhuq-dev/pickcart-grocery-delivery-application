import { TruckIcon, XIcon, ZapIcon } from "lucide-react";
import {  useState } from "react";

// const announcements: string[] = [
//   " Welcome to PickCart",
//   " Live Delivery Tracking Available",
//   " Fast Delivery on Daily Essentials",
//   " Fresh Fruits & Vegetables Delivered Daily",
//   " Free Delivery on Orders Above ₹499",
// ];

export default function Banner() {
  // const [current, setCurrent] = useState(0);
  const [BannerVisiable, setBannerVisiable] = useState(() => {
    return sessionStorage.getItem("BannerVisiable_disabled") !== "true"
      ? true
      : false;
  });

  const handleCloseBanner = () => {
    setBannerVisiable(false);
    sessionStorage.setItem("BannerVisiable_disabled", "true");
  };

  // useEffect(() => {
  //   const interval = setInterval(() => {
  //     setCurrent((prev) => (prev + 1) % announcements.length);
  //   }, 3000);

  //   return () => clearInterval(interval);
  // }, []);

  return (
    <>
      {" "}
      {BannerVisiable && (
        <div className="bg-linear-to-r from-app-primary via-emerald-800 to-app-primary text-white text-xs sm:text-sm relative overflow-hidden">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2  flex-center gap-6">
            {/* <p key={current} className="animate-fade-in transition-opacity duration-500 text-sm ">
              {announcements[current] === " Welcome to PickCart" ? (
                <p >
                  Welcome to <span className="font-hangout text-sm">PickCart</span>{" "}
                </p>
              ) : (
                announcements[current]
              )}
            </p> */}
            <div className="flex-center gap-2">
              <TruckIcon className="size-3.5 " />

              <p className="font-medium">Free delivery on orders above ₹499</p>
            </div>
            <div className="h-5 w-0.5 bg-white hidden sm:inline" />
            <div className="hidden sm:flex items-center gap-2">
              <ZapIcon className="size-3.5 text-yellow-400 fill-yellow-400 " />
              <p className="font-medium">Farm-fresh produce delivered daily</p>
            </div>

            <div />
          </div>
          <button
            onClick={handleCloseBanner}
            className="absolute top-1/2 right-2 -translate-y-1/2 p-1 hover:bg-white/10 rounded-full transition-colors duration-300"
          >
            <XIcon className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
          </button>
        </div>
      )}
    </>
  );
}
