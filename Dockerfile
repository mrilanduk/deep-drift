# Deep Drift — static canvas game served by nginx.
# Coolify build pack: "Dockerfile". Serves on 3000 with a /healthz endpoint.
FROM nginx:1.27-alpine

# Drop the default site, install ours.
RUN rm /etc/nginx/conf.d/default.conf
COPY nginx.conf /etc/nginx/conf.d/deep-drift.conf
COPY public/ /usr/share/nginx/html/

EXPOSE 3000

# Matches the healthcheck in docker-compose.yml. wget ships with alpine's busybox.
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q --spider http://127.0.0.1:3000/healthz || exit 1

CMD ["nginx", "-g", "daemon off;"]
