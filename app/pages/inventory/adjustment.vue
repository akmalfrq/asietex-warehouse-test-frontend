<script setup lang="ts">
import { z } from "zod";
import type { FormSubmitEvent, FormErrorEvent } from "@nuxt/ui";
import { useApi } from "~/composables/useApi";

const ENDPOINT = "/inventory/adjustment";
const PRODUCTS_ENDPOINT = "/product";
const LIST_PATH = "/inventory";
const LIST_KEY = "inventory";

interface Product {
  id: number;
  name: string;
}
interface ListResponse<T> {
  success: boolean;
  message: string;
  data: T[];
}
interface ItemRow {
  product_id: number | undefined;
  actual_qty: number;
}

const api = useApi();
const toast = useToast();

// ---------- Data produk ----------
const { data: products, status: productsStatus } = useAsyncData(
  "adjustment-products",
  async () => (await api.get<ListResponse<Product>>(PRODUCTS_ENDPOINT)).data,
  { lazy: true },
);

const productOptions = computed(() =>
  (products.value ?? []).map((p) => ({ label: p.name, value: p.id })),
);

// ---------- State form ----------
const pad = (n: number) => String(n).padStart(2, "0");
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const state = reactive({
  txn_date: today(),
  description: "",
  items: [{ product_id: undefined, actual_qty: 0 }] as ItemRow[],
});

// ---------- Validasi ----------
const schema = z
  .object({
    txn_date: z.string().min(1, "Tanggal wajib diisi"),
    description: z.string().optional(),
    items: z
      .array(
        z.object({
          product_id: z.number().optional(),
          actual_qty: z.coerce.number().optional(),
        }),
      )
      .min(1, "Minimal satu produk"),
  })
  .superRefine((val, ctx) => {
    const add = (path: (string | number)[], message: string) =>
      ctx.addIssue({ code: "custom", path, message });

    val.items.forEach((it, i) => {
      if (!it.product_id) {
        add(["items", i, "product_id"], "Produk wajib dipilih");
      }

      const qty = it.actual_qty ?? NaN;
      if (Number.isNaN(qty) || !Number.isInteger(qty)) {
        add(["items", i, "actual_qty"], "Harus bilangan bulat");
      } else if (qty < 0) {
        add(["items", i, "actual_qty"], "Tidak boleh negatif");
      }
    });
  });
type Schema = z.output<typeof schema>;

// ---------- Error per baris ----------
const form = ref();
const rowErrorMap = reactive<Record<string, string>>({});

function rowErrors(index: number): string[] {
  return [
    ...new Set(
      Object.entries(rowErrorMap)
        .filter(([name]) => name.startsWith(`items.${index}.`))
        .map(([, msg]) => msg),
    ),
  ];
}

function resetRowErrors() {
  for (const k of Object.keys(rowErrorMap)) delete rowErrorMap[k];
}

// Mengubah produk atau stok fisik menghapus semua error baris itu
function clearRowError(index: number) {
  delete rowErrorMap[`items.${index}.product_id`];
  delete rowErrorMap[`items.${index}.actual_qty`];
}

// Error validasi frontend: catat error baris produk
function onFormError(event: FormErrorEvent) {
  resetRowErrors();
  for (const err of event.errors) {
    if (err.name?.startsWith("items.")) {
      rowErrorMap[err.name] = err.message ?? "Input tidak valid";
    }
  }
}

// ---------- Baris produk ----------
function addItem() {
  state.items.push({ product_id: undefined, actual_qty: 0 });
}

function removeItem(index: number) {
  if (state.items.length > 1) {
    state.items.splice(index, 1);
    // Index bergeser, jadi error lama dibersihkan
    resetRowErrors();
    form.value?.clear();
  }
}

// ---------- Submit ----------
const saving = ref(false);

