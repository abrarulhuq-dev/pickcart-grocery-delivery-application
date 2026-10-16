import { Setuser } from "../store/userSlice";
import { useAppDispatch } from "./useRedux";

export const useAuth = () => {
  const dispatch = useAppDispatch();

  const login = async (Email: string, Password: string) => {
    try {
      if (!Email || !Password) {
        throw new Error("Email and password are required");
      }

      dispatch({
        type: "user/Setuser",
        payload: {
          _id: "123456789",
          name: "John Doe",
          email: "johndoe@example.com",
          phone: "987654321",
          avatar: "https://picsum.photos/200/300",
          addresses: [],
          createdAt: "2026-03-19T13:38:52.827Z",
          updatedAt: "2026-03-19T13:38:52.827Z",
        },
      });
      return { status: "success", message: "Login successful" };
    } catch (error) {
      console.error("Error logging in:", error);
      return { status: "error", message: "Error logging in" };
    }
  };

  return {
    login,
  };
};
