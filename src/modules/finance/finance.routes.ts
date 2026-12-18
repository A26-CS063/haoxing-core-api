import { Router } from 'express';
import { authenticateJWT, requireRole } from '../../middlewares/auth.middleware.js';
import { FinanceController } from './finance.controller.js';

const router = Router();

router.use(authenticateJWT);

// Payments
router.get('/payments', requireRole(['admin', 'pemilik']), FinanceController.getAllPayments);
router.get('/payments/:id', requireRole(['admin', 'pemilik']), FinanceController.getPaymentById);
router.post('/payments', requireRole(['admin', 'pemilik']), FinanceController.createPayment);
router.delete('/payments/:id', requireRole(['admin', 'pemilik']), FinanceController.deletePayment);

// Ledger (Digital Cashbook)
router.get('/ledger', requireRole(['admin', 'pemilik']), FinanceController.getAllLedger);
router.get('/ledger/:id', requireRole(['admin', 'pemilik']), FinanceController.getLedgerById);
router.post('/ledger', requireRole(['admin', 'pemilik']), FinanceController.createLedger);
router.patch('/ledger/:id', requireRole(['admin', 'pemilik']), FinanceController.updateLedger);
router.delete('/ledger/:id', requireRole(['admin', 'pemilik']), FinanceController.deleteLedger);

// Refunds
router.get('/refunds', requireRole(['admin', 'pemilik']), FinanceController.getAllRefunds);
router.get('/refunds/:id', requireRole(['admin', 'pemilik']), FinanceController.getRefundById);
router.post('/refunds', requireRole(['admin', 'pemilik']), FinanceController.createRefund);
router.patch('/refunds/:id', requireRole(['admin', 'pemilik']), FinanceController.updateRefund);

// Financial Reports, CSV Export & Print Payload
router.get(
  '/reports/summary',
  requireRole(['admin', 'pemilik']),
  FinanceController.getMonthlySummary
);
router.get('/reports/export', requireRole(['admin', 'pemilik']), FinanceController.exportCsv);
router.get('/reports/print', requireRole(['admin', 'pemilik']), FinanceController.getPrintReport);

export default router;
