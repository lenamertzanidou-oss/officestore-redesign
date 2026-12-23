import { PrismaClient } from './generated/prisma/client';
import { email, password } from './auth-validation';
import { hashPassword } from './password';

// Called only by the interactive, local-database-only administration CLI.
// Never promote a customer account or reactivate an account.
export async function resetAdminPassword(db:PrismaClient,address:unknown,newPassword:unknown){
  const normalized=email(address),passwordHash=await hashPassword(password(newPassword,true));
  await db.$transaction(async tx=>{
    const rows=await tx.$queryRaw<Array<{id:string}>>`SELECT id FROM "users" WHERE email=${normalized} AND role='ADMIN' AND "isActive"=true FOR UPDATE`;
    if(rows.length!==1)throw new Error('No active administrator with that email. Create a separate admin account instead.');
    const id=rows[0].id;
    await tx.user.update({where:{id},data:{passwordHash}});
    await tx.adminSession.deleteMany({where:{userId:id}});
  });
}
