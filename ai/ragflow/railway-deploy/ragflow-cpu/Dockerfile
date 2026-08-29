FROM infiniflow/ragflow:v0.27.1

# compose.yml normally bind-mounts these two files onto the base image at
# container start; Railway has no bind-mount equivalent, so bake them in.
COPY service_conf.yaml.template /ragflow/conf/service_conf.yaml.template
COPY entrypoint.sh /ragflow/entrypoint.sh
RUN chmod +x /ragflow/entrypoint.sh

EXPOSE 8080

# Base image ENTRYPOINT is ["./entrypoint.sh"] (WORKDIR /ragflow), inherited.
# This CMD matches compose.yml's `command: [--enable-adminserver]`.
CMD ["--enable-adminserver"]
