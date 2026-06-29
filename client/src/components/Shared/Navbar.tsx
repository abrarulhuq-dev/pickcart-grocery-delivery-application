import { Link } from "react-router-dom";
import Logo from "../Global/logo";
import {
  ChevronDownIcon,
  MenuIcon,
  SearchIcon,
  ShoppingCartIcon,
  User,
  XIcon,
} from "lucide-react";
import { useState } from "react";

export default function Navbar() {
  const user: {
    name: string;
    email: string;
    avatar?: string;
  } | null = {
    name: "John Doe",
    email: "johndoe@example.com",
    avatar: "https://picsum.photos/200/300",
  };

  const { cartcout, setCartOpen } = {
    cartcout: 0,
    setCartOpen: (_data: any) => {},
  };

  const [search, setSearch] = useState("");
  const [openUserMenu, setOpenUserMenu] = useState(false);
  const [OpenSidebarMenu, setopenSidebarMenu] = useState(false);

  return (
    <nav className="bg-white sticky top-0 z-50 border-b border-app-border">
      <div className="max-w-7xl mx-auto layout-x flex items-center justify-between h-16 gap-4">
        <Link to="/" className="cursor-pointer">
          <Logo NameclassName="text-sm md:text-xl" LogoclassName="w-6 h-6" />
        </Link>

        <div className="w-full flex items-center justify-end gap4 lg:gap-10 ">
          <div className="hidden lg:flex items-center gap-6 text-sm text-zinc-600">
            <Link to="/" className="hover:text-zinc-900 cursor-pointer">
              Home
            </Link>
            <Link to="/products" className="hover:text-zinc-900 cursor-pointer">
              Products
            </Link>
            <Link
              to="/deals"
              className="text-app-orange hover:text-app-orange-dark cursor-pointer"
            >
              Deals
            </Link>
          </div>

          <form className="hidden sm:flex flex-1 max-w-sm text-xs sm:text-sm">
            <div className="relative w-full">
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500 size-4" />
              <input
                type="text"
                placeholder="Search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full p-2 pl-8 rounded-full bg-orange-50 ring ring-app-orange/15 focus:ring-app-orange/30 "
              />
            </div>
          </form>

          <div className="flex items-center gap-3">
            <button className="relative" onClick={() => setCartOpen(true)}>
              <ShoppingCartIcon className="size-5 text-zinc-900" />
              {cartcout > 0 && (
                <span className="absolute -top-3 -right-1 w-4 h-4 rounded-full bg-app-orange text-white text-[10px] font-medium flex items-center justify-center">
                  {cartcout}
                </span>
              )}
            </button>

            <div className="relative">
              {user ? (
                <div className="flex items-center gap-2 cursor-pointer">
                  {user?.avatar ? (
                    <img
                      src={user?.avatar}
                      alt={user?.name}
                      className="size-8 rounded-full"
                    />
                  ) : (
                    <div className="size-8 rounded-full bg-app-green flex items-center justify-center text-zinc-600">
                      {user?.name.charAt(0).toUpperCase()}
                    </div>
                  )}

                  <ChevronDownIcon className="size-4" />
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <Link
                    to="/login"
                    className="hidden sm:flex items-center gap-2 text-sm font-medium bg-app-green py-2 px-4 rounded-full text-white cursor-pointer"
                  >
                    <User className="size-5 " />
                    Login
                  </Link>
                  {OpenSidebarMenu ? (
                    <XIcon
                      className="md:hidden"
                      onClick={() => setopenSidebarMenu(!OpenSidebarMenu)}
                    />
                  ) : (
                    <MenuIcon
                      className="md:hidden"
                      onClick={() => setopenSidebarMenu(true)}
                    />
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </nav>
  );
}
