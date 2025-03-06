import express from "express";
import path from "path";
import { manager } from './server.js';

const app = express();

// Add this before your routes
app.use((req, res, next) => {
    console.log(`${req.method} ${req.url}`);
    next();
});

// Set view engine
app.set("views", path.join(process.cwd(), "src", "views"));
app.set("view engine", "ejs");

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(express.static(path.join(process.cwd(), "public")));

// Add minimal health check
app.get('/health', (req, res) => {
    res.json({
        status: 'ok',
        websocketConnections: manager.wss.clients.size,
        socketioConnections: manager.io.engine.clientsCount
    });
});

export default app; 