import { AppError } from '@/domain/errors';

export function assertDateRange(startDate: Date | null | undefined, endDate: Date | null | undefined): void {
  if (startDate && endDate && endDate.getTime() <= startDate.getTime()) {
    throw new AppError('endDate harus setelah startDate', 400);
  }
}
