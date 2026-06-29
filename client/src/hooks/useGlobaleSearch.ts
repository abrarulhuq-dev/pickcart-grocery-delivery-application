import { useState } from "react";
import { useNavigate } from "react-router-dom";



export function useGlobaleSearch() {
  const [search, setSearch] = useState("");
  const navigate = useNavigate();

  const handleSearch = (e: React.SubmitEvent) => {
    e.preventDefault();
    if (search.trim()) {
      navigate(`/search?q=${encodeURIComponent(search.trim())}`);
      setSearch("");
    }
  };

  return {
    search,
    setSearch,
    handleSearch,
  };
}
