<template>
    <div class="container-fluid my-4" data-testid="notification-channels-page">
        <h1 class="mb-3">{{ $t("Notifications") }}</h1>

        <div class="notification-list my-4">
            <p v-if="$root.notificationList.length === 0">
                {{ $t("Not available, please setup.") }}
            </p>
            <p v-else>
                {{ $t("notificationDescription") }}
            </p>

            <ul v-if="$root.notificationList.length > 0" class="list-group mb-3" style="border-radius: 1rem">
                <li v-for="notification in $root.notificationList" :key="notification.id" class="list-group-item">
                    {{ notification.name }}
                    <span v-if="notification.type" class="text-muted ms-2">{{ notification.type }}</span>
                    <a
                        v-if="$root.canManageNotifications"
                        href="#"
                        class="ms-2"
                        @click.prevent="$refs.notificationDialog.show(notification.id)"
                    >
                        {{ $t("Edit") }}
                    </a>
                </li>
            </ul>

            <button
                v-if="$root.canManageNotifications"
                class="btn btn-primary me-2"
                type="button"
                data-testid="setup-notification-button"
                @click="$refs.notificationDialog.show()"
            >
                {{ $t("Setup Notification") }}
            </button>
        </div>

        <NotificationDialog v-if="$root.canManageNotifications" ref="notificationDialog" />
    </div>
</template>

<script>
import NotificationDialog from "../components/NotificationDialog.vue";

export default {
    components: {
        NotificationDialog,
    },
};
</script>
