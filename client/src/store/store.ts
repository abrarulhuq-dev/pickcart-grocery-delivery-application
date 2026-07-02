import { configureStore } from "@reduxjs/toolkit";
import cartReducer from "../features/cart/store/cartSlice";

export const store = configureStore({
  reducer: {
    cart :  cartReducer
  },  
});

store.subscribe(() => {
  const state = store.getState();
  localStorage.setItem("cart", JSON.stringify(state.cart.items));
} );


// Infer the `RootState` and `AppDispatch` types from the store itself
export type RootState = ReturnType<typeof store.getState>
// Inferred type: {posts: PostsState, comments: CommentsState, users: UsersState}
export type AppDispatch = typeof store.dispatch