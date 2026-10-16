import { MinusIcon, PlusIcon, TrashIcon } from "lucide-react";
import { useAppDispatch } from "../../../hooks/useRedux";
import type { CartItem } from "../../../types";
import { decreaseQuantity, increaseQuantity, removeFromCart } from "../../../store/cartSlice";

type CartCardProps = {
  item: CartItem;
};

export default function CartCard({ item }: CartCardProps) {
  const dispatch = useAppDispatch();

  return (
    <div
      key={item.product._id}
      className="flex gap-3 bg-app-cream/60 rounded-xl p-3 shadow border border-app-border"
    >
      <img
        src={item.product.image}
        alt={item.product.name}
        className="w-16 h-16 object-cover rounded-lg shrink-0"
      />
      <div className="flex-1 min-w-0 ">
        <h3 className=" text-sm font-semibold truncate">{item.product.name}</h3>

        <div className="flex items-center gap-1 mt-0.5 ">
          <span className="text-xs text-app-text-light">
            ₹{item.product.price.toFixed(2)}
          </span>
          <span className="text-xs text-app-text-light">
            / {item.product.unit}
          </span>
        </div>

        <div className="flex items-center justify-between mt-2">
          <div className="flex items-center gap-1.5">
            <button
              className="size-7 bg-white border border-app-border rounded-lg flex-center"
              onClick={() => dispatch(decreaseQuantity(item.product._id))}
            >
              <MinusIcon className="size-3" />
            </button>
            <span className="text-sm font-semibold w-6 text-center">
              {item.quantity}
            </span>
            <button
              className="size-7 bg-white border border-app-border rounded-lg flex-center"
              onClick={() => dispatch(increaseQuantity(item.product._id))}
            >
              <PlusIcon className="size-3" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold">
              ₹{(item.product.price * item.quantity).toFixed(2)}
            </span>
            <button
              className="text-xs text-app-text-light p-1 hover:text-app-error transition-colors rounded-lg"
              onClick={() => dispatch(removeFromCart(item.product._id))}
            >
              <TrashIcon className="size-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
