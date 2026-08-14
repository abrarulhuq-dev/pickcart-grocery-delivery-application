import { assets } from "../../assets/assets";
import { cn } from "../../lib/utils";

type props = {
  LogoclassName?: string;
  NameclassName?: string;
  footer?: boolean;
};

export default function Logo({ LogoclassName, NameclassName, footer }: props) {
  return (
    <div className="flex items-center gap-2 shrink-0">
      {footer ? (
        <img
          src={assets.footer_logo_icon}
          alt="logo"
          className={cn("w-8 h-8", LogoclassName)}
          loading="lazy"
        />
      ) : (
        <img
          src={assets.logo_icon}
          alt="logo"
          className={cn("w-8 h-8", LogoclassName)}
          loading="lazy"
        />
      )}
      <span className={cn("text-[22px] font-medium tracking-tight", NameclassName)}>
        Pickcart
      </span>
    </div>
  );
}
