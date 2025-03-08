// Import required dependencies
import { Router } from "express";
import { botAuth } from "../middlewares/bot.auth.js";
//import userRoutes from './user.js';     
//import inventoryRoutes from './inventory.js';
//import tradeRoutes from './trade.js';

/*
// Initialize Express Router
const router = Router();

// Apply botAuth middleware globally to all routes
// This ensures all routes are protected and require bot authentication
router.use(botAuth);

// Mount sub-routers
// User routes handle user-related operations like blacklist checking
router.use('/users', userRoutes);
// Inventory routes manage both user and bot inventories
router.use('/inventory', inventoryRoutes);
// Trade routes handle trade queue and status updates
router.use('/trade', tradeRoutes);


// Export the configured router
export default router; 
*/