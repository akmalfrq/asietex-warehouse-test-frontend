<script setup lang="ts">
import { useAuthStore } from "~/stores/auth";

const auth = useAuthStore();
const loggingOut = ref(false);

async function handleLogout() {
  loggingOut.value = true;
  try {
    await auth.logout();
  } finally {
    loggingOut.value = false;
  }
}
</script>

<template>
  <div class="p-6 space-y-4">
    <h1 class="text-2xl font-bold">Halo, {{ auth.user?.name }}</h1>
    <UButton
      color="neutral"
      variant="outline"
      :loading="loggingOut"
      @click="handleLogout"
    >
      Logout
    </UButton>
  </div>
</template>
