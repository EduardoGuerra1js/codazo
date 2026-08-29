FROM infiniflow/infinity:v0.7.3-x64-v3

COPY infinity_conf.toml /infinity_conf.toml

EXPOSE 23817 23820

# Base image ENTRYPOINT is ["/usr/bin/infinity"]; this supplies the args
# (same as compose.yml's `command: ["-f", "/infinity_conf.toml"]`).
CMD ["-f", "/infinity_conf.toml"]
