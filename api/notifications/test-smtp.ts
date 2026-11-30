
import nodemailer from 'nodemailer';
import type { TransportOptions } from 'nodemailer';
import type { VercelRequest, VercelResponse } from '@vercel/node';
//import nodemailer from 'nodemailer';

export default async function handler(
  req: VercelRequest,
  res: VercelResponse
) {
  // 1. Validar método HTTP
  if (req.method !== 'POST') {
    return res.status(405).json({
      success: false,
      error: 'Method not allowed'
    });
  }

  const {
    host,
    port,
    user,
    pass,
    fromName,
    fromEmail
  } = req.body || {};

  const smtpPort = Number(port);

  let transporter: nodemailer.Transporter | undefined;
  let etapa = 'validação dos parâmetros';

  console.log('[SMTP TEST] Requisição recebida.');

  try {
    // 2. Validar os parâmetros recebidos
    if (!host || !smtpPort || !user || !pass || !fromEmail) {
      return res.status(400).json({
        success: false,
        error: 'Preencha host, porta, usuário, senha e e-mail de origem.'
      });
    }

    if (
      !Number.isInteger(smtpPort) ||
      smtpPort < 1 ||
      smtpPort > 65535
    ) {
      return res.status(400).json({
        success: false,
        error: 'Porta SMTP inválida.'
      });
    }

    console.log(
      `[SMTP TEST] Host: ${host} | Porta: ${smtpPort}`
    );

    // 3. Criar o transporte SMTP
    etapa = 'criação do transporte SMTP';

	transporter = nodemailer.createTransport({
	  host: String(host),
	  port: smtpPort,
	  secure: smtpPort === 465,
	  family: 4,
	  auth: {
		user: String(user),
		pass: String(pass)
	  },
	  connectionTimeout: 10000,
	  greetingTimeout: 10000,
	  socketTimeout: 20000
	} as TransportOptions);

    // 4. Verificar conexão e autenticação
    etapa = 'verificação da conexão SMTP';

    console.log(
      '[SMTP TEST] Iniciando transporter.verify()'
    );

    await transporter.verify();

    console.log(
      '[SMTP TEST] Conexão SMTP verificada com sucesso.'
    );

    // 5. Enviar e-mail de teste
    etapa = 'envio do e-mail de teste';

    console.log(
      '[SMTP TEST] Iniciando envio do e-mail.'
    );

    const info = await transporter.sendMail({
      from: `"${fromName || 'Sistema de Contratos'}" <${fromEmail}>`,
      to: fromEmail,
      subject: 'Teste de Configuração SMTP - Sistema de Contratos',

      text: 'Se você recebeu este e-mail, sua configuração SMTP está funcionando corretamente!',

      html: '<b>Se você recebeu este e-mail, sua configuração SMTP está funcionando corretamente!</b>'
    });

    console.log(
      '[SMTP TEST] E-mail enviado com sucesso. Message ID:',
      info.messageId
    );

    // 6. Retornar sucesso
    return res.status(200).json({
      success: true,
      message: 'Conexão verificada e e-mail de teste enviado com sucesso!'
    });

  } catch (error: any) {

    // 7. Registrar detalhes do erro
    console.error(
      `[SMTP TEST] Falha na etapa: ${etapa}`
    );

    console.error(
      '[SMTP TEST] Código:',
      error.code || 'Não informado'
    );

    console.error(
      '[SMTP TEST] Comando SMTP:',
      error.command || 'Não informado'
    );

    console.error(
      '[SMTP TEST] Resposta SMTP:',
      error.response || 'Não informada'
    );

    console.error(
      '[SMTP TEST] Mensagem:',
      error.message || 'Erro desconhecido'
    );

    return res.status(500).json({
      success: false,
      error: `Falha na etapa "${etapa}": ${error.message || 'Erro desconhecido'}`,
      code: error.code || null
    });

  } finally {

    // 8. Encerrar o transporte
    if (transporter) {
      transporter.close();

      console.log(
        '[SMTP TEST] Transporte SMTP encerrado.'
      );
    }
  }
}