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
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { bmmId, alertType, pdfBase64, pdfFilename, recipientEmail } = req.body;

  if (!bmmId || !alertType) {
    return res.status(400).json({ error: 'Missing parameters: bmmId or alertType' });
  }

  try {
    // 1. Fetch SMTP Config
    const { data: smtpData } = await supabaseAdmin
      .from('app_settings')
      .select('*')
      .eq('key', 'smtp_config')
      .single();
    
    if (!smtpData) throw new Error("Configuração SMTP não encontrada.");
    const smtp = smtpData.value;

    // 2. Fetch Alert Template
    const { data: alert } = await supabaseAdmin
      .from('notification_alerts')
      .select('*')
      .eq('reason', alertType)
      .eq('is_active', true)
      .single();
    
    if (!alert) {
      return res.status(200).json({ success: true, message: "Alerta não encontrado ou inativo." });
    }

    // 3. Fetch BMM and Contract Data
    const { data: bmm, error: bmmError } = await supabaseAdmin
      .from('bmm')
      .select('*, contracts(*, clients(*)), bmm_itens(valor_total_item), nota_fiscal(*)')
      .eq('id', bmmId)
      .single();
    
    if (bmmError || !bmm) throw new Error("BMM não encontrado");

    const contract = Array.isArray(bmm.contracts) ? bmm.contracts[0] : bmm.contracts;
    const client = Array.isArray(contract?.clients) ? contract.clients[0] : contract?.clients;
    const valorBmm = bmm.bmm_itens?.reduce((acc: number, curr: any) => acc + Number(curr.valor_total_item || 0), 0) || 0;
    const nfLinks = bmm.nota_fiscal?.map((nf: any) => nf.link_nf ? `<a href="${nf.link_nf}">${nf.link_nf}</a>` : null).filter(Boolean).join(', ') || 'N/A';
    const nfNumbers = bmm.nota_fiscal?.map((nf: any) => nf.numero_nf).filter(Boolean).join(', ') || 'N/A';
    const nfPaymentDates = bmm.nota_fiscal?.map((nf: any) => nf.data_pagamento ? new Date(nf.data_pagamento).toLocaleDateString('pt-BR', { timeZone: 'UTC' }) : null).filter(Boolean).join(', ') || new Date().toLocaleDateString('pt-BR');
    const totalPaid = bmm.nota_fiscal?.reduce((acc: number, curr: any) => acc + Number(curr.valor_pago || 0), 0) || 0;
    const totalPaidFormatted = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(totalPaid);

    // Build tributes string
    const formatMoney = (val: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);
    const tributeList: string[] = [];
    const totalBmmValue = bmm.bmm_itens.reduce((sum: number, item: any) => sum + (item.valor_total_item || 0), 0);
    
    const getTributeValue = (key: string, rate: number) => {
      const savedValue = (bmm as any)[key];
      // Se já tem valor salvo e é maior que zero, usa ele. Caso contrário, calcula na hora.
      if (savedValue && Number(savedValue) > 0) return Number(savedValue);
      return (totalBmmValue * Number(rate)) / 100;
    };

    if (contract) {
      if (contract.irpj) tributeList.push(`IRPJ (${contract.irpj}%): ${formatMoney(getTributeValue('irpj', contract.irpj))}`);
      if (contract.csll) tributeList.push(`CSLL (${contract.csll}%): ${formatMoney(getTributeValue('csll', contract.csll))}`);
      if (contract.pis_pasep) tributeList.push(`PIS/PASEP (${contract.pis_pasep}%): ${formatMoney(getTributeValue('pis_pasep', contract.pis_pasep))}`);
      if (contract.cofins) tributeList.push(`COFINS (${contract.cofins}%): ${formatMoney(getTributeValue('cofins', contract.cofins))}`);
      if (contract.ipi) tributeList.push(`IPI (${contract.ipi}%): ${formatMoney(getTributeValue('ipi', contract.ipi))}`);
      if (contract.icms) tributeList.push(`ICMS (${contract.icms}%): ${formatMoney(getTributeValue('icms', contract.icms))}`);
      if (contract.issqn) tributeList.push(`ISSQN (${contract.issqn}%): ${formatMoney(getTributeValue('issqn', contract.issqn))}`);
      if (contract.inss) tributeList.push(`INSS (${contract.inss}%): ${formatMoney(getTributeValue('inss', contract.inss))}`);
    }
    const tributesString = tributeList.length > 0 ? tributeList.join('\n') : 'Nenhum tributo cadastrado';

    // 4. Setup Transporter
    const transporter = nodemailer.createTransport({
      host: smtp.host,
      port: parseInt(smtp.port),
      secure: smtp.port === '465',
      auth: { user: smtp.user, pass: smtp.pass }
    });

    let emailsSent = 0;

    // 5. Prepare recipients list
    const finalRecipients: { email: string, nome: string }[] = [];

    // Add profile-based recipients
    for (const recipientId of alert.recipients) {
      const { data: profile } = await supabaseAdmin.from('profiles').select('email, nome').eq('id', recipientId).single();
      if (profile?.email) {
        finalRecipients.push({ email: profile.email, nome: profile.nome });
      }
    }

    // Add recipientEmail if provided (e.g. from contract.email_nf) as the main one
    if (recipientEmail && !finalRecipients.some(r => r.email === recipientEmail)) {
      finalRecipients.unshift({ email: recipientEmail, nome: client?.razao_social || 'Destinatário NF' });
    }

    // Add external recipients from alert
    if (alert.external_recipients && Array.isArray(alert.external_recipients)) {
      for (const email of alert.external_recipients) {
        if (email && !finalRecipients.some(r => r.email === email)) {
          finalRecipients.push({ email, nome: 'Destinatário Externo' });
        }
      }
    }

    // 6. Send to each recipient
    const maskCNPJ = (value: string) => {
      if (!value) return 'N/A';
      const digits = value.replace(/\D/g, '');
      if (digits.length !== 14) return value;
      return digits
        .replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5');
    };

    for (const recipient of finalRecipients) {
      const replaceTags = (text: string) => {
        if (!text) return '';
        return text
          .replace(/\[NOME_USUARIO\]/gi, recipient.nome || '')
          .replace(/\[EMAIL_USUARIO\]/gi, recipient.email || '')
          .replace(/\[NUMERO_CONTRATO\]/gi, contract?.numero_contrato || 'N/A')
          .replace(/\[OBJETO_CONTRATO\]/gi, contract?.objeto || 'N/A')
          .replace(/\[NOME_CLIENTE\]/gi, client?.razao_social || 'N/A')
          .replace(/\[CNPJ_CLIENTE\]/gi, maskCNPJ(client?.cnpj_cpf || ''))
          .replace(/\[ENDERECO_CLIENTE\]/gi, client?.endereco_comercial || 'N/A')
          .replace(/\[MES_REFERENCIA\]/gi, bmm.mes_competencia.toString().padStart(2, '0'))
          .replace(/\[ANO_REFERENCIA\]/gi, bmm.ano_competencia.toString())
          .replace(/\[VECTO_NF\]/gi, bmm.data_vencimento_nf ? new Date(bmm.data_vencimento_nf + 'T00:00:00').toLocaleDateString('pt-BR') : 'N/A')
          .replace(/\[VALOR_BMM\]/gi, new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valorBmm))
          .replace(/\[NUMERO_NF\]/gi, nfNumbers)
          .replace(/\[LINK_NF\]/gi, nfLinks)
          .replace(/\[DATA_PAGAMENTO\]/gi, nfPaymentDates)
          .replace(/\[VALOR_PAGO\]/gi, totalPaidFormatted)
          .replace(/\[TRIBUTOS_CONTRATO\]/gi, tributesString)
          .replace(/\[CENTRO_CUSTO\]/gi, contract?.centro_custo || 'N/A')
          .replace(/\[DADOS_BANCARIOS\]/gi, contract?.dados_bancarios || 'N/A')
          .replace(/\[INFORMACOES_CONTRATO\]/gi, contract?.informacoes_contrato || 'N/A')
          .replace(/\[TRANSPARENCIA_FISCAL\]/gi, contract?.transparencia_fiscal || 'N/A');
      };

      const subject = replaceTags(alert.subject);
      const htmlContent = replaceTags(alert.content).replace(/\n/g, '<br>');

      const mailOptions: any = {
        from: `"${smtp.fromName}" <${smtp.fromEmail}>`,
        to: recipient.email,
        subject,
        html: htmlContent,
      };

      // Attach PDF if provided
      if (pdfBase64) {
        // datauristring format: data:application/pdf;filename=generated.pdf;base64,JVBERi0xLjQK...
        const base64Data = pdfBase64.split('base64,')[1] || pdfBase64;
        mailOptions.attachments = [
          {
            filename: pdfFilename || `BMM-${bmm.ano_competencia}${bmm.mes_competencia.toString().padStart(2, '0')}-${bmm.numero_sequencial.toString().padStart(3, '0')}.pdf`,
            content: base64Data,
            encoding: 'base64'
          }
        ];
      }

      await transporter.sendMail(mailOptions);
      emailsSent++;
    }

    res.status(200).json({ success: true, emailsSent });
  } catch (error: any) {
    console.error('Error sending BMM alert:', error);
    res.status(500).json({ success: false, message: error.message });
  }
}
