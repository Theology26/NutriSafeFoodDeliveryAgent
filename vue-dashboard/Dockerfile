FROM node:20-alpine

WORKDIR /app

COPY package.json ./
RUN npm install --no-audit

COPY . .

EXPOSE 5173

CMD ["npm", "run", "dev"]
