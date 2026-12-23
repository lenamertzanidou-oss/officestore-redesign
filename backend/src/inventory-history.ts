import { Prisma } from './generated/prisma/client';
export async function stockContext(tx:Prisma.TransactionClient,reason:string,reference='',actor=''){
  await tx.$queryRaw`SELECT set_config('officestore.stock_reason',${reason},true),set_config('officestore.stock_reference',${reference},true),set_config('officestore.stock_actor',${actor},true)`;
}
