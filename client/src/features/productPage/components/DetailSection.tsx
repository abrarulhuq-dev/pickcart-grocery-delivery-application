import Badge from "../../../components/ProductCard/Badge";
import { MinusIcon, PlusIcon, ShoppingCartIcon, StarIcon } from "lucide-react";
import type { Product } from "../../../types";


type Props = {
    product: Product;
    label: string;
    quantity: number;
    iscart: boolean;
    handleCart: () => void;
    handleQuantity: (type: string) => void;
}

export default function DetailSection({
  product,
  label,
  quantity,
  iscart,
  handleCart,
  handleQuantity,
}: any) {
  const currency = "₹";

 

  return (
    <div className="bg-white/50 rounded-2xl overflow-hidden">
      <div className="grid md:grid-cols-2 gap-0">
        {/* image */}
        <div className="relative flex-center p-8 md:p-12 min-h-[320px] md:min-h-[480px]">
          <img
            src={product.image}
            alt={product.name}
            loading="lazy"
            className="w-auto max-h-[320px] object-contain"
          />

          {/* badge */}
          <div className="absolute top-5 left-5 flex flex-wrap gap-1.5">
            {product.discount > 0 && (
              <Badge className="px-2.5 py-1" product={product} />
            )}
          </div>
        </div>

        {/* details */}
        <div className="p-6 md:p-10 flex flex-col justify-center">
          <span className="text-xs font-medium text-app-text-light tracking-wider mb-2 capitalize">
            {label}
          </span>
          <h1 className="text-2xl md:text-3xl font-semibold text-app-green mb-3">
            {product.name}
          </h1>

          {/* rating */}
          {product.rating > 0 && (
            <div className="flex items-center gap-2 mb-5">
              <div className=" flex items-center gap-0.5">
                {Array.from({ length: 5 }, (_, i) => (
                  <StarIcon
                    key={i}
                    className={`size-4 ${
                      i < product.rating
                        ? "text-app-warning fill-app-warning"
                        : "text-app-border"
                    }`}
                  />
                ))}
              </div>
              <span className="text-sm font-medium">{product.rating}</span>
              <span className="text-sm text-app-text-light ">
                ({product.reviewCount} reviews)
              </span>
            </div>
          )}

          <div className="flex items-baseline gap-3 mb-5">
            <span className="text-3xl md:text-4xl text-app-green font-semibold">
              {currency} {product.price.toFixed(2)}
            </span>
            {product.originalPrice > product.price && (
              <span className="line-through text-app-text-light text-lg">
                {currency} {product.originalPrice.toFixed(2)}
              </span>
            )}
          </div>

          <p className="text-sm text-app-text-light leading-relaxed mb-6">
            {product.description}
          </p>

          {/* stocks */}
          <div className="mb-6">
            {product.stock > 0 ? (
              <span className="text-sm font-medium text-app-success ">
                In Stock ({product.stock} left)
              </span>
            ) : (
              <span className="text-sm font-medium text-app-error">
                Out of Stock
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center border border-app-border rounded-xl overflow-hidden">
              <button
                className="p-3 hover:bg-app-cream transition-colors"
                onClick={() => handleQuantity("dec")}
              >
                <MinusIcon className="size-4" />
              </button>
              <span className="px-5 text-sm font-semibold min-w-[40px] text-center">
                {quantity}
              </span>
              <button
                className="p-3 hover:bg-app-cream transition-colors"
                onClick={() => handleQuantity("inc")}
              >
                <PlusIcon className="size-4" />
              </button>
            </div>

            <button
              disabled={product.stock === 0}
              className={`flex-1 py-3 font-semibold rounded-xl transition-colors flex-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.98] ${iscart ? "bg-app-cream text-app-green border border-app-green" : "bg-app-orange text-white hover:bg-app-orange-dark"}`}
              onClick={handleCart}
            >
              <ShoppingCartIcon className="size-4" />
              {iscart ? "Added to Cart" : "Add to Cart"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
