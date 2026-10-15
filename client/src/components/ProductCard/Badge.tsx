import { cn } from "../../utils/utils";

type BadgeProps = {
    product: {
        discount: number;
    };
    className?: string;
};

export default function Badge({ product, className }: BadgeProps) {
  return (
    <span className={cn("text-[10px] font-semibold px-2 py-0.5 rounded-full uppercase bg-app-orange text-white", className)}>
      {product.discount}% OFF
    </span>
  );
}
