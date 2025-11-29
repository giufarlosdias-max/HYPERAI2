interface RateLimitEntry {
  count: number;
  resetTime: number;
}

const rateLimitStore = new Map<string, RateLimitEntry>();

const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_ATTEMPTS = 5; // Max attempts per window

export function rateLimitMiddleware(keyPrefix: string = 'login') {
  return (req: any, res: any, next: any) => {
    const ip = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown';
    const email = req.body?.email || '';
    const key = `${keyPrefix}:${ip}:${email}`;
    
    const now = Date.now();
    const entry = rateLimitStore.get(key);
    
    if (entry) {
      if (now > entry.resetTime) {
        rateLimitStore.set(key, { count: 1, resetTime: now + WINDOW_MS });
      } else if (entry.count >= MAX_ATTEMPTS) {
        const remainingTime = Math.ceil((entry.resetTime - now) / 1000 / 60);
        return res.status(429).json({ 
          message: `Muitas tentativas de login. Tente novamente em ${remainingTime} minutos.`,
          retryAfter: remainingTime
        });
      } else {
        entry.count++;
      }
    } else {
      rateLimitStore.set(key, { count: 1, resetTime: now + WINDOW_MS });
    }
    
    next();
  };
}

export function clearRateLimit(ip: string, email: string, keyPrefix: string = 'login') {
  const key = `${keyPrefix}:${ip}:${email}`;
  rateLimitStore.delete(key);
}

setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of rateLimitStore.entries()) {
    if (now > entry.resetTime) {
      rateLimitStore.delete(key);
    }
  }
}, 60000);
