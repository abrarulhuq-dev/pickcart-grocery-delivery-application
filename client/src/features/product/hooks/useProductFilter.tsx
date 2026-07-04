import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { categoriesData, dummyProducts } from "../../../assets/assets";

export const useProductFilter = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [loading, setLoading] = useState<boolean>(false);

  const category = searchParams.get("category");
  const page = searchParams.get("page");
  const sort = searchParams.get("sort");
  //   const organic = searchParams.get("organic");
  const minPrice = searchParams.get("minPrice");
  const maxPrice = searchParams.get("maxPrice");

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

  const fetchProduct = async () => {
    setLoading(true);
    try {
      let data = dummyProducts;

      if (category) {
        data = data.filter((p) => p.category === category);
      }

      if (minPrice || maxPrice || (minPrice && maxPrice)) {
        data = data.filter(
          (p) => p.price >= Number(minPrice) && p.price <= Number(maxPrice),
        );
      }

      if (sort) {
        data = data.sort((a, b) => {
          if (sort === "asc") {
            return a.price - b.price;
          } else if (sort === "desc") {
            return b.price - a.price;
          } else if (sort === "toprated") {
            return b.rating - a.rating;
          } else if (sort === "a-z") {
            return a.name.localeCompare(b.name);
          } else {
            return (
              new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
            );
          }
        });
      }

       if (page) {
        data = data.slice((Number(page) - 1) * 12, Number(page) * 12);
      }

      return data
    } catch (error) {
      console.log(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProduct();
  }, [category, page, sort, minPrice, maxPrice]);

  return {
    loading,
    updateFilter,
    clearFilters,
    activeCategorys,
    hasFiter,
    data: fetchProduct,
  };
};
