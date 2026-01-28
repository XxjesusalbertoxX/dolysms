FROM node:20-alpine

WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm ci

# Copy source code
COPY . .

# Build the application
RUN node ace build

# Change to build directory and install production dependencies
WORKDIR /app/build
RUN npm ci --omit=dev

# Expose port
EXPOSE 3333

# Start the application
CMD ["node", "bin/server.js"]
