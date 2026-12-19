<template>
    <div ref="modal" class="modal fade" tabindex="-1" aria-hidden="true" data-testid="monitor-import-dialog">
        <div class="modal-dialog modal-dialog-centered modal-lg">
            <div class="modal-content">
                <div class="modal-header">
                    <h5 class="modal-title">{{ $t("BulkImportTitle") }}</h5>
                    <button
                        type="button"
                        class="btn-close"
                        :aria-label="$t('Close')"
                        :disabled="importing"
                        @click="hide"
                    ></button>
                </div>

                <div class="modal-body">
                    <template v-if="step === 'setup'">
                        <p class="text-muted small mb-3">{{ $t("BulkImportHelp") }}</p>

                        <div class="import-templates mb-3">
                            <button
                                type="button"
                                class="btn btn-normal btn-sm"
                                :disabled="!templates.csv"
                                data-testid="import-download-csv"
                                @click="download('csv')"
                            >
                                <font-awesome-icon icon="download" />
                                {{ $t("DownloadCSVTemplate") }}
                            </button>
                            <button
                                type="button"
                                class="btn btn-normal btn-sm"
                                :disabled="!templates.yaml"
                                data-testid="import-download-yaml"
                                @click="download('yaml')"
                            >
                                <font-awesome-icon icon="download" />
                                {{ $t("DownloadYAMLTemplate") }}
                            </button>
                            <font-awesome-icon v-if="templatesLoading" icon="spinner" spin />
                        </div>

                        <div class="mb-3">
                            <label class="form-label" for="monitor-import-file">
                                {{ $t("ImportFile") }}
                            </label>
                            <input
                                id="monitor-import-file"
                                ref="fileInput"
                                class="form-control"
                                type="file"
                                accept=".csv,.yaml,.yml"
                                :disabled="importing"
                                data-testid="import-file-input"
                                @change="onFileChange"
                            />
                            <div class="form-text">
                                {{ fileName || $t("NoFileSelected") }}
                            </div>
                        </div>

                        <fieldset class="import-options">
                            <legend>{{ $t("Options") }}</legend>
                            <div class="form-check">
                                <input
                                    id="import-create-groups"
                                    v-model="options.createMissingGroups"
                                    class="form-check-input"
                                    type="checkbox"
                                />
                                <label class="form-check-label" for="import-create-groups">
                                    {{ $t("CreateMissingGroups") }}
                                </label>
                            </div>
                            <div class="form-check">
                                <input
                                    id="import-skip-invalid"
                                    v-model="options.skipInvalid"
                                    class="form-check-input"
                                    type="checkbox"
                                />
                                <label class="form-check-label" for="import-skip-invalid">
                                    {{ $t("ContinueOnErrors") }}
                                </label>
                            </div>
                            <div class="form-check">
                                <input
                                    id="import-start-monitors"
                                    v-model="options.startMonitors"
                                    class="form-check-input"
                                    type="checkbox"
                                />
                                <label class="form-check-label" for="import-start-monitors">
                                    {{ $t("StartImportedMonitors") }}
                                </label>
                            </div>
                        </fieldset>

                        <div v-if="error" class="alert alert-danger mt-3 mb-0">{{ error }}</div>
                    </template>

                    <template v-else-if="step === 'running'">
                        <div class="d-flex flex-wrap justify-content-between gap-2 mb-2">
                            <strong>{{ $t("ImportProgress", [progress.processed, progress.total]) }}</strong>
                            <span class="text-muted small">
                                {{ $t("ImportSummary", [progress.imported, progress.failed]) }}
                            </span>
                        </div>
                        <div class="progress" role="progressbar" :aria-valuenow="percent" aria-valuemin="0" aria-valuemax="100">
                            <div
                                class="progress-bar progress-bar-striped progress-bar-animated"
                                :style="{ width: percent + '%' }"
                            ></div>
                        </div>
                        <div v-if="progress.name" class="text-muted small mt-2">
                            {{ progress.name }}
                        </div>
                    </template>

                    <template v-else>
                        <div
                            class="alert"
                            :class="
                                result?.ok === false
                                    ? 'alert-danger'
                                    : result?.failed
                                      ? 'alert-warning'
                                      : 'alert-success'
                            "
                        >
                            <strong>
                                {{ result?.ok === false ? $t("ImportFailed") : $t("ImportComplete") }}
                            </strong>
                            <div v-if="result?.ok !== false">
                                {{ $t("ImportSummary", [result?.imported ?? 0, result?.failed ?? 0]) }}
                            </div>
                        </div>
                        <p v-if="result?.stopped" class="text-muted small">{{ $t("ImportStopped") }}</p>
                        <template v-if="result?.errors?.length">
                            <p class="mb-1"><strong>{{ $t("Errors") }}</strong></p>
                            <div class="import-error-list">
                                <div
                                    v-for="(item, index) in result.errors"
                                    :key="index"
                                    class="import-error"
                                >
                                    <span v-if="item.row" class="text-muted">#{{ item.row }}</span>
                                    <strong v-if="item.name">{{ item.name }}</strong>
                                    <span>{{ item.message }}</span>
                                </div>
                            </div>
                        </template>
                    </template>
                </div>

                <div class="modal-footer">
                    <template v-if="step === 'setup'">
                        <button type="button" class="btn btn-secondary" :disabled="importing" @click="hide">
                            {{ $t("Cancel") }}
                        </button>
                        <button
                            type="button"
                            class="btn btn-primary"
                            :disabled="!file || importing"
                            data-testid="import-start-button"
                            @click="startImport"
                        >
                            <font-awesome-icon v-if="importing" icon="spinner" spin />
                            {{ $t("Import") }}
                        </button>
                    </template>
                    <template v-else-if="step === 'running'">
                        <button type="button" class="btn btn-primary" disabled>
                            <font-awesome-icon icon="spinner" spin />
                            {{ $t("Importing") }}
                        </button>
                    </template>
                    <template v-else>
                        <button type="button" class="btn btn-secondary" @click="reset">
                            {{ $t("ImportAnother") }}
                        </button>
                        <button type="button" class="btn btn-primary" @click="hide">
                            {{ $t("Close") }}
                        </button>
                    </template>
                </div>
            </div>
        </div>
    </div>
