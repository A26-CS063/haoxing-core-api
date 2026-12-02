import { Request, Response } from 'express';
import { AuthenticatedRequest } from '../../types/auth.types.js';
import {
  createLedgerSchema,
  createPaymentSchema,
  createRefundSchema,
  financeIdParamSchema,
  financeReportQuerySchema,
  ledgerQuerySchema,
  paymentQuerySchema,
  refundQuerySchema,
  updateLedgerSchema,
  updateRefundSchema,
} from './finance.schema.js';
import { FinanceService, FinanceServiceError } from './finance.service.js';

function handleFinanceError(error: unknown, res: Response): void {
  if (error instanceof FinanceServiceError) {
    res.status(error.statusCode).json({
      success: false,
      message: error.message,
    });
    return;
  }
  throw error;
}

export class FinanceController {
  // ==========================================
  // PAYMENTS
  // ==========================================

  static async getAllPayments(req: Request, res: Response): Promise<void> {
    const queryParse = paymentQuerySchema.safeParse(req.query);
    if (!queryParse.success) {
      res.status(400).json({
        success: false,
        message: 'Parameter filter pembayaran tidak valid',
        errors: queryParse.error.flatten().fieldErrors,
      });
      return;
    }

    const result = await FinanceService.getAllPayments(queryParse.data);
    res.status(200).json({
      success: true,
      message: 'Daftar riwayat pembayaran berhasil diambil',
      data: result,
    });
  }

