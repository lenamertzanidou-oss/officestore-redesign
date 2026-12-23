import { createHash, randomBytes } from 'node:crypto';
import { Body, ConflictException, Controller, Delete, ForbiddenException, Get, Header, HttpCode, HttpException, NotFoundException, Param, Patch, Post, Req, Res, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { ApiConfig } from './config';
import { DatabaseService } from './database';
import { addressInput, loginInput, profileInput, registration } from './auth-validation';
import { hashPassword, verifyPassword } from './password';
import { Prisma } from './generated/prisma/client';

const COOKIE = 'os_session';
const MAX_AGE = 7 * 24 * 60 * 60;
const tokenHash = (token: string) => createHash('sha256').update(token).digest('hex');
const newToken = () => randomBytes(32).toString('base64url');
export type Request = { headers: Record<string, string | string[] | undefined>; socket: { remoteAddress?: string } };
type Response = { setHeader(name: string, value: string): void };
function header(req: Request, name: string): string | undefined { const value = req.headers[name]; return typeof value === 'string' ? value : undefined; }
function tokenFrom(req: Request): string | undefined {
  const matches = (header(req, 'cookie') || '').split(';').map(s => s.trim()).filter(s => s.startsWith(COOKIE + '='));
  if (matches.length !== 1) return;
  const token = matches[0].slice(COOKIE.length + 1);
  return /^[A-Za-z0-9_-]{43}$/.test(token) ? token : undefined;
}
function unauthorized(): never { throw new UnauthorizedException({ code: 'INVALID_SESSION' }); }
function rateLimited(): never { throw new HttpException({ code: 'TRY_LATER' }, 429); }
class RateLimit {
  private buckets = new Map<string, { count: number; until: number }>();
  check(key: string, max: number) {
    const now = Date.now();
    for (const [k, bucket] of this.buckets) if (bucket.until <= now) this.buckets.delete(k);
    let bucket = this.buckets.get(key);
    if (!bucket) {
      if (this.buckets.size >= 5000) rateLimited();
      bucket = { count: 0, until: now + 15 * 60 * 1000 };
      this.buckets.set(key, bucket);
    }
    if (bucket.count >= max) rateLimited();
    bucket.count++;
  }
}
export class CustomerAuth {
  private readonly limiter = new RateLimit();
  constructor(private readonly database: DatabaseService, private readonly config: ApiConfig) {}
  private db() { if (!this.database.client) throw new ServiceUnavailableException({ code: 'DATABASE_UNAVAILABLE' }); return this.database.client; }
  protect(req: Request) {
    // Same-origin frontend proxy. A browser form cannot supply this custom header;
    // require exact Origin as a second check, including for login and logout.
    if (!this.config.corsOrigins.includes(header(req, 'origin') || '') || header(req, 'x-officestore-request') !== '1') {
      throw new ForbiddenException({ code: 'ORIGIN_REJECTED' });
    }
  }
  cookie(res: Response, token: string, clear = false) {
    res.setHeader('Set-Cookie', `${COOKIE}=${token}; Max-Age=${clear ? 0 : MAX_AGE}; Path=/; HttpOnly; SameSite=Strict${this.config.secureCookies ? '; Secure' : ''}`);
  }
  private async passwordWork<T>(fn: () => Promise<T>): Promise<T> {
    try { return await fn(); } catch (error) { if (error instanceof Error && error.message === 'PASSWORD_WORK_BUSY') rateLimited(); throw error; }
  }
  private rate(req: Request, email: string, kind: 'login' | 'register') {
    this.limiter.check(`${kind}:ip:${req.socket.remoteAddress || 'unknown'}`, kind === 'register' ? 10 : 30);
    this.limiter.check(`${kind}:account:${email}`, 5);
  }
  async register(body: unknown, req: Request, res: Response) {
    this.protect(req);
    const data = registration(body);
    this.rate(req, data.email, 'register');
    const passwordHash = await this.passwordWork(() => hashPassword(data.password));
    const token = newToken();
    let id: string;
    try {
      const user = await this.db().$transaction(async tx => {
        const previous = tokenFrom(req);
        if (previous) await tx.session.deleteMany({ where: { tokenHash: tokenHash(previous) } });
        return tx.user.create({ data: { email: data.email, passwordHash, role: 'CUSTOMER', termsAcceptedAt: new Date(),
          profile: { create: { customerType: data.customerType, ...data.profile } },
          sessions: { create: { tokenHash: tokenHash(token), expiresAt: new Date(Date.now() + MAX_AGE * 1000) } } }, select: { id: true } });
      });
      id = user.id;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw new ConflictException({ code: 'REGISTER_UNAVAILABLE' });
      throw error;
    }
    const profile = await this.profile(id);
    this.cookie(res, token);
    return profile;
  }
  async login(body: unknown, req: Request, res: Response) {
    this.protect(req);
    const data = loginInput(body);
    this.rate(req, data.email, 'login');
    const user = await this.db().user.findUnique({ where: { email: data.email }, select: { id: true, passwordHash: true, role: true, isActive: true } });
    const eligible = user && user.role === 'CUSTOMER' && user.isActive;
    const valid = await this.passwordWork(() => verifyPassword(data.password, eligible ? user.passwordHash : null));
    if (!valid || !eligible) throw new UnauthorizedException({ code: 'INVALID_CREDENTIALS' });
    const token = newToken();
    const prev = tokenFrom(req);
    await this.db().$transaction(async tx => {
      if (prev) await tx.session.deleteMany({ where: { tokenHash: tokenHash(prev) } });
      await tx.session.deleteMany({ where: { userId: user.id, expiresAt: { lte: new Date() } } });
      await tx.session.create({ data: { tokenHash: tokenHash(token), userId: user.id, expiresAt: new Date(Date.now() + MAX_AGE * 1000) } });
    });
    const profile = await this.profile(user.id);
    this.cookie(res, token);
    return profile;
  }
  async logout(req: Request, res: Response) {
    this.protect(req);
    const token = tokenFrom(req);
    if (token) await this.db().session.deleteMany({ where: { tokenHash: tokenHash(token) } });
    this.cookie(res, '', true);
    return { status: 'ok' };
  }
  async optionalUserId(req: Request): Promise<string | null> {
    if (!/(?:^|;\s*)os_session=/.test(header(req, 'cookie') || '')) return null;
    try { return await this.userId(req); } catch (error) { if (error instanceof UnauthorizedException) return null; throw error; }
  }
  limitOrders(req: Request) { this.limiter.check('orders:ip:' + (req.socket.remoteAddress || 'unknown'), 30); }
  async userId(req: Request): Promise<string> {
    const token = tokenFrom(req);
    if (!token) unauthorized();
    const session = await this.db().session.findUnique({ where: { tokenHash: tokenHash(token) }, select: { expiresAt: true, user: { select: { id: true, role: true, isActive: true } } } });
    if (!session || session.expiresAt <= new Date() || !session.user.isActive || session.user.role !== 'CUSTOMER') unauthorized();
    return session.user.id;
  }
  async profile(userId: string) {
    const user = await this.db().user.findUnique({ where: { id: userId }, select: { id: true, email: true, emailVerifiedAt: true, role: true, isActive: true,
      profile: { select: { customerType: true, firstName: true, lastName: true, phone: true, organizationName: true, taxId: true, legalAddress: true } },
      addresses: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], select: { id: true, label: true, city: true, street: true, details: true, isDefault: true } } } });
    if (!user?.profile || user.role !== 'CUSTOMER' || !user.isActive) unauthorized();
    const p = user.profile;
    return { id: user.id, email: user.email, emailVerified: Boolean(user.emailVerifiedAt), type: p.customerType === 'CORPORATE' ? 'corporate' : 'personal',
      firstName: p.firstName, lastName: p.lastName, phone: p.phone || '', ...(p.customerType === 'CORPORATE' ? { organization: p.organizationName || '', taxId: p.taxId || '', legalAddress: p.legalAddress || '' } : {}),
      addresses: user.addresses.map(a => ({ id: a.id, label: a.label || '', city: a.city, address: a.street, notes: a.details || '' })), defaultAddressId: user.addresses.find(a => a.isDefault)?.id || null };
  }
  async editProfile(req: Request, body: unknown) {
    this.protect(req); const id = await this.userId(req);
    const existing = await this.db().userProfile.findUnique({ where: { userId: id }, select: { customerType: true } });
    if (!existing) unauthorized();
    await this.db().userProfile.update({ where: { userId: id }, data: profileInput(body, existing.customerType) });
    return this.profile(id);
  }
  private async lockUser(tx: Prisma.TransactionClient, userId: string) {
    await tx.$queryRaw`SELECT id FROM "users" WHERE id = ${userId} FOR UPDATE`;
  }
  async createAddress(req: Request, body: unknown) {
    this.protect(req); const userId = await this.userId(req); const data = addressInput(body);
    await this.db().$transaction(async tx => {
      await this.lockUser(tx, userId);
      const count = await tx.address.count({ where: { userId } });
      if (count >= 20) throw new ConflictException({ code: 'ADDRESS_LIMIT' });
      const hasDefault = await tx.address.count({ where: { userId, isDefault: true } });
      await tx.address.create({ data: { userId, ...data, isDefault: hasDefault === 0 } });
    });
    return this.profile(userId);
  }
  async editAddress(req: Request, addressId: string, body: unknown) {
    this.protect(req); const userId = await this.userId(req); const data = addressInput(body);
    const result = await this.db().address.updateMany({ where: { id: addressId, userId }, data });
    if (!result.count) throw new NotFoundException({ code: 'ADDRESS_NOT_FOUND' });
    return this.profile(userId);
  }
  async deleteAddress(req: Request, addressId: string) {
    this.protect(req); const userId = await this.userId(req);
    await this.db().$transaction(async tx => {
      await this.lockUser(tx, userId);
      const existing = await tx.address.findFirst({ where: { id: addressId, userId } });
      if (!existing) throw new NotFoundException({ code: 'ADDRESS_NOT_FOUND' });
      await tx.address.deleteMany({ where: { id: addressId, userId } });
      if (existing.isDefault) {
        const next = await tx.address.findFirst({ where: { userId }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] });
        if (next) await tx.address.updateMany({ where: { id: next.id, userId }, data: { isDefault: true } });
      }
    });
    return this.profile(userId);
  }
  async defaultAddress(req: Request, addressId: string) {
    this.protect(req); const userId = await this.userId(req);
    await this.db().$transaction(async tx => {
      await this.lockUser(tx, userId);
      const existing = await tx.address.findFirst({ where: { id: addressId, userId } });
      if (!existing) throw new NotFoundException({ code: 'ADDRESS_NOT_FOUND' });
      await tx.address.updateMany({ where: { userId, isDefault: true }, data: { isDefault: false } });
      await tx.address.updateMany({ where: { userId, id: addressId }, data: { isDefault: true } });
    });
    return this.profile(userId);
  }
}

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: CustomerAuth) {}
  @Post('register') @Header('Cache-Control','no-store')
  register(@Body() body: unknown, @Req() req: Request, @Res({ passthrough: true }) res: Response) { return this.auth.register(body, req, res); }
  @Post('login') @HttpCode(200) @Header('Cache-Control','no-store')
  login(@Body() body: unknown, @Req() req: Request, @Res({ passthrough: true }) res: Response) { return this.auth.login(body, req, res); }
  @Post('logout') @HttpCode(200) @Header('Cache-Control','no-store')
  logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) { return this.auth.logout(req, res); }
  @Get('me') @Header('Cache-Control','no-store')
  async me(@Req() req: Request) { return this.auth.profile(await this.auth.userId(req)); }
}
@Controller('account')
export class AccountController {
  constructor(private readonly auth: CustomerAuth) {}
  @Patch('profile') @Header('Cache-Control','no-store')
  profile(@Req() req: Request, @Body() body: unknown) { return this.auth.editProfile(req, body); }
  @Post('addresses') @Header('Cache-Control','no-store')
  create(@Req() req: Request, @Body() body: unknown) { return this.auth.createAddress(req, body); }
  @Patch('addresses/:id') @Header('Cache-Control','no-store')
  edit(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) { return this.auth.editAddress(req, id, body); }
  @Delete('addresses/:id') @Header('Cache-Control','no-store')
  delete(@Req() req: Request, @Param('id') id: string) { return this.auth.deleteAddress(req, id); }
  @Post('addresses/:id/default') @HttpCode(200) @Header('Cache-Control','no-store')
  primary(@Req() req: Request, @Param('id') id: string) { return this.auth.defaultAddress(req, id); }
}
