import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient } from "@supabase/supabase-js";
import nodemailer from "nodemailer";

const SUPABASE_URL = 'https://uadxwbgogghfrbzljtsq.supabase.co';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY!, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Crons da Vercel podem usar GET ou POST
  console.log("Starting notification check via Serverless Function...");
  
  let emailsSent = 0;

  try {
    const { data: smtpData } = await supabaseAdmin
      .from('app_settings')
      .select('*')
      .eq('key', 'smtp_config')
      .single();
    
    if (!smtpData) throw new Error("Configuração SMTP não encontrada.");
    
    const smtp = smtpData.value;
    const transporter = nodemailer.createTransport({
      host: smtp.host,
      port: parseInt(smtp.port),
      secure: smtp.port === '465',
      auth: { user: smtp.user, pass: smtp.pass }
    });

    const { data: alerts } = await supabaseAdmin
      .from('notification_alerts')
      .select('*')
      .eq('is_active', true);
    
    if (!alerts || alerts.length === 0) {
      return res.status(200).json({ success: true, message: "Nenhum alerta ativo.", emailsSent: 0 });
    }

    const { data: contracts } = await supabaseAdmin
      .from('contracts')
      .select('*, addendums(*), clients(*)')
      .eq('status', 'Ativo');
    
    if (!contracts) {
      return res.status(200).json({ success: true, message: "Nenhum contrato ativo.", emailsSent: 0 });
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    for (const contract of contracts) {
      let realEndDate = new Date(contract.data_fim);
      if (contract.addendums) {
        const vigenciaAddendums = contract.addendums
          .filter((a: any) => a.tipo_aditivo === 'VIGÊNCIA' && a.nova_vigencia)
          .sort((a: any, b: any) => new Date(b.nova_vigencia).getTime() - new Date(a.nova_vigencia).getTime());
        if (vigenciaAddendums.length > 0) realEndDate = new Date(vigenciaAddendums[0].nova_vigencia);
      }

      const diffDays = Math.ceil((realEndDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

      for (const alert of alerts) {
        if (diffDays <= alert.days_threshold) {
          const finalRecipients: { email: string, nome: string }[] = [];

          // 1. Add profile-based recipients
          for (const recipientId of alert.recipients) {
            const { data: profile } = await supabaseAdmin.from('profiles').select('email, nome').eq('id', recipientId).single();
            if (profile?.email) {
              finalRecipients.push({ email: profile.email, nome: profile.nome });
            }
          }

          // 2. Add external recipients
          if (alert.external_recipients && Array.isArray(alert.external_recipients)) {
            for (const email of alert.external_recipients) {
              if (email && !finalRecipients.some(r => r.email === email)) {
                finalRecipients.push({ email, nome: 'Destinatário Externo' });
              }
            }
          }

          // 3. Send to each recipient
          for (const recipient of finalRecipients) {
            const formattedEndDate = realEndDate.toLocaleDateString('pt-BR');
            
            const maskCNPJ = (value: string) => {
              if (!value) return 'N/A';
              const digits = value.replace(/\D/g, '');
              if (digits.length !== 14) return value;
              return digits
                .replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5');
            };

            const replaceTags = (text: string) => {
              if (!text) return '';
              const client = Array.isArray(contract.clients) ? contract.clients[0] : contract.clients;
              return text
                .replace(/\[NOME_USUARIO\]/gi, recipient.nome || '')
                .replace(/\[EMAIL_USUARIO\]/gi, recipient.email || '')
                .replace(/\[MOTIVO_NOTIFICACAO\]/gi, alert.reason || '')
                .replace(/\[DIAS_FALTANTES\]/gi, diffDays.toString())
                .replace(/\[NUMERO_CONTRATO\]/gi, contract.numero_contrato || 'N/A')
                .replace(/\[OBJETO_CONTRATO\]/gi, contract.objeto || 'N/A')
                .replace(/\[NOME_CLIENTE\]/gi, client?.razao_social || 'N/A')
                .replace(/\[CNPJ_CLIENTE\]/gi, maskCNPJ(client?.cnpj_cpf || ''))
                .replace(/\[ENDERECO_CLIENTE\]/gi, client?.endereco_comercial || 'N/A')
                .replace(/\[DATA_FIM_CONTRATO\]/gi, formattedEndDate)
                .replace(/\[CENTRO_CUSTO\]/gi, contract.centro_custo || 'N/A')
                .replace(/\[DADOS_BANCARIOS\]/gi, contract.dados_bancarios || 'N/A')
                .replace(/\[INFORMACOES_CONTRATO\]/gi, contract.informacoes_contrato || 'N/A')
                .replace(/\[TRANSPARENCIA_FISCAL\]/gi, contract.transparencia_fiscal || 'N/A');
            };

            const content = replaceTags(alert.content);

            try {
              await transporter.sendMail({
                from: `"${smtp.fromName}" <${smtp.fromEmail}>`,
                to: recipient.email,
                subject: replaceTags(alert.subject),
                html: content.replace(/\n/g, '<br>')
              });
              emailsSent++;
            } catch (err: any) {
              console.error(`Error sending to ${recipient.email}:`, err.message);
            }
          }
        }
      }
    }
    res.status(200).json({ success: true, emailsSent });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
}
