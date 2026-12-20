<script setup lang="ts">
import type { TableColumn } from "@nuxt/ui";
import { useApi } from "~/composables/useApi";

const RECAP_ENDPOINT = "/inventory/recap";
const PRODUCTS_ENDPOINT = "/product";

interface RecapItem {
  product_id: number;
  name: string;
  opening_balance: number;
  total_in: number;
  total_out: number;
  closing_balance: number;
}

interface RecapResponse {
  success: boolean;
  message: string;
  data: {
    period_start: string;
    period_end: string;
    items: RecapItem[];
  };
}

interface Product {
  id: number;
  name: string;
  min_stock: number;
}

interface ProductsResponse {
  success: boolean;
  message: string;
  data: Product[];
}

const api = useApi();
const UBadge = resolveComponent("UBadge");

// ---------- Filter ----------
const pad = (n: number) => String(n).padStart(2, "0");

const now = new Date();
const month = ref(`${now.getFullYear()}-${pad(now.getMonth() + 1)}`); // format YYYY-MM
const productId = ref<"all" | number>("all");
const search = ref("");

// Awal & akhir bulan dari nilai "YYYY-MM" (tanpa toISOString agar tidak geser zona waktu)
const range = computed(() => {
  const [y, m] = month.value.split("-").map(Number);
  if (!y || !m) return null;
  const last = new Date(y, m, 0).getDate();
  return {
    start: `${y}-${pad(m)}-01`,
    end: `${y}-${pad(m)}-${pad(last)}`,
  };
});

// ---------- Data produk (untuk dropdown & stok minimum) ----------
const { data: products } = useAsyncData(
  "dashboard-products",
  async () => {
    const res = await api.get<ProductsResponse>(PRODUCTS_ENDPOINT);
    return res.data;
  },
  { lazy: true },
);

const productOptions = computed(() => [
  { label: "Semua produk", value: "all" },
  ...(products.value ?? []).map((p) => ({ label: p.name, value: p.id })),
]);

const minStockMap = computed(() => {
  const map = new Map<number, number>();
  for (const p of products.value ?? []) map.set(p.id, p.min_stock);
  return map;
});

// ---------- Data rekap ----------
const { data, status, error, refresh } = useAsyncData(
  "stock-recap",
  async () => {
    if (!range.value) return null;
    const params = new URLSearchParams({
      start_date: range.value.start,
      end_date: range.value.end,
    });
    if (productId.value !== "all")
      params.set("product_id", String(productId.value));

    const res = await api.get<RecapResponse>(
      `${RECAP_ENDPOINT}?${params.toString()}`,
    );
    return res.data;
  },
  { lazy: true, watch: [month, productId] }, // fetch ulang otomatis saat filter berubah
);

const errorMessage = computed(() => {
  const e = error.value as any;
  return e?.data?.message ?? e?.message ?? "Terjadi kesalahan";
});

const items = computed(() => {
  const q = search.value.trim().toLowerCase();
  const list = data.value?.items ?? [];
  return q ? list.filter((i) => i.name.toLowerCase().includes(q)) : list;
});

const summary = computed(() => {
  const list = data.value?.items ?? [];
  return {
    products: list.length,
    totalIn: list.reduce((s, i) => s + i.total_in, 0),
    totalOut: list.reduce((s, i) => s + i.total_out, 0),
  };
});

// ---------- Tabel ----------
const fmt = (n: number) => n.toLocaleString("id-ID");

const formatDate = (d: string) =>
  new Date(`${d}T00:00:00`).toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

const columns: TableColumn<RecapItem>[] = [
  { accessorKey: "name", header: "Produk" },
  {
    accessorKey: "opening_balance",
    header: "Saldo Awal",
    cell: ({ row }) => fmt(row.original.opening_balance),
  },
  {
    accessorKey: "total_in",
    header: "Masuk",
    cell: ({ row }) => fmt(row.original.total_in),
  },
  {
    accessorKey: "total_out",
    header: "Keluar",
    cell: ({ row }) => fmt(row.original.total_out),
  },
  {
    accessorKey: "closing_balance",
    header: "Saldo Akhir",
    cell: ({ row }) => {
      const item = row.original;
      const min = minStockMap.value.get(item.product_id);
      const low = min !== undefined && item.closing_balance < min;
      return h("div", { class: "flex items-center gap-2" }, [
        h("span", { class: "font-medium" }, fmt(item.closing_balance)),
        low
          ? h(
              UBadge,
              { color: "error", variant: "subtle" },
              () => "Di bawah minimum",
            )
          : null,
      ]);
    },
  },
];
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h1 class="text-2xl font-bold">Dashboard</h1>
        <p v-if="data" class="text-sm text-muted">
          Rekap stok {{ formatDate(data.period_start) }} -
          {{ formatDate(data.period_end) }}
        </p>
      </div>
      <div class="flex flex-wrap gap-2">
        <UInput v-model="month" type="month" class="w-44" />
        <USelect v-model="productId" :items="productOptions" class="w-56" />
        <UInput
          v-model="search"
          icon="i-lucide-search"
          placeholder="Cari produk..."
        />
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
    </div>

    <UAlert
      v-if="error"
      color="error"
      variant="subtle"
      title="Gagal memuat rekap stok"
      :description="errorMessage"
    />

    <!-- Ringkasan -->
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <UCard>
        <p class="text-sm text-muted">Produk</p>
        <p class="text-2xl font-bold">{{ fmt(summary.products) }}</p>
      </UCard>
      <UCard>
        <p class="text-sm text-muted">Total Masuk</p>
        <p class="text-2xl font-bold">{{ fmt(summary.totalIn) }}</p>
      </UCard>
      <UCard>
        <p class="text-sm text-muted">Total Keluar</p>
        <p class="text-2xl font-bold">{{ fmt(summary.totalOut) }}</p>
      </UCard>
    </div>

    <UTable :data="items" :columns="columns" :loading="status === 'pending'" />
  </div>
</template>
