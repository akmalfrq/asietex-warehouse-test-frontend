import { defineStore } from "pinia";
import { useApi } from "~/composables/useApi";

interface LoginResponse {
  success: boolean;
  message: string;
  data: {
    id: number;
    name: string;
    email: string;
    access_token: string;
  };
}

export const useAuthStore = defineStore("auth", () => {
  const token = useCookie<string | null>("token", {
    default: () => null,
    maxAge: 60 * 60 * 24 * 7,
  });
  const user = useCookie<{ id: number; name: string; email: string } | null>(
    "user",
    {
      default: () => null,
      maxAge: 60 * 60 * 24 * 7,
    },
  );

  const isLoggedIn = computed(() => !!token.value);

  async function login(email: string, password: string) {
    const api = useApi();
    const res = await api.post<LoginResponse>("/login", {
      email,
      password,
    });

    token.value = res.data.access_token;
    user.value = {
      id: res.data.id,
      name: res.data.name,
      email: res.data.email,
    };
  }

  async function logout() {
    try {
      const api = useApi();
      await api.post("/logout", {});
    } catch (e) {
      // Abaikan error (misalnya 401 karena token sudah kedaluwarsa),
      // user tetap harus keluar di sisi frontend.
      console.error("Logout request failed:", e);
    } finally {
      token.value = null;
      user.value = null;
      await navigateTo("/login");
    }
  }

  return { token, user, isLoggedIn, login, logout };
});
