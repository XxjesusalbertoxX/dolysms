# DolySMS

A secure end-to-end encrypted messaging application similar to WhatsApp, where users communicate via their registered email addresses.

## Features

- **End-to-End Encryption**: RSA-2048 + AES-256-GCM hybrid encryption
- **Real-time Messaging**: Socket.IO for instant message delivery
- **Message Status**: Sent, delivered, and read indicators
- **Typing Indicators**: See when others are typing
- **Online/Offline Status**: Know when contacts are available
- **Secure Key Storage**: Private keys encrypted with master key

## Tech Stack

### Backend
- **Framework**: AdonisJS 6
- **Database**: PostgreSQL 16
- **Real-time**: Socket.IO
- **Authentication**: Token-based (httpOnly cookies)

### Frontend
- **Framework**: Next.js 16 with React 19
- **Styling**: Tailwind CSS v4
- **UI Components**: shadcn/ui
- **State Management**: Zustand

### Infrastructure
- **Containerization**: Docker & Docker Compose
- **Database**: PostgreSQL with initialization scripts

## Project Structure

```
dolysms/
├── backend/           # AdonisJS API server
├── frontend/          # Next.js web application
└── infrastructure/    # Docker Compose & DB scripts
```

## Getting Started

### Prerequisites

- Node.js 20+
- Docker & Docker Compose
- PostgreSQL 16 (or use Docker)

### Quick Start with Docker

1. Clone the repository:
   ```bash
   git clone https://github.com/YOUR_USERNAME/dolysms.git
   cd dolysms
   ```

2. Copy environment files:
   ```bash
   cp infrastructure/.env.example infrastructure/.env
   cp backend/.env.example backend/.env
   cp frontend/.env.example frontend/.env
   ```

3. Edit the `.env` files with your secure values:
   - Generate APP_KEY: `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`
   - Generate ENCRYPTION_MASTER_KEY: `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`
   - Set secure database passwords

4. Start all services:
   ```bash
   cd infrastructure
   docker compose up -d
   ```

5. Access the application:
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:3333

### Development Setup (Without Docker)

#### Backend

```bash
cd backend
npm install
cp .env.example .env
# Edit .env with your database credentials
npm run dev
```

#### Frontend

```bash
cd frontend
npm install
cp .env.example .env.local
# Edit .env.local with your configuration
npm run dev
```

## API Endpoints

### Authentication
- `POST /auth/register` - Register new user
- `POST /auth/login` - Login
- `DELETE /auth/logout` - Logout
- `GET /auth/me` - Get current user

### Users
- `GET /users/search?query=` - Search users by email
- `GET /users/:id/public-key` - Get user's public key

### Conversations
- `GET /conversations` - List conversations
- `POST /conversations` - Create conversation
- `GET /conversations/:id` - Get conversation
- `GET /conversations/:id/messages` - Get messages
- `PATCH /conversations/:id/messages/read` - Mark as read

### Messages
- `POST /messages` - Send message (encrypted)

## Security

- All messages are encrypted client-side before transmission
- Private keys are encrypted at rest using a server-side master key
- Authentication tokens stored in httpOnly cookies
- CORS configured for frontend origin only

## Environment Variables

See `.env.example` files in each directory for required configuration.

## License

MIT
