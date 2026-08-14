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
      </Routes>
    </>
  );
};

export default App;
