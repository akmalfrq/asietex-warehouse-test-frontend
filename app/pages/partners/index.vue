<script setup lang="ts">
import { z } from "zod";
import type { TableColumn, FormSubmitEvent } from "@nuxt/ui";
import { useApi } from "~/composables/useApi";

const ENDPOINT = "/partner";

type PartnerType = "c" | "s";

interface Partner {
  id: number;
  name: string;
  type: PartnerType;
  contact: string | null;
  description: string | null;
  user_id: number | null;
  created_at: string;
  updated_at: string;
}

interface ListResponse {
  success: boolean;
  message: string;
  data: Partner[];
}

const api = useApi();
const toast = useToast();
const UButton = resolveComponent("UButton");
const UBadge = resolveComponent("UBadge");

const typeMeta: Record<
  PartnerType,
  { label: string; color: "info" | "success" }
> = {
  c: { label: "Customer", color: "info" },
  s: { label: "Supplier", color: "success" },
};

const formTypeOptions = [
  { label: "Customer", value: "c" },
  { label: "Supplier", value: "s" },
];

const filterTypeOptions = [
  { label: "Semua tipe", value: "all" },
  ...formTypeOptions,
];

const { data, status, error, refresh } = useAsyncData(
  "partners",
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

// ---------- Pencarian & filter ----------
const search = ref("");
const typeFilter = ref<"all" | PartnerType>("all");

const filtered = computed(() => {
  const q = search.value.trim().toLowerCase();
  return (data.value ?? [])
    .filter((p) => typeFilter.value === "all" || p.type === typeFilter.value)
    .filter(
      (p) =>
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.contact ?? "").toLowerCase().includes(q) ||
        (p.description ?? "").toLowerCase().includes(q),
    );
});

// ---------- Form (modal tambah/edit) ----------
const schema = z.object({
  name: z.string().min(1, "Nama wajib diisi"),
  type: z.enum(["c", "s"], { message: "Tipe wajib dipilih" }),
  contact: z.string().optional(),
  description: z.string().optional(),
});
type Schema = z.output<typeof schema>;

const modalOpen = ref(false);
const editingId = ref<number | null>(null);
const saving = ref(false);
const form = ref();
const state = reactive({
  name: "",
  type: "c" as PartnerType,
  contact: "",
  description: "",
});

function openCreate() {
  editingId.value = null;
  Object.assign(state, { name: "", type: "c", contact: "", description: "" });
  form.value?.clear();
  modalOpen.value = true;
}

function openEdit(p: Partner) {
  editingId.value = p.id;
  Object.assign(state, {
    name: p.name,
    type: p.type,
    contact: p.contact ?? "",
    description: p.description ?? "",
  });
  form.value?.clear();
  modalOpen.value = true;
}

async function onSubmit(event: FormSubmitEvent<Schema>) {
  saving.value = true;
  form.value?.clear();
  try {
    if (editingId.value) {
      await api.put(`${ENDPOINT}/${editingId.value}`, event.data);
    } else {
      await api.post(ENDPOINT, event.data);
    }
    toast.add({ title: "Partner tersimpan", color: "success" });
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
const deleteTarget = ref<Partner | null>(null);
const deleteOpen = ref(false);
const deleting = ref(false);

function askDelete(p: Partner) {
  deleteTarget.value = p;
  deleteOpen.value = true;
}

async function confirmDelete() {
  if (!deleteTarget.value) return;
  deleting.value = true;
  try {
    await api.del(`${ENDPOINT}/${deleteTarget.value.id}`);
    toast.add({ title: "Partner dihapus", color: "success" });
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
const columns: TableColumn<Partner>[] = [
  { accessorKey: "id", header: "ID" },
  { accessorKey: "name", header: "Nama" },
  {
    accessorKey: "type",
    header: "Tipe",
    cell: ({ row }) => {
      const meta = typeMeta[row.original.type];
      return h(
        UBadge,
        { color: meta?.color ?? "neutral", variant: "subtle" },
        () => meta?.label ?? row.original.type,
      );
    },
  },
  {
    accessorKey: "contact",
    header: "Kontak",
    cell: ({ row }) => row.original.contact ?? "-",
  },
  {
    accessorKey: "description",
    header: "Deskripsi",
    cell: ({ row }) => row.original.description ?? "-",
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
      <h1 class="text-2xl font-bold">Partner</h1>
      <div class="flex flex-wrap gap-2">
        <UInput
          v-model="search"
          icon="i-lucide-search"
          placeholder="Cari nama / kontak..."
        />
        <USelect v-model="typeFilter" :items="filterTypeOptions" class="w-40" />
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
      title="Gagal memuat data partner"
      :description="errorMessage"
    />

    <UTable
      :data="filtered"
      :columns="columns"
      :loading="status === 'pending'"
    />

    <p class="text-sm text-muted">{{ filtered.length }} partner</p>

    <!-- Modal tambah/edit -->
    <UModal
      v-model:open="modalOpen"
      :title="editingId ? 'Edit Partner' : 'Tambah Partner'"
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
          <UFormField label="Tipe" name="type">
            <USelect
              v-model="state.type"
              :items="formTypeOptions"
              class="w-full"
            />
          </UFormField>
          <UFormField label="Kontak" name="contact">
            <UInput
              v-model="state.contact"
              placeholder="08xxxxxxxxxx"
              class="w-full"
            />
          </UFormField>
          <UFormField label="Deskripsi" name="description">
            <UTextarea v-model="state.description" :rows="3" class="w-full" />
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
    <UModal v-model:open="deleteOpen" title="Hapus Partner">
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
