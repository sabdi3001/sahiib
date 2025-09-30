FROM node:20-alpine as build
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm i
COPY . .
RUN npx vite build
FROM node:20-alpine
WORKDIR /app
COPY --from=build /app/dist ./dist
RUN npm i -g serve
EXPOSE 8080
CMD ["serve","-s","dist","-l","8080"]
