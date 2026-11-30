-- Adiciona o campo ordem_servico (informativo) à tabela bmm
ALTER TABLE public.bmm
ADD COLUMN IF NOT EXISTS ordem_servico TEXT;

COMMENT ON COLUMN public.bmm.ordem_servico IS 'Ordem de Serviço informativa inerente ao BMM';
