<script setup lang="ts">
import { z } from "zod";
import type { TableColumn, FormSubmitEvent } from "@nuxt/ui";
import { useApi } from "~/composables/useApi";

const ENDPOINT = "/product";

interface Product {
  id: number;
  name: string;
  min_stock: number;
  user_id: number | null;
  created_at: string;
  updated_at: string;
}

interface ListResponse {
  success: boolean;
  message: string;
  data: Product[];
}

const api = useApi();
const toast = useToast();
const UButton = resolveComponent("UButton");

const search = ref("");

const { data, status, error, refresh } = useAsyncData(
  "products",
  async () => {
    const res = await api.get<ListResponse>(ENDPOINT);
    return res.data;
  },
  { lazy: true },
);

const filtered = computed(() => {
  const q = search.value.trim().toLowerCase();
  const list = data.value ?? [];
  return q ? list.filter((p) => p.name.toLowerCase().includes(q)) : list;
});

const errorMessage = computed(() => {
  const e = error.value as any;
  return e?.data?.message ?? e?.message ?? "Terjadi kesalahan";
});
// ---------- Form (modal tambah/edit) ----------
const schema = z.object({
  name: z.string().min(1, "Nama wajib diisi"),
  min_stock: z.coerce
    .number()
    .int("Harus bilangan bulat")
    .min(0, "Tidak boleh negatif"),
});
type Schema = z.output<typeof schema>;

const modalOpen = ref(false);
const editingId = ref<number | null>(null);
const saving = ref(false);
const form = ref();
const state = reactive({ name: "", min_stock: 0 });

function openCreate() {
  editingId.value = null;
  Object.assign(state, { name: "", min_stock: 0 });
  modalOpen.value = true;
}

function openEdit(p: Product) {
  editingId.value = p.id;
  Object.assign(state, { name: p.name, min_stock: p.min_stock });
  modalOpen.value = true;
}

async function onSubmit(event: FormSubmitEvent<Schema>) {
  saving.value = true;
  form.value?.clear();
  try {
    if (editingId.value) {
      await api.put(`/products/${editingId.value}`, event.data);
    } else {
      await api.post("/products", event.data);
    }
    toast.add({ title: "Product tersimpan", color: "success" });
    modalOpen.value = false;
    await refresh();
  } catch (e: any) {
    const errors = e?.data?.errors;
    if (errors) {
      // Error validasi: tampil di bawah field, tanpa popup
      form.value?.setErrors(
        Object.entries(errors).map(([name, msgs]) => ({
          name,
          message: (msgs as string[])[0],
        })),
      );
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

// ---------- Hapus ----------
const deleteTarget = ref<Product | null>(null);
const deleteOpen = ref(false);
const deleting = ref(false);

function askDelete(p: Product) {
  deleteTarget.value = p;
  deleteOpen.value = true;
}

async function confirmDelete() {
  if (!deleteTarget.value) return;
  deleting.value = true;
  try {
    await api.del(`/products/${deleteTarget.value.id}`);
    toast.add({ title: "Product dihapus", color: "success" });
    deleteOpen.value = false;
    await refresh();
  } catch (e: any) {
    toast.add({
      title: "Gagal menghapus",
      description: e?.data?.message ?? "Terjadi kesalahan",
      color: "error",
    });
  } finally {
    deleting.value = false;
  }
}

// ---------- Tabel ----------
const columns: TableColumn<Product>[] = [
  { accessorKey: "id", header: "ID" },
  { accessorKey: "name", header: "Nama" },
  { accessorKey: "min_stock", header: "Stok Minimum" },
  {
    accessorKey: "created_at",
    header: "Dibuat",
    cell: ({ row }) =>
      new Date(
        String(row.getValue("created_at")).replace(" ", "T"),
      ).toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
  },
  {
    id: "actions",
    header: "",
    cell: ({ row }) =>
      h("div", { class: "flex justify-end gap-1" }, [
        h(UButton, {
          icon: "i-lucide-pencil",
          color: "neutral",
          variant: "ghost",
          "aria-label": "Edit",
          onClick: () => openEdit(row.original),
        }),
        h(UButton, {
          icon: "i-lucide-trash-2",
          color: "error",
          variant: "ghost",
          "aria-label": "Hapus",
          onClick: () => askDelete(row.original),
        }),
      ]),
  },
];
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h1 class="text-2xl font-bold">Product</h1>
      <div class="flex gap-2">
        <UInput
          v-model="search"
          icon="i-lucide-search"
          placeholder="Cari nama..."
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
        <UButton icon="i-lucide-plus" @click="openCreate">Tambah</UButton>
      </div>
    </div>

    <UAlert
      v-if="error"
      color="error"
      variant="subtle"
      title="Gagal memuat data product"
      :description="errorMessage"
    />

    <UTable
      :data="filtered"
      :columns="columns"
      :loading="status === 'pending'"
    />

    <!-- Modal tambah/edit -->
    <UModal
      v-model:open="modalOpen"
      :title="editingId ? 'Edit Product' : 'Tambah Product'"
    >
      <template #body>
        <UForm
          ref="form"
          :schema="schema"
          :state="state"
          class="space-y-4"
          @submit="onSubmit"
        >
          <UFormField label="Nama" name="name">
            <UInput v-model="state.name" class="w-full" />
          </UFormField>
          <UFormField label="Stok Minimum" name="min_stock">
            <UInput
              v-model.number="state.min_stock"
              type="number"
              min="0"
              class="w-full"
            />
          </UFormField>
          <div class="flex justify-end gap-2">
            <UButton
              color="neutral"
              variant="outline"
              @click="modalOpen = false"
              >Batal</UButton
            >
            <UButton type="submit" :loading="saving">Simpan</UButton>
          </div>
        </UForm>
      </template>
    </UModal>

    <!-- Modal konfirmasi hapus -->
    <UModal v-model:open="deleteOpen" title="Hapus Product">
      <template #body>
        <p class="text-sm">
          Yakin ingin menghapus <strong>{{ deleteTarget?.name }}</strong
          >? Tindakan ini tidak bisa dibatalkan.
        </p>
        <div class="flex justify-end gap-2 mt-4">
          <UButton color="neutral" variant="outline" @click="deleteOpen = false"
            >Batal</UButton
          >
          <UButton color="error" :loading="deleting" @click="confirmDelete"
            >Hapus</UButton
          >
        </div>
      </template>
    </UModal>
  </div>
</template>
