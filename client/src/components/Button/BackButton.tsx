import { ArrowLeftIcon } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { cn } from "../../utils/utils";

type Props = {
  text: string;
  className?: string;
};

export default function BackButton({ text, className }: Props) {
  const navigate = useNavigate();

  const handleNavigate = () => {
    navigate(-1);
  };
  return (
    <div
      className={cn(
        "flex items-center gap-1.5 text-sm text-app-text-light hover:text-app-green transition-colors cursor-pointer",
        className,
      )}
      onClick={handleNavigate}
    >
      <ArrowLeftIcon className="size-4" />
      <p className="text-sm">{text}</p>
    </div>
  );
}
