import crypto from 'node:crypto';

interface VercelLikeRequest {
  method?: string;
  body?: unknown;
}

interface VercelLikeResponse {
  status: (code: number) => VercelLikeResponse;
  json: (payload: unknown) => unknown;
  setHeader: (name: string, value: string) => void;
}

type Role = 'admin' | 'tech';

const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

function safeEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function getSigningSecret(adminCode: string, techCode: string): string {
  if (process.env.AUTH_SESSION_SECRET?.trim()) {
    return process.env.AUTH_SESSION_SECRET.trim();
  }
  return crypto
    .createHash('sha256')
    .update(`climaflow-session:${adminCode}:${techCode}`)
    .digest('hex');
}

function signToken(role: Role, secret: string): string {
  const payload = Buffer.from(
    JSON.stringify({ role, exp: Date.now() + TOKEN_TTL_MS })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token: string, secret: string): Role | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  if (!safeEqual(sig, expected)) return null;
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      role?: string;
      exp?: number;
    };
    if (!decoded || typeof decoded.exp !== 'number' || decoded.exp < Date.now()) {
      return null;
    }
    if (decoded.role === 'admin' || decoded.role === 'tech') {
      return decoded.role;
    }
    return null;
  } catch {
    return null;
  }
}

export default function handler(req: VercelLikeRequest, res: VercelLikeResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Método no permitido. Usa POST.' });
    return;
  }

  let body: Record<string, unknown> = {};
  if (typeof req.body === 'string') {
    try {
      body = JSON.parse(req.body) as Record<string, unknown>;
    } catch {
      res.status(400).json({ error: 'Cuerpo JSON inválido.' });
      return;
    }
  } else if (req.body && typeof req.body === 'object') {
    body = req.body as Record<string, unknown>;
  }

  const adminCode = process.env.ADMIN_ACCESS_CODE?.trim() ?? '';
  const techCode = process.env.TECH_ACCESS_CODE?.trim() ?? '';

  if (!adminCode && !techCode) {
    res.status(503).json({
      error:
        'Aún no se han configurado los códigos de acceso en el servidor. Agrega ADMIN_ACCESS_CODE y TECH_ACCESS_CODE en las variables de entorno (Vercel o Secretos) y vuelve a desplegar.',
    });
    return;
  }

  const secret = getSigningSecret(adminCode, techCode);
  const action = typeof body.action === 'string' ? body.action : 'login';

  if (action === 'verify') {
    const token = typeof body.token === 'string' ? body.token.trim() : '';
    const role = token ? verifyToken(token, secret) : null;
    if (!role) {
      res.status(401).json({ valid: false });
      return;
    }
    res.status(200).json({ valid: true, role });
    return;
  }

  const requestedRole = body.role === 'admin' ? 'admin' : 'tech';
  const code = typeof body.code === 'string' ? body.code.trim() : '';

  if (!code) {
    res.status(400).json({ error: 'Ingresa tu código de acceso.' });
    return;
  }

  if (requestedRole === 'admin') {
    if (!adminCode) {
      res.status(503).json({
        error:
          'Falta configurar ADMIN_ACCESS_CODE en las variables de entorno del servidor.',
      });
      return;
    }
    if (!safeEqual(code, adminCode)) {
      res.status(401).json({ error: 'Código de administrador incorrecto.' });
      return;
    }
    res.status(200).json({ role: 'admin', token: signToken('admin', secret) });
    return;
  }

  // Tech login accepts TECH_ACCESS_CODE or ADMIN_ACCESS_CODE (admin can inspect tech view too).
  if (adminCode && safeEqual(code, adminCode)) {
    res.status(200).json({ role: 'admin', token: signToken('admin', secret) });
    return;
  }

  if (!techCode) {
    res.status(503).json({
      error:
        'Falta configurar TECH_ACCESS_CODE en las variables de entorno del servidor.',
    });
    return;
  }

  if (!safeEqual(code, techCode)) {
    res.status(401).json({ error: 'Código de cuadrilla incorrecto.' });
    return;
  }

  res.status(200).json({ role: 'tech', token: signToken('tech', secret) });
}
