import { Link } from "react-router-dom";
import { dummyProducts } from "../../../assets/assets";
import { ArrowRightIcon } from "lucide-react";
import { useEffect, useState } from "react";
import type { Product } from "../../../types";
import Card from "../../../components/ProductCard/Card";

export default function PopularProducts() {
  const [products, setProducts] = useState<Product[]>([]);

  useEffect(() => {
    setProducts(dummyProducts.slice(0, 10));
  }, []);

  return (
    <section className="py-16 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="text-2xl font-semibold">Popular Products</h2>
          <p className="text-sm text-app-text-light mt-1">
            Top-rated products this season
          </p>
        </div>
        {/* View All Button */}
        {products.length === 10 && (
          <Link
            to="/products"
            className="text-sm font-medium flex items-center gap-2 text-app-orange hover:text-app-orange-dark transition-colors"
          >
            View All
            <ArrowRightIcon className="size-4"/>
          </Link>
        )}
      </div>

      <div>
        {products.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 xl:gap-8">
            {products.map((product) => (
             <Card key={product._id} product={product} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
