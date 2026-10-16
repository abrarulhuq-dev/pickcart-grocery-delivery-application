import { configureStore } from "@reduxjs/toolkit";
import cartReducer from "../store/cartSlice";
import userReducer from "../store/userSlice";
import type { CartItem } from "../types";

const loadCart = (): CartItem[] => {
  const storedCart = localStorage.getItem("cart");

  return storedCart ? JSON.parse(storedCart) : [];
};

export const store = configureStore({
  reducer: {
    cart :  cartReducer,
    user: userReducer,
  },
  preloadedState: {
    cart: {
      isCartOpen: false,
      items: loadCart(),
    },
  }
});

store.subscribe(() => {
  const state = store.getState();
  localStorage.setItem("cart", JSON.stringify(state.cart.items));
} );


// Infer the `RootState` and `AppDispatch` types from the store itself
export type RootState = ReturnType<typeof store.getState>
// Inferred type: {posts: PostsState, comments: CommentsState, users: UsersState}
export type AppDispatch = typeof store.dispatch