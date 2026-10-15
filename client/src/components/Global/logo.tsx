import { Leaf } from "lucide-react";
import { cn } from "../../utils/utils";

type props = {
  LogoclassName?: string;
  NameclassName?: string;
  footer?: boolean;
};

export default function Logo({ LogoclassName, NameclassName, footer }: props) {
  const logoTextClass = cn(
    "text-lg font-bold tracking-tight",
    NameclassName,
  );
  const logoIconClass = cn(`w-5 h-5  ${footer ? "text-white" : "text-app-primary"}`, LogoclassName);
  return (
    <div className="flex items-center gap-2.5">
      <Leaf className={logoIconClass} />
      <div>
        <p className={logoTextClass}>PickCart</p>
        {/* <p className="text-[11px] text-slate-500 -mt-0.5">
          Pick Fresh. Track Live. Receive Fast.
        </p> */}
      </div>
    </div>
  );
}
