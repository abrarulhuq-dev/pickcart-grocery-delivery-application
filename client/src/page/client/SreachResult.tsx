import { useEffect, useState } from "react";
import type { Product } from "../../types";
import { Link, useSearchParams } from "react-router-dom";
import { dummyProducts } from "../../assets/assets";
import BreadCrumbs from "../../components/BreadCrumbs/BreadCrumbs";
import GlobalLoader from "../../components/Global/GlobalLoader";
import Card from "../../components/ProductCard/Card";
import { Search } from "lucide-react";

const SreachResult = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchParam] = useSearchParams();

  const query = searchParam.get("q") || "";

  const Breadcrumbs = [{ name: "Search Result", href: "/search?q=" + query }];

  useEffect(() => {
    if (!query) return;
    setLoading(true);

    const filteredProducts = dummyProducts.filter((product) =>
      product.name.toLowerCase().includes(query.toLowerCase()),
    );
    setProducts(filteredProducts);
    setLoading(false);
  }, [query]);

  return (
    <div className="max-w-7xl mx-auto layout-x py-6">
      {/* Breadcrumb */}
      <BreadCrumbs breadcrumbs={Breadcrumbs} />

      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-app-green mb-1">
          Result for "{query}"
        </h1>
        <p className="text-sm text-app-text-light">
          {loading ? "Loading..." : `${products.length} products found`}
        </p>
      </div>

      {loading ? (
        <GlobalLoader loading={loading} />
      ) : products.length === 0 ? (
        <div className="text-center py-20">
          <Search className="mx-auto size-16 text-app-border mb-8" />
          <h2 className="text-xl font-semibold text-app-green mb-2">No products found</h2>
          <p className="text-sm text-app-text-light mb-6 max-w-md mx-auto"> We could not find any products that match your search.</p>
          <Link to="/products" className="inline-flex px-5 py-2.5 bg-app-primary text-white text-sm font-medium rounded-lg">
          Browse All products
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {products.map((product) => (
            <Card key={product._id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
};

export default SreachResult;
