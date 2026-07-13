import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { CartItem, Product } from "../../../types";
import type { RootState } from "../../../store/store";

type CartState = {
  isCartOpen: boolean;
  items: CartItem[];
};


type AddToCartPayload = {
  product: Product;
  quantity?: number;
};

const loadCart = (): CartItem[] => {
  const storedCart = localStorage.getItem("cart");

  return storedCart ? JSON.parse(storedCart) : [];
};

const initialState: CartState = {
  isCartOpen: false,
  items: loadCart(),
};

const cartSlice = createSlice({
  name: "cart",
  initialState,
  reducers: {
    openCart(state) {
      state.isCartOpen = true;
    },

    closeCart(state) {
      state.isCartOpen = false;
    },

    toggleCart(state) {
      state.isCartOpen = !state.isCartOpen;
    },

    addToCart(state, action: PayloadAction<AddToCartPayload>) {

      const { product, quantity = 1 } = action.payload;

      
      const existingItem = state.items.find(
        (item) => item.product._id === product._id,
      );

      if (existingItem) {
        existingItem.quantity += 1;
      }  else {
        state.items.push({ product: product, quantity: quantity ?? 1 });
      }
    },

    removeFromCart(state, action: PayloadAction<string>) {
      state.items = state.items.filter(
        (item) => item.product._id !== action.payload,
      );
    },

    increaseQuantity(state, action: PayloadAction<string>) {
      const item = state.items.find(
        (item) => item.product._id === action.payload,
      );

      if (item) {
        item.quantity += 1;
      }
    },

    decreaseQuantity(state, action: PayloadAction<string>) {
      const item = state.items.find(
        (item) => item.product._id === action.payload,
      );

      if (!item) return;

      if (item.quantity > 1) {
        item.quantity -= 1;
      } else {
        state.items = state.items.filter(
          (item) => item.product._id !== action.payload,
        );
      }
    },

    clearCart(state) {
      state.items = [];
      state.isCartOpen = false;
    },
  },
});

export const {
  openCart,
  closeCart,
  toggleCart,
  addToCart,
  removeFromCart,
  increaseQuantity,
  decreaseQuantity,
  clearCart,
} = cartSlice.actions;

export default cartSlice.reducer;

export const selectCartItems = (state: RootState) => state.cart.items;

export const CartCount = (state: RootState) =>
  state.cart.items.reduce((total, item) => total + item.quantity, 0);

export const CartTotal = (state: RootState) =>
  state.cart.items.reduce(
    (total, item) => total + item.product.price * item.quantity,
    0,
  );
