import { GoogleLogin } from "@react-oauth/google";
import axios from "axios";
import { useAuth } from "../../../hooks/useAuth";

const API_URL = import.meta.env.VITE_API_URL;

export function GoogleSignInButton() {

  const {dispatch } = useAuth();


  return (
    <GoogleLogin
      
      onSuccess={async (credentialResponse) => {
        const idToken = credentialResponse.credential;


        if (!idToken) {
          console.error("Google did not return an ID token");
          return;
        }

        try {
          const response = await axios.post(
            `${API_URL}/auth/google`,
            { idToken },
            { withCredentials: true },
          );

          const { user, accessToken } = response.data.data;

          console.log(user);

          dispatch({ type: "user/Setuser", payload: {
            _id: user._id,
            name: user.name,
            email: user.email,
            avatar: user.avatar,
            phone: "987654321",
            createdAt: user.createdAt,
            addresses: [],
            updatedAt: "2026-03-19T13:38:52.827Z",
          } });

          localStorage.setItem("accessToken", accessToken);

          // Store your PickCart access token using your existing auth state.
          // Keep the refresh token in the HTTP-only cookie.
          console.log("Signed in:", user);
          console.log("Access token received:", Boolean(accessToken));
        } catch (error) {
          console.error("Google sign-in failed:", error);
        }
      }}
      onError={() => {
        console.error("Google sign-in was unsuccessful");
      }}
    />
  );
}