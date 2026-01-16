#!/bin/bash

# SENSI-STRAT Development Startup Script

echo "🚀 Starting SENSI-STRAT Development Environment"
echo "================================================"

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 18+ first."
    exit 1
fi

# Check if npm is installed
if ! command -v npm &> /dev/null; then
    echo "❌ npm is not installed. Please install npm first."
    exit 1
fi

echo "✅ Node.js version: $(node --version)"
echo "✅ npm version: $(npm --version)"

# Create logs directory if it doesn't exist
mkdir -p backend/logs

# Setup backend environment
echo ""
echo "🔧 Setting up backend environment..."
cd backend

if [ ! -f ".env" ]; then
    echo "📝 Creating backend .env file from template..."
    cp .env.example .env
    echo "⚠️  Please configure your API keys in backend/.env"
fi

# Install backend dependencies
if [ ! -d "node_modules" ]; then
    echo "📦 Installing backend dependencies..."
    npm install
fi

# Setup frontend environment
echo ""
echo "🎨 Setting up frontend environment..."
cd ../frontend

if [ ! -f ".env.local" ]; then
    echo "📝 Creating frontend .env.local file from template..."
    cp .env.local.example .env.local
fi

# Install frontend dependencies
if [ ! -d "node_modules" ]; then
    echo "📦 Installing frontend dependencies..."
    npm install
fi

# Start the development servers
echo ""
echo "🚀 Starting development servers..."
echo "Backend will run on http://localhost:8000"
echo "Frontend will run on http://localhost:4040"
echo ""

# Function to handle cleanup
cleanup() {
    echo ""
    echo "🛑 Shutting down servers..."
    jobs -p | xargs kill 2>/dev/null
    exit 0
}

# Set trap to cleanup on script exit
trap cleanup SIGINT SIGTERM

# Start backend in background
cd ../backend
npm run dev &
BACKEND_PID=$!

# Wait a moment for backend to start
sleep 3

# Start frontend in background
cd ../frontend
npm run dev &
FRONTEND_PID=$!

# Wait for both processes
echo "✅ Both servers are starting up..."
echo "📊 Access the trading dashboard at: http://localhost:4040"
echo "🔌 Backend API available at: http://localhost:8000"
echo ""
echo "Press Ctrl+C to stop all servers"

# Keep script running
wait