</template>

<script>
import { Modal } from "bootstrap";

const MAX_IMPORT_BYTES = 5 * 1024 * 1024;

export default {
    name: "MonitorImportDialog",
    data() {
        return {
            modal: null,
            socket: null,
            step: "setup",
            importing: false,
            templatesLoaded: false,
            templatesLoading: false,
            templates: {
                csv: "",
                yaml: "",
            },
            file: null,
            fileName: "",
            format: "",
            options: {
                createMissingGroups: true,
                skipInvalid: true,
                startMonitors: true,
            },
            error: "",
            jobId: "",
            progress: {
                processed: 0,
                total: 0,
                imported: 0,
                failed: 0,
                name: "",
            },
            result: null,
        };
    },
    computed: {
        percent() {
            if (!this.progress.total) {
                return 0;
            }
            return Math.min(100, Math.round((this.progress.processed / this.progress.total) * 100));
        },
    },
    mounted() {
        this.modal = new Modal(this.$refs.modal);
        this.$refs.modal.addEventListener("hide.bs.modal", this.onHideAttempt);
        this.$refs.modal.addEventListener("hidden.bs.modal", this.onHidden);
        this.attachSocket();
    },
    beforeUnmount() {
        this.$refs.modal?.removeEventListener("hide.bs.modal", this.onHideAttempt);
        this.$refs.modal?.removeEventListener("hidden.bs.modal", this.onHidden);
        this.socket?.off("monitorImportProgress", this.onProgress);
        this.modal?.hide();
    },
    methods: {
        show() {
            this.reset();
            this.modal?.show();
            this.loadTemplates();
        },
        hide() {
            if (this.importing) {
                return;
            }
            this.modal?.hide();
        },
        reset() {
            this.step = "setup";
            this.importing = false;
            this.file = null;
            this.fileName = "";
            this.format = "";
            this.error = "";
            this.jobId = "";
            this.result = null;
            this.progress = {
                processed: 0,
                total: 0,
                imported: 0,
                failed: 0,
                name: "",
            };
            if (this.$refs.fileInput) {
                this.$refs.fileInput.value = "";
            }
        },
        attachSocket() {
            const socket = this.$root.getSocket();
            if (!socket || socket === this.socket) {
                return;
            }
            this.socket?.off("monitorImportProgress", this.onProgress);
            this.socket = socket;
            this.socket.on("monitorImportProgress", this.onProgress);
        },
        loadTemplates() {
            if (this.templatesLoaded || this.templatesLoading) {
                return;
            }
            this.attachSocket();
            if (!this.socket) {
                this.error = this.$t("ImportFailed");
                return;
            }
            this.templatesLoading = true;
            this.socket.emit("getMonitorImportTemplates", (res) => {
                this.templatesLoading = false;
                if (res.ok) {
                    this.templates = {
                        csv: res.csv,
                        yaml: res.yaml,
                    };
                    this.templatesLoaded = true;
                } else {
                    this.error = res.msg;
                }
            });
        },
        download(format) {
            const content = this.templates[format];
            if (!content) {
                return;
            }
            const blob = new Blob([content], {
                type: format === "csv" ? "text/csv;charset=utf-8" : "application/x-yaml;charset=utf-8",
            });
            const url = URL.createObjectURL(blob);
            const anchor = document.createElement("a");
            anchor.href = url;
            anchor.download = `uptimex-monitor-import-template.${format}`;
            document.body.appendChild(anchor);
            anchor.click();
            anchor.remove();
            setTimeout(() => URL.revokeObjectURL(url), 0);
        },
        onFileChange(event) {
            const file = event.target.files?.[0] ?? null;
            this.error = "";
            this.file = file;
            this.fileName = file?.name ?? "";
            this.format = "";
            if (!file) {
                return;
            }
            if (file.size > MAX_IMPORT_BYTES) {
                this.error = this.$t("ImportFileTooLarge");
                this.file = null;
                return;
            }
            const extension = file.name.split(".").pop()?.toLowerCase();
            if (extension === "csv") {
                this.format = "csv";
            } else if (extension === "yaml" || extension === "yml") {
                this.format = "yaml";
            } else {
                this.error = this.$t("ChooseCsvOrYaml");
                this.file = null;
            }
        },
        async startImport() {
            if (!this.file || this.importing) {
                return;
            }
            this.error = "";
            this.result = null;
            this.attachSocket();
            if (!this.socket) {
                this.error = this.$t("ImportFailed");
                return;
            }
            this.importing = true;
            let content;
            try {
                content = await this.file.text();
            } catch (e) {
                this.importing = false;
                this.error = e.message;
                return;
            }

            this.step = "running";
            this.progress = {
                processed: 0,
                total: 0,
                imported: 0,
                failed: 0,
                name: "",
            };
            this.jobId = `monitor-import-${Date.now()}-${Math.random().toString(36).slice(2)}`;
            this.socket.emit(
                "importMonitors",
                {
                    jobId: this.jobId,
                    fileName: this.fileName,
                    format: this.format,
                    content,
                    options: { ...this.options },
                },
                (res) => this.handleImportResult(res)
            );
        },
        onProgress(data) {
            if (!data || data.jobId !== this.jobId) {
                return;
            }
            this.progress = {
                ...this.progress,
                ...data,
            };
        },
        handleImportResult(res) {
            this.importing = false;
            this.step = "done";
            if (!res.ok) {
                this.result = {
                    ok: false,
                    total: 0,
                    imported: 0,
                    failed: 1,
                    errors: [{ row: 0, message: res.msg }],
                    stopped: true,
                };
                return;
            }
            this.result = res;
            this.progress.total = res.total;
            this.progress.processed = res.total;
            this.progress.imported = res.imported;
            this.progress.failed = res.failed;
        },
        onHideAttempt(event) {
            if (this.importing) {
                event.preventDefault();
            }
        },
        onHidden() {
            this.importing = false;
        },
    },
};
</script>

<style lang="scss" scoped>
.import-templates {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
}

.import-options {
    margin-bottom: 0;
    padding: 10px 12px;
    border: 1px solid var(--bs-border-color);
    border-radius: 10px;

    legend {
        float: none;
        width: auto;
        margin: 0 0 6px;
        padding: 0 4px;
        font-size: 0.75rem;
        font-weight: 700;
        letter-spacing: 0.04em;
        text-transform: uppercase;
    }

    .form-check {
        margin-bottom: 4px;

        &:last-child {
            margin-bottom: 0;
        }
    }
}

.import-error-list {
    max-height: 220px;
    overflow-y: auto;
    padding: 8px 10px;
    border: 1px solid var(--bs-border-color);
    border-radius: 8px;
    background: var(--bs-tertiary-bg);
}

.import-error {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    padding: 4px 0;
    font-size: 0.78rem;
    overflow-wrap: anywhere;
}
</style>
