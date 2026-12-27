FROM node:22-bookworm-slim AS build
RUN useradd --create-home uptimex
USER uptimex
WORKDIR /home/uptimex
ARG TARGETPLATFORM
COPY --chown=uptimex:uptimex ./build/ ./build/
COPY --chown=uptimex:uptimex build.js build.js
RUN node build.js $TARGETPLATFORM

FROM debian:bookworm-slim AS release
RUN useradd --create-home uptimex
USER uptimex
WORKDIR /home/uptimex
COPY --from=build /home/uptimex/uptimex-push ./uptimex-push

ENTRYPOINT ["/home/uptimex/uptimex-push"]

