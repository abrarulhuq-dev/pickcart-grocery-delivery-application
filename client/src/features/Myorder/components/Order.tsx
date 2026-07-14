import { useEffect, useState } from "react";
import type { Order } from "../../../types";
import { Link, useSearchParams } from "react-router-dom";
import { dummyDashboardOrdersData } from "../../../assets/assets";
import { useAppDispatch } from "../../../hooks/useRedux";
import { clearCart } from "../../cart/store/cartSlice";
import GlobalLoader from "../../../components/Global/GlobalLoader";
import {
  ArrowRightIcon,
 
  PackageIcon,
} from "lucide-react";
import OrderCard from "./OrderCard";

export default function Order() {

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
           <OrderCard key={order._id} order={order} />
          ))}
        </div>
      )}
    </div>
  );
}
