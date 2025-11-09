// Routes are currently handled via WebSocket/Socket.IO connections
// This file is kept as a placeholder for future REST API endpoints
import { Router } from "express";

const router = Router();

// Health check endpoint
router.get("/health", (req, res) => {
  res.json({ status: "ok", message: "Bot routes are operational" });
});

export default router;
