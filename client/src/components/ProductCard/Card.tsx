import { useNavigate } from "react-router-dom";
import type { Product } from "../../types";
import { Plus, Star } from "lucide-react";
import { useAppDispatch } from "../../hooks/useRedux";
import { addToCart, openCart } from "../../features/cart/store/cartSlice";

type Props = {
  product: Product;
};

export default function Card({ product }: Props) {
  const currency = "₹";
  const nagivate = useNavigate();

  const dispatch = useAppDispatch();


  const addTocart = (product: Product) => {
    dispatch(addToCart(product));
  };

 
  return (
    <div
      key={product._id}
      className="bg-white rounded-2xl overflow-hidden shadow hover:shadow-md transition-all duration-300 group animate-fade-in cursor-pointer"
      onClick={() => nagivate(`/products/${product._id}`)}
    >
      <div className="relative aspect-square overflow-hidden">
        <img
          src={product.image}
          alt={product.name}
          className="w-full h-full object-cover p-4  group-hover:p-2 transition-all duration-300"
          loading="lazy"
        />

        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5 ">
          {product.discount > 0 && (
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full uppercase bg-app-orange text-white">
              {product.discount}% OFF
            </span>
          )}
        </div>
      </div>

      {/* info */}
      <div className="p-3.5 text-zinc-700">
        <h3 className="text-sm leading-snug mb-1.5 line-clamp-2">
          {product.name}
        </h3>

        {product.rating > 0 && (
          <div className="flex items-center gap-1 mb-2">
            <Star className="size-3.5 text-app-warning fill-app-warning" />
            <span className="text-xs font-medium text-app-text">
              {product.rating}
            </span>
            <span className="text-xs text-app-text-light">
              ({product.reviewCount})
            </span>
          </div>
        )}

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-0.5 truncate">
            <span className="text-base font-medium">
              {currency}
              {product.price.toFixed(1)}
            </span>
            <span className="text-xs text-app-text-light block">
              /{product.unit}
            </span>
            {product.originalPrice > 0 && (
              <span className="text-xs text-app-text-light line-through ml-1.5">
                {currency}
                {product.originalPrice.toFixed(1)}
              </span>
            )}
          </div>

          {/* {product.stock > 0 && (
            <span className="text-xs font-medium text-app-text">
              {product.stock} in stock
            </span>
          )} */}

          <button className="size-7 rounded-full bg-app-orange text-white flex-center shrink-0 hover:bg-app-orange-dark transition-colors active:scale-95"
          onClick={(e) => {
            e.stopPropagation();
            addTocart(product);
            dispatch(openCart());
          }}
          >
            <Plus className="size-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
