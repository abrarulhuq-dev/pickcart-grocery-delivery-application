import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { categoriesData, dummyProducts } from "../../../assets/assets";
import type { Product } from "../../../types";
import BreadCrumbs from "../../../components/BreadCrumbs/BreadCrumbs";
import CategoriesSidebar from "./CategoriesSidebar";
import { SlidersHorizontal } from "lucide-react";
import ProductSort from "./ProductSort";
import GlobalLoader from "../../../components/Global/GlobalLoader";
import Card from "../../../components/ProductCard/Card";
import MobileFilter from "./MobileFilter";

export default function Products() {
  const [products, setProducts] = useState<Product[]>([]);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState<boolean>(false);

  const [searchParams, setSearchParams] = useSearchParams();
  const [loading, setLoading] = useState<boolean>(false);

  const category = searchParams.get("category") || "";
  const page = Number(searchParams.get("page")) || 1;
  const sort = searchParams.get("sort") || "";
  //   const organic = searchParams.get("organic");
  const minPrice = searchParams.get("minPrice") || "";
  const maxPrice = searchParams.get("maxPrice") || "";

  const fetchProducts = async () => {
    setLoading(true);
    setProducts(
      dummyProducts.filter((p) => p.category === category || category === ""),
    );
    setLoading(false);
  };

  const updateFilter = (key: string, value: string) => {
    const newParams = new URLSearchParams(searchParams);
    if (value) {
      newParams.set(key, value);
    } else {
      newParams.delete(key);
    }

    if (key !== "page") {
      newParams.delete("page");
    }

    setSearchParams(newParams);
  };

  const clearFilters = () => setSearchParams({});

  const hasFiter = category || minPrice || maxPrice;

  const activeCategorys = categoriesData.find((c) => c.slug === category);

  const breadcrumbs = [
    {
      name: `${activeCategorys ? activeCategorys.name : "All Products"}`,
      href: "/products",
    },
  ];

  const handleWindowScreen = () => {
    setMobileFiltersOpen(false);
  }

  useEffect(() => {
    fetchProducts();
  }, [category, page, sort, minPrice, maxPrice]);
  
  useEffect(() => {
    window.addEventListener("resize", handleWindowScreen);
    return () => {
      window.removeEventListener("resize", handleWindowScreen);
    };
  }, []);

  return (
    <div className="max-w-7xl mx-auto layout-x py-6">
      {/* BreadCrumbs */}
      <BreadCrumbs breadcrumbs={breadcrumbs} />

      <div className="flex gap-8 xl:gap-10 mt-8">
        {/* sidebar */}
        <aside className="hidden lg:block w-64 shrink-0">
          <CategoriesSidebar
            categories={categoriesData}
            category={category}
            clearFilters={clearFilters}
            hasfilter={hasFiter}
            updateFilter={updateFilter}
            maxprice={maxPrice}
            minprice={minPrice}
          />
        </aside>

        {/* main content */}
        <main className="flex-1 ">
          {/* Header */}
          <div className="flex flex-col md:flex-row md:items-center justify-between mb-6">
            <h1 className="text-2xl font-semibold text-app-green">
              {activeCategorys ? activeCategorys.name : "All Products"}
            </h1>

            {/* mobile filters */}
            <div className="flex items-center gap-3 mt-3 ">
              <button
                onClick={() => setMobileFiltersOpen(true)}
                className="flex-1 flex items-center gap-2 px-3 py-2 text-sm bg-white rounded-xl border border-app-border hover:bg-app-cream transition-colors lg:hidden"
              >
                <SlidersHorizontal className="size-4" />
                Filters
              </button>

              {/* Sorting Button */}
              <ProductSort sort={sort} updateFilter={updateFilter} />
            </div>
          </div>

          {/* Product List */}
          {loading ? (
            <GlobalLoader loading={true} />
          ) : products.length === 0 ? (
            <div className="text-center py-16">
              <p className="text-lg font-semibold text-app-green mb-2">
                No Products Found
              </p>
              <p className="text-sm font-semibold text-app-green mb-2">
                Try refining your Filters or search teams
              </p>
              <button
                onClick={clearFilters}
                className="px-5 py-2 text-sm font-medium bg-app-primary text-white rounded-xl hover:bg-app-primary/80 transition-colors"
              >
                Clear Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 xl:gap-8">
              {products.map(
                (product) =>
                  product.stock > 0 && (
                    <Card key={product._id} product={product} />
                  ),
              )}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex-center gap-2 mt-16">
              {Array.from({ length: totalPages }).map((_, i) => (
                <button
                  key={i}
                  onClick={() => {
                    updateFilter("page", String(i + 1));
                    scrollTo(0, 0);
                  }}
                  className={`size-9 rounded-lg text-sm font-medium transition-colors ${page === i + 1 ? "bg-app-primary text-white" : "bg-white text-app-text-light hover:"}`}
                >
                  {i + 1}
                </button>
              ))}
            </div>
          )}
        </main>
      </div>

      {/* Mobile Filters */}
      {mobileFiltersOpen && (
        <MobileFilter
          categories={categoriesData}
          setOpen={setMobileFiltersOpen}
          updateFilter={updateFilter}
          clearFilters={clearFilters}
          minprice={minPrice}
          maxprice={maxPrice}
          hasfilter={hasFiter}
          category={category}
        />
      )}
    </div>
  );
}
