import { useEffect, useState } from "react";
import type { Product } from "../../../types";
import { dummyProducts } from "../../../assets/assets";
import Banner from "./Banner";
import GlobalLoader from "../../../components/Global/GlobalLoader";
import { Zap } from "lucide-react";
import Card from "../../../components/ProductCard/Card";

export default function FlashDeals() {
  const [product, setProduct] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setProduct(dummyProducts);
    setInterval(() => {
      setLoading(false);
    }, 1000);
  }, []);

  return (
    <div>
      {/* banner */}
      <Banner />

      <div className="max-w-7xl mx-auto layout-x py-8">
        {loading ? (
          <GlobalLoader loading={loading} />
        ) : product.length === 0 ? (
          <div className="text-center py-16">
            <Zap className="size-16 text-app-border mx-auto mb-4" />
            <h2>no deals right now</h2>
            <p className="text-sm text-app-text-light">
              Will be back soon for amazing deals and discounts and subscribe to
              our newsletter to get the latest updates
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-4">
            {product.map((p) => (
              <Card key={p._id} product={p} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
