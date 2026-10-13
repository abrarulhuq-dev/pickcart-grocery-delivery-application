import { Toaster } from "react-hot-toast";
import { Route, Routes } from "react-router-dom";
import Login from "./page/client/Login";
import Products from "./page/client/Products";
import ProductPage from "./page/client/ProductPage";
import SreachResult from "./page/client/SreachResult";
import FlashDeal from "./page/client/FlashDeal";
import Checkout from "./page/client/Checkout";
import Myorder from "./page/client/Myorder";
import OrderTrack from "./page/client/OrderTrack";
import Address from "./page/client/Address";
import RouteProtect from "./components/Protected/RouteProtect";
import Home from "./page/client/Home";
import AppLayout from "./page/client/AppLayout";
import AdminLayout from "./page/admin/AdminLayout";
import AdminDashboard from "./page/admin/AdminDashboard";
import AdminProducts from "./page/admin/AdminProducts";
import AdminProductForm from "./page/admin/AdminProductForm";
import AdminOrders from "./page/admin/AdminOrders";
import AdminDeliveryPartners from "./page/admin/AdminDeliveryPartners";
import DeliveryLayout from "./page/delivery/DeliveryLayout";
import DeliveryLogin from "./page/delivery/DeliveryLogin";
import DeliveryDashboard from "./page/delivery/DeliveryDashboard";
import AdminLogin from "./page/admin/AdminLogic";

const App = () => {
  return (
    <>
      <Toaster
        position="bottom-right"
        toastOptions={{
          duration: 3000,
          style: {
            background: "#1b3022",
            color: "#fff",
            fontSize: "14px",
            borderRadius: "12px",
          },
        }}
      />

      <Routes>
        {/* Auth pages - No navbar/footer */}
        <Route path="/login" element={<Login />} />

        {/* Main pages - With navbar/footer */}
        <Route path="/" element={<AppLayout />}>
          <Route index element={<Home />} />
          <Route path="products" element={<Products />} />
          <Route path="products/:id" element={<ProductPage />} />
          <Route path="search" element={<SreachResult />} />
          <Route path="deals" element={<FlashDeal />} />
          <Route element={<RouteProtect />}>
            <Route path="checkout" element={<Checkout />} />
            <Route path="orders" element={<Myorder />} />
            <Route path="orders/:id" element={<OrderTrack />} />
            <Route path="addresses" element={<Address />} />
          </Route>
        </Route>

        {/* Admin pages */}
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<AdminDashboard />} />
          <Route path="products" element={<AdminProducts />} />
          <Route path="products/new" element={<AdminProductForm />} />
          <Route path="orders" element={<AdminOrders />} />
          <Route path="delivery-partners" element={<AdminDeliveryPartners />} />
        </Route>

        {/* Delivery partner pages */}
        <Route path="/delivery/login" element={<DeliveryLogin />} />
        <Route path="/delivery" element={<DeliveryLayout />}>
          <Route index element={<DeliveryDashboard />} />
        </Route>

        <Route path="*" element={<div>404 Not Found</div>} />
      </Routes>
    </>
  );
};

export default App;
