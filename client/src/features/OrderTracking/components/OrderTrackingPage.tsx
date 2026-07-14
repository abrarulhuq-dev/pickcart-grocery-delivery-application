import { useNavigate, useParams } from "react-router-dom";
import GlobalLoader from "../../../components/Global/GlobalLoader";
import { useEffect, useState } from "react";
import BackButton from "../../../components/Button/BackButton";
import { dummyDashboardOrdersData, statusColors } from "../../../assets/assets";
import type { Order } from "../../../types";
import OrderOTP from "./OrderOTP";
import LiveMap from "./LiveMap";
import OrderTimeLine from "./OrderTimeLine";
import { MapPinIcon, PhoneIcon } from "lucide-react";

export default function OrderTrackingPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [orders, setOrders] = useState<Order | null>(null);
  const [loading, setLoading] = useState(false);
  const [liveLocation, setLiveLocation] = useState<{
    lat: number;
    lng: number;
  } | null>(null);

  useEffect(() => {
    setOrders(
      dummyDashboardOrdersData.find((order) => order._id === id) as any,
    );
    setLoading(false);
  }, [id]);

  if (loading) {
    return <GlobalLoader loading={true} />;
  }

  if (!orders) return null;
  return (
    <div className="max-w-6xl mx-auto layout-x py-8">
      {/* header */}
      <BackButton text="Back to orders" />

      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-semibold text-app-green">
            Order #{orders!._id.slice(-8).toUpperCase()}
          </h1>
          <p className="text-sm text-app-text-light mt-1">
            Placed on{" "}
            {new Date(orders!.createdAt).toLocaleDateString("en-US", {
              month: "long",
              day: "numeric",
              year: "numeric",
            })}
          </p>
        </div>
        <span
          className={`px-4 py-1.5 text-sm font-semibold rounded-full ${statusColors[orders.status] || "bg-gray-100 text-gray-700"}`}
        >
          {orders!.status}
        </span>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Left Site - Timeline + Map Area */}
        <div className="lg:col-span-2 space-y-6">
          {/* Order OTP */}
          <OrderOTP order={orders} />
          {/* Order tracking Map */}
          <LiveMap order={orders} liveLocation={liveLocation} />

          {/* Progress Bar */}
          <OrderTimeLine order={orders} />

          {/* Delivery Person */}
          {orders?.deliveryPartner &&
            orders?.status !== "Delivered" &&
            orders?.status !== "Cancelled" && (
              <div className="bg-white rounded-2xl p-5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="size-11 rounded-full bg-app-primary flex-center">
                    <span className="text-white font-semibold text-sm">
                      {orders?.deliveryPartner?.name.charAt(0).toUpperCase()}
                    </span>
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-app-primary ">
                      {orders?.deliveryPartner?.name}
                    </p>
                    <p className="text-xs text-app-text-light capitalize">
                      {orders?.deliveryPartner?.vehicleType} ● Delivery Partner
                    </p>
                  </div>
                </div>

                <a
                  href={`tel:${orders?.deliveryPartner?.phone}`}
                  className="p-2.5 bg-app-cream rounded-xl hover:bg-app-cream-dark transition-colors"
                >
                  <PhoneIcon className="size-5 text-app-primary" />
                </a>
              </div>
            )}
        </div>

        {/* Right Site - Order Summary */}
        <div className="space-y-5">
          <div className="bg-white rounded-2xl p-5">
            <h3 className="text-sm font-semibold text-app-green mb-3 flex items-center gap-2">
              <MapPinIcon className="size-5 text-app-primary" /> Delivery
              Address
            </h3>

            <p>
              {orders?.shippingAddress.label}
              <br />
              {orders?.shippingAddress.address}
              <br />
              {orders?.shippingAddress.city},{orders?.shippingAddress.state}{" "}
              {orders?.shippingAddress.zip}
            </p>
          </div>

          <div className="bg-white rounded-2xl p-5">
            <h3 className="text-sm font-semibold text-app-green mb-3">
              Items ({orders?.items.length})
            </h3>

            <div className="space-y-3">
              {orders?.items.map((item, i) => (
                <div key={i} className="flex items-center gap-3">
                  <img
                    src={item.image}
                    alt={item.name}
                    className="size-10 object-cover rounded-lg shrink-0"
                    loading="lazy"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold">{item.name}</p>
                    <p className="text-xs text-app-text-light">
                      x {item.quantity}
                    </p>
                  </div>

                  <span>₹{(item.price * item.quantity).toFixed(2)}</span>
                </div>
              ))}
            </div>

            <div className="mt-4 pt-3 border-t border-app-border space-y-1.5 text-sm">
                <div className="flex items-center justify-between">
                    <span className="text-app-text-light">
                        Subtotal
                    </span>
                    <span   className="font-semibold">
                      
                    </span>
                </div>

                <div className="flex items-center justify-between">
                    <span className="text-app-text-light">
                        Delivery Fee 
                    </span>
                    <span   className="font-semibold">
                       {orders?.deliveryFee === 0 ? "Free" : `₹${orders?.deliveryFee.toFixed(2)}`}
                    </span>
                </div>

                <div className="flex items-center justify-between">
                    <span className="text-app-text-light">
                        Tax
                    </span>
                    <span   className="font-semibold">
                        ₹{orders?.tax.toFixed(2)}
                    </span>
                </div>

                <div className="flex items-center justify-between border-t border-app-border pt-2">
                    <span className="font-semibold">
                        Total
                    </span>
                    <span   className="font-semibold">
                        ₹{orders?.total.toFixed(2)}
                    </span>
                </div>

            </div>

          </div>
        </div>
      </div>
    </div>
  );
}
