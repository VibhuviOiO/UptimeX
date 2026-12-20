<template>
    <Teleport to="body">
        <Transition name="form-slider">
            <div v-if="open" class="form-slider-layer">
                <div class="form-slider-backdrop" aria-hidden="true" @click="$emit('close')"></div>
                <aside
                    class="form-slider"
                    role="dialog"
                    aria-modal="true"
                    :aria-label="title"
                    :style="{ '--form-slider-width': width }"
                    tabindex="-1"
                    data-testid="form-slider"
                >
                    <header class="form-slider-header">
                        <h2 class="form-slider-title">{{ title }}</h2>
                        <button
                            ref="closeButton"
                            type="button"
                            class="form-slider-close"
                            :aria-label="$t('Close')"
                            @click="$emit('close')"
                        >
                            <font-awesome-icon icon="times" />
                        </button>
                    </header>
                    <div class="form-slider-body">
                        <slot></slot>
                    </div>
                </aside>
            </div>
        </Transition>
    </Teleport>
</template>

<script>
export default {
    name: "FormSlider",
    props: {
        /** Whether the form slider is shown. */
        open: {
            type: Boolean,
            default: false,
        },
        /** Slider heading. */
        title: {
            type: String,
            default: "",
        },
        /** CSS width of the slider panel. */
        width: {
            type: String,
            default: "min(760px, 100vw)",
        },
    },
    emits: ["close"],
    watch: {
        open: {
            immediate: true,
            handler(isOpen) {
                if (isOpen) {
                    document.body.classList.add("form-slider-open");
                    this.$nextTick(() => this.$refs.closeButton?.focus());
                } else {
                    document.body.classList.remove("form-slider-open");
                }
            },
        },
    },
    mounted() {
        window.addEventListener("keydown", this.handleKeydown);
    },
    beforeUnmount() {
        window.removeEventListener("keydown", this.handleKeydown);
        document.body.classList.remove("form-slider-open");
    },
    methods: {
        /**
         * Close on Escape unless a Bootstrap modal (such as a confirm dialog) is on top.
         * @param {KeyboardEvent} event Keyboard event
         * @returns {void}
         */
        handleKeydown(event) {
            if (event.key !== "Escape" || !this.open) {
                return;
            }
            if (document.querySelector(".modal.show")) {
                return;
            }
            // An open multiselect consumes Escape to close its own dropdown.
            if (document.querySelector(".multiselect--active")) {
                return;
            }
            this.$emit("close");
        },
    },
};
</script>

<style lang="scss" scoped>
.form-slider-layer {
    --fs-background: #ffffff;
    --fs-text: #0f172a;
    --fs-border: rgba(15, 23, 42, 0.1);

    position: fixed;
    inset: 0;
    z-index: 1100;
    display: flex;
    justify-content: flex-end;

    .dark & {
        --fs-background: #111821;
        --fs-text: #e6edf3;
        --fs-border: rgba(148, 163, 184, 0.16);
    }
}

.form-slider-backdrop {
    position: absolute;
    inset: 0;
    background: rgba(15, 23, 42, 0.42);
}

.form-slider {
    position: relative;
    display: flex;
    flex-direction: column;
    width: min(var(--form-slider-width, 760px), 94vw);
    height: 100%;
    background: var(--fs-background);
    border-left: 1px solid var(--fs-border);
    box-shadow: -20px 0 60px rgba(15, 23, 42, 0.24);
    color: var(--fs-text);
}

.form-slider-header {
    display: flex;
    flex: 0 0 auto;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding: 16px 24px 14px;
    border-bottom: 1px solid var(--fs-border);
}

.form-slider-title {
    min-width: 0;
    margin: 0;
    font-size: 1.35rem;
    font-weight: 700;
    overflow-wrap: anywhere;
}

.form-slider-close {
    display: inline-flex;
    flex: 0 0 auto;
    align-items: center;
    justify-content: center;
    width: 34px;
    height: 34px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: transparent;
    color: #64748b;
    cursor: pointer;

    &:hover {
        background: rgba(100, 116, 139, 0.12);
        color: #0f172a;
    }

    .dark & {
        color: #94a3b8;

        &:hover {
            background: rgba(148, 163, 184, 0.14);
            color: #e6edf3;
        }
    }
}

.form-slider-body {
    flex: 1 1 auto;
    min-height: 0;
    padding: 16px 24px 24px;
    overflow-x: hidden;
    overflow-y: auto;
}

@media (max-width: 768px) {
    .form-slider {
        width: 100vw;
    }

    .form-slider-header {
        padding: 12px 16px;
    }

    .form-slider-title {
        font-size: 1.15rem;
    }

    .form-slider-body {
        padding: 12px 16px 20px;
    }
}

.form-slider-enter-active,
.form-slider-leave-active {
    transition: opacity 180ms ease;
}

.form-slider-enter-from,
.form-slider-leave-to {
    opacity: 0;
}

.form-slider-enter-active .form-slider,
.form-slider-leave-active .form-slider {
    transition: transform 220ms ease;
}

.form-slider-enter-from .form-slider,
.form-slider-leave-to .form-slider {
    transform: translateX(100%);
}
</style>
