import { useEffect, useState } from "react";
import type { Order } from "../../../types";
import { Link, useSearchParams } from "react-router-dom";
import { dummyDashboardOrdersData, statusColors } from "../../../assets/assets";
import { useAppDispatch } from "../../../hooks/useRedux";
import { clearCart } from "../../cart/store/cartSlice";
import GlobalLoader from "../../../components/Global/GlobalLoader";
import {
  ArrowRightIcon,
  CalendarIcon,
  ChevronRightIcon,
  PackageIcon,
} from "lucide-react";

export default function Order() {
  const currency = "₹";

  const dispatch = useAppDispatch();

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState("all");
  const [searchParams, setSearchParams] = useSearchParams();

  const tabs = ["all", "placed", "Out for Delivery", "delivered"];

  const fetchOrders = async () => {
    setLoading(true);
    setOrders(dummyDashboardOrdersData as any);
    setLoading(false);
  };

  useEffect(() => {
    if (searchParams.get("clearcart")) {
      dispatch(clearCart());
      setSearchParams({});
      setTimeout(() => {
        fetchOrders();
      }, 2000);
    } else {
      fetchOrders();
    }
  }, [activeTab]);

  return (
    <div className="max-w-7xl mx-auto layout-x py-8">
      <h1 className="text-2xl font-semibold text-app-green mb-6">MY orders</h1>

      <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
        {tabs.map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 rounded-xl font-medium text-sm whitespace-nowrap transition-colors ${
              activeTab === tab
                ? "bg-app-primary text-white"
                : "bg-white text-app-text-light hover:bg-app-cream"
            }`}
          >
            {tab === "all" ? "All Orders" : tab}
          </button>
        ))}
      </div>

      {loading ? (
        <GlobalLoader loading={loading} />
      ) : orders.length === 0 ? (
        <div className="text-center py-16">
          <PackageIcon className="size-16 text-app-border mx-auto mb-4" />
          <h2 className="text-lg font-medium text-app-green mb-2">
            No orders yet
          </h2>
          <p className="text-sm text-app-text-light mb-4">
            Start shopping to see your orders here
          </p>
          <Link
            to="/products"
            className="text-sm font-medium flex items-center justify-center gap-2 text-app-orange hover:text-app-orange-dark transition-colors"
          >
            Shop Now
            <ArrowRightIcon className="size-4" />
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <Link
              key={order._id}
              to={`/order/${order._id}`}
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
                <span className="font-semibold text-app-green">{currency} {order.total.toFixed(2)}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
