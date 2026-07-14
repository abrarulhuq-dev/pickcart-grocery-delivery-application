import { CalendarIcon, ChevronRightIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { statusColors } from "../../../assets/assets";
import type { Order } from "../../../types";


type Props = {
    order: Order
}

export default function OrderCard({ order } : Props) {
  const currency = "₹";

  return (
    <Link
      key={order._id}
      to={`/orders/${order._id}`}
      className="block max-w-4xl rounded-2xl bg-white p-5 hover:shadow  transition-all"
    >
      <div className="flex items-start justify-between mb-3">
        <div>
          <p className="text-sm font-medium text-app-green">
            Order #{order._id.slice(-8).toUpperCase()}
          </p>
          <div className="flex items-center gap-2 mt-1">
            <CalendarIcon className="size-3 text-app-text-light" />
            <span className="text-xs text-app-text-light">
              {new Date(order.createdAt).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`px-4 py-1 text-xs font-medium rounded-full ${
              statusColors[order.status] || "bg-gray-100 text-gray-700"
            }`}
          >
            {order.status}
          </span>
          <ChevronRightIcon className="size-4 text-app-text-light" />
        </div>
      </div>

      <div className="flex items-center gap-2 mb-3">
        {order.items.slice(0, 4).map((item, i) => (
          <img
            key={i}
            src={item.image}
            alt={item.name}
            className="size-12 sm:size-16 rounded-lg object-cover border border-app-border"
          />
        ))}
        {order.items.length > 4 && (
          <div className="size-12 sm:size-16 rounded-lg object-cover border border-app-border flex-center">
            +{order.items.length - 4}
          </div>
        )}
      </div>

      <div className="flex justify-between items-center pt-3 text-sm">
        <span className="text-app-text-light">{order.items.length} items</span>
        <span className="font-semibold text-app-green">
          {currency} {order.total.toFixed(2)}
        </span>
      </div>
    </Link>
  );
}
