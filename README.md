# Secure Client-Server Messaging App

A secure, real-time messaging application built with Express.js, React, MongoDB, and Redis. Features end-to-end encryption, Server-Sent Events (SSE) for real-time communication, and scalable architecture supporting up to 10,000 concurrent connections.

## 🚀 Features

- **Secure Authentication**: JWT-based authentication with bcrypt password hashing
- **End-to-End Encryption**: AES-GCM for message encryption with RSA-OAEP key wrapping
- **Real-time Communication**: Server-Sent Events (SSE) for instant message delivery
- **Scalable Architecture**: Redis Pub/Sub for horizontal scaling across multiple server instances
- **Encrypted Storage**: Messages stored encrypted at rest in MongoDB
- **Rate Limiting**: Built-in protection against abuse
- **Responsive UI**: Modern React interface with CSS Modules
- **TypeScript**: Full type safety across client and server

## 🏗️ Architecture

### Server Stack
- **Express.js** with TypeScript
- **MongoDB** for data persistence
- **Redis** for pub/sub message distribution
- **JWT** for authentication
- **bcrypt** for password hashing
- **Winston** for logging

### Client Stack
- **React** with TypeScript
- **CSS Modules** for styling
- **Context API** for state management
- **EventSource** for SSE connections

### Security Features
- **TLS/HTTPS** for transport encryption
- **AES-256-GCM** for message encryption
- **RSA-2048-OAEP** for key wrapping
- **JWT** tokens with expiration
- **Rate limiting** and **CORS** protection
- **Helmet.js** security headers

## 📋 Prerequisites

- Node.js (v16 or higher)
- MongoDB (v4.4 or higher)
- Redis (v6 or higher)
- npm or yarn

## 🛠️ Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd message-secure-app
   ```

2. **Install dependencies**
   ```bash
   npm run setup
   ```

3. **Set up environment variables**
   
   Copy the example environment file:
   ```bash
   cp server/.env.example server/.env
   ```
   
   Update the values in `server/.env`:
   ```env
   PORT=3001
   NODE_ENV=development
   MONGODB_URI=mongodb://localhost:27017/message-secure-app
   REDIS_URL=redis://localhost:6379
   JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
   CORS_ORIGIN=http://localhost:3000
   RATE_LIMIT_WINDOW_MS=900000
   RATE_LIMIT_MAX_REQUESTS=100
   ```

4. **Start MongoDB and Redis**
   
   Make sure MongoDB and Redis are running on your system:
   ```bash
   # MongoDB (if using homebrew on macOS)
   brew services start mongodb-community
   
   # Redis (if using homebrew on macOS)
   brew services start redis
   
   # Or using Docker
   docker run -d -p 27017:27017 --name mongodb mongo:latest
   docker run -d -p 6379:6379 --name redis redis:latest
   ```

5. **Seed the database (optional)**
   ```bash
   npm run seed
   ```

6. **Start the application**
   ```bash
   npm run dev
   ```

The server will start on `http://localhost:3001` and the client on `http://localhost:3000`.

## 🔐 Encryption Design

### Message Encryption Flow

1. **Client-side**: Messages are prepared for encryption
2. **Server-side**: 
   - Generate random AES-256 key
   - Encrypt message with AES-GCM
   - Encrypt AES key with server's RSA public key
   - Store encrypted message and wrapped key in MongoDB
3. **Broadcasting**: Encrypted message is distributed via Redis Pub/Sub
4. **Decryption**: Server decrypts messages when serving to authenticated clients

### Key Management

- **RSA Key Pair**: Generated automatically on server startup (2048-bit)
- **AES Keys**: Generated per message (256-bit)
- **Storage**: RSA keys stored in `server/keys/` directory
- **Transport**: All communication over HTTPS/TLS

## 📡 Real-time Communication

### Server-Sent Events (SSE)

The application uses SSE instead of WebSockets for several advantages:
- Automatic reconnection
- Built-in event parsing
- Simpler implementation
- Better proxy/firewall compatibility

### Message Broadcasting

1. Client sends message to `/api/messages`
2. Server encrypts and stores message in MongoDB
3. Server publishes message to Redis channel
4. All server instances receive Redis message
5. Each instance broadcasts to connected SSE clients
6. Clients receive and display messages in real-time

### Heartbeat System

