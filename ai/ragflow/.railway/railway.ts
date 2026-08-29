import { defineRailway, preserve, project, service, volume } from "railway/iac";

export default defineRailway((ctx) => {
  const redisData = volume("redis-data", { sizeMB: 512 });
  const infinityData = volume("infinity-data", { sizeMB: 2048 });

  const cache = service("redis", {
    volumeMounts: { "/data": redisData },
    env: { REDIS_PASSWORD: preserve() },
  });

  const infinity = service("infinity", {
    volumeMounts: { "/var/infinity": infinityData },
  });

  const ragflow = service("ragflow-cpu", {
    healthcheck: "/api/v1/system/healthz",
    healthcheckTimeout: 300,
    env: {
      PORT: "80",
      DOC_ENGINE: "infinity",
      DB_TYPE: "postgres",
      DEVICE: "cpu",
      API_PROXY_SCHEME: "python",
      REGISTER_ENABLED: "1",
      ENABLE_REGISTER: "1",
      USE_DOCLING: "false",
      STORAGE_IMPL: "AWS_S3",
      DOTNET_SYSTEM_GLOBALIZATION_INVARIANT: "1",
      REDIS_HOST: cache.env.RAILWAY_PRIVATE_DOMAIN,
      INFINITY_HOST: infinity.env.RAILWAY_PRIVATE_DOMAIN,
      REDIS_PASSWORD: preserve(),
      POSTGRES_HOST: preserve(),
      POSTGRES_PORT: preserve(),
      POSTGRES_DBNAME: preserve(),
      POSTGRES_USER: preserve(),
      POSTGRES_PASSWORD: preserve(),
      S3_ENDPOINT_URL: preserve(),
      S3_ACCESS_KEY: preserve(),
      S3_SECRET_KEY: preserve(),
      S3_REGION: preserve(),
      S3_BUCKET: preserve(),
      MISTRAL_OCR_API_KEY: preserve(),
      MISTRAL_OCR_BASE_URL: preserve(),
      MISTRAL_OCR_TABLE_FORMAT: preserve(),
      ANTHROPIC_API_KEY: preserve(),
    },
  });

  return project(ctx.projectName, {
    resources: [cache, redisData, infinity, infinityData, ragflow],
  });
});
