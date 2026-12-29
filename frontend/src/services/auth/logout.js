
import axios from "axios";
import {
  getRefreshToken,
  clearTokens,
} from "../storage/authStorage";

export const logoutUser = async () => {
  const refreshToken = getRefreshToken();

  try {
    if (refreshToken) {
      await axios.post(
        `${import.meta.env.VITE_API_BASE_URL}/auth/logout`,
        { refreshToken },
        {
          headers: {
            "Content-Type": "application/json",
          },
        }
      );
    }
  } catch (error) {
    console.error("Server logout failed:", error);
  } finally {
    clearTokens();
    window.location.replace("/login");
  }
};
