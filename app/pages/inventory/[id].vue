<script setup lang="ts">
import { z } from "zod";
import type { TableColumn, FormSubmitEvent } from "@nuxt/ui";
import { useApi } from "~/composables/useApi";

const ENDPOINT = "/inventory";
const LIST_PATH = "/inventory";
const LIST_KEY = "inventory"; // key useAsyncData di halaman list

type TxnType = "i" | "o" | "c" | "a";

interface TxnItem {
  id: number;
  inventory_id: number;
  product_id: number;
  qty: number;
  qty_sign: 1 | -1;
  cost: string;
  product?: { id: number; name: string } | null;
}

interface TxnDetail {
  id: number;
  txn_number: string;
  txn_date: string;
  inventory_id: number | null;
  partner_id: number | null;
  txn_type: TxnType;
  description: string | null;
  has_correction: boolean;
  created_at: string;
  updated_at: string;
  partner?: { id: number; name: string } | null;
  user?: { id: number; name: string } | null;
  items: TxnItem[];
}

interface DetailResponse {
  success: boolean;
  message: string;
  data: TxnDetail;
}

const api = useApi();
const route = useRoute();
const toast = useToast();
const UBadge = resolveComponent("UBadge");

const id = computed(() => String(route.params.id));

const { data, status, error, refresh } = useAsyncData(
  () => `inventory-detail-${id.value}`,
  async () => (await api.get<DetailResponse>(`${ENDPOINT}/${id.value}`)).data,
  { lazy: true },
);

const errorMessage = computed(() => {
  const e = error.value as any;
  return e?.data?.message ?? e?.message ?? "Terjadi kesalahan";
});

const typeMeta: Record<
  TxnType,
  { label: string; color: "success" | "warning" | "info" | "neutral" }
> = {
  i: { label: "Masuk", color: "success" },
  o: { label: "Keluar", color: "warning" },
  c: { label: "Koreksi", color: "info" },
  a: { label: "Opname", color: "neutral" },
};

// ---------- Format ----------
const formatDate = (d: string) =>
  new Date(`${d}T00:00:00`).toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

const formatDateTime = (d: string) =>
  new Date(d.replace(" ", "T")).toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

// ---------- Ringkasan ----------
const totals = computed(() => {
  const items = data.value?.items ?? [];
  return {
    products: items.length,
    qty: items.reduce((s, i) => s + i.qty_sign * i.qty, 0),
  };
});

// ---------- Tabel item ----------
const columns: TableColumn<TxnItem>[] = [
  {
    id: "product",
    header: "Produk",
    cell: ({ row }) =>
      row.original.product?.name ?? `Produk #${row.original.product_id}`,
  },
  {
    accessorKey: "qty",
    header: "Qty",
    cell: ({ row }) => {
      const { qty, qty_sign } = row.original;
      return h(
        "span",
        {
          class:
            qty_sign > 0
              ? "text-success font-medium"
              : "text-error font-medium",
        },
        `${qty_sign > 0 ? "+" : "-"}${qty.toLocaleString("id-ID")}`,
      );
    },
  },
];

// ---------- Koreksi ----------
const canCorrect = computed(
  () =>
    (data.value?.txn_type === "i" || data.value?.txn_type === "o") &&
    !data.value?.has_correction,
);

const pad = (n: number) => String(n).padStart(2, "0");
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const correctionSchema = z.object({
  txn_date: z.string().min(1, "Tanggal wajib diisi"),
  description: z.string().optional(),
});
type CorrectionSchema = z.output<typeof correctionSchema>;

const correctionOpen = ref(false);
const correcting = ref(false);
const correctionForm = ref();
const correctionState = reactive({ txn_date: today(), description: "" });

function openCorrection() {
  Object.assign(correctionState, {
    txn_date: today(),
    description: data.value ? `Koreksi ${data.value.txn_number}` : "",
  });
  correctionForm.value?.clear();
  correctionOpen.value = true;
}

async function onCorrect(event: FormSubmitEvent<CorrectionSchema>) {
  correcting.value = true;
  correctionForm.value?.clear();
  try {
    await api.post(`${ENDPOINT}/${id.value}/correction`, {
      txn_date: event.data.txn_date,
      description: event.data.description || null,
    });
    toast.add({ title: "Koreksi tersimpan", color: "success" });
    correctionOpen.value = false;
    await refresh();
    await refreshNuxtData(LIST_KEY);
  } catch (e: any) {
    const errors = e?.data?.errors;
    if (errors) {
      // Error validasi: tampil di bawah field, tanpa popup
      correctionForm.value?.setErrors(
        Object.entries(errors).map(([name, msgs]) => ({
          name,
          message: (msgs as string[])[0] ?? "Input tidak valid",
        })),
      );
    } else {
      toast.add({
        title: "Gagal mengoreksi",
        description: e?.data?.message ?? "Tidak dapat terhubung ke server",
        color: "error",
      });
    }
  } finally {
    correcting.value = false;
  }
}
</script>

