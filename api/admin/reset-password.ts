import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = 'https://uadxwbgogghfrbzljtsq.supabase.co';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY!, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { userId, email } = req.body;

  if (!SUPABASE_SERVICE_ROLE_KEY) {
    return res.status(500).json({ error: "Configuração do servidor incompleta (Service Role Key)" });
  }

  try {
    const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(
      userId,
      { password: "123456" }
    );

    if (updateError) throw updateError;

    const { error: resetError } = await supabaseAdmin.auth.resetPasswordForEmail(email, {
      redirectTo: `${req.headers['x-forwarded-proto'] || 'http'}://${req.headers.host}`,
    });

    if (resetError) {
      console.warn("Password changed to 123456, but reset email failed:", resetError.message);
    }

    res.status(200).json({ success: true, message: "Senha resetada para '123456' e e-mail de recuperação enviado." });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}
