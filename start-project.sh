#!/bin/bash

# ====================================================
# AI Interview Bot - Professional Startup Script v3.0
# ====================================================
echo ""
echo "🔥 STARTING AI INTERVIEW BOT (HYBRID MODE)..."
echo "------------------------------------------------"

# 1. Kill any existing processes
echo "🧹 Step 1: Cleaning up old processes..."
pkill -i node || true
pkill -i ngrok || true
pkill -i lt || true
pkill -i http-server || true
sleep 2

# 2. Start Backend
echo "📡 Step 2: Starting Backend Server..."
cd backend && node server.js > ../server.log 2>&1 &
BACKEND_PID=$!
cd ..

# 3. Start Frontend Server
echo "🌐 Step 3: Starting Frontend Server..."
npx -y http-server ./frontend -p 8080 > frontend.log 2>&1 &
FRONTEND_PID=$!

# 4. Generate Backend Tunnel (Localtunnel)
echo "🔗 Step 4: Creating Backend Tunnel..."
rm -f backend_tunnel.log
npx -y localtunnel --port 5001 > backend_tunnel.log 2>&1 &

# 5. Extract Backend URL & Update app.js
echo "⏳ Step 5: Configuring API Links..."
MAX_RETRIES=20
COUNT=0
BACKEND_URL=""

while [ $COUNT -lt $MAX_RETRIES ]; do
    BACKEND_URL=$(grep -o "https://[a-zA-Z0-9.-]*\.loca\.lt" backend_tunnel.log | head -n 1)
    if [ ! -z "$BACKEND_URL" ]; then
        break
    fi
    sleep 2
    COUNT=$((COUNT+1))
done

if [ -z "$BACKEND_URL" ]; then
    echo "⚠️  Localtunnel failed. Using default local API fallback."
    BACKEND_URL="http://127.0.0.1:5001"
fi

echo "✅ Backend URL Found: $BACKEND_URL"

# Update app.js (The most important part!)
# This ensures the frontend knows EXACTLY where the backend is.
sed -i '' "s|const API.*|const API = window.location.hostname === 'localhost' \|\| window.location.hostname === '127.0.0.1' ? 'http://127.0.0.1:5001' : '$BACKEND_URL';|" frontend/js/app.js
echo "✅ Configuration injected into frontend/js/app.js"

# 6. Generate Frontend Tunnel (Ngrok)
echo "💎 Step 6: Creating Professional Access Link..."
rm -f frontend_tunnel.log
ngrok http 8080 --log=stdout --log-level=info > frontend_tunnel.log 2>&1 &

# 7. Extract Frontend URL
sleep 6
FRONT_URL=$(grep -oi "https://[a-zA-Z0-9.-]*\.ngrok-free.dev" frontend_tunnel.log | head -n 1)
if [ -z "$FRONT_URL" ]; then
    FRONT_URL=$(grep -oi "https://[a-zA-Z0-9.-]*\.ngrok\.io" frontend_tunnel.log | head -n 1)
fi

if [ -z "$FRONT_URL" ]; then
    echo "⚠️  Professional Link failed. Falling back to simple link..."
    npx -y localtunnel --port 8080 > frontend_lt.log 2>&1 &
    sleep 5
    FRONT_URL=$(grep -o "https://[a-zA-Z0-9.-]*\.loca\.lt" frontend_lt.log | head -n 1)
fi

echo "------------------------------------------------"
echo "🚀 ALL SYSTEMS ONLINE!"
echo "------------------------------------------------"
echo "🔗 YOUR PUBLIC ACCESS LINK:"
echo "   $FRONT_URL"
echo "------------------------------------------------"
echo ""
echo "👉 INSTRUCTIONS:"
echo "1. Share the link above with anyone."
echo "2. KEEP THIS TERMINAL OPEN. If you close it, the site goes offline."
echo "3. If the link asks for an 'Endpoint IP', use: $(curl -s https://api.ipify.org || echo '103.160.103.14')"
echo ""
echo "Press Ctrl+C to stop the servers."

# Wait for user to stop
wait
