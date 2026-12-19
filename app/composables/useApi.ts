export const useApi = () => {
  const {
    public: { apiBase },
  } = useRuntimeConfig();
  const token = useCookie<string | null>("token");

  const request = <T>(path: string, options: Record<string, any> = {}) =>
    $fetch<T>(`${apiBase}${path}`, {
      ...options,
      headers: {
        Accept: "application/json",
        ...(token.value ? { Authorization: `Bearer ${token.value}` } : {}),
        ...options.headers,
      },
    });

  return {
    get: <T>(path: string) => request<T>(path),
    post: <T>(path: string, body: object) =>
      request<T>(path, { method: "POST", body }),
    put: <T>(path: string, body: object) =>
      request<T>(path, { method: "PUT", body }),
    del: <T>(path: string) => request<T>(path, { method: "DELETE" }),
  };
};
