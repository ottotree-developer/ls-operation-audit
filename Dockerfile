# Optional: build & run the app in a container.
# The two NEXT_PUBLIC_* values are baked into the browser code at BUILD time, so pass them as build args.
#   docker build -t ls-operation-audit \
#     --build-arg NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT.supabase.co \
#     --build-arg NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_ANON_KEY .
#   docker run -d --restart unless-stopped -p 3000:3000 \
#     -e SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVICE_ROLE_KEY ls-operation-audit
FROM node:22-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ENV NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL \
    NEXT_PUBLIC_SUPABASE_ANON_KEY=$NEXT_PUBLIC_SUPABASE_ANON_KEY \
    NEXT_TELEMETRY_DISABLED=1
RUN npm run build
ENV NODE_ENV=production PORT=3000
EXPOSE 3000
CMD ["npm", "start"]
