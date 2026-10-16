import { ArrowRightIcon, ShoppingBagIcon, XIcon } from "lucide-react";
import { useAppDispatch, useAppSelector } from "../../../hooks/useRedux";
import { CartCount, CartTotal, closeCart } from "../../../store/cartSlice";
import CartCard from "./CartCard";
import { useNavigate } from "react-router-dom";
export default function CartSidebar() {
  const isOpen = useAppSelector((state) => state.cart.isCartOpen);
  const dispatch = useAppDispatch();

  const cartItems = useAppSelector((state) => state.cart.items);

  const cartTotal = useAppSelector(CartTotal);
  const cartCount = useAppSelector(CartCount);

  const navigate = useNavigate();

  // if(!isOpen) return null;

  const DeliveryFee = cartTotal < 499 ? 3.99 : 0; // Assuming a fixed delivery fee of 50
  const TotalAmount = cartTotal + DeliveryFee;

  const collapseSidebar = () => {
    dispatch(closeCart());
  };

  const handleCheckout = () => {
    collapseSidebar();
    navigate("/checkout");
  };

  return (
    <>
      {isOpen && (
        <>
          <div
            className="fixed inset-0 bg-black/50 z-50 transition-opacity"
            onClick={collapseSidebar}
          />
          <div className="fixed top-0 right-0 w-full h-full max-w-md bg-white z-50 shadow-2xl flex flex-col animate-slide-in-right ">
            {/* Header */}
            <div className="flex items-center justify-between p-5 border-b border-app-border">
              <div className="flex items-center gap-2">
                <ShoppingBagIcon className="size-5" />
                <h2 className="text-lg font-semibold">Your Cart</h2>
                <span className="text-xs font-semibold bg-app-cream rounded-full px-2 py-0.5">
                  {cartCount} items
                </span>
              </div>
              <button onClick={collapseSidebar}>
                <XIcon className="size-5 text-zinc-900" />
              </button>
            </div>

            {/* Cart Items */}
            <div className="flex-1 overflow-y-auto no-scrollbar p-5 space-y-4">
              {cartItems.length === 0 ? (
                <div className="flex flex-col items-center justify-center text-sm h-full text-center">
                  <ShoppingBagIcon className="size-16  mb-2 text-app-border" />
                  <h3 className="font-medium text-lg mb-1">
                    Your cart is empty.
                  </h3>
                </div>
              ) : (
                cartItems.map((item) => (
                  <CartCard key={item.product._id} item={item} />
                ))
              )}
            </div>

            {/* Footer */}
            {cartItems.length > 0 && (
              <div className="p-5 border-t border-app-border space-y-3">
                <div className="flex justify-between text-sm">
                  <p className="text-app-text-light">Subtotal</p>
                  <p className="font-medium">₹{cartTotal.toFixed(2)}</p>
                </div>
                <div className="flex justify-between text-sm">
                  <p className="text-app-text-light">Delivery Fee</p>
                  <p className="font-medium">
                    {DeliveryFee === 0 ? (
                      <span className="text-app-success">Free</span>
                    ) : (
                      `₹${DeliveryFee.toFixed(2)}`
                    )}
                  </p>
                </div>

                {DeliveryFee > 0 && (
                  <p className="text-app-text-light text-center text-xs">
                    Free Delivery on orders over ₹499!{" "}
                  </p>
                )}

                <div className="flex justify-between text-base font-semibold border-t border-app-border pt-3">
                  <p className="text-app-text-light">Total</p>
                  <p className="font-medium">₹{TotalAmount.toFixed(2)}</p>
                </div>

                <button
                  onClick={handleCheckout}
                  className="w-full bg-app-primary text-white py-3 px-4 rounded-lg hover:bg-app-primary/80 transition-colors flex items-center justify-center gap-1"
                >
                  Proceed to Checkout{" "}
                  <ArrowRightIcon className="size-4 inline-block ml-1" />
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </>
  );
}
