<script setup lang="ts">
import type { TableColumn } from "@nuxt/ui";
import { useApi } from "~/composables/useApi";

const ENDPOINT = "/inventory";

type TxnType = "i" | "o" | "c" | "a";

interface Partner {
  id: number;
  name: string;
}

interface Transaction {
  id: number;
  txn_number: string;
  txn_date: string;
  inventory_id: number | null;
  partner_id: number | null;
  partner?: Partner | null; // tambahan
  txn_type: TxnType;
  description: string | null;
  user_id: number | null;
  created_at: string;
  updated_at: string;
}

interface ListResponse {
  success: boolean;
  message: string;
  data: Transaction[];
}

const UButton = resolveComponent("UButton");
const api = useApi();
const UBadge = resolveComponent("UBadge");

const typeMeta: Record<
  TxnType,
  { label: string; color: "success" | "warning" | "info" | "neutral" }
> = {
  i: { label: "Masuk", color: "success" },
  o: { label: "Keluar", color: "warning" },
  c: { label: "Koreksi", color: "info" },
  a: { label: "Opname", color: "neutral" },
};

const { data, status, error, refresh } = await useAsyncData(
  "inventory-transactions",
  async () => {
    const res = await api.get<ListResponse>(ENDPOINT);
    return res.data;
  },
  { lazy: true },
);

const errorMessage = computed(() => {
  const e = error.value as any;
  return e?.data?.message ?? e?.message ?? "Terjadi kesalahan";
});

// ---------- Filter & pagination (di sisi frontend) ----------
const search = ref("");
const typeFilter = ref<"all" | TxnType>("all");
const page = ref(1);
const pageSize = 15;

const typeOptions = [
  { label: "Semua tipe", value: "all" },
  { label: "Masuk", value: "i" },
  { label: "Keluar", value: "o" },
  { label: "Koreksi", value: "c" },
  { label: "Opname", value: "a" },
];

const filtered = computed(() => {
  const q = search.value.trim().toLowerCase();
  return (data.value ?? [])
    .filter(
      (t) => typeFilter.value === "all" || t.txn_type === typeFilter.value,
    )
    .filter(
      (t) =>
        !q ||
        t.txn_number.toLowerCase().includes(q) ||
        (t.description ?? "").toLowerCase().includes(q),
    )
    .sort((a, b) => b.txn_date.localeCompare(a.txn_date) || b.id - a.id); // terbaru di atas
});

const paged = computed(() =>
  filtered.value.slice((page.value - 1) * pageSize, page.value * pageSize),
);

// Kembali ke halaman 1 saat filter berubah
watch([search, typeFilter], () => {
  page.value = 1;
});

// ---------- Tabel ----------
const formatDate = (d: string) =>
  new Date(`${d}T00:00:00`).toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

const columns: TableColumn<Transaction>[] = [
  { accessorKey: "txn_number", header: "No. Transaksi" },
  {
    accessorKey: "txn_date",
    header: "Tanggal",
    cell: ({ row }) => formatDate(String(row.getValue("txn_date"))),
  },
  {
    accessorKey: "txn_type",
    header: "Tipe",
    cell: ({ row }) => {
      const meta = typeMeta[row.original.txn_type];
      return h(
        UBadge,
        { color: meta?.color ?? "neutral", variant: "subtle" },
        () => meta?.label ?? row.original.txn_type,
      );
    },
  },
  {
    accessorKey: "partner_id",
    header: "Partner",
    cell: ({ row }) => row.original.partner?.name ?? "-",
  },
  {
    accessorKey: "description",
    header: "Keterangan",
    cell: ({ row }) => {
      const t = row.original;
      const base = t.description ?? "-";
      // Pada koreksi, inventory_id menunjuk ke transaksi yang dikoreksi
      return t.inventory_id ? `${base} (ref #${t.inventory_id})` : base;
    },
  },
  {
    id: "actions",
    header: "",
    cell: ({ row }) =>
      row.original.txn_type === "i" || row.original.txn_type === "o"
        ? h(
            "div",
            { class: "flex justify-end" },
            h(
              UButton,
              {
                size: "xs",
                color: "neutral",
                variant: "ghost",
                icon: "i-lucide-undo-2",
                onClick: () =>
                  navigateTo({
                    path: "/inventory-transactions/create",
                    query: { type: "c", inventory_id: row.original.id },
                  }),
              },
              () => "Koreksi",
            ),
          )
        : null,
  },
];
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h1 class="text-2xl font-bold">Transaksi Inventory</h1>
      <div class="flex flex-wrap gap-2">
        <UInput
          v-model="search"
          icon="i-lucide-search"
          placeholder="Cari no. / keterangan..."
        />
        <USelect v-model="typeFilter" :items="typeOptions" class="w-40" />
        <UButton
          icon="i-lucide-refresh-cw"
          color="neutral"
          variant="outline"
          :loading="status === 'pending'"
          @click="refresh()"
        >
          Muat ulang
        </UButton>
        <UButton icon="i-lucide-plus" to="/inventory/create">Tambah</UButton>
      </div>
    </div>

    <UAlert
      v-if="error"
      color="error"
      variant="subtle"
      title="Gagal memuat transaksi"
      :description="errorMessage"
    />

    <UTable :data="paged" :columns="columns" :loading="status === 'pending'" />

    <div class="flex items-center justify-between">
      <p class="text-sm text-muted">{{ filtered.length }} transaksi</p>
      <UPagination
        v-model:page="page"
        :items-per-page="pageSize"
        :total="filtered.length"
      />
    </div>
  </div>
</template>
