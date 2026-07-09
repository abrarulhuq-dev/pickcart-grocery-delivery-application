import { XIcon } from "lucide-react";
import type { Category } from "../../../types";
import CategoriesSidebar from "./CategoriesSidebar";

type Props = {
  categories: Category[];
  category: string;
  updateFilter: (key: string, value: string) => void;
  clearFilters: () => void;
  minprice: number | string;
  maxprice: number | string;
  hasfilter: any;
  setOpen: React.Dispatch<React.SetStateAction<boolean>>;
};
export default function MobileFilter({
  setOpen,
  categories,
  category,
  updateFilter,
  clearFilters,
  minprice,
  maxprice,
  hasfilter,
}: Props) {
  return (
    <>
      <div
        className="fixed inset-0 bg-black/40 z-50"
        onClick={() => setOpen(false)}
      />
      <div className="fixed bottom-0 left-0 right-0 w-full h-2/3 overflow-y-auto no-scrollbar bg-white z-50 rounded-t-2xl animate-slide-in-up">
       <div className="flex items-center justify-between border-b border-app-border py-6 px-4">        
            <h3 className="text-base font-semibold text-app-green">
                Filters
            </h3>
            <XIcon className="size-5" onClick={() => setOpen(false)}/>
       </div>
        <CategoriesSidebar
          categories={categories}
          category={category}
          updateFilter={updateFilter}
          clearFilters={clearFilters}
          minprice={minprice}
          maxprice={maxprice}
          hasfilter={hasfilter}
        />
      </div>
    </>
  );
}
