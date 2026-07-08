import { assets } from "../../assets/assets";

interface props {
  loading: boolean;
}
export default function GlobalLoader({ loading }: props) {
  return (
    <>
      {loading && (
        <div className="fixed top-0 left-0 w-full h-full bg-white z-50 flex items-center justify-center">
          <div className="animate-spin rounded-full h-10 w-10 border-l-4 border-r-4 border-l-app-primary border-r-app-secondary">
              <img src={assets.logo_icon} alt="logo" className="w-10 h-10" />
            </div>
        </div>
      )}
    </>
  );
}
