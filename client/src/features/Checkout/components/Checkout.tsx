import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "../../../hooks/useRedux";
import { dummyAddressData } from "../../../assets/assets";
import { CartTotal } from "../../cart/store/cartSlice";
import type { Address } from "../../../types";
import {
  CheckIcon,
  ChevronRightIcon,
  CreditCardIcon,
  MapPinIcon,
} from "lucide-react";
import BackButton from "../../../components/Button/BackButton";
import toast from "react-hot-toast";
import CheckoutAddress from "./CheckoutAddress";
import CheckoutPayment from "./CheckoutPayment";
import CheckoutReview from "./CheckoutReview";

const Steps: { Key: string; title: string; icon: typeof MapPinIcon }[] = [
  {
    Key: "address",
    title: "Delivery Address",
    icon: MapPinIcon,
  },
  {
    Key: "payment",
    title: "Payment",
    icon: CreditCardIcon,
  },
  {
    Key: "review",
    title: "Review",
    icon: CheckIcon,
  },
];

export default function Checkout() {
  const navigate = useNavigate();
  const currency = "₹";

  const { items } = useAppSelector((state) => state.cart);
  const total = useAppSelector(CartTotal);
  const dispatch = useAppDispatch();

  const { user } = {
    user: {
      addresses: dummyAddressData,
    },
  };

  const [step, setstep] = useState("address");
  const [loading, setLoading] = useState(false);
  const [address, setAddress] = useState<Address>({
    _id: "",
    label: "",
    address: "",
    city: "",
    state: "",
    zip: "",
    lat: 0,
    lng: 0,
    isDefault: false,
  });

  const [paymentMethod, setPaymentMethod] = useState("card");
  const deliveryfee = total < 499 ? 3.99 : 0;
  const tax = (total + deliveryfee) * 0.18;
  const TotalAmount = total + deliveryfee + tax;

  // added Tempory address state steps
  const handleNextStep = (step: string) => {
    // if (!address._id) {
    //   return toast.error("Please select address");
    // }
    setstep(step);
  };

  const handlePlaceOrder = () => {
    setLoading(true);
    navigate("/order");
  };

  useEffect(() => {
    if (user?.addresses?.length) {
      const defalutAddr =
        user.addresses.find((addr) => addr.isDefault) || user.addresses[0];
      if (defalutAddr) {
        setAddress({
          _id: defalutAddr?._id,
          label: defalutAddr?.label,
          address: defalutAddr?.address,
          city: defalutAddr?.city,
          state: defalutAddr.state,
          zip: defalutAddr.zip,
          lat: defalutAddr.lat,
          lng: defalutAddr.lng,
          isDefault: defalutAddr.isDefault,
        });
      }
    }
  }, []);

  if (items.length === 0) {
    navigate("/");
  }

  return (
    <div className="max-w-4xl mx-auto layout-x py-8">
      <BackButton text=" Back" />

      <h1 className="text-2xl font-semibold text-app-green mb-8">Checkout</h1>

      <div className="flex items-center gap-2 mb-8">
        {Steps.map((stepItem, i) => (
          <div key={i} className="flex items-center gap-2">
            <button
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
                step === stepItem.Key
                  ? "bg-app-primary text-white"
                  : "text-app-text-light bg-white"
              }`}
              onClick={() => handleNextStep(stepItem.Key)}
            >
              <stepItem.icon className="size-5" />
              {stepItem.title}
              {i < Steps.length - 1 && (
                <ChevronRightIcon
                  className={`size-5 text-app-text-light ${step === stepItem.Key && "text-white"} `}
                />
              )}
            </button>
          </div>
        ))}
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        <div className="md:col-span-2">
          {step === "address" && (
            <CheckoutAddress
              user={user}
              address={address}
              setAddress={setAddress}
              setStep={setstep}
            />
          )}
          {step === "payment" && (
            <CheckoutPayment
              setStep={setstep}
              paymentMethod={paymentMethod}
              setPaymentMethod={setPaymentMethod}
            />
          )}
          {step === "review" && (
            <CheckoutReview
              address={address}
              items={items}
              loading={loading}
              total={TotalAmount}
              handlePlaceOrder={handlePlaceOrder}
            />
          )}
        </div>

        <div className="bg-white rounded-2xl  p-5 h-fit sticky top-24 ">
          <h3 className="text-sm font-semibold text-app-green mb-4">
            Order Summary
          </h3>

          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-app-text-light">
                Subtotal: {items.length} items
              </span>
              <span>
                {currency} {total.toFixed(2)}
              </span>
            </div>

            <div className="flex justify-between">
              <span className="text-app-text-light">Delivery</span>
              <span>
                {deliveryfee === 0 ? (
                  <span className="text-app-success">Free</span>
                ) : (
                  `${currency} ${deliveryfee.toFixed(2)}`
                )}
              </span>
            </div>

            <div className="flex justify-between">
              <span className="text-app-text-light">
                Tax
              </span>
              <span>
                {currency} {tax.toFixed(2)}
              </span>
            </div>


            <div className="flex justify-between pt-3 border-t border-app-border text-base font-semibold">
              <span>Total</span>
              <span className="text-app-green">
                {currency} {TotalAmount.toFixed(2)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
