import { Link, useNavigate } from "react-router-dom";
import Logo from "../Global/logo";
import {
  ArrowUpRightIcon,
  ChevronDownIcon,
  LogOutIcon,
  MapPinIcon,
  MenuIcon,
  PackageIcon,
  SearchIcon,
  ShoppingCartIcon,
  User,
  UserIcon,
  XIcon,
} from "lucide-react";
import { useState } from "react";
import { useGlobaleSearch } from "../../hooks/useGlobaleSearch";
import { useAppDispatch, useAppSelector } from "../../hooks/useRedux";
import { CartCount, toggleCart } from "../../store/cartSlice";
import { useAuth } from "../../hooks/useAuth";

export default function Navbar() {
  //Rudex Global StateManagement
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.user);
  const cartCount = useAppSelector(CartCount);

  // Global Search Hook
  const { search, setSearch, handleSearch } = useGlobaleSearch();
  const {logout} = useAuth();

  const [openUserMenu, setOpenUserMenu] = useState(false);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout(); // call custom logout function hooks
    setOpenUserMenu(false);
    navigate("/");
  };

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

          <form
            className="hidden sm:flex flex-1 max-w-sm text-xs sm:text-sm"
            onSubmit={handleSearch}
          >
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

          <div className="flex items-center gap-4">
            <button className="relative" onClick={() => dispatch(toggleCart())}>
              <ShoppingCartIcon className="size-5 text-zinc-900" />
              {cartCount > 0 && (
                <span className="absolute -top-3 -right-3 w-4 h-4 rounded-full bg-app-orange text-white text-[10px] font-medium flex items-center justify-center">
                  {cartCount}
                </span>
              )}
            </button>

            <div className="relative">
              {user.isAuthenticated ? (
                <button
                  onClick={() => setOpenUserMenu(!openUserMenu)}
                  className="flex items-center gap-2 p-2 cursor-pointer"
                >
                  {user.user?.avatar ? (
                    <img
                      src={user.user?.avatar}
                      alt={user.user?.name}
                      className="size-8 rounded-full"
                    />
                  ) : (
                    <div className="size-8 rounded-full bg-app-primary flex items-center justify-center text-zinc-600">
                      {user.user?.name.charAt(0).toUpperCase()}
                    </div>
                  )}

                  <ChevronDownIcon
                    className={`size-4 ${openUserMenu && "rotate-180 transition-all"}`}
                  />
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <Link
                    to="/login"
                    className="hidden sm:flex items-center gap-2 text-sm font-medium bg-app-orange py-2 px-4 rounded-full text-white cursor-pointer"
                  >
                    <User className="size-5 " />
                    Login
                  </Link>
                  {openUserMenu ? (
                    <XIcon
                      className="md:hidden"
                      onClick={() => setOpenUserMenu(!openUserMenu)}
                    />
                  ) : (
                    <MenuIcon
                      className="md:hidden"
                      onClick={() => setOpenUserMenu(true)}
                    />
                  )}
                </div>
              )}

              {openUserMenu && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setOpenUserMenu(false)}
                  />
                  <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-lg border border-app-border py-2 z-50 animate-fade-in">
                    {user.user && (
                      <div className="px-4 py-2 border-b border-app-border">
                        <p className="text-sm font-medium text-zinc-900">
                          {user.user?.name}
                        </p>
                        <p className="text-xs text-zinc-500">
                          {user.user?.email}
                        </p>
                      </div>
                    )}
                    <div onClick={() => setOpenUserMenu(false)}>
                      {!user && (
                        <Link to="/login" className="dropdown-link">
                          <UserIcon size={16} />
                          Sign In
                        </Link>
                      )}

                      {user.isAuthenticated && (
                        <>
                          <Link to="/orders" className="dropdown-link">
                            <PackageIcon size={16} />
                            My Orders
                          </Link>
                          <Link to="/addresses" className="dropdown-link">
                            <MapPinIcon size={16} />
                            Addresses
                          </Link>
                        </>
                      )}

                      <Link
                        to="/products"
                        className="dropdown-link-responsive "
                      >
                        <ArrowUpRightIcon size={16} />
                        All Products
                      </Link>
                      <Link to="/deals" className="dropdown-link-responsive">
                        <ArrowUpRightIcon size={16} />
                        Deals
                      </Link>

                      {user.isAuthenticated && (
                        <div className="border-t border-app-border pt-1">
                          <button
                            className="flex items-center gap-3 py-2.5 px-4 text-sm text-app-error hover:bg-red-50 w-full transition-colors"
                            onClick={handleLogout}
                          >
                            <LogOutIcon size={16} />
                            Logout
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </nav>
  );
}
