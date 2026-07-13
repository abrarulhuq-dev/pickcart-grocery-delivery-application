import React from "react";
import type { Product } from "../../../types";
import Card from "../../../components/ProductCard/Card";
import { Link } from "react-router-dom";
import { ArrowRightIcon } from "lucide-react";

type Props = {
  relatedProducts: Product[];
  label : string;
};

export default function RelatedProduct({ relatedProducts, label }: Props) {
  return (
    <section className="mt-12 mb-44">
      <div className="flex items-center justify-between mb-6">
        <div className="flex flex-col">
          <h2 className="text-2xl font-semibold">Related Products</h2>
          <p className="text-sm text-app-text-light mt-1">More From {label}</p>
        </div>

        <Link
          to={`/products?category=${relatedProducts[0].category}`}
          className="text-sm font-medium flex items-center gap-2 text-app-orange hover:text-app-orange-dark transition-colors"
        >
          View All
          <ArrowRightIcon className="size-4" />
        </Link>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 xl:gap-8">
        {relatedProducts.slice(0, 5).map((product) => (
          <Card key={product._id} product={product} />
        ))}
      </div>
    </section>
  );
}
