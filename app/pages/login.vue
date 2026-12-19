<script setup lang="ts">
import { z } from "zod";
import type { FormSubmitEvent } from "@nuxt/ui";
import { useAuthStore } from "~/stores/auth";

definePageMeta({ layout: false });

const schema = z.object({
  email: z.string().email("Email tidak valid"),
  password: z.string().min(1, "Password wajib diisi"),
});
type Schema = z.output<typeof schema>;

const state = reactive({ email: "", password: "" });
const form = ref();
const loading = ref(false);
const showPassword = ref(false);
const auth = useAuthStore();
const toast = useToast();

async function onSubmit(event: FormSubmitEvent<Schema>) {
  loading.value = true;
  form.value?.clear();

  try {
    await auth.login(event.data.email, event.data.password);
    await navigateTo("/");
  } catch (e: any) {
    const data = e?.data;

    if (data?.errors) {
      // Error validasi: tampil di bawah field, tanpa popup
      form.value?.setErrors(
        Object.entries(data.errors).map(([name, msgs]) => ({
          name,
          message: (msgs as string[])[0],
        })),
      );
    } else {
      // Error non-validasi (server mati, 500, dsb.)
      toast.add({
        title: "Terjadi kesalahan",
        description: data?.message ?? "Tidak dapat terhubung ke server",
        color: "error",
      });
    }
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div class="min-h-screen flex items-center justify-center p-4">
    <UCard class="w-full max-w-sm">
      <template #header>
        <h1 class="text-xl font-bold">Masuk</h1>
        <p class="text-sm text-muted">Silakan login untuk melanjutkan</p>
      </template>

      <UForm
        ref="form"
        :schema="schema"
        :state="state"
        class="space-y-4"
        @submit="onSubmit"
      >
        <UFormField label="Email" name="email">
          <UInput
            v-model="state.email"
            type="email"
            placeholder="you@example.com"
            class="w-full"
          />
        </UFormField>

        <UFormField label="Password" name="password">
          <UInput
            v-model="state.password"
            :type="showPassword ? 'text' : 'password'"
            placeholder="••••••"
            class="w-full"
            :ui="{ trailing: 'pe-1' }"
          >
            <template #trailing>
              <UButton
                color="neutral"
                variant="link"
                size="sm"
                :icon="showPassword ? 'i-lucide-eye-off' : 'i-lucide-eye'"
                :aria-label="
                  showPassword ? 'Sembunyikan password' : 'Tampilkan password'
                "
                :aria-pressed="showPassword"
                @click="showPassword = !showPassword"
              />
            </template>
          </UInput>
        </UFormField>

        <UButton type="submit" block :loading="loading">Login</UButton>
      </UForm>
    </UCard>
  </div>
</template>