<template>
  <div class="mx-auto w-full max-w-4xl space-y-6">
    <!-- Header -->
    <div class="flex items-center justify-between gap-3">
      <div class="flex items-center gap-3">
        <UButton
          icon="i-lucide-arrow-left"
          color="neutral"
          variant="outline"
          aria-label="Kembali"
          :to="LIST_PATH"
        />
        <div>
          <h1 class="text-2xl font-bold">
            {{ data?.txn_number ?? "Detail Transaksi" }}
          </h1>
          <p class="text-sm text-muted">Detail transaksi inventory</p>
        </div>
      </div>
      <div class="flex gap-2">
        <UButton
          v-if="canCorrect"
          icon="i-lucide-undo-2"
          color="warning"
          variant="soft"
          @click="openCorrection"
        >
          Koreksi
        </UButton>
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
      title="Gagal memuat detail transaksi"
      :description="errorMessage"
    />

    <!-- Loading awal -->
    <div v-if="status === 'pending' && !data" class="space-y-3">
      <USkeleton class="h-40 w-full" />
      <USkeleton class="h-48 w-full" />
    </div>

    <template v-else-if="data">
      <!-- Informasi -->
      <UCard>
        <template #header>
          <div class="flex items-center justify-between">
            <h2 class="font-semibold">Informasi Transaksi</h2>
            <UBadge
              :color="typeMeta[data.txn_type]?.color ?? 'neutral'"
              variant="subtle"
            >
              {{ typeMeta[data.txn_type]?.label ?? data.txn_type }}
            </UBadge>
          </div>
        </template>

        <dl class="grid grid-cols-1 gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
          <div>
            <dt class="text-muted">No. Transaksi</dt>
            <dd class="font-medium">{{ data.txn_number }}</dd>
          </div>
          <div>
            <dt class="text-muted">Tanggal</dt>
            <dd class="font-medium">{{ formatDate(data.txn_date) }}</dd>
          </div>
          <div>
            <dt class="text-muted">Partner</dt>
            <dd class="font-medium">{{ data.partner?.name ?? "-" }}</dd>
          </div>
          <div>
            <dt class="text-muted">Dibuat oleh</dt>
            <dd class="font-medium">{{ data.user?.name ?? "-" }}</dd>
          </div>
          <div v-if="data.inventory_id">
            <dt class="text-muted">Mengoreksi transaksi</dt>
            <dd class="font-medium">
              <NuxtLink
                :to="`${LIST_PATH}/${data.inventory_id}`"
                class="text-primary hover:underline"
              >
                #{{ data.inventory_id }}
              </NuxtLink>
            </dd>
          </div>
          <div>
            <dt class="text-muted">Dibuat</dt>
            <dd class="font-medium">{{ formatDateTime(data.created_at) }}</dd>
          </div>
          <div v-if="data.has_correction">
            <dt class="text-muted">Status</dt>
            <dd>
              <UBadge color="warning" variant="subtle">Sudah dikoreksi</UBadge>
            </dd>
          </div>
          <div class="sm:col-span-2">
            <dt class="text-muted">Keterangan</dt>
            <dd class="font-medium">{{ data.description || "-" }}</dd>
          </div>
        </dl>
      </UCard>

      <!-- Item -->
      <UCard>
        <template #header>
          <h2 class="font-semibold">Daftar Produk</h2>
        </template>

        <UTable :data="data.items" :columns="columns">
          <template #empty>
            <p class="py-6 text-center text-sm text-muted">
              Tidak ada item pada transaksi ini.
            </p>
          </template>
        </UTable>

        <template #footer>
          <div class="flex justify-between text-sm">
            <span class="text-muted">{{ totals.products }} produk</span>
            <span class="font-medium">
              Total qty:
              {{ totals.qty > 0 ? "+" : ""
              }}{{ totals.qty.toLocaleString("id-ID") }}
            </span>
          </div>
        </template>
      </UCard>
    </template>

    <!-- Modal koreksi -->
    <UModal v-model:open="correctionOpen" title="Koreksi Transaksi">
      <template #body>
        <p class="mb-4 text-sm text-muted">
          Membuat transaksi koreksi untuk
          <strong>{{ data?.txn_number }}</strong
          >. Tindakan ini tidak bisa dibatalkan.
        </p>
        <UForm
          ref="correctionForm"
          :schema="correctionSchema"
          :state="correctionState"
          class="space-y-4"
          @submit="onCorrect"
        >
          <UFormField label="Tanggal koreksi" name="txn_date">
            <UInput
              v-model="correctionState.txn_date"
              type="date"
              class="w-full"
            />
          </UFormField>
          <UFormField label="Keterangan" name="description">
            <UTextarea
              v-model="correctionState.description"
              :rows="3"
              class="w-full"
            />
          </UFormField>
          <div class="flex justify-end gap-2">
            <UButton
              color="neutral"
              variant="outline"
              @click="correctionOpen = false"
            >
              Batal
            </UButton>
            <UButton type="submit" color="warning" :loading="correcting">
              Koreksi
            </UButton>
          </div>
        </UForm>
      </template>
    </UModal>
  </div>
</template>
