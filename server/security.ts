import { Express, Request, Response, NextFunction } from "express";
import helmet from "helmet";
// @ts-ignore
import hpp from "hpp";

interface SuspiciousActivity {
  count: number;
  lastAttempt: number;
  blocked: boolean;
  blockedUntil: number;
}

const suspiciousIPs = new Map<string, SuspiciousActivity>();
const BLOCK_THRESHOLD = 10;
const BLOCK_DURATION = 30 * 60 * 1000; // 30 minutes
const WINDOW_MS = 5 * 60 * 1000; // 5 minutes

const securityLog: Array<{
  timestamp: Date;
  type: string;
  ip: string;
  path: string;
  details: string;
}> = [];

function logSecurityEvent(type: string, ip: string, path: string, details: string) {
  const event = {
    timestamp: new Date(),
    type,
    ip,
    path,
    details
  };
  securityLog.push(event);
  
  if (securityLog.length > 1000) {
    securityLog.shift();
  }
  
  console.log(`[SECURITY] ${type} - IP: ${ip} - Path: ${path} - ${details}`);
}

function getClientIP(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (forwarded) {
    const ips = (forwarded as string).split(',');
    return ips[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function detectSuspiciousPatterns(req: Request): { suspicious: boolean; reason: string } {
  const path = req.path.toLowerCase();
  const userAgent = (req.headers['user-agent'] || '').toLowerCase();
  
  if (path.startsWith('/src/') || path.startsWith('/@') || path.startsWith('/node_modules/')) {
    return { suspicious: false, reason: '' };
  }
  
  const pathTraversalPatterns = [
    /\.\.\//g,
    /\.\.%2f/gi,
    /%2e%2e%2f/gi,
    /\.\.%5c/gi
  ];
  
  for (const pattern of pathTraversalPatterns) {
    if (pattern.test(path)) {
      return { suspicious: true, reason: 'Path traversal attempt detected' };
    }
  }
  
  const maliciousBots = [
    /sqlmap/i,
    /nikto/i,
    /nessus/i,
    /nmap/i,
    /masscan/i,
    /zgrab/i,
    /gobuster/i,
    /dirbuster/i,
    /acunetix/i,
    /netsparker/i
  ];
  
  for (const pattern of maliciousBots) {
    if (pattern.test(userAgent)) {
      return { suspicious: true, reason: 'Malicious bot detected' };
    }
  }
  
  const sensitiveExactRoutes = [
    '/wp-admin', '/phpmyadmin', '/mysql', '/pma', '/myadmin',
    '/.env', '/.git', '/.svn', '/.htaccess', '/.htpasswd',
    '/config.php', '/wp-config.php', '/configuration.php',
    '/backup', '/backup.sql', '/backup.zip', '/dump.sql',
    '/shell.php', '/cmd.php', '/c99.php', '/r57.php',
    '/xmlrpc.php', '/wp-login.php', '/administrator',
    '/cgi-bin', '/etc/passwd', '/proc/self'
  ];
  
  for (const route of sensitiveExactRoutes) {
    if (path === route || path.startsWith(route + '/') || path.startsWith(route + '.')) {
      return { suspicious: true, reason: 'Sensitive route probing detected' };
    }
  }
  
  return { suspicious: false, reason: '' };
}

function ipBlockingMiddleware(req: Request, res: Response, next: NextFunction) {
  const ip = getClientIP(req);
  const now = Date.now();
  
  const activity = suspiciousIPs.get(ip);
  if (activity) {
    if (activity.blocked && now < activity.blockedUntil) {
      logSecurityEvent('BLOCKED_REQUEST', ip, req.path, 'IP is currently blocked');
      return res.status(403).json({ 
        message: 'Acesso bloqueado temporariamente por atividade suspeita.' 
      });
    }
    
    if (activity.blocked && now >= activity.blockedUntil) {
      suspiciousIPs.delete(ip);
    }
  }
  
  next();
}

function suspiciousActivityMiddleware(req: Request, res: Response, next: NextFunction) {
  const ip = getClientIP(req);
  const now = Date.now();
  
  const detection = detectSuspiciousPatterns(req);
  
  if (detection.suspicious) {
    logSecurityEvent('SUSPICIOUS_ACTIVITY', ip, req.path, detection.reason);
    
    let activity = suspiciousIPs.get(ip);
    if (!activity) {
      activity = { count: 0, lastAttempt: now, blocked: false, blockedUntil: 0 };
    }
    
    if (now - activity.lastAttempt > WINDOW_MS) {
      activity.count = 1;
    } else {
      activity.count++;
    }
    activity.lastAttempt = now;
    
    if (activity.count >= BLOCK_THRESHOLD) {
      activity.blocked = true;
      activity.blockedUntil = now + BLOCK_DURATION;
      logSecurityEvent('IP_BLOCKED', ip, req.path, 
        `Blocked for ${BLOCK_DURATION / 60000} minutes after ${activity.count} suspicious attempts`);
    }
    
    suspiciousIPs.set(ip, activity);
    
    return res.status(400).json({ 
      message: 'Requisicao invalida.' 
    });
  }
  
  next();
}

function containsDangerousContent(value: string): boolean {
  const dangerousPatterns = [
    /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
    /javascript\s*:/gi,
    /<iframe\s/gi,
    /<object\s/gi,
    /<embed\s/gi
  ];
  
  return dangerousPatterns.some(pattern => pattern.test(value));
}

function validateInput(obj: any, path: string = ''): { valid: boolean; reason: string } {
  if (typeof obj === 'string') {
    if (containsDangerousContent(obj)) {
      return { valid: false, reason: `Conteudo potencialmente perigoso detectado em ${path}` };
    }
  }
  
  if (Array.isArray(obj)) {
    for (let i = 0; i < obj.length; i++) {
      const result = validateInput(obj[i], `${path}[${i}]`);
      if (!result.valid) return result;
    }
  }
  
  if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
    for (const key of Object.keys(obj)) {
      const result = validateInput(obj[key], `${path}.${key}`);
      if (!result.valid) return result;
    }
  }
  
  return { valid: true, reason: '' };
}

function inputValidationMiddleware(req: Request, res: Response, next: NextFunction) {
  if (req.body && typeof req.body === 'object') {
    const result = validateInput(req.body, 'body');
    if (!result.valid) {
      const ip = getClientIP(req);
      logSecurityEvent('INPUT_VALIDATION_FAILED', ip, req.path, result.reason);
      return res.status(400).json({ message: 'Entrada invalida detectada.' });
    }
  }
  
  next();
}

export function setupSecurity(app: Express) {
  const isDev = process.env.NODE_ENV !== 'production';
  
  const scriptSrcDirective = isDev 
    ? ["'self'", "'unsafe-inline'", "'unsafe-eval'"]
    : ["'self'"];
  
  const styleSrcDirective = isDev
    ? ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"]
    : ["'self'", "https://fonts.googleapis.com"];
  
  app.use(helmet({
    contentSecurityPolicy: isDev ? false : {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: scriptSrcDirective,
        styleSrc: styleSrcDirective,
        fontSrc: ["'self'", "https://fonts.gstatic.com"],
        imgSrc: ["'self'", "data:", "https:", "blob:"],
        connectSrc: ["'self'", "https:", "wss:"],
        frameSrc: ["'none'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        upgradeInsecureRequests: []
      }
    },
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: "cross-origin" },
    dnsPrefetchControl: { allow: false },
    frameguard: { action: 'deny' },
    hidePoweredBy: true,
    hsts: {
      maxAge: 31536000,
      includeSubDomains: true,
      preload: true
    },
    ieNoOpen: true,
    noSniff: true,
    originAgentCluster: true,
    permittedCrossDomainPolicies: { permittedPolicies: 'none' },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    xssFilter: true
  }));
  
  app.use(hpp());
  
  app.use(ipBlockingMiddleware);
  
  app.use(suspiciousActivityMiddleware);
  
  app.use(inputValidationMiddleware);
  
  app.disable('x-powered-by');
  
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
    next();
  });
  
  console.log('[SECURITY] Security middleware initialized');
}

export function getSecurityLogs(limit: number = 100) {
  return securityLog.slice(-limit);
}

export function getBlockedIPs() {
  const blocked: Array<{ ip: string; blockedUntil: Date; count: number }> = [];
  const now = Date.now();
  
  const entries = Array.from(suspiciousIPs.entries());
  for (let i = 0; i < entries.length; i++) {
    const [ip, activity] = entries[i];
    if (activity.blocked && now < activity.blockedUntil) {
      blocked.push({
        ip,
        blockedUntil: new Date(activity.blockedUntil),
        count: activity.count
      });
    }
  }
  
  return blocked;
}

setInterval(() => {
  const now = Date.now();
  const entries = Array.from(suspiciousIPs.entries());
  for (let i = 0; i < entries.length; i++) {
    const [ip, activity] = entries[i];
    if (activity.blocked && now >= activity.blockedUntil) {
      suspiciousIPs.delete(ip);
    } else if (!activity.blocked && now - activity.lastAttempt > WINDOW_MS * 2) {
      suspiciousIPs.delete(ip);
    }
  }
}, 60000);