- Server sends heartbeat every 30 seconds (`: ping\n\n`)
- Clients automatically reconnect on connection loss
- Stale connections are cleaned up automatically

## 🧪 Testing

### Run Server Tests
```bash
cd server
npm test
```

### Run Client Tests
```bash
cd client
npm test
```

### Run All Tests
```bash
npm test
```

### Test Coverage
The test suite covers:
- User authentication (registration, login, JWT validation)
- Message encryption/decryption
- SSE message broadcasting
- API endpoints
- Error handling

## 📊 Performance & Scalability

### Concurrent Connections
- **Target**: 10,000 concurrent SSE connections
- **Architecture**: Horizontal scaling with Redis Pub/Sub
- **Load Balancing**: Multiple server instances behind load balancer

### Database Optimization
- **Indexes**: Optimized queries on timestamp and userId
- **Connection Pooling**: MongoDB connection pooling
- **Encryption**: Minimal performance impact with AES-GCM

### Memory Management
- **SSE Clients**: Efficient client tracking and cleanup
- **Message History**: Paginated message loading
- **Heartbeat**: Automatic stale connection removal

## 🔧 API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - User login

### Messages
- `GET /api/messages/public-key` - Get server's public key
- `POST /api/messages` - Send message (authenticated)
- `GET /api/messages` - Get message history (authenticated)
- `GET /api/messages/stream` - SSE endpoint (authenticated)
- `GET /api/messages/stats` - Get connection stats (authenticated)

### Health Check
- `GET /health` - Server health status

## 🚀 Deployment

### Production Environment Variables
```env
NODE_ENV=production
PORT=3001
MONGODB_URI=mongodb://your-mongodb-cluster/message-secure-app
REDIS_URL=redis://your-redis-instance:6379
JWT_SECRET=your-very-secure-random-secret-key
CORS_ORIGIN=https://your-domain.com
```

### Build for Production
```bash
# Build server
npm run server:build

# Build client
npm run client:build

# Start production server
cd server && npm start
```

### Docker Deployment
```dockerfile
# Example Dockerfile for server
FROM node:16-alpine
WORKDIR /app
COPY server/package*.json ./
RUN npm ci --only=production
COPY server/dist ./dist
EXPOSE 3001
CMD ["npm", "start"]
```

## 🔒 Security Considerations

### Current Implementation
- ✅ TLS/HTTPS encryption in transit
- ✅ AES-GCM message encryption
- ✅ RSA key wrapping
- ✅ bcrypt password hashing
- ✅ JWT authentication
- ✅ Rate limiting
- ✅ CORS protection
- ✅ Security headers (Helmet.js)

### Production Recommendations
- Use environment-specific secrets
- Implement key rotation
- Add input validation middleware
- Set up monitoring and alerting
- Use HTTPS certificates
- Implement audit logging
- Add brute force protection

## 🐛 Troubleshooting

### Common Issues

1. **MongoDB Connection Failed**
   - Ensure MongoDB is running
   - Check connection string in `.env`
   - Verify network connectivity

2. **Redis Connection Failed**
   - Ensure Redis is running
   - Check Redis URL in `.env`
   - Verify Redis configuration

3. **SSE Connection Issues**
   - Check CORS configuration
   - Verify authentication token
   - Check browser console for errors

4. **Encryption Errors**
   - Ensure RSA keys are generated
   - Check file permissions in `server/keys/`
   - Verify encryption service initialization

### Debug Mode
```bash
# Enable debug logging
NODE_ENV=development npm run server:dev
```

## 📝 Trade-offs and Limitations

### Current Limitations
1. **SSE Authentication**: EventSource doesn't support custom headers, limiting auth options
2. **Message History**: Limited pagination (could implement infinite scroll)
3. **File Uploads**: Not implemented (would need separate endpoint)
4. **Message Editing**: Not supported (would need message versioning)
5. **User Presence**: Basic implementation (could add more detailed status)

### Design Trade-offs
1. **SSE vs WebSockets**: Chose SSE for simplicity and reliability
2. **Server-side Decryption**: Enables message history but requires server trust
3. **MongoDB vs PostgreSQL**: Chose MongoDB for document flexibility
4. **JWT vs Sessions**: Chose JWT for stateless scaling

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests for new functionality
5. Ensure all tests pass
6. Submit a pull request
