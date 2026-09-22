-- Alteração da tabela contracts para inclusão dos novos campos
ALTER TABLE public.contracts 
ADD COLUMN centro_custo TEXT,
ADD COLUMN dados_bancarios TEXT,
ADD COLUMN informacoes_contrato TEXT;
