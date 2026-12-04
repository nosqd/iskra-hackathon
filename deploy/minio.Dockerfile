FROM golang:1.26-bookworm AS mc-build
RUN CGO_ENABLED=0 GOBIN=/out go install github.com/minio/mc@RELEASE.2025-08-13T08-35-41Z

FROM golang:1.26-bookworm AS server-build
RUN CGO_ENABLED=0 GOBIN=/out go install github.com/minio/minio@RELEASE.2025-10-15T17-29-55Z

FROM debian:bookworm-slim AS init
COPY --from=mc-build /out/mc /usr/local/bin/
COPY minio-init.sh /usr/local/bin/iskra-minio-init
ENV HOME=/tmp
USER 10001:10001
ENTRYPOINT ["/usr/local/bin/iskra-minio-init"]

FROM init AS server
COPY --from=server-build /out/minio /usr/local/bin/
USER root
RUN mkdir -p /data && chown 10001:10001 /data
USER 10001:10001
ENTRYPOINT ["minio"]
