import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { User } from "../types";





type UserState = {
  user: User | null;
  isAuthenticated: boolean;
};

const initialState: UserState = {
  user: null,
  isAuthenticated: false,
};



const userSlice = createSlice({
    name: "user",
    initialState,
    reducers: {
        Setuser: (state, action: PayloadAction<User>) => {
            state.user = action.payload;
            state.isAuthenticated = true;
        },
        clearUser: (state) => {
            state.user = null;
            state.isAuthenticated = false;
        },
    },
});

export const { Setuser, clearUser } = userSlice.actions;
export default userSlice.reducer;