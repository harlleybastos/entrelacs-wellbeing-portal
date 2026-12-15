FROM node:22-alpine
WORKDIR /app
RUN chown node:node /app
USER node
COPY package*.json ./
RUN npm ci
COPY . .
EXPOSE 5173
CMD ["npm", "run", "dev"]
