<script setup lang="ts">
import type { TableColumn } from "@nuxt/ui";
import { useApi } from "~/composables/useApi";

const ENDPOINT = "/user";

interface User {
  id: number;
  name: string;
  email: string;
  created_at: string;
}

interface UsersResponse {
  success: boolean;
  message: string;
  data: User[] | { data: User[] }; // array biasa atau paginasi Laravel
}

const api = useApi();

const { data, status, error, refresh } = useAsyncData(
  "users",
  async () => {
    const res = await api.get<UsersResponse>(ENDPOINT);
    return Array.isArray(res.data) ? res.data : res.data.data;
  },
  { lazy: true },
);

const columns: TableColumn<User>[] = [
  { accessorKey: "id", header: "ID" },
  { accessorKey: "name", header: "Nama" },
  { accessorKey: "email", header: "Email" },
  {
    accessorKey: "created_at",
    header: "Dibuat",
    cell: ({ row }) =>
      new Date(row.getValue("created_at")).toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
  },
];

const errorMessage = computed(() => {
  const e = error.value as any;
  return e?.data?.message ?? e?.message ?? "Terjadi kesalahan";
});
</script>

<template>
  <div class="space-y-4">
    <div class="flex items-center justify-between">
      <h1 class="text-2xl font-bold">User</h1>
      <UButton
        icon="i-lucide-refresh-cw"
        color="neutral"
        variant="outline"
        :loading="status === 'pending'"
        @click="refresh()"
      >
        Muat ulang
      </UButton>
    </div>

    <UAlert
      v-if="error"
      color="error"
      variant="subtle"
      title="Gagal memuat data user"
      :description="errorMessage"
    />

    <UTable
      :data="data ?? []"
      :columns="columns"
      :loading="status === 'pending'"
    />
  </div>
</template>
