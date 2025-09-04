# Lightweight Node image
FROM node:20-alpine

WORKDIR /app
COPY package.json /app/package.json
RUN npm install --production

COPY . /app

ENV APP_PORT=8080
EXPOSE 8080

CMD ["npm","start"]