import { ClockIcon, CheckIcon, TruckIcon, PackageIcon } from "lucide-react";
import type { Order } from "../../../types";

export default function OrderTimeLine({ order }: { order: Order }) {
  const allStatuses = [
    "Placed",
    "Confirmed",
    "Assigned",
    "Packed",
    "Out for Delivery",
    "Delivered",
  ];
  const currentIdx = allStatuses.indexOf(order.status);

  const statusIcons: any = {
    Placed: ClockIcon,
    Confirmed: CheckIcon,
    Assigned: TruckIcon,
    Packed: PackageIcon,
    "Out for Delivery": TruckIcon,
    Delivered: CheckIcon,
  };

  return (
    <div className="bg-white rounded-2xl p-6">
      <h2 className="text-lg font-semibold text-app-green mb-6">
        Delivery Progress
      </h2>
      <div className="space-y-0">
        {allStatuses.map((status, i) => {
          const Icon = statusIcons[status] || PackageIcon;
          const isCompleted = i <= currentIdx;
          const isCurrent = i === currentIdx;

          const historyEntry = order.statusHistory.find(
            (h: any) => h.status === status,
          );

          return (
            <div key={status} className="flex gap-4">
              <div className="flex flex-col items-center">
                <div className="relative flex-center shrink-0">
                  {isCurrent && (
                    <span className="absolute inset-0 rounded-full border-4 border-app-primary/30 animate-ping" />
                  )}

                  <div
                    className={`relative z-10 size-9 rounded-full flex-center ${
                      isCompleted
                        ? "bg-app-primary text-white"
                        : "bg-app-cream text-app-text-light"
                    }`}
                  >
                    <Icon className="size-4" />
                  </div>
                </div>

                {i < allStatuses.length - 1 && (
                  <div
                    className={`w-0.5 h-12 ${i < currentIdx ? "bg-app-green" : "bg-app-border"}`}
                  />
                )}
              </div>
              <div className="pb-6">
                <p
                  className={`text-sm font-semibold ${isCompleted ? "text-app-green" : "text-app-text-light"}`}
                >
                  {status}
                </p>
                {historyEntry && (
                  <p className="text-xs text-app-text-light mt-0.5">
                    {new Date(historyEntry.timestamp).toLocaleString("en-US", {
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
