import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { supabase } from '../../supabaseClient';

import { LOGO_MONTREAL_BASE64 } from './pdfAssets';

export const generateBMMPDF = async (bmmId: string, output: 'save' | 'datauri' | 'arraybuffer' = 'save') => {
  // 1. Fetch all data
  const { data: bmm, error: bmmErr } = await supabase
    .from('bmm')
    .select(`
      *,
      contracts (
        *,
        clients (*),
        projects (*),
        addendums (*)
      ),
      bmm_itens (*)
    `)
    .eq('id', bmmId)
    .single();

  if (bmmErr || !bmm) {
    throw new Error("BMM não encontrado");
  }

  const contract = bmm.contracts;
  const client = contract.clients;
  const bmmItens = bmm.bmm_itens;
  const projects = contract.projects || [];
  const addendums = contract.addendums || [];

  // Fetch all BMMs for this contract to calculate history
  const { data: allBmms } = await supabase
    .from('bmm')
    .select('*, bmm_itens(*)')
    .eq('contract_id', contract.id)
    .order('ano_competencia', { ascending: true })
    .order('mes_competencia', { ascending: true })
    .order('numero_sequencial', { ascending: true });

  const previousBmms = allBmms?.filter((b: any) => {
    if (b.ano_competencia < bmm.ano_competencia) return true;
    if (b.ano_competencia === bmm.ano_competencia && b.mes_competencia < bmm.mes_competencia) return true;
    if (b.ano_competencia === bmm.ano_competencia && b.mes_competencia === bmm.mes_competencia && b.numero_sequencial < bmm.numero_sequencial) return true;
    return false;
  }) || [];

  // Calculations
  const vlrAtualiz = projects.reduce((acc: number, proj: any) => acc + (Number(proj.quantidade || 0) * Number(proj.valor_unitario || 0)), 0);
  
  const calculateTotalBmm = (items: any[]) => items?.reduce((acc: number, curr: any) => acc + Number(curr.valor_total_item || 0), 0) || 0;
  
  const vlrMed = calculateTotalBmm(bmmItens);
  const vlrRealiza = previousBmms.reduce((acc: number, b: any) => acc + calculateTotalBmm(b.bmm_itens), 0);
  const vlrARealiz = vlrAtualiz - (vlrRealiza + vlrMed);

  const percRealiza = vlrAtualiz > 0 ? (vlrRealiza / vlrAtualiz) * 100 : 0;
  const percMed = vlrAtualiz > 0 ? (vlrMed / vlrAtualiz) * 100 : 0;
  const percARealiz = vlrAtualiz > 0 ? (vlrARealiz / vlrAtualiz) * 100 : 0;

  // PDF Generation
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4'
  });

  const bmmCode = `BMM-${bmm.ano_competencia}${bmm.mes_competencia.toString().padStart(2, '0')}-${bmm.numero_sequencial.toString().padStart(3, '0')}`;
  
  // Formatters
  const fCurrency = (val: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(val);
  const fPerc = (val: number) => val.toFixed(2) + '%';
  const fCNPJ = (val: string) => {
    if (!val) return 'N/A';
    const clean = val.replace(/\D/g, '');
    if (clean.length === 11) {
      return clean.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
    }
    return clean.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5");
  };
  
  // Period: First to last day of competence month
  const firstDay = new Date(bmm.ano_competencia, bmm.mes_competencia - 1, 1).toLocaleDateString('pt-BR');
  const lastDay = new Date(bmm.ano_competencia, bmm.mes_competencia, 0).toLocaleDateString('pt-BR');
  const periodo = `${firstDay} a ${lastDay}`;

  // Draw Header
  doc.setLineWidth(0.2);
  doc.rect(5, 5, 287, 20); // Top Border
  
  if (LOGO_MONTREAL_BASE64) {
    try {
      doc.addImage(LOGO_MONTREAL_BASE64, 'PNG', 10, 8, 60, 12);
    } catch (e) {
      console.error('Error adding logo to PDF:', e);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.text('MONTREAL', 10, 15);
      doc.setFontSize(7);
      doc.text('O FUTURO PRESENTE', 10, 20);
    }
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text('MONTREAL', 10, 15);
    doc.setFontSize(7);
    doc.text('O FUTURO PRESENTE', 10, 20);
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('BOLETIM DE MEDIÇÃO - DEMONSTRATIVO FÍSICO-FINANCEIRO', 148.5, 17, { align: 'center' });
  
  doc.rect(257, 5, 35, 20);
  doc.setFontSize(8);
  doc.text(bmmCode, 274.5, 17, { align: 'center' });

  // Client Info Section
  doc.setFontSize(8);
  doc.rect(5, 25, 287, 6);
  doc.setFillColor(228, 228, 228); // #e4e4e4
  doc.rect(5, 25, 190, 6, 'F');
  doc.rect(195, 25, 97, 6, 'F');
  doc.setTextColor(0);
  doc.setFont('helvetica', 'bold');
  doc.text(`${client?.razao_social || 'N/A'} - ${fCNPJ(client?.cnpj_cpf)}`, 7, 29);
  doc.text('BMM', 197, 29);

  // Contract Details
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6);
  
  // Box geometry
  const leftW = 190;
  const colW = (287 - leftW) / 3;
  const col1X = 5 + leftW;
  const col2X = col1X + colW;
  const col3X = col2X + colW;

  // Row 1
  doc.rect(5, 31, leftW, 12); 
  doc.text('CONTRATO:', 7, 34);
  doc.setFont('helvetica', 'bold');
  const lastAditivo = [...addendums].sort((a, b) => new Date(b.created_at || b.data_aditivo || 0).getTime() - new Date(a.created_at || a.data_aditivo || 0).getTime())[0];
  const contractField = lastAditivo 
    ? `${contract.numero_contrato} - ${lastAditivo.nome_documento || 'ADITIVO'} - ${lastAditivo.referencia || '-'}`
    : `${contract.numero_contrato} - ORIGINAL`;
  doc.text(contractField, 7, 39);

  // Competência
  doc.rect(col1X, 31, colW, 12); 
  doc.setFont('helvetica', 'normal');
  doc.text('COMPETÊNCIA', col1X + 2, 34);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text(`${bmm.mes_competencia.toString().padStart(2, '0')}/${bmm.ano_competencia}`, col1X + colW / 2, 40, { align: 'center' });

  // Valor Global
  doc.rect(col2X, 31, colW, 12); 
  doc.setFontSize(6);
  doc.setFont('helvetica', 'normal');
  doc.text('VALOR GLOBAL', col2X + 2, 34);
  doc.setFont('helvetica', 'bold');
  doc.text(fCurrency(vlrAtualiz), col2X + colW - 2, 39, { align: 'right' });

  // Total Realizado
  doc.rect(col3X, 31, colW, 12); 
  doc.setFontSize(6);
  doc.setFont('helvetica', 'normal');
  doc.text('TOTAL REALIZADO', col3X + 2, 34);
  doc.setFont('helvetica', 'bold');
  doc.text(fCurrency(vlrRealiza), col3X + colW - 2, 38, { align: 'right' });
  doc.setFontSize(6);
  doc.text(fPerc(percRealiza), col3X + colW - 2, 41, { align: 'right' });

  // Row 2: Objeto and Period
  doc.rect(5, 43, leftW, 12);
  doc.setFontSize(6);
  doc.setFont('helvetica', 'normal');
  doc.text('OBJETO:', 7, 46);
  doc.setFont('helvetica', 'bold');
  doc.text(`${contract.objeto || 'N/A'}`, 7, 51, { maxWidth: leftW - 4 });

  // Período Medição
  doc.rect(col1X, 43, colW, 12); 
  doc.setFontSize(6);
  doc.setFont('helvetica', 'normal');
  doc.text('PERÍODO MEDIÇÃO', col1X + 2, 46);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text(`${firstDay} a`, col1X + colW / 2, 50, { align: 'center' });
  doc.text(lastDay, col1X + colW / 2, 53, { align: 'center' });

  // Esta Medição
  doc.rect(col2X, 43, colW, 12); 
  doc.setFontSize(6);
  doc.setFont('helvetica', 'normal');
  doc.text('ESTA MEDIÇÃO', col2X + 2, 46);
  doc.setFont('helvetica', 'bold');
  doc.text(fCurrency(vlrMed), col2X + colW - 2, 50, { align: 'right' });
  doc.setFontSize(6);
  doc.text(fPerc(percMed), col2X + colW - 2, 53, { align: 'right' });

  // Saldo a Realizar
  doc.rect(col3X, 43, colW, 12); 
  doc.setFontSize(6);
  doc.setFont('helvetica', 'normal');
  doc.text('SALDO A REALIZAR', col3X + 2, 46);
  doc.setFont('helvetica', 'bold');
  doc.text(fCurrency(vlrARealiz), col3X + colW - 2, 50, { align: 'right' });
  doc.setFontSize(6);
  doc.text(fPerc(percARealiz), col3X + colW - 2, 53, { align: 'right' });

  // Preparação do texto de Ordem de Serviço (interpretando '|' como quebra de linha)
  const rightW = 287 - leftW;
  const rawOS = String(bmm.ordem_servico || '');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  const osLines: string[] = rawOS
    ? rawOS.split('|').flatMap((part) => {
        const trimmed = part.trim();
        return trimmed ? (doc.splitTextToSize(trimmed, rightW - 4) as string[]) : [''];
      })
    : [];

  const osStartY = 61.2;
  const osLineHeight = 3.25;
  const contratadaRowH = osLines.length > 0
    ? Math.max(12, (osStartY - 55) + (osLines.length - 1) * osLineHeight + 3)
    : 12;

  // Contratada info e Ordem de Serviço
  doc.setFillColor(228, 228, 228); // #e4e4e4
  doc.rect(5, 55, leftW, contratadaRowH, 'F');
  doc.rect(5, 55, leftW, contratadaRowH); // Border Contratada
  doc.setFontSize(6);
  doc.setFont('helvetica', 'normal');
  doc.text('CONTRATADA', 7, 58);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('M. I. MONTREAL INFORMÁTICA S.A.', 7, 64);

  // Ordem de Serviço
  doc.rect(col1X, 55, rightW, contratadaRowH); // Border Ordem de Serviço (fundo branco)
  doc.setFontSize(6);
  doc.setFont('helvetica', 'normal');
  doc.text('ORDEM DE SERVIÇO', col1X + 2, 58);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  osLines.forEach((line, idx) => {
    doc.text(line, col1X + rightW / 2, osStartY + idx * osLineHeight, { align: 'center' });
  });

  // Items Table
  const tableData = projects.map((proj: any, index: number) => {
    const bmmItem = bmmItens.find((i: any) => i.projetos_id === proj.id);
    const prevBmmItens = previousBmms.flatMap((b: any) => b.bmm_itens || []).filter((i: any) => i.projetos_id === proj.id);
    
    const qtdTotal = Number(proj.quantidade || 0);
    const vlrUnit = Number(proj.valor_unitario || 0);
    const vlrTotal = qtdTotal * vlrUnit;
    
    const qtdAnterior = prevBmmItens.reduce((acc: number, i: any) => acc + Number(i.quantidade_medida || 0), 0);
    const vlrAnterior = qtdAnterior * vlrUnit;
    
    const qtdSaldoAntesMed = qtdTotal - qtdAnterior;
    const vlrSaldoAntesMed = qtdSaldoAntesMed * vlrUnit;
    
    const qtdMedida = Number(bmmItem?.quantidade_medida || 0);
    const vlrMedida = Number(bmmItem?.valor_total_item || 0);
    
    const saldoAntes = qtdTotal - qtdAnterior;
    const vlrSaldoAntes = saldoAntes * vlrUnit;
    
    const saldoPos = saldoAntes - qtdMedida;
    const vlrSaldoPos = saldoPos * vlrUnit;
    
    const execPos = qtdTotal - saldoPos;
    const percExec = qtdTotal > 0 ? (execPos / qtdTotal) * 100 : 0;

    return [
      proj.item_numero || (index + 1),
      proj.descricao || proj.nome_projeto,
      proj.unidade || 'UN',
      qtdTotal,
      fCurrency(vlrUnit),
      fCurrency(vlrTotal),
      saldoAntes,
      fCurrency(vlrSaldoAntes),
      qtdMedida,
      fCurrency(vlrMedida),
      execPos.toFixed(4),
      fPerc(percExec),
      saldoPos,
      fCurrency(vlrSaldoPos)
    ];
  });

  autoTable(doc, {
    head: [
      [
        { content: 'CONTRATO', colSpan: 6, styles: { halign: 'center', fillColor: [240, 240, 240], textColor: [0, 0, 0] } },
        { content: 'MEDIÇÃO', colSpan: 4, styles: { halign: 'center', fillColor: [210, 230, 245], textColor: [0, 0, 0] } },
        { content: 'RESUMO PÓS MEDIÇÃO', colSpan: 4, styles: { halign: 'center', fillColor: [80, 80, 80], textColor: [255, 255, 255] } }
      ],
      [
        'ITEM', 'DESCRIÇÃO', 'UND', 'QTD', 'VALOR UND', 'VALOR TOTAL',
        'SALDO ANT', 'VLR SALDO ANT', 'QTD MED', 'VLR MED',
        'EXEC POS', 'EXEC POS %', 'SALDO POS', 'VLR SALDO POS'
      ]
    ],
    body: tableData,
    startY: 55 + contratadaRowH + 3,
    theme: 'grid',
    styles: { fontSize: 5, cellPadding: 1, halign: 'center', valign: 'middle' },
    headStyles: { fillColor: [80, 80, 80], textColor: [255, 255, 255], fontStyle: 'bold' },
    columnStyles: {
      1: { halign: 'left', cellWidth: 50 },
      4: { halign: 'right' },
      5: { halign: 'right' },
      7: { halign: 'right' },
      9: { halign: 'right' },
      13: { halign: 'right' }
    },
    margin: { left: 5, right: 5 }
  });

  // Footer / Signatures
  let finalY = (doc as any).lastAutoTable.finalY + 5;
  const sigHeight = 23;
  if (finalY + sigHeight > 200) {
    doc.addPage();
    finalY = 10;
  }

  doc.rect(5, finalY, 287, sigHeight);
  doc.setFontSize(7);
  doc.setFont('helvetica', 'bold');
  doc.text('ASSINATURAS', 7, finalY + 4);
  
  const sW = 287 / 3;
  doc.line(5 + sW, finalY, 5 + sW, finalY + sigHeight);
  doc.line(5 + sW * 2, finalY, 5 + sW * 2, finalY + sigHeight);
  
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6);
  doc.text('CONTRATADA', 5 + sW / 2, finalY + sigHeight - 2, { align: 'center' });
  doc.text('FISCAL', 5 + sW * 1.5, finalY + sigHeight - 2, { align: 'center' });
  doc.text('GESTOR DO CONTRATO', 5 + sW * 2.5, finalY + sigHeight - 2, { align: 'center' });

  doc.setFontSize(5);
  doc.text('Classificação de confidencialidade: Restrito', 290, 4, { align: 'right' });

  if (output === 'save') {
    doc.save(`${bmmCode}.pdf`);
  } else if (output === 'datauri') {
    return doc.output('datauristring');
  } else if (output === 'arraybuffer') {
    return doc.output('arraybuffer');
  }
  return doc;
};
