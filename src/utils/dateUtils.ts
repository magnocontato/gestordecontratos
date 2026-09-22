
/**
 * Formata uma data para o padrão brasileiro (DD/MM/AAAA) garantindo que
 * a data seja tratada como local, evitando o problema de "um dia a menos"
 * causado pela interpretação de strings YYYY-MM-DD como UTC.
 */
export const formatLocalDate = (dateStr: string | null | undefined): string => {
  if (!dateStr) return '---';
  
  try {
    // Se for uma string no formato YYYY-MM-DD (comum em inputs de data e no banco)
    if (typeof dateStr === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
      const [year, month, day] = dateStr.split('-').map(Number);
      // month - 1 porque o mês no JS Date é base zero (0-11)
      return new Date(year, month - 1, day).toLocaleDateString('pt-BR');
    }

    // Para outros formatos (como ISO strings com timestamp), tenta converter normalmente
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return '---';
    
    return date.toLocaleDateString('pt-BR');
  } catch (error) {
    console.error("Erro ao formatar data:", error);
    return '---';
  }
};