async function onSubmit(event: FormSubmitEvent<Schema>) {
  saving.value = true;
  form.value?.clear();
  resetRowErrors();
  try {
    const d = event.data;
    await api.post(ENDPOINT, {
      txn_date: d.txn_date,
      description: d.description || null,
      items: d.items.map((i) => ({
        product_id: i.product_id,
        actual_qty: i.actual_qty,
      })),
    });

    toast.add({ title: "Opname tersimpan", color: "success" });
    await refreshNuxtData(LIST_KEY);
    await navigateTo(LIST_PATH);
  } catch (e: any) {
    const errors = e?.data?.errors;
    if (errors) {
      const list = Object.entries(errors).map(([name, msgs]) => ({
        name,
        message: (msgs as string[])[0] ?? "Input tidak valid",
      }));

      // Error baris produk: lewat rowErrorMap (hilang saat baris diubah)
      for (const item of list) {
        if (item.name.startsWith("items.")) {
          rowErrorMap[item.name] = item.message;
        }
      }
      // Error field lain (tanggal, dst.) lewat form
      form.value?.setErrors(list.filter((i) => !i.name.startsWith("items.")));
    } else {
      toast.add({
        title: "Gagal menyimpan",
        description: e?.data?.message ?? "Tidak dapat terhubung ke server",
        color: "error",
      });
    }
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div class="mx-auto w-full max-w-4xl space-y-6">
    <!-- Header -->
    <div class="flex items-center gap-3">
      <UButton
        icon="i-lucide-arrow-left"
        color="neutral"
        variant="outline"
        aria-label="Kembali"
        :to="LIST_PATH"
      />
      <div>
        <h1 class="text-2xl font-bold">Tambah Opname</h1>
        <p class="text-sm text-muted">
          Sesuaikan stok sistem dengan hasil hitung fisik.
        </p>
      </div>
    </div>

    <UForm
      ref="form"
      :schema="schema"
      :state="state"
      class="space-y-6"
      @submit="onSubmit"
      @error="onFormError"
    >
      <!-- Informasi -->
      <UCard>
        <template #header>
          <h2 class="font-semibold">Informasi Opname</h2>
        </template>

        <div class="space-y-4">
          <UFormField label="Tanggal" name="txn_date" class="sm:max-w-xs">
            <UInput v-model="state.txn_date" type="date" class="w-full" />
          </UFormField>

          <UFormField label="Keterangan" name="description">
            <UTextarea
              v-model="state.description"
              :rows="2"
              placeholder="Contoh: Stock opname akhir bulan"
              class="w-full"
            />
          </UFormField>
        </div>
      </UCard>

      <!-- Daftar produk -->
      <UCard>
        <template #header>
          <div class="flex items-center justify-between">
            <div>
              <h2 class="font-semibold">Daftar Produk</h2>
              <p class="text-xs text-muted">
                Isi dengan jumlah stok hasil hitung fisik.
              </p>
            </div>
            <UButton
              size="sm"
              icon="i-lucide-plus"
              variant="soft"
              @click="addItem"
            >
              Tambah produk
            </UButton>
          </div>
        </template>

        <div class="space-y-2">
          <!-- Judul kolom -->
          <div
            class="hidden grid-cols-[2rem_minmax(0,1fr)_9rem_2.5rem] gap-2 px-1 text-xs font-medium text-muted sm:grid"
          >
            <span>#</span>
            <span>Produk</span>
            <span>Stok fisik</span>
            <span />
          </div>

          <div
            v-for="(item, index) in state.items"
            :key="index"
            class="grid grid-cols-[2rem_minmax(0,1fr)_6rem_2.5rem] items-start gap-x-2 gap-y-1 sm:grid-cols-[2rem_minmax(0,1fr)_9rem_2.5rem]"
          >
            <span class="pt-2 text-center text-sm text-muted">{{
              index + 1
            }}</span>

            <UFormField
              :name="`items.${index}.product_id`"
              :error="rowErrors(index).length ? true : undefined"
              :ui="{ error: 'hidden' }"
              class="min-w-0"
            >
              <USelectMenu
                v-model="item.product_id"
                :items="productOptions"
                value-key="value"
                :loading="productsStatus === 'pending'"
                placeholder="Pilih produk"
                class="w-full"
                @update:model-value="clearRowError(index)"
              />
            </UFormField>

            <UFormField
              :name="`items.${index}.actual_qty`"
              :error="rowErrors(index).length ? true : undefined"
              :ui="{ error: 'hidden' }"
              class="min-w-0"
            >
              <UInput
                v-model.number="item.actual_qty"
                type="number"
                min="0"
                class="w-full"
                @update:model-value="clearRowError(index)"
              />
            </UFormField>

            <UButton
              icon="i-lucide-trash-2"
              color="error"
              variant="ghost"
              aria-label="Hapus baris"
              :disabled="state.items.length === 1"
              @click="removeItem(index)"
            />

            <!-- Error satu baris, tampil di bawah seluruh baris -->
            <div
              v-if="rowErrors(index).length"
              class="col-span-full pl-10 text-xs text-error"
            >
              <p v-for="msg in rowErrors(index)" :key="msg">{{ msg }}</p>
            </div>
          </div>
        </div>
      </UCard>

      <!-- Aksi -->
      <div class="flex justify-end gap-2">
        <UButton color="neutral" variant="outline" :to="LIST_PATH">
          Batal
        </UButton>
        <UButton type="submit" :loading="saving" icon="i-lucide-save">
          Simpan
        </UButton>
      </div>
    </UForm>
  </div>
</template>
