
-- Atualiza a restrição de status da nota_fiscal para incluir 'PAGA'
ALTER TABLE public.nota_fiscal DROP CONSTRAINT IF EXISTS nota_fiscal_status_check;
ALTER TABLE public.nota_fiscal ADD CONSTRAINT nota_fiscal_status_check CHECK (status IN ('Ativa', 'Cancelada', 'PAGA'));
