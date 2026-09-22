import type { VercelRequest, VercelResponse } from '@vercel/node';
import nodemailer from "nodemailer";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { host, port, user, pass, fromName, fromEmail } = req.body;
  
  try {
    const transporter = nodemailer.createTransport({
      host,
      port: parseInt(port),
      secure: port === '465',
      auth: { user, pass }
    });

    await transporter.verify();
    
    await transporter.sendMail({
      from: `"${fromName}" <${fromEmail}>`,
      to: fromEmail,
      subject: "Teste de Configuração SMTP - Sistema de Contratos",
      text: "Se você recebeu este e-mail, sua configuração SMTP está funcionando corretamente!",
      html: "<b>Se você recebeu este e-mail, sua configuração SMTP está funcionando corretamente!</b>"
    });

    res.status(200).json({ success: true, message: "Conexão verificada e e-mail de teste enviado com sucesso!" });
  } catch (error: any) {
    res.status(500).json({ error: `Falha na conexão SMTP: ${error.message}` });
  }
}
