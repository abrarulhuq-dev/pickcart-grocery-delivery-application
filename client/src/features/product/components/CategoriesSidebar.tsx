interface Category {
  name: string;
  slug: string;
  image?: string;
}

type Props = {
  categories: Category[];
  category: string;
  updateFilter: (key: string, value: string) => void;
  clearFilters: () => void;
  minprice: number | string;
  maxprice: number | string;
  hasfilter: any;
};

export default function CategoriesSidebar({
  categories,
  category,
  updateFilter,
  clearFilters,
  minprice,
  maxprice,
  hasfilter,
}: Props) {
  const categoriesWithAll = [
    {
      name: "All Categories",
      slug: "",
    },
    ...categories,
  ];

  return (
    
      <div className="bg-white rounded-2xl p-4 sticky top-24">
        <div className="space-y-6">
          {/* Categories */}
          <div>
            <h3 className="text-sm font-semibold text-app-green mb-3">
              Categories
            </h3>
            <div className="space-y-1.5">
              {categoriesWithAll.map((cat: Category) => (
                <button
                  className={`block w-full text-left px-3 py-2 text-sm rounded-md transition-all ${category === cat.slug ? "bg-app-primary text-white" : "text-app-text-light hover:bg-app-cream"}`}
                  key={cat.slug}
                  onClick={() => updateFilter("category", cat.slug)}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>

          {/* Prices */}
          <div className="space-y-1.5">
            <h3 className="text-sm font-semibold text-app-green mb-3">
              Price Range
            </h3>
            <div className="flex items-center gap-2">
              <input
                
                className="w-full px-3 py-2 text-sm bg-white rounded-lg border not-focus:border-app-border"
                min={0}
                max={1000}
                placeholder="Min"
                value={minprice}
                onChange={(e) => updateFilter("minPrice", e.target.value)}
              />
              <span className="text-app-text-light">-</span>
              <input
                className="w-full px-3 py-2 text-sm bg-white rounded-lg border not-focus:border-app-border"
                min={0}
                max={1000}
                placeholder="Max"
                value={maxprice}
                onChange={(e) => updateFilter("maxPrice", e.target.value)}
              />
            </div>
          </div>

          {/* Clear Filters */}
          {hasfilter && (
              <button
                className="block w-full  px-3 py-2 text-sm font-medium text-app-error rounded-md transition-all hover:bg-red-50"
                onClick={clearFilters}
              >
                Clear Filters
              </button>
          )}
        </div>

      </div>
    
  );
}
