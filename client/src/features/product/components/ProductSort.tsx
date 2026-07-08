import { ChevronDown } from "lucide-react";


type Props = {
  sort: string;
  updateFilter: (key: string, value: string) => void;
}

export default function ProductSort({ sort, updateFilter }: Props) {
  return (
    <div className="relative flex-1">
      <select
        value={sort}
        onChange={(e) => updateFilter("sort", e.target.value)}
        className="appearance-none pl-4 pr-8 py-2 text-sm bg-white rounded-xl border border-app-border focus:border-app-green outline-none cursor-pointer"
      >
        {["Newest", "Price: Low to High", "Price: High to Low", "TopRated"].map(
          (option, i) => (
            <option key={i} value={option}>
              {option}
            </option>
          ),
        )}
      </select>
      <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-app-text-light pointer-events-none" />
    </div>
  );
}