  static async getPaymentById(req: Request, res: Response): Promise<void> {
    const paramParse = financeIdParamSchema.safeParse(req.params);
    if (!paramParse.success) {
      res.status(400).json({
        success: false,
        message: 'ID pembayaran tidak valid',
        errors: paramParse.error.flatten().fieldErrors,
      });
      return;
    }

    const payment = await FinanceService.getPaymentById(paramParse.data.id);
    if (!payment) {
      res.status(404).json({
        success: false,
        message: 'Data pembayaran tidak ditemukan',
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Detail pembayaran berhasil diambil',
      data: payment,
    });
  }

  static async createPayment(req: AuthenticatedRequest, res: Response): Promise<void> {
    const bodyParse = createPaymentSchema.safeParse(req.body);
    if (!bodyParse.success) {
      res.status(400).json({
        success: false,
        message: 'Data pencatatan pembayaran tidak valid',
        errors: bodyParse.error.flatten().fieldErrors,
      });
      return;
    }

    const adminUserId = req.user?.userId;
    if (!adminUserId) {
      res.status(401).json({
        success: false,
        message: 'Sesi pengguna tidak valid',
      });
      return;
    }

    try {
      const result = await FinanceService.createPayment(bodyParse.data, adminUserId);
      res.status(201).json({
        success: true,
        message: 'Pembayaran siswa berhasil dicatat dan masuk ke buku kas',
        data: result,
      });
    } catch (error) {
      handleFinanceError(error, res);
    }
  }

  static async deletePayment(req: Request, res: Response): Promise<void> {
    const paramParse = financeIdParamSchema.safeParse(req.params);
    if (!paramParse.success) {
      res.status(400).json({
        success: false,
        message: 'ID pembayaran tidak valid',
        errors: paramParse.error.flatten().fieldErrors,
      });
      return;
    }

    const deleted = await FinanceService.deletePayment(paramParse.data.id);
    if (!deleted) {
      res.status(404).json({
        success: false,
        message: 'Data pembayaran tidak ditemukan',
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Data pembayaran dan entri buku kas terkait berhasil dihapus',
      data: deleted,
    });
  }

  // ==========================================
  // LEDGER (CASHBOOK)
  // ==========================================

  static async getAllLedger(req: Request, res: Response): Promise<void> {
    const queryParse = ledgerQuerySchema.safeParse(req.query);
    if (!queryParse.success) {
      res.status(400).json({
        success: false,
        message: 'Parameter filter buku kas tidak valid',
        errors: queryParse.error.flatten().fieldErrors,
      });
      return;
    }

    const result = await FinanceService.getAllLedgerTransactions(queryParse.data);
    res.status(200).json({
      success: true,
      message: 'Daftar transaksi buku kas berhasil diambil',
      data: result,
    });
  }

  static async getLedgerById(req: Request, res: Response): Promise<void> {
    const paramParse = financeIdParamSchema.safeParse(req.params);
    if (!paramParse.success) {
      res.status(400).json({
        success: false,
        message: 'ID transaksi kas tidak valid',
        errors: paramParse.error.flatten().fieldErrors,
      });
      return;
    }

    const transaction = await FinanceService.getLedgerById(paramParse.data.id);
    if (!transaction) {
      res.status(404).json({
        success: false,
        message: 'Transaksi buku kas tidak ditemukan',
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Detail transaksi buku kas berhasil diambil',
      data: transaction,
    });
  }

  static async createLedger(req: Request, res: Response): Promise<void> {
    const bodyParse = createLedgerSchema.safeParse(req.body);
    if (!bodyParse.success) {
      res.status(400).json({
        success: false,
        message: 'Data transaksi buku kas tidak valid',
        errors: bodyParse.error.flatten().fieldErrors,
      });
      return;
    }

    const created = await FinanceService.createLedgerTransaction(bodyParse.data);
    res.status(201).json({
      success: true,
      message: 'Transaksi buku kas berhasil dicatat',
      data: created,
    });
  }

  static async updateLedger(req: Request, res: Response): Promise<void> {
    const paramParse = financeIdParamSchema.safeParse(req.params);
    if (!paramParse.success) {
      res.status(400).json({
        success: false,
        message: 'ID transaksi kas tidak valid',
        errors: paramParse.error.flatten().fieldErrors,
      });
      return;
    }

    const bodyParse = updateLedgerSchema.safeParse(req.body);
    if (!bodyParse.success) {
      res.status(400).json({
        success: false,
        message: 'Data pembaruan transaksi kas tidak valid',
        errors: bodyParse.error.flatten().fieldErrors,
      });
      return;
    }

    try {
      const updated = await FinanceService.updateLedgerTransaction(
        paramParse.data.id,
        bodyParse.data
      );
      if (!updated) {
        res.status(404).json({
          success: false,
          message: 'Transaksi buku kas tidak ditemukan',
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Transaksi buku kas berhasil diperbarui',
        data: updated,
      });
    } catch (error) {
      handleFinanceError(error, res);
    }
  }

  static async deleteLedger(req: Request, res: Response): Promise<void> {
    const paramParse = financeIdParamSchema.safeParse(req.params);
    if (!paramParse.success) {
      res.status(400).json({
        success: false,
        message: 'ID transaksi kas tidak valid',
        errors: paramParse.error.flatten().fieldErrors,
      });
      return;
    }

    try {
      const deleted = await FinanceService.deleteLedgerTransaction(paramParse.data.id);
      if (!deleted) {
        res.status(404).json({
          success: false,
          message: 'Transaksi buku kas tidak ditemukan',
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Transaksi buku kas berhasil dihapus',
        data: deleted,
      });
    } catch (error) {
      handleFinanceError(error, res);
    }
  }

  // ==========================================
  // REFUNDS
  // ==========================================

  static async getAllRefunds(req: Request, res: Response): Promise<void> {
    const queryParse = refundQuerySchema.safeParse(req.query);
    if (!queryParse.success) {
      res.status(400).json({
        success: false,
        message: 'Parameter filter pengajuan refund tidak valid',
        errors: queryParse.error.flatten().fieldErrors,
      });
      return;
    }

    const result = await FinanceService.getAllRefunds(queryParse.data);
    res.status(200).json({
      success: true,
      message: 'Daftar pengajuan refund berhasil diambil',
      data: result,
    });
  }

  static async getRefundById(req: Request, res: Response): Promise<void> {
    const paramParse = financeIdParamSchema.safeParse(req.params);
    if (!paramParse.success) {
      res.status(400).json({
        success: false,
        message: 'ID pengajuan refund tidak valid',
        errors: paramParse.error.flatten().fieldErrors,
      });
      return;
    }

    const refund = await FinanceService.getRefundById(paramParse.data.id);
    if (!refund) {
      res.status(404).json({
        success: false,
        message: 'Data pengajuan refund tidak ditemukan',
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Detail pengajuan refund berhasil diambil',
      data: refund,
    });
  }

  static async createRefund(req: Request, res: Response): Promise<void> {
    const bodyParse = createRefundSchema.safeParse(req.body);
    if (!bodyParse.success) {
      res.status(400).json({
        success: false,
        message: 'Data pengajuan refund tidak valid',
        errors: bodyParse.error.flatten().fieldErrors,
      });
      return;
    }

    try {
      const created = await FinanceService.createRefund(bodyParse.data);
      res.status(201).json({
        success: true,
        message: 'Pengajuan refund berhasil dicatat',
        data: created,
      });
    } catch (error) {
      handleFinanceError(error, res);
    }
  }

  static async updateRefund(req: Request, res: Response): Promise<void> {
    const paramParse = financeIdParamSchema.safeParse(req.params);
    if (!paramParse.success) {
      res.status(400).json({
        success: false,
        message: 'ID pengajuan refund tidak valid',
        errors: paramParse.error.flatten().fieldErrors,
      });
      return;
    }

    const bodyParse = updateRefundSchema.safeParse(req.body);
    if (!bodyParse.success) {
      res.status(400).json({
        success: false,
        message: 'Data pembaruan refund tidak valid',
        errors: bodyParse.error.flatten().fieldErrors,
      });
      return;
    }

    const updated = await FinanceService.updateRefund(paramParse.data.id, bodyParse.data);
    if (!updated) {
      res.status(404).json({
        success: false,
        message: 'Data pengajuan refund tidak ditemukan',
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Status pengajuan refund berhasil diperbarui',
      data: updated,
    });
  }

  // ==========================================
  // REPORTS, EXPORT CSV & PRINT PAYLOAD
  // ==========================================

  static async getMonthlySummary(req: Request, res: Response): Promise<void> {
    const queryParse = financeReportQuerySchema.safeParse(req.query);
    if (!queryParse.success) {
      res.status(400).json({
        success: false,
        message: 'Parameter filter laporan keuangan tidak valid',
        errors: queryParse.error.flatten().fieldErrors,
      });
      return;
    }

    const summary = await FinanceService.getMonthlySummary(queryParse.data);
    res.status(200).json({
      success: true,
      message: 'Ringkasan laporan keuangan berhasil diambil',
      data: summary,
    });
  }

  static async exportCsv(req: Request, res: Response): Promise<void> {
    const queryParse = financeReportQuerySchema.safeParse(req.query);
    if (!queryParse.success) {
      res.status(400).json({
        success: false,
        message: 'Parameter filter export CSV tidak valid',
        errors: queryParse.error.flatten().fieldErrors,
      });
      return;
    }

    const { filename, csvContent } = await FinanceService.exportCsv(queryParse.data);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.status(200).send(csvContent);
  }

  static async getPrintReport(req: AuthenticatedRequest, res: Response): Promise<void> {
    const queryParse = financeReportQuerySchema.safeParse(req.query);
    if (!queryParse.success) {
      res.status(400).json({
        success: false,
        message: 'Parameter filter cetak laporan tidak valid',
        errors: queryParse.error.flatten().fieldErrors,
      });
      return;
    }

    const user = req.user;
    if (!user) {
      res.status(401).json({
        success: false,
        message: 'Sesi pengguna tidak valid',
      });
      return;
    }

    const payload = await FinanceService.getPrintReport(queryParse.data, user);
    res.status(200).json({
      success: true,
      message: 'Payload cetak laporan keuangan berhasil dibuat',
      data: payload,
    });
  }
}
