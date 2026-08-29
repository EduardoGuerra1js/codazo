FROM valkey/valkey:8

EXPOSE 6379

# REDIS_PASSWORD is injected as a Railway service variable at runtime.
CMD ["sh", "-c", "redis-server --requirepass \"$REDIS_PASSWORD\" --maxmemory 128mb --maxmemory-policy volatile-lru"]
