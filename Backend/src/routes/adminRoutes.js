import express from 'express';
import {
  adminLogin,
  getAgencies,
  createAgency,
  updateAgencyStatus,
  deleteAgency,
} from '../controllers/adminController.js';

const router = express.Router();

// Admin Authentication
router.post('/login', adminLogin);

// Agency Management for Super Admin
router.get('/agencies', getAgencies);
router.post('/agencies', createAgency);
router.patch('/agencies/:id', updateAgencyStatus);
router.delete('/agencies/:id', deleteAgency);

export default router;

