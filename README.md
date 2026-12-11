# APEX HORIZON 3D — Multiplayer Server

WebSocket server for random matchmaking and live chat in **APEX HORIZON 3D**.

## Deploy on Render
1. Push `package.json`, `server.js`, and `README.md` to a GitHub repository.
2. Create a new **Web Service** on Render and connect the repository.
3. Set **Build Command** to `npm install` and **Start Command** to `npm start`.
4. Copy the Render URL (`https://...onrender.com`), convert `https://` to `wss://`, and set it as `wsUrl` in `index.html`.
