import { useEffect, useState } from "react";
import { useProductFilter } from "../hooks/useProductFilter";
import { useSearchParams } from "react-router-dom";
import { categoriesData, dummyProducts } from "../../../assets/assets";
import type { Product } from "../../../types";

export default function Products() {
  const [products, setProducts] = useState<Product[]>([]);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState<boolean>(false);

  const [searchParams, setSearchParams] = useSearchParams();
  const [loading, setLoading] = useState<boolean>(false);

  const category = searchParams.get("category");
  const page = searchParams.get("page");
  const sort = searchParams.get("sort");
  //   const organic = searchParams.get("organic");
  const minPrice = searchParams.get("minPrice");
  const maxPrice = searchParams.get("maxPrice");


  const fetchProducts = async () => {
    setLoading(true);
    setProducts(dummyProducts.filter((p) => p.category === category || category === ""));
    setLoading(false);
  }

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

  const activeCategorys = categoriesData.find((c) => c.slug === category);

  const hasFiter = category || page || sort || minPrice || maxPrice;


   useEffect(() => {
      fetchProducts();
    }, [category, page, sort, minPrice, maxPrice]);




  return (
    <div >

    </div>
  );
}
