FROM node:22-alpine
WORKDIR /app
COPY . .
ARG PACKAGE
RUN npm install \
    && npm run build --workspace @tradex/shared \
    && npm run build --workspace @tradex/db \
    && npm run build --workspace @tradex/${PACKAGE}
EXPOSE 3000 3001 8080
CMD ["sh", "-c", "npm run start --workspace @tradex/${PACKAGE}"]
