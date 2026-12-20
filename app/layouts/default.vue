<script setup lang="ts">
import type { NavigationMenuItem } from "@nuxt/ui";
import { useAuthStore } from "~/stores/auth";

const auth = useAuthStore();
const open = ref(false);
const loggingOut = ref(false);

// Semua navigasi ditambah di sini
const items = computed<NavigationMenuItem[]>(() => [
  {
    label: "Dashboard",
    icon: "i-lucide-layout-dashboard",
    to: "/",
    onSelect: () => {
      open.value = false;
    },
  },
  {
    label: "User",
    icon: "i-lucide-users",
    to: "/users",
    onSelect: () => {
      open.value = false;
    },
  },
  {
    label: "Partner",
    icon: "i-lucide-handshake",
    to: "/partners",
    onSelect: () => {
      open.value = false;
    },
  },
  {
    label: "Product",
    icon: "i-lucide-package",
    to: "/products",
    onSelect: () => {
      open.value = false;
    },
  },
  {
    label: "Transaksi Inventory",
    icon: "i-lucide-arrow-left-right",
    to: "/inventories",
    onSelect: () => {
      open.value = false;
    },
  },
]);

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
  <UDashboardGroup>
    <UDashboardSidebar
      v-model:open="open"
      collapsible
      resizable
      :ui="{ footer: 'border-t border-default' }"
    >
      <template #header="{ collapsed }">
        <div class="flex items-center gap-2 px-1">
          <UIcon
            name="i-lucide-warehouse"
            class="size-5 shrink-0 text-primary"
          />
          <span v-if="!collapsed" class="font-bold truncate">Inventory</span>
        </div>
      </template>

      <template #default="{ collapsed }">
        <UNavigationMenu
          :collapsed="collapsed"
          :items="items"
          orientation="vertical"
        />
      </template>

      <template #footer="{ collapsed }">
        <div
          class="flex w-full items-center gap-2"
          :class="collapsed ? 'justify-center' : 'justify-between'"
        >
          <div v-if="!collapsed" class="min-w-0">
            <p class="text-sm font-medium truncate">{{ auth.user?.name }}</p>
            <p class="text-xs text-muted truncate">{{ auth.user?.email }}</p>
          </div>
          <UButton
            color="neutral"
            variant="ghost"
            icon="i-lucide-log-out"
            aria-label="Logout"
            :loading="loggingOut"
            @click="handleLogout"
          />
        </div>
      </template>
    </UDashboardSidebar>

    <UDashboardPanel>
      <template #body>
        <!-- Tombol buka sidebar, hanya tampil di mobile -->
        <UDashboardSidebarToggle class="lg:hidden self-start" />
        <slot />
      </template>
    </UDashboardPanel>
  </UDashboardGroup>
</template>
