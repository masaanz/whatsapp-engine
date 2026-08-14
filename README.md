# WA Notif Web

Web application for WhatsApp notifications.

## Project Structure

This project consists of two main parts:
- `backend`: The backend service built with Node.js and TypeScript.
- `frontend`: The frontend interface built with React and TypeScript.

## Prerequisites

- [Node.js](https://nodejs.org/)
- npm or yarn

## Getting Started

### Backend

1. Navigate to the `backend` directory:
   ```bash
   cd backend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Set up your environment variables in a `.env` file based on your configuration needs.
4. Run the development server:
   ```bash
   npm run dev
   ```

### Frontend

1. Navigate to the `frontend` directory:
   ```bash
   cd frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Set up your environment variables in a `.env` file based on your configuration needs.
4. Run the development server:
   ```bash
   npm run dev
   ```

## Deployment

The project includes a `docker-compose.yml` and `nginx.conf` for deployment using Docker. You can use Docker Compose to start the services in a production environment.

```bash
docker-compose up -d
```
