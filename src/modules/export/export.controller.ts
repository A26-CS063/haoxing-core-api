import { NextFunction, Response } from 'express';
import { AuthenticatedRequest } from '../../types/auth.types.js';
import { ExportService } from './export.service.js';

export class ExportController {
  static async downloadCleanDatasetZip(
    _req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const zipBuffer = await ExportService.generateCleanDatasetZip();
      const dateSuffix = new Date().toISOString().slice(0, 10);

      res.setHeader('Content-Type', 'application/zip');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="haoxing_data_bersih_${dateSuffix}.zip"`
      );
      res.setHeader('Content-Length', String(zipBuffer.length));
      res.status(200).send(zipBuffer);
    } catch (error) {
      next(error);
    }
  }
}
