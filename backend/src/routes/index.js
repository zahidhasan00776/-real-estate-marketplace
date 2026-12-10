import { Router } from 'express';
import adminRoutes from './adminRoutes.js';
import aiRoutes from './aiRoutes.js';
import authRoutes from './authRoutes.js';
import contactRoutes from './contactRoutes.js';
import favouriteRoutes from './favouriteRoutes.js';
import healthRoutes from './healthRoutes.js';
import inquiryRoutes from './inquiryRoutes.js';
import listingRoutes from './listingRoutes.js';
import savedSearchRoutes from './savedSearchRoutes.js';
import userRoutes from './userRoutes.js';
import { ApiResponse } from '../utils/ApiResponse.js';

const router = Router();

router.get('/', (_req, res) =>
  ApiResponse.send(
    res,
    200,
    {
      name: 'Real Estate Marketplace API',
      version: 'v1',
      endpoints: {
        health: '/api/v1/health',
        systemHealth: '/api/v1/health/system',
        auth: '/api/v1/auth',
        users: '/api/v1/users',
        listings: '/api/v1/listings',
        favourites: '/api/v1/favourites',
        savedSearches: '/api/v1/saved-searches',
        inquiries: '/api/v1/inquiries',
        admin: '/api/v1/admin',
        contact: '/api/v1/contact',
      },
    },
    'Real Estate Marketplace API v1'
  )
);

router.use('/health', healthRoutes);
router.use('/ai', aiRoutes);
router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/listings', listingRoutes);
router.use('/favourites', favouriteRoutes);
router.use('/saved-searches', savedSearchRoutes);
router.use('/inquiries', inquiryRoutes);
router.use('/admin', adminRoutes);
router.use('/contact', contactRoutes);

export default router;
