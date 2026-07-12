import React from "react";
import Badge from "../../../components/ProductCard/Badge";

export default function DetailSection({ product }: any) {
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
            {product.discount > 0 && <Badge className="px-2.5 py-1" product={product} />}
          </div>
        </div>

        {/* details */}
        <div className="p-6 md:p-10 flex flex-col justify-center">
            <span>
                {}
            </span>
            <h1>
                
            </h1>
          
        </div>
      </div>
    </div>
  );
}